package dev.streamdock.player;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import okhttp3.HttpUrl;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.xml.sax.SAXException;

/** Keeps all nested media URLs on the native transport, including redirect bases. */
final class StreamManifest {
    private static final Pattern URI = Pattern.compile("(?i)(\\bURI=\")([^\"]*)(\")");

    static byte[] hls(byte[] data, HttpUrl base, StreamSession session) throws java.io.IOException {
        // A leading UTF-8 BOM must not turn the HLS signature into a relative URL.
        String text = new String(data, StandardCharsets.UTF_8).trim();
        if (text.startsWith("\uFEFF")) text = text.substring(1).trim();
        if (!text.startsWith("#EXTM3U\n") && !text.startsWith("#EXTM3U\r\n"))
            throw new java.io.IOException("Invalid playlist header");
        StringBuilder result = new StringBuilder();
        for (String line : text.split("\\r?\\n", -1)) {
            if (line.trim().startsWith("#")) {
                Matcher matcher = URI.matcher(line);
                StringBuffer rewritten = new StringBuffer();
                while (matcher.find()) matcher.appendReplacement(rewritten,
                    Matcher.quoteReplacement(matcher.group(1) + rewrite(matcher.group(2), base, session) + matcher.group(3)));
                matcher.appendTail(rewritten);
                result.append(rewritten);
            } else if (!line.trim().isEmpty()) result.append(rewrite(line.trim(), base, session));
            result.append('\n');
        }
        return result.toString().getBytes(StandardCharsets.UTF_8);
    }

    static byte[] dash(byte[] data, HttpUrl base, StreamSession session) throws Exception {
        // Android's XML factory does not support desktop Xerces security features.
        // Reject DTD/entity declarations before parsing (also covers UTF-16/32),
        // disable expansion, and refuse every external entity resolution.
        String declarations = new String(data, StandardCharsets.ISO_8859_1)
            .replace("\u0000", "").toUpperCase(Locale.ROOT);
        if (declarations.contains("<!DOCTYPE") || declarations.contains("<!ENTITY"))
            throw new SAXException("Manifest declarations unsupported");
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        factory.setNamespaceAware(true);
        factory.setExpandEntityReferences(false);
        javax.xml.parsers.DocumentBuilder builder = factory.newDocumentBuilder();
        builder.setEntityResolver((publicId, systemId) -> { throw new SAXException("External entities unsupported"); });
        builder.setErrorHandler(new org.xml.sax.helpers.DefaultHandler() {
            @Override public void fatalError(org.xml.sax.SAXParseException error) throws SAXException {
                throw new SAXException("Invalid manifest");
            }
        });
        Document document = builder.parse(new ByteArrayInputStream(data));
        Element root = document.getDocumentElement();
        HttpUrl rootBase = rewriteElement(root, base, session, 0);
        // A redirected MPD's relative templates must resolve against its final URL.
        if (children(root, "BaseURL").isEmpty()) {
            Element url = document.createElementNS(root.getNamespaceURI(), "BaseURL");
            url.setTextContent(session.localUrl(rootBase.resolve(".")));
            root.insertBefore(url, root.getFirstChild());
        }
        TransformerFactory transformers = TransformerFactory.newInstance();
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        transformers.newTransformer().transform(new DOMSource(document), new StreamResult(output));
        return output.toByteArray();
    }

    private static HttpUrl rewriteElement(Element element, HttpUrl parent, StreamSession session, int depth) throws SAXException {
        if (depth > 64) throw new SAXException("Manifest nesting too deep");
        HttpUrl base = parent;
        String xmlBase = element.getAttributeNS(XMLConstants.XML_NS_URI, "base");
        if (!xmlBase.isEmpty()) {
            HttpUrl resolved = parent.resolve(xmlBase);
            if (resolved != null) {
                base = resolved;
                element.setAttributeNS(XMLConstants.XML_NS_URI, "xml:base", session.localUrl(resolved));
            }
        }
        List<Element> urls = children(element, "BaseURL");
        HttpUrl childBase = base;
        for (int i = 0; i < urls.size(); i++) {
            Element url = urls.get(i);
            HttpUrl resolved = base.resolve(url.getTextContent().trim());
            if (resolved != null) {
                url.setTextContent(session.localUrl(resolved));
                if (i == 0) childBase = resolved;
            }
        }
        // Relative templates keep $Number$, $Time$ and formatting expressions intact.
        for (String attribute : new String[]{"media", "initialization", "sourceURL", "index", "href"}) {
            String value = element.getAttribute(attribute);
            if (value.startsWith("/") || value.matches("(?i)^https?://.*"))
                element.setAttribute(attribute, rewriteTemplate(value, childBase, session));
        }
        for (Node child = element.getFirstChild(); child != null; child = child.getNextSibling()) {
            if (child instanceof Element && !"BaseURL".equals(child.getLocalName()))
                rewriteElement((Element) child, childBase, session, depth + 1);
        }
        return childBase;
    }

    private static List<Element> children(Element element, String name) {
        List<Element> result = new ArrayList<>();
        for (Node node = element.getFirstChild(); node != null; node = node.getNextSibling())
            if (node instanceof Element && name.equals(node.getLocalName())) result.add((Element) node);
        return result;
    }

    private static String rewriteTemplate(String value, HttpUrl base, StreamSession session) {
        // OkHttp encodes '$' in query components; restore template tokens after resolving.
        return rewrite(value, base, session).replace("%24", "$");
    }

    private static String rewrite(String value, HttpUrl base, StreamSession session) {
        if (value.startsWith("data:") || value.startsWith("skd:")) return value;
        HttpUrl resolved = base.resolve(value);
        return resolved == null ? value : session.localUrl(resolved);
    }
}
