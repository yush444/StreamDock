package dev.streamdock.player;

import static org.junit.Assert.*;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.Collections;
import java.util.concurrent.atomic.AtomicInteger;
import okhttp3.Dns;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import org.junit.Test;

public class CompatNetworkTest {
    @Test public void sendsExactHostSpellingOnWireAndKeepsAuthority() throws Exception {
        try (MockWebServer server = new MockWebServer()) {
            server.enqueue(new MockResponse().setBody("{}"));
            server.start();
            OkHttpClient client = CompatNetwork.buildClient(host -> Collections.singletonList(
                InetAddress.getByAddress(new byte[]{127,0,0,1})));
            try (Response response = client.newCall(new Request.Builder()
                .url("http://provider.test:"+server.getPort()+"/player_api.php")
                .header("User-Agent", "PlayerTest").build()).execute()) {
                assertEquals(200, response.code());
            }
            RecordedRequest received = server.takeRequest();
            int count = 0;
            for (int i=0;i<received.getHeaders().size();i++) {
                if (received.getHeaders().name(i).equalsIgnoreCase("host")) {
                    count++;
                    assertEquals("hoSt", received.getHeaders().name(i));
                    assertEquals("provider.test:"+server.getPort(), received.getHeaders().value(i));
                }
            }
            assertEquals(1, count);
            assertEquals("PlayerTest", received.getHeader("User-Agent"));
        }
    }

    @Test public void usesTrustedDnsBeforePoisonedSystemAnswer() throws Exception {
        AtomicInteger systemCalls = new AtomicInteger();
        Dns trusted = name -> Collections.singletonList(InetAddress.getByAddress(new byte[]{45,1,2,3}));
        Dns system = name -> {systemCalls.incrementAndGet();return Collections.emptyList();};
        Dns dns = new CompatNetwork.FallbackDns(Collections.singletonList(trusted), system);
        assertEquals("45.1.2.3", dns.lookup("provider.test").get(0).getHostAddress());
        assertEquals(0, systemCalls.get());
    }

    @Test public void triesSecondResolverWhenFirstFails() throws Exception {
        Dns failed = name -> {throw new UnknownHostException("private details");};
        Dns available = name -> Collections.singletonList(InetAddress.getLoopbackAddress());
        Dns dns = new CompatNetwork.FallbackDns(Arrays.asList(failed, available), failed);
        assertEquals(InetAddress.getLoopbackAddress(), dns.lookup("provider.test").get(0));
    }

    @Test public void preservesLocalNamesAndSystemFallback() throws Exception {
        AtomicInteger trustedCalls = new AtomicInteger();
        Dns trusted = name -> {trustedCalls.incrementAndGet();throw new UnknownHostException();};
        Dns system = name -> Collections.singletonList(InetAddress.getLoopbackAddress());
        Dns dns = new CompatNetwork.FallbackDns(Collections.singletonList(trusted), system);
        assertEquals(1, dns.lookup("box.local").size());
        assertEquals(0, trustedCalls.get());
        assertEquals(1, dns.lookup("provider.test").size());
        assertEquals(1, trustedCalls.get());
    }

    @Test public void errorsDoNotExposeCredentials() {
        assertEquals("[ZAMAN] Sunucu bağlantısı zaman aşımına uğradı.",
            CompatNetwork.errorMessage(new SocketTimeoutException("password=secret")));
        assertFalse(CompatNetwork.errorMessage(new UnknownHostException("secret")).contains("secret"));
    }
}
