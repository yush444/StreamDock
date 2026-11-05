package dev.streamdock.player;

import java.io.IOException;
import java.net.ConnectException;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.SSLException;
import okhttp3.Dns;
import okhttp3.HttpUrl;
import okhttp3.OkHttpClient;
import okhttp3.Protocol;
import okhttp3.Request;
import okhttp3.dnsoverhttps.DnsOverHttps;

/** Shared provider transport. No URL, header or exception-message logging. */
final class CompatNetwork {
    private static final OkHttpClient CLIENT = buildClient(trustedDns());

    private CompatNetwork() { }

    static OkHttpClient client() { return CLIENT; }

    static OkHttpClient buildClient(Dns dns) {
        return new OkHttpClient.Builder()
            .dns(dns)
            .protocols(Collections.singletonList(Protocol.HTTP_1_1))
            .connectTimeout(10, TimeUnit.SECONDS)
            .readTimeout(20, TimeUnit.SECONDS)
            .callTimeout(30, TimeUnit.SECONDS)
            .followRedirects(false)
            .addNetworkInterceptor(chain -> {
                Request request = chain.request();
                if (!request.url().isHttps()) {
                    HttpUrl url = request.url();
                    String host = url.host().contains(":") ? "[" + url.host() + "]" : url.host();
                    if (url.port() != 80) host += ":" + url.port();
                    // Network interceptors run after OkHttp adds its Host header.
                    request = request.newBuilder().removeHeader("Host").addHeader("hoSt", host).build();
                }
                return chain.proceed(request);
            })
            .build();
    }

    private static Dns trustedDns() {
        OkHttpClient bootstrap = new OkHttpClient.Builder()
            .connectTimeout(4, TimeUnit.SECONDS)
            .readTimeout(5, TimeUnit.SECONDS)
            .callTimeout(6, TimeUnit.SECONDS).build();
        try {
            Dns cloudflare = new DnsOverHttps.Builder().client(bootstrap)
                .url(HttpUrl.get("https://cloudflare-dns.com/dns-query"))
                .bootstrapDnsHosts(InetAddress.getByAddress(new byte[]{1,1,1,1}),
                    InetAddress.getByAddress(new byte[]{1,0,0,1}))
                .build();
            Dns google = new DnsOverHttps.Builder().client(bootstrap)
                .url(HttpUrl.get("https://dns.google/dns-query"))
                .bootstrapDnsHosts(InetAddress.getByAddress(new byte[]{8,8,8,8}),
                    InetAddress.getByAddress(new byte[]{8,8,4,4}))
                .build();
            return new FallbackDns(Arrays.asList(cloudflare, google), Dns.SYSTEM);
        } catch (UnknownHostException impossible) {
            throw new IllegalStateException("Invalid DNS bootstrap address");
        }
    }

    static final class FallbackDns implements Dns {
        private final List<Dns> trusted;
        private final Dns system;

        FallbackDns(List<Dns> trusted, Dns system) {
            this.trusted = trusted;
            this.system = system;
        }

        @Override public List<InetAddress> lookup(String hostname) throws UnknownHostException {
            String name = hostname.toLowerCase(Locale.ROOT);
            if (!name.contains(".") || name.endsWith(".local") || name.endsWith(".lan"))
                return system.lookup(hostname);
            for (Dns resolver : trusted) {
                try {
                    List<InetAddress> addresses = resolver.lookup(hostname);
                    if (!addresses.isEmpty()) return addresses;
                } catch (UnknownHostException unavailable) { }
            }
            return system.lookup(hostname);
        }
    }

    static String errorMessage(Exception error) {
        if (error instanceof UnknownHostException)
            return "[DNS] Sunucu adresi çözümlenemedi.";
        if (error instanceof SocketTimeoutException)
            return "[ZAMAN] Sunucu bağlantısı zaman aşımına uğradı.";
        if (error instanceof SSLException)
            return "[TLS] Sunucunun güvenli bağlantısı doğrulanamadı.";
        if (error instanceof ConnectException)
            return "[BAGLANTI] Sunucunun portuna bağlanılamadı.";
        if (error instanceof IOException)
            return "[AG] Ağ bağlantısı kesildi veya sunucu yanıt vermedi.";
        return "[YANIT] Sunucu beklenen IPTV yanıtını göndermedi.";
    }
}
