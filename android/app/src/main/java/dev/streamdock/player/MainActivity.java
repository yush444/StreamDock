package dev.streamdock.player;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import org.json.JSONObject;
import org.json.JSONArray;
import org.json.JSONTokener;
import okhttp3.Request;
import okhttp3.Response;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final int FILE_REQUEST = 40;
    private static final int MAX_PLAYLIST_BYTES = 32 * 1024 * 1024;
    private final Map<String, String> targets = new ConcurrentHashMap<>();
    private final String bridgeToken = UUID.randomUUID().toString();
    private FrameLayout root;
    private WebView webView;
    private View fullScreenView;
    private WebChromeClient.CustomViewCallback fullScreenCallback;
    private ValueCallback<Uri[]> fileCallback;
    private AlertDialog connectionErrorDialog;
    private boolean playbackKeepsScreenOn;
    private boolean activityVisible;
    private LocalStreamServer streamServer;
    private String nativePlaybackSession;
    private final BroadcastReceiver nativeProgress = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            try {
                JSONObject value = new JSONObject(intent.getStringExtra("progress"));
                if (!value.optString("session").equals(nativePlaybackSession)) return;
                webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('streamdock-native-progress',{detail:" + value.toString() + "}))", null);
                if (value.optBoolean("final")) nativePlaybackSession = null;
            } catch (Exception ignored) { }
        }
    };

    private void updateScreenAwake() {
        if (activityVisible && playbackKeepsScreenOn)
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override protected void onStart() {
        super.onStart();
        activityVisible = true;
        updateScreenAwake();
    }

    @Override protected void onStop() {
        activityVisible = false;
        updateScreenAwake();
        super.onStop();
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff121212);
        getWindow().setNavigationBarColor(0xff121212);
        root = new FrameLayout(this);
        webView = new WebView(this);
        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        IntentFilter progressFilter = new IntentFilter(getPackageName() + ".PLAYBACK_PROGRESS");
        if (android.os.Build.VERSION.SDK_INT >= 33)
            registerReceiver(nativeProgress, progressFilter, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(nativeProgress, progressFilter);
        try { streamServer = new LocalStreamServer(CompatNetwork.client()); }
        catch (IOException unavailable) { showConnectionError("[AG] Yerel yayın köprüsü başlatılamadı."); }

        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(true);
        webView.getSettings().setUserAgentString(
            webView.getSettings().getUserAgentString() + " StreamDockAndroid/0.1");
        webView.addJavascriptInterface(new PlaylistBridge(), "AndroidBridge");
        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                playbackKeepsScreenOn = false;
                updateScreenAwake();
            }
            @Override public WebResourceResponse shouldInterceptRequest(
                WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!"appassets.androidplatform.net".equals(uri.getHost())) return null;
                if ("/android-fetch".equals(uri.getPath())) return fetchPlaylist(uri);
                if ("/xtream".equals(uri.getPath())) return proxyXtream(uri, request);
                return assetResponse(uri.getPath());
            }

            @Override public boolean shouldOverrideUrlLoading(
                WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("appassets.androidplatform.net".equals(uri.getHost())) return false;
                if (!"http".equals(uri.getScheme()) && !"https".equals(uri.getScheme()))
                    return true;
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                catch (ActivityNotFoundException ignored) { }
                return true;
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (url.startsWith(ORIGIN + "/")) {
                    view.evaluateJavascript(
                        "window.__ANDROID_BRIDGE_TOKEN__='" + bridgeToken + "';", null);
                }
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,
                ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try { startActivityForResult(params.createIntent(), FILE_REQUEST); }
                catch (ActivityNotFoundException error) {
                    fileCallback = null;
                    callback.onReceiveValue(null);
                    return false;
                }
                return true;
            }

            @Override public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullScreenView != null) { callback.onCustomViewHidden(); return; }
                fullScreenView = view;
                fullScreenCallback = callback;
                webView.setVisibility(View.GONE);
                root.addView(view, new FrameLayout.LayoutParams(-1, -1));
                getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
            }

            @Override public void onHideCustomView() { exitFullScreen(); }
        });
        webView.loadUrl(ORIGIN + "/index.html");
    }

    private final class PlaylistBridge {
        @JavascriptInterface public String registerStream(String url, String headers, String token) {
            if (!bridgeToken.equals(token) || streamServer == null || url == null || url.length() > 8192)
                return "";
            return streamServer.register(url, PlayerActivity.readHeaders(headers));
        }

        @JavascriptInterface public void releaseStream(String url, String token) {
            if (bridgeToken.equals(token) && streamServer != null && url != null) streamServer.release(url);
        }

        @JavascriptInterface public void setKeepScreenOn(boolean active, String token) {
            if (!bridgeToken.equals(token)) return;
            runOnUiThread(() -> {
                playbackKeepsScreenOn = active;
                updateScreenAwake();
            });
        }
        @JavascriptInterface public String registerTarget(String url, String token) {
            if (!bridgeToken.equals(token) || url == null || url.length() > 4096)
                return "";
            Uri uri = Uri.parse(url);
            if (!("https".equalsIgnoreCase(uri.getScheme()) ||
                "http".equalsIgnoreCase(uri.getScheme())) || uri.getHost() == null)
                return "";
            String id = UUID.randomUUID().toString();
            targets.put(id, url);
            return id;
        }

        @JavascriptInterface public void play(String url, String title,
            String headersJson, String token) {
            playWithOptions(url, title, headersJson, "{}", token);
        }

        @JavascriptInterface public void playWithOptions(String url, String title,
            String headersJson, String optionsJson, String token) {
            if (!bridgeToken.equals(token) || url == null || url.length() > 8192) return;
            Uri uri = Uri.parse(url);
            if (!("http".equalsIgnoreCase(uri.getScheme()) ||
                "https".equalsIgnoreCase(uri.getScheme())) || uri.getHost() == null) return;
            runOnUiThread(() -> {
                webView.evaluateJavascript(
                    "document.querySelectorAll('video,audio').forEach(function(m){m.pause()})",
                    null);
                Intent intent = new Intent(MainActivity.this, PlayerActivity.class);
                intent.putExtra("url", url);
                intent.putExtra("title", title == null ? "" : title);
                intent.putExtra("headers", headersJson == null ? "{}" : headersJson);
                try {
                    JSONObject options = new JSONObject(optionsJson == null ? "{}" : optionsJson);
                    String session = options.optString("session");
                    if (session.length() <= 100) {
                        nativePlaybackSession = session;
                        intent.putExtra("session", session);
                    }
                    double start = options.optDouble("startTime", 0);
                    intent.putExtra("startTime", Double.isFinite(start) ? Math.max(0, start) : 0);
                    intent.putExtra("isLive", options.optBoolean("isLive", true));
                } catch (Exception ignored) { }
                startActivity(intent);
            });
        }
    }

    private WebResourceResponse fetchPlaylist(Uri requestUri) {
        String targetId = requestUri.getQueryParameter("targetId");
        String url = targetId == null ? null : targets.get(targetId);
        if (url == null) return errorResponse(400, "Invalid target");
        try {
            URL current = new URL(url);
            for (int redirect = 0; redirect < 6; redirect++) {
                if (!"https".equalsIgnoreCase(current.getProtocol()) &&
                    !"http".equalsIgnoreCase(current.getProtocol()))
                    return errorResponse(400, "HTTP or HTTPS source required");
                Request.Builder outgoing = new Request.Builder().url(current)
                    .header("Accept-Encoding", "identity");
                String userAgent = requestUri.getQueryParameter("userAgent");
                if (userAgent != null && !userAgent.isEmpty())
                    outgoing.header("User-Agent", userAgent);
                try (Response connection = CompatNetwork.client().newCall(outgoing.build()).execute()) {
                    int status = connection.code();
                    if (status >= 300 && status < 400) {
                        String location = connection.header("Location");
                        if (location == null) return errorResponse(502, "Invalid redirect");
                        current = new URL(current, location);
                        continue;
                    }
                    if (status != 200)
                        return errorResponse(status >= 400 && status <= 599 ? status : 502,
                            "Source unavailable");
                    if (connection.body() == null) return errorResponse(502, "Empty response");
                    try (InputStream input = connection.body().byteStream()) {
                        return response(200, "OK", "text/plain", readLimited(input));
                    }
                }
            }
            return errorResponse(502, "Too many redirects");
        } catch (IOException | IllegalArgumentException error) {
            String message = CompatNetwork.errorMessage(error);
            showConnectionError(message);
            return errorResponse(502, message);
        }
    }

    private byte[] readLimited(InputStream input) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int read;
        while ((read = input.read(buffer)) != -1) {
            if (output.size() + read > MAX_PLAYLIST_BYTES)
                throw new IOException("Playlist too large");
            output.write(buffer, 0, read);
        }
        return output.toByteArray();
    }

    private WebResourceResponse proxyXtream(Uri requestUri, WebResourceRequest request) {
        String targetId = requestUri.getQueryParameter("targetId");
        String target = targetId == null ? null : targets.get(targetId);
        if (target == null) return jsonError(404, "Provider target not found", false);
        boolean connectionTest = "true".equals(requestUri.getQueryParameter("connectionTest"));
        try {
            URL server = new URL(target);
            if (!"http".equalsIgnoreCase(server.getProtocol()) &&
                !"https".equalsIgnoreCase(server.getProtocol()))
                return jsonError(400, "Invalid provider URL", connectionTest);
            if (server.getUserInfo() != null)
                return jsonError(400, "URL credentials are not supported", connectionTest);
            String path = server.getPath().replaceAll("/+$", "")
                .replaceAll("(?i)/(get|player_api|panel_api)\\.php$", "");
            String api = server.getProtocol() + "://" + server.getAuthority() +
                path + "/player_api.php";
            Uri.Builder builder = Uri.parse(api).buildUpon();
            for (String key : requestUri.getQueryParameterNames()) {
                if (key.equals("targetId") || key.equals("connectionTest") ||
                    key.equals("userAgent")) continue;
                for (String value : requestUri.getQueryParameters(key))
                    builder.appendQueryParameter(key, value);
            }
            URL current = new URL(builder.build().toString());
            for (int redirect = 0; redirect < 6; redirect++) {
                if (!"http".equalsIgnoreCase(current.getProtocol()) &&
                    !"https".equalsIgnoreCase(current.getProtocol()))
                    return jsonError(400, "Invalid redirect", connectionTest);
                String userAgent = requestUri.getQueryParameter("userAgent");
                Request.Builder outgoing = new Request.Builder().url(current).header("User-Agent",
                    userAgent == null || userAgent.isEmpty()
                        ? "VLC/3.0.18 LibVLC/3.0.18" : userAgent);
                String cookie = request.getRequestHeaders().get("Cookie");
                if (cookie != null && current.getHost().equalsIgnoreCase(server.getHost()))
                    outgoing.header("Cookie", cookie);
                try (Response connection = CompatNetwork.client().newCall(outgoing.build()).execute()) {
                    int status = connection.code();
                    if (status >= 300 && status < 400) {
                        String location = connection.header("Location");
                        if (location == null) return jsonError(502, "Invalid redirect", connectionTest);
                        current = new URL(current, location);
                        continue;
                    }
                    if (status != 200)
                        return jsonError(status, "[HTTP " + status + "] Sunucu isteği kabul etmedi.", connectionTest);
                    if (connection.body() == null)
                        return jsonError(502, "[YANIT] Sunucu boş yanıt gönderdi.", connectionTest);
                    try (InputStream input = connection.body().byteStream()) {
                        String body = new String(readLimited(input), StandardCharsets.UTF_8);
                        Object payload = new JSONTokener(body).nextValue();
                        if (!(payload instanceof JSONObject) && !(payload instanceof JSONArray))
                            return jsonError(502, "[YANIT] IPTV verisi yerine farklı bir sayfa geldi.", connectionTest);
                        JSONObject result = new JSONObject();
                        result.put("action", requestUri.getQueryParameter("action"));
                        result.put("payload", payload);
                        return jsonResponse(result);
                    }
                }
            }
            return jsonError(502, "[YONLENDIRME] Sunucu çok fazla yönlendirme yaptı.", connectionTest);
        } catch (Exception error) {
            return jsonError(502, CompatNetwork.errorMessage(error), connectionTest);
        }
    }

    private WebResourceResponse jsonError(int status, String message, boolean connectionTest) {
        if (connectionTest) showConnectionError(message);
        JSONObject result = new JSONObject();
        try {
            if (connectionTest) {
                JSONObject failure = new JSONObject();
                failure.put("kind", "connection");
                failure.put("canTryHttp", true);
                result.put("connectionFailure", failure);
                result.put("message", message);
            } else {
                result.put("status", status);
                result.put("message", message);
            }
        } catch (Exception ignored) { }
        return jsonResponse(result);
    }

    private void showConnectionError(String message) {
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed()) return;
            if (connectionErrorDialog != null && connectionErrorDialog.isShowing()) {
                connectionErrorDialog.setMessage(message);
                return;
            }
            connectionErrorDialog = new AlertDialog.Builder(this)
                .setTitle("Sunucu bağlantısı")
                .setMessage(message)
                .setPositiveButton("Tamam", (dialog, which) -> dialog.dismiss())
                .show();
        });
    }

    private WebResourceResponse jsonResponse(JSONObject value) {
        return response(200, "OK", "application/json",
            value.toString().getBytes(StandardCharsets.UTF_8));
    }

    private WebResourceResponse assetResponse(String path) {
        String name = path == null ? "" : path.replaceFirst("^/", "");
        if (name.isEmpty()) name = "index.html";
        if (name.contains("..") || name.contains("\\")) return errorResponse(404, "Not found");
        if (name.equals("index.html")) return indexResponse();
        try {
            InputStream input = getAssets().open("web/" + name);
            return new WebResourceResponse(mimeType(name), "UTF-8", 200, "OK",
                Collections.emptyMap(), input);
        } catch (IOException missing) {
            if (name.contains(".")) return errorResponse(404, "Not found");
            return indexResponse();
        }
    }

    private WebResourceResponse indexResponse() {
        try (InputStream input = getAssets().open("web/index.html")) {
            String html = new String(readLimited(input), StandardCharsets.UTF_8);
            // Install before application scripts, including cold-start restored playback.
            String nonce = UUID.randomUUID().toString();
            html = html.replace("script-src 'self'", "script-src 'self' 'nonce-" + nonce + "'");
            html = html.replace("<head>", "<head><script nonce=\"" + nonce +
                "\">window.__ANDROID_BRIDGE_TOKEN__='" + bridgeToken + "';</script>");
            return response(200, "OK", "text/html", html.getBytes(StandardCharsets.UTF_8));
        } catch (IOException missing) { return errorResponse(404, "Not found"); }
    }

    private String mimeType(String name) {
        if (name.endsWith(".js") || name.endsWith(".mjs")) return "text/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".json") || name.endsWith(".webmanifest")) return "application/json";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".woff2")) return "font/woff2";
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    private WebResourceResponse errorResponse(int status, String message) {
        return response(status, "Request failed", "text/plain",
            message.getBytes(StandardCharsets.UTF_8));
    }

    private WebResourceResponse response(int status, String reason,
        String mime, byte[] data) {
        return new WebResourceResponse(mime, "UTF-8", status, reason,
            Collections.emptyMap(), new ByteArrayInputStream(data));
    }

    private void exitFullScreen() {
        if (fullScreenView == null) return;
        root.removeView(fullScreenView);
        fullScreenView = null;
        webView.setVisibility(View.VISIBLE);
        getWindow().getDecorView().setSystemUiVisibility(0);
        fullScreenCallback.onCustomViewHidden();
        fullScreenCallback = null;
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_REQUEST && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        }
    }

    @Override public void onBackPressed() {
        if (fullScreenView != null) exitFullScreen();
        else if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        unregisterReceiver(nativeProgress);
        if (streamServer != null) try { streamServer.close(); } catch (IOException ignored) { }
        if (connectionErrorDialog != null) connectionErrorDialog.dismiss();
        webView.destroy();
        super.onDestroy();
    }
}
