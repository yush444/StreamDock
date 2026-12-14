package dev.streamdock.player;

import static org.junit.Assert.*;
import java.net.InetAddress;
import java.util.Collections;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import okhttp3.*;
import okhttp3.mockwebserver.*;
import org.junit.Test;

public class LocalStreamServerTest {
    private OkHttpClient providerClient() {
        return CompatNetwork.buildClient(host -> Collections.singletonList(
            InetAddress.getByAddress(new byte[]{127,0,0,1})));
    }

    private Response get(OkHttpClient browser, String url) throws Exception {
        return browser.newCall(new Request.Builder().url(url)
            .header("Origin", LocalStreamServer.APP_ORIGIN).build()).execute();
    }

    @Test public void preservesHlsHeaderAndRedirectBaseWithBomAndGenericContentType() throws Exception {
        try (MockWebServer upstream = new MockWebServer();
             LocalStreamServer proxy = new LocalStreamServer(providerClient())) {
            upstream.start();
            String local = proxy.register("http://provider.test:" + upstream.getPort() + "/live.m3u8", Collections.emptyMap());
            upstream.enqueue(new MockResponse().setResponseCode(302).addHeader("Location", "/edge/list"));
            upstream.enqueue(new MockResponse().setBody("\uFEFF\r\n#EXTM3U\r\n#EXTINF:6,\r\npart.ts\r\n"));
            try (Response response = get(new OkHttpClient(), local)) {
                assertEquals(200, response.code());
                String text = response.body().string();
                assertTrue(text.startsWith("#EXTM3U\n"));
                assertTrue(text.contains(local.substring(0, local.lastIndexOf('/')) + "/edge/part.ts"));
            }
        }
    }

    @Test public void rejectsEmptyOrHtmlLiveResponsesWithoutExposingProviderText() throws Exception {
        try (MockWebServer upstream = new MockWebServer();
             LocalStreamServer proxy = new LocalStreamServer(providerClient())) {
            upstream.start();
            OkHttpClient browser = new OkHttpClient();
            for (String ext : new String[]{"ts", "m3u8"}) {
                String local = proxy.register("http://provider.test:" + upstream.getPort() + "/live." + ext, Collections.emptyMap());
                for (String payload : new String[]{"", "<html>private</html>"}) {
                    upstream.enqueue(new MockResponse().setBody(payload));
                    try (Response response = get(browser, local)) {
                        assertEquals(502, response.code());
                        assertFalse(response.body().string().contains("private"));
                    }
                }
            }
        }
    }

    @Test public void followsRedirectAndProxiesNestedHlsKeysAndRanges() throws Exception {
        try (MockWebServer upstream = new MockWebServer();
             LocalStreamServer proxy = new LocalStreamServer(providerClient())) {
            upstream.start();
            String authority = "http://provider.test:" + upstream.getPort();
            upstream.enqueue(new MockResponse().setResponseCode(302).addHeader("Location", "/cdn/master.m3u8"));
            upstream.enqueue(new MockResponse().addHeader("Content-Type", "application/vnd.apple.mpegurl")
                .setBody("#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1000\nvariant/low.m3u8?x=1\n"));
            upstream.enqueue(new MockResponse().setBody("#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI=\"../key.bin\"\n#EXTINF:5,\n/parts/one.ts\n")
                .addHeader("Content-Type", "application/vnd.apple.mpegurl"));
            upstream.enqueue(new MockResponse().setBody("0123456789abcdef"));
            upstream.enqueue(new MockResponse().setResponseCode(206).addHeader("Content-Range", "bytes 3-5/10")
                .addHeader("Accept-Ranges", "bytes").setBody("345"));
            String local = proxy.register(authority + "/live/start.m3u8", Collections.singletonMap("User-Agent", "StreamTest"));
            OkHttpClient browser = new OkHttpClient();
            String master;
            try (Response response = get(browser, local)) {
                assertEquals(200, response.code()); master = response.body().string();
                assertEquals(LocalStreamServer.APP_ORIGIN, response.header("Access-Control-Allow-Origin"));
            }
            String nested = master.lines().filter(line -> line.startsWith("http:")).findFirst().get();
            String media;
            try (Response response = get(browser, nested)) { media = response.body().string(); }
            Matcher key = Pattern.compile("URI=\"([^\"]+)\"").matcher(media);
            assertTrue(key.find());
            try (Response response = get(browser, key.group(1))) { assertEquals("0123456789abcdef", response.body().string()); }
            String part = media.lines().filter(line -> line.startsWith("http:")).findFirst().get();
            try (Response response = browser.newCall(new Request.Builder().url(part).header("Range", "bytes=3-5").build()).execute()) {
                assertEquals(206, response.code()); assertEquals("345", response.body().string());
                assertEquals("bytes 3-5/10", response.header("Content-Range"));
            }
            RecordedRequest initial = upstream.takeRequest(2, TimeUnit.SECONDS);
            assertEquals("StreamTest", initial.getHeader("User-Agent"));
            assertEquals("hoSt", initial.getHeaders().name(initial.getHeaders().names().size() - 1));
            assertEquals("/cdn/master.m3u8", upstream.takeRequest().getPath());
            assertEquals("/cdn/variant/low.m3u8?x=1", upstream.takeRequest().getPath());
            assertEquals("/cdn/key.bin", upstream.takeRequest().getPath());
            RecordedRequest range = upstream.takeRequest();
            assertEquals("/parts/one.ts", range.getPath()); assertEquals("bytes=3-5", range.getHeader("Range"));
            proxy.release(local);
            try (Response response = get(browser, part)) { assertEquals(404, response.code()); }
        }
    }

    @Test public void rewritesRedirectedDashBaseAndAbsoluteTemplates() throws Exception {
        try (MockWebServer upstream = new MockWebServer();
             LocalStreamServer proxy = new LocalStreamServer(providerClient())) {
            upstream.start();
            String authority = "http://provider.test:" + upstream.getPort();
            upstream.enqueue(new MockResponse().setResponseCode(302).addHeader("Location", "/cdn/manifest.mpd"));
            upstream.enqueue(new MockResponse().addHeader("Content-Type", "application/dash+xml").setBody(
                "<MPD xmlns=\"urn:mpeg:dash:schema:mpd:2011\"><Period><AdaptationSet>" +
                "<SegmentTemplate media=\"/parts/$RepresentationID$/$Number%05d$.m4s\" initialization=\"init.mp4\"/>" +
                "<Representation id=\"video\"><BaseURL>video/</BaseURL></Representation>" +
                "</AdaptationSet></Period></MPD>"));
            upstream.enqueue(new MockResponse().setBody("segment"));
            String local = proxy.register(authority + "/start.mpd", Collections.emptyMap());
            OkHttpClient browser = new OkHttpClient();
            String manifest;
            try (Response response = get(browser, local)) {
                assertEquals(200, response.code()); manifest = response.body().string();
            }
            assertTrue(manifest.contains("/cdn/</BaseURL>"));
            assertTrue(manifest.contains("/cdn/video/</BaseURL>"));
            Matcher template = Pattern.compile("media=\"([^\"]+)\"").matcher(manifest);
            assertTrue(template.find());
            String segment = template.group(1).replace("$RepresentationID$", "video").replace("$Number%05d$", "00001");
            try (Response response = get(browser, segment)) { assertEquals("segment", response.body().string()); }
            upstream.takeRequest(); upstream.takeRequest();
            assertEquals("/parts/video/00001.m4s", upstream.takeRequest().getPath());
        }
    }

    @Test public void rejectsForeignOriginsAndDoesNotLeakCredentialsAcrossRedirects() throws Exception {
        try (MockWebServer upstream = new MockWebServer();
             LocalStreamServer proxy = new LocalStreamServer(providerClient())) {
            upstream.start();
            String local = proxy.register("http://provider.test:" + upstream.getPort() + "/movie.mp4",
                Collections.singletonMap("Authorization", "Bearer test"));
            OkHttpClient browser = new OkHttpClient();
            try (Response response = browser.newCall(new Request.Builder().url(local).header("Origin", "https://unrelated.test").build()).execute()) {
                assertEquals(403, response.code());
            }
            assertEquals(0, upstream.getRequestCount());
            upstream.enqueue(new MockResponse().setResponseCode(302)
                .addHeader("Location", "http://cdn.test:" + upstream.getPort() + "/movie.mp4"));
            upstream.enqueue(new MockResponse().setBody("movie"));
            try (Response response = get(browser, local)) { assertEquals("movie", response.body().string()); }
            assertEquals("Bearer test", upstream.takeRequest().getHeader("Authorization"));
            assertNull(upstream.takeRequest().getHeader("Authorization"));
        }
    }

    @Test public void streamsUnknownLengthAndCancelsOnRelease() throws Exception {
        try (MockWebServer upstream = new MockWebServer();
             LocalStreamServer proxy = new LocalStreamServer(providerClient())) {
            upstream.start();
            upstream.enqueue(new MockResponse().setChunkedBody("abcdefgh", 2));
            String local = proxy.register("http://provider.test:" + upstream.getPort() + "/live.ts", Collections.emptyMap());
            OkHttpClient browser = new OkHttpClient();
            try (Response response = get(browser, local)) { assertEquals("abcdefgh", response.body().string()); }
            upstream.enqueue(new MockResponse().setBody("abcdefgh").throttleBody(1, 1, TimeUnit.SECONDS));
            try (Response response = get(browser, local)) {
                assertEquals('a', response.body().byteStream().read());
                proxy.release(local);
                try { assertEquals(-1, response.body().byteStream().read()); } catch (java.io.IOException canceled) { }
            }
        }
    }

    @Test public void rejectsExternalXmlDeclarationsBeforeResolvingThem() throws Exception {
        try (MockWebServer upstream = new MockWebServer();
             LocalStreamServer proxy = new LocalStreamServer(providerClient())) {
            upstream.start();
            upstream.enqueue(new MockResponse().addHeader("Content-Type", "application/dash+xml")
                .setBody("<!DOCTYPE MPD SYSTEM \"http://unrelated.test/private\"><MPD/>"));
            String local = proxy.register("http://provider.test:" + upstream.getPort() + "/live.mpd", Collections.emptyMap());
            try (Response response = get(new OkHttpClient(), local)) {
                assertEquals(502, response.code());
                assertFalse(response.body().string().contains("unrelated.test"));
            }
            assertEquals(1, upstream.getRequestCount());
        }
    }
}
