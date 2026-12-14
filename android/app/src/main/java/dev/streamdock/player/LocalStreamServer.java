package dev.streamdock.player;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import okhttp3.*;

/** Loopback-only streaming endpoint. Sessions are unguessable, scoped and explicitly released. */
final class LocalStreamServer implements Closeable {
    static final String APP_ORIGIN = "https://appassets.androidplatform.net";
    private final ServerSocket listener;
    private final String endpoint;
    private final OkHttpClient client;
    private final Map<String, StreamSession> sessions = new ConcurrentHashMap<>();
    private final Set<Socket> connections = ConcurrentHashMap.newKeySet();
    private final ThreadPoolExecutor workers = new ThreadPoolExecutor(0, 12, 30, TimeUnit.SECONDS,
        new SynchronousQueue<>(), runnable -> { Thread t = new Thread(runnable, "stream-proxy"); t.setDaemon(true); return t; });

    LocalStreamServer(OkHttpClient client) throws IOException {
        this.client = client.newBuilder().followRedirects(false).followSslRedirects(false)
            .callTimeout(0, TimeUnit.MILLISECONDS).build();
        listener = new ServerSocket(0, 16, InetAddress.getByAddress(new byte[]{127,0,0,1}));
        endpoint = "http://127.0.0.1:" + listener.getLocalPort();
        Thread accept = new Thread(() -> {
            while (!listener.isClosed()) {
                try {
                    Socket socket = listener.accept();
                    socket.setSoTimeout(15000);
                    connections.add(socket);
                    try { workers.execute(() -> handle(socket)); }
                    catch (RejectedExecutionException busy) { connections.remove(socket); socket.close(); }
                } catch (IOException stopped) { if (listener.isClosed()) return; }
            }
        }, "stream-listener");
        accept.setDaemon(true);
        accept.start();
    }

    synchronized String register(String url, Map<String, String> headers) {
        if (listener.isClosed() || sessions.size() >= 8) return "";
        HttpUrl source = HttpUrl.parse(url);
        if (source == null) return "";
        StreamSession session = new StreamSession(source, new HashMap<>(headers), endpoint);
        sessions.put(session.id, session);
        return session.localUrl(source);
    }

    void release(String url) {
        if (!url.startsWith(endpoint + "/")) return;
        String id = url.substring(endpoint.length() + 1).split("/", 2)[0];
        StreamSession session = sessions.remove(id);
        if (session != null) session.close();
    }

    private void handle(Socket socket) {
        StreamSession session = null;
        try (Socket owned = socket) {
            InputStream input = socket.getInputStream();
            String first = line(input);
            String[] request = first.split(" ");
            if (request.length != 3 || !request[1].startsWith("/")) return;
            Map<String, String> headers = new HashMap<>();
            int size = first.length();
            for (String value; !(value = line(input)).isEmpty();) {
                size += value.length();
                if (size > 32768) return;
                int colon = value.indexOf(':');
                if (colon <= 0) return;
                headers.put(value.substring(0, colon).toLowerCase(Locale.ROOT), value.substring(colon + 1).trim());
            }
            OutputStream output = socket.getOutputStream();
            if (!headers.getOrDefault("host", "").equals("127.0.0.1:" + listener.getLocalPort()) ||
                (headers.containsKey("origin") && !APP_ORIGIN.equals(headers.get("origin")))) {
                send(output, 403, "text/plain", new byte[0], Collections.emptyMap()); return;
            }
            String[] route = request[1].split("/", 4);
            session = route.length == 4 ? sessions.get(route[1]) : null;
            if (session == null || session.closed) {
                send(output, 404, "text/plain", new byte[0], Collections.emptyMap()); return;
            }
            session.sockets.add(socket);
            if (session.closed) return;
            if ("OPTIONS".equals(request[0])) {
                send(output, 204, "text/plain", new byte[0], Collections.emptyMap()); return;
            }
            if (!"GET".equals(request[0]) && !"HEAD".equals(request[0])) {
                send(output, 405, "text/plain", new byte[0], Collections.emptyMap()); return;
            }
            HttpUrl target = session.target(route[2], "/" + route[3]);
            if (target == null) { send(output, 404, "text/plain", new byte[0], Collections.emptyMap()); return; }
            forward(output, target, request[0], headers, session);
        } catch (Exception ignored) {
            // A disconnected player is normal. No URLs, headers or exception messages are logged.
        } finally {
            connections.remove(socket);
            if (session != null) session.sockets.remove(socket);
        }
    }

    private void forward(OutputStream output, HttpUrl target, String method,
        Map<String, String> incoming, StreamSession session) throws Exception {
        boolean responseStarted = false;
        String originalPath = target.encodedPath().toLowerCase(Locale.ROOT);
        boolean directTs = target.equals(session.source) && originalPath.endsWith(".ts");
        boolean playlistRequest = originalPath.endsWith(".m3u8") || originalPath.endsWith(".m3u");
        for (int redirects = 0; redirects <= 10; redirects++) {
            Request.Builder request = new Request.Builder().url(target).method(method, null)
                .header("Accept-Encoding", "identity");
            for (Map.Entry<String, String> header : session.headers.entrySet()) {
                String name = header.getKey();
                if (!session.sameOrigin(target) &&
                    (name.equalsIgnoreCase("Cookie") || name.equalsIgnoreCase("Authorization"))) continue;
                request.header(name, header.getValue());
            }
            for (String header : new String[]{"range", "if-range"})
                if (incoming.containsKey(header)) request.header(header, incoming.get(header));
            Call call = client.newCall(request.build());
            session.calls.add(call);
            try {
                if (session.closed) { call.cancel(); return; }
                try (Response response = call.execute()) {
                    if (response.isRedirect()) {
                        String location = response.header("Location");
                        HttpUrl next = location == null ? null : target.resolve(location);
                        if (next == null) break;
                        target = next;
                        continue;
                    }
                    String mime = response.header("Content-Type", "application/octet-stream");
                    Map<String, String> extra = new LinkedHashMap<>();
                    for (String name : new String[]{"Content-Range", "Accept-Ranges"})
                        if (response.header(name) != null) extra.put(name, response.header(name));
                    ResponseBody body = response.body();
                    if ("HEAD".equals(method)) {
                        writeHeaders(output, response.code(), mime, response.header("Content-Length"), extra); return;
                    }
                    if (body == null) { send(output, response.code(), mime, new byte[0], extra); return; }
                    String path = target.encodedPath().toLowerCase(Locale.ROOT);
                    String type = mime.toLowerCase(Locale.ROOT);
                    boolean hls = playlistRequest || type.contains("mpegurl") || path.endsWith(".m3u8") || path.endsWith(".m3u");
                    boolean dash = type.contains("dash+xml") || path.endsWith(".mpd");
                    if (response.code() == 200 && directTs && invalidTsResponse(response)) {
                        send(output, 502, "text/plain", new byte[0], Collections.emptyMap());
                        return;
                    }
                    if (response.code() == 200 && (hls || dash)) {
                        byte[] manifest = readManifest(body.byteStream());
                        byte[] rewritten = hls ? StreamManifest.hls(manifest, target, session) :
                            StreamManifest.dash(manifest, target, session);
                        send(output, 200, hls ? "application/vnd.apple.mpegurl" : "application/dash+xml", rewritten,
                            Collections.emptyMap());
                    } else {
                        responseStarted = true;
                        writeHeaders(output, response.code(), mime,
                            body.contentLength() >= 0 ? Long.toString(body.contentLength()) : null, extra);
                        InputStream stream = body.byteStream();
                        byte[] buffer = new byte[32768];
                        for (int read; !session.closed && (read = stream.read(buffer)) != -1;) {
                            output.write(buffer, 0, read);
                            output.flush();
                        }
                    }
                    return;
                }
            } catch (Exception error) {
                if (!session.closed && !responseStarted) send(output, 502, "text/plain",
                    CompatNetwork.errorMessage(error).getBytes(StandardCharsets.UTF_8), Collections.emptyMap());
                return;
            } finally { session.calls.remove(call); }
        }
        send(output, 502, "text/plain", "Stream redirect failed".getBytes(StandardCharsets.UTF_8), Collections.emptyMap());
    }

    // Inspect only a direct TS response, never a segment, key or byte range.
    // Peeking leaves the stream intact and avoids waiting for the whole live body.
    private static boolean invalidTsResponse(Response response) throws IOException {
        byte[] first = response.peekBody(1).bytes();
        if (first.length == 0) return true;
        if (first[0] != '<' && first[0] != (byte) 0xef && !Character.isWhitespace(first[0])) return false;
        String prefix = new String(response.peekBody(64).bytes(), StandardCharsets.UTF_8)
            .replace("\uFEFF", "").trim().toLowerCase(Locale.ROOT);
        return prefix.startsWith("<html") || prefix.startsWith("<!doctype html");
    }

    private static byte[] readManifest(InputStream stream) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        for (int read; (read = stream.read(buffer)) != -1;) {
            if (output.size() + read > 4 * 1024 * 1024) throw new IOException("Manifest too large");
            output.write(buffer, 0, read);
        }
        return output.toByteArray();
    }

    private static String line(InputStream input) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        for (int value; (value = input.read()) != -1;) {
            if (value == '\n') return output.toString("US-ASCII").replace("\r", "");
            if (output.size() >= 8192) throw new IOException("Header too large");
            output.write(value);
        }
        throw new EOFException();
    }

    private static void send(OutputStream output, int status, String mime, byte[] body,
        Map<String, String> extra) throws IOException {
        writeHeaders(output, status, mime, Integer.toString(body.length), extra);
        output.write(body);
        output.flush();
    }

    private static void writeHeaders(OutputStream output, int status, String mime, String length,
        Map<String, String> extra) throws IOException {
        StringBuilder headers = new StringBuilder("HTTP/1.1 " + status + " Response\r\n")
            .append("Connection: close\r\nCache-Control: no-store\r\n")
            .append("Access-Control-Allow-Origin: " + APP_ORIGIN + "\r\n")
            .append("Access-Control-Allow-Methods: GET, HEAD, OPTIONS\r\n")
            .append("Access-Control-Allow-Private-Network: true\r\n")
            .append("Access-Control-Allow-Headers: Range, If-Range, Content-Type\r\n")
            .append("Access-Control-Expose-Headers: Content-Length, Content-Range, Accept-Ranges\r\n")
            .append("Content-Type: ").append(mime).append("\r\n");
        if (length != null) headers.append("Content-Length: ").append(length).append("\r\n");
        for (Map.Entry<String, String> header : extra.entrySet())
            headers.append(header.getKey()).append(": ").append(header.getValue()).append("\r\n");
        output.write(headers.append("\r\n").toString().getBytes(StandardCharsets.US_ASCII));
        output.flush();
    }

    @Override public synchronized void close() throws IOException {
        listener.close();
        for (StreamSession session : sessions.values()) session.close();
        sessions.clear();
        for (Socket socket : connections) try { socket.close(); } catch (IOException ignored) { }
        workers.shutdownNow();
    }
}
