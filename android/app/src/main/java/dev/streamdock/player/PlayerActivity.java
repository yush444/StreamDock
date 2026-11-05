package dev.streamdock.player;

import android.app.Activity;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.Player;
import androidx.media3.datasource.okhttp.OkHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.TimeUnit;

public final class PlayerActivity extends Activity {
    private ExoPlayer player;
    private PlayerView playerView;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        String url = getIntent().getStringExtra("url");
        if (url == null || url.isEmpty()) { finish(); return; }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff000000);
        playerView = new PlayerView(this);
        playerView.setUseController(true);
        root.addView(playerView, new FrameLayout.LayoutParams(-1, -1));
        TextView title = new TextView(this);
        title.setText(getIntent().getStringExtra("title"));
        title.setTextColor(0xffffffff);
        title.setTextSize(16);
        title.setPadding(24, 18, 24, 18);
        title.setBackgroundColor(0x99000000);
        FrameLayout.LayoutParams titleParams = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP);
        root.addView(title, titleParams);
        setContentView(root);

        OkHttpDataSource.Factory dataSource = new OkHttpDataSource.Factory(
            CompatNetwork.client().newBuilder().followRedirects(true).followSslRedirects(true)
                .callTimeout(0, TimeUnit.MILLISECONDS).build())
            .setDefaultRequestProperties(readHeaders(getIntent().getStringExtra("headers")));
        player = new ExoPlayer.Builder(this)
            .setMediaSourceFactory(new DefaultMediaSourceFactory(dataSource))
            .build();
        playerView.setPlayer(player);
        player.addListener(new Player.Listener() {
            @Override public void onEvents(Player current, Player.Events events) {
                int playbackState = current.getPlaybackState();
                playerView.setKeepScreenOn(current.getPlayWhenReady() &&
                    (playbackState == Player.STATE_READY || playbackState == Player.STATE_BUFFERING));
            }
        });

        MediaItem.Builder item = new MediaItem.Builder().setUri(url);
        String path = android.net.Uri.parse(url).getPath();
        if (path != null && path.toLowerCase().endsWith(".m3u8"))
            item.setMimeType(MimeTypes.APPLICATION_M3U8);
        player.setMediaItem(item.build());
        player.prepare();
        player.play();
    }

    static Map<String, String> readHeaders(String raw) {
        Map<String, String> headers = new HashMap<>();
        try {
            JSONObject json = new JSONObject(raw == null ? "{}" : raw);
            Iterator<String> keys = json.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                if ((key.equalsIgnoreCase("User-Agent") || key.equalsIgnoreCase("Referer") ||
                    key.equalsIgnoreCase("Origin") || key.equalsIgnoreCase("Cookie") ||
                    key.equalsIgnoreCase("Authorization")) &&
                    json.optString(key).length() < 4096 &&
                    !json.optString(key).contains("\r") && !json.optString(key).contains("\n"))
                    headers.put(key, json.optString(key));
            }
        } catch (Exception ignored) { }
        return headers;
    }

    @Override protected void onStop() {
        if (playerView != null) playerView.setKeepScreenOn(false);
        if (player != null) {
            player.release();
            player = null;
        }
        super.onStop();
    }
}
