package dev.streamdock.player;

import java.io.Closeable;
import java.net.Socket;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import okhttp3.Call;
import okhttp3.HttpUrl;

/** Per-playback capability and cancellation scope. Never logs provider data. */
final class StreamSession implements Closeable {
    final String id = UUID.randomUUID().toString();
    final HttpUrl source;
    final Map<String, String> headers;
    final Set<Call> calls = ConcurrentHashMap.newKeySet();
    final Set<Socket> sockets = ConcurrentHashMap.newKeySet();
    private final Map<String, String> origins = new ConcurrentHashMap<>();
    private final String endpoint;
    volatile boolean closed;

    StreamSession(HttpUrl source, Map<String, String> headers, String endpoint) {
        this.source = source;
        this.headers = headers;
        this.endpoint = endpoint;
    }

    String localUrl(HttpUrl target) {
        String origin = target.newBuilder().encodedPath("/").query(null).fragment(null).build().toString();
        String key = origins.computeIfAbsent(origin, ignored -> UUID.randomUUID().toString());
        return endpoint + "/" + id + "/" + key + target.encodedPath() +
            (target.encodedQuery() == null ? "" : "?" + target.encodedQuery());
    }

    HttpUrl target(String key, String pathAndQuery) {
        for (Map.Entry<String, String> entry : origins.entrySet()) {
            if (entry.getValue().equals(key)) {
                HttpUrl origin = HttpUrl.get(entry.getKey());
                HttpUrl resolved = origin.resolve(pathAndQuery);
                if (resolved != null && origin.scheme().equals(resolved.scheme()) &&
                    origin.host().equals(resolved.host()) && origin.port() == resolved.port()) return resolved;
            }
        }
        return null;
    }

    boolean sameOrigin(HttpUrl target) {
        return source.scheme().equals(target.scheme()) && source.host().equals(target.host()) &&
            source.port() == target.port();
    }

    @Override public void close() {
        closed = true;
        for (Call call : calls) call.cancel();
        for (Socket socket : sockets) try { socket.close(); } catch (Exception ignored) { }
        calls.clear();
        sockets.clear();
        origins.clear();
    }
}
