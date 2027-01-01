package app.chessonsurfaces;

import java.io.BufferedInputStream;
import java.io.BufferedWriter;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.Reader;
import java.io.Writer;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.Charset;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * The link between two players on the same network (Wi-Fi or a phone hotspot). The game (lan.js) reads and writes
 * one JSON message per line; this class only moves the lines. Plain java.net, so it can be tested on a desktop JVM.
 *
 * The host listens on one port that answers two kinds of client, told apart by the first byte they send:
 * - another copy of the app ("{": newline-delimited JSON over TCP), the guest side of which is {@link #join};
 * - a web browser ("GET"): the host serves the game's own files (www/) and a WebSocket at /ws, so a phone without
 *   the app can play by opening http://address:port/ (see lan.js, "web guest").
 * The newest player connection replaces the previous one, but only from the same device, or when the previous one has gone
 * quiet (a dropped network): another device on the network cannot take a game over while the opponent is still connected. Events go to {@link Listener}: listening {"port","addrs"},
 * connected {"web":bool}, disconnected {}, error {"why"}, msg (the raw line).
 */
final class LanLink {
    interface Listener { void onEvent(String type, String data); }
    /** Where the web guest's files come from: the APK's assets on Android, a folder in tests. Paths start with "www/". */
    interface Files { InputStream open(String path) throws IOException; }
    private interface Peer { void write(String line) throws IOException; void close(); }

    static final int PORT = 47323;
    private static final String PING = "{\"t\":\"_p\"}";
    private static final int MAX_LINE = 256 * 1024;
    private static final Charset UTF8 = Charset.forName("UTF-8");

    private final Listener out;
    private final Files files;
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private final ScheduledExecutorService pinger = Executors.newSingleThreadScheduledExecutor();
    private ServerSocket server;
    private Peer peer;
    private int session; // bumped by host/join/leave: an accept or connect from an older call is dropped
    private int conn;    // bumped by every new player connection and by leave: events from older ones are dropped
    private String peerAddr = "";      // the address the current player connection came from
    private long lastRx;               // when anything last arrived from it (pings every 4 s count)
    private static final Set<Socket> OPEN = Collections.newSetFromMap(new ConcurrentHashMap<Socket, Boolean>()); // sockets open on the host
    private static final int MAX_CLIENTS = 8;
    private static final int MAX_BAD = 5;   // wrong codes before the code is changed
    private static final java.security.SecureRandom RNG = new java.security.SecureRandom();
    private String code = "";               // the join code of this hosting session: nobody joins without it
    private int bad;                        // wrong codes tried against it
    private static final long QUIET_MS = 12000;

    LanLink(Listener l, Files f) {
        out = l;
        files = f;
        pinger.scheduleWithFixedDelay(new Runnable() { public void run() { send(PING); } }, 4, 4, TimeUnit.SECONDS);
    }

    /** Listens on {@link #PORT} (or any free port) for app guests and browsers. */
    synchronized void host() { host(null); }

    /** As {@link #host()}, with the join code the page wants to keep (six digits); a new one is made otherwise. */
    synchronized void host(String keep) {
        leave();
        code = keep != null && keep.matches("\\d{6}") ? keep : newCode();
        bad = 0;
        final int g = session;
        final ServerSocket ss;
        try {
            ss = open();
        } catch (IOException e) {
            out.onEvent("error", "{\"why\":" + q("Could not listen on this device: " + e.getMessage()) + "}");
            return;
        }
        server = ss;
        out.onEvent("listening", "{\"port\":" + ss.getLocalPort() + ",\"addrs\":" + addrs() + ",\"code\":\"" + code + "\"}");
        new Thread(new Runnable() { public void run() {
            while (true) {
                final Socket c;
                try { c = ss.accept(); } catch (IOException e) { return; } // server closed
                if (OPEN.size() >= MAX_CLIENTS) { closeQuietly(c); continue; } // a flood of connections: a game needs two
                OPEN.add(c);
                new Thread(new Runnable() { public void run() { welcome(c, g); } }, "lan-client").start();
            }
        }}, "lan-accept").start();
    }

    private static ServerSocket open() throws IOException {
        ServerSocket ss = new ServerSocket();
        ss.setReuseAddress(true);
        try {
            ss.bind(new InetSocketAddress(PORT));
        } catch (IOException e) {
            ss.close();
            ss = new ServerSocket();
            ss.bind(new InetSocketAddress(0));
        }
        return ss;
    }

    private static String newCode() { return String.format(Locale.ROOT, "%06d", RNG.nextInt(1000000)); }

    /** Whether this is the join code. A wrong one is counted: after {@link #MAX_BAD} the code is changed, so it cannot be guessed. */
    private synchronized boolean codeOk(String given) {
        if (code.isEmpty()) return false;
        boolean ok = given != null && MessageDigest.isEqual(given.getBytes(UTF8), code.getBytes(UTF8));
        if (!ok && ++bad >= MAX_BAD) {
            bad = 0;
            code = newCode();
            out.onEvent("code", "{\"code\":\"" + code + "\"}");
        }
        return ok;
    }

    private static String codeIn(String s) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"code\"\\s*:\\s*\"(\\d{6})\"").matcher(s);
        return m.find() ? m.group(1) : null;
    }

    /** The first line of an app guest: {"t":"auth","code":"123456"}. */
    private static String firstLine(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        int ch;
        while ((ch = in.read()) >= 0 && ch != '\n') { if (b.length() > 512) return null; b.append((char) ch); }
        return ch < 0 ? null : b.toString();
    }

    private static void refuse(OutputStream os, boolean ws) {
        try {
            if (ws) frame(os, 0x1, "{\"t\":\"badcode\"}".getBytes(UTF8));
            else { os.write("{\"t\":\"badcode\"}\n".getBytes(UTF8)); os.flush(); }
        } catch (IOException ignored) {}
    }

    /** A new client on the host: an app guest, a browser fetching a file, or a browser opening the game's WebSocket. */
    private void welcome(Socket c, int g) {
        try {
            c.setTcpNoDelay(true);
            c.setSoTimeout(4000); // a connection that sends nothing is dropped quickly: the open ones are limited
            BufferedInputStream in = new BufferedInputStream(c.getInputStream());
            in.mark(1);
            int b = in.read();
            in.reset();
            c.setSoTimeout(15000);
            if (b == '{') {
                String first = firstLine(in);
                if (first == null || !first.contains("\"auth\"") || !codeOk(codeIn(first))) { refuse(c.getOutputStream(), false); closeQuietly(c); return; }
                synchronized (this) {
                    if (g != session) { closeQuietly(c); return; }
                    attachRaw(c, in);
                }
            } else if (b == 'G' || b == 'H') {
                http(c, in, g);
            } else closeQuietly(c);
        } catch (IOException e) {
            closeQuietly(c);
        }
    }

    /** Connects to a host as an app guest; reports connected or error. */
    synchronized void join(final String host, final int port) { join(host, port, ""); }

    /** As {@link #join(String, int)}, with the join code the host shows. */
    synchronized void join(final String host, final int port, final String joinCode) {
        leave();
        final int g = session;
        new Thread(new Runnable() { public void run() {
            Socket c = new Socket();
            try {
                c.connect(new InetSocketAddress(host, port > 0 ? port : PORT), 8000);
                c.setTcpNoDelay(true);
                c.setSoTimeout(15000);
            } catch (Exception e) {
                closeQuietly(c);
                synchronized (LanLink.this) {
                    if (g == session) out.onEvent("error", "{\"why\":" + q("Could not reach " + host + ": " + e.getMessage()) + "}");
                }
                return;
            }
            synchronized (LanLink.this) {
                if (g != session) { closeQuietly(c); return; }
                try {
                    String cd = joinCode != null && joinCode.matches("\\d{6}") ? joinCode : "";
                    OutputStream os = c.getOutputStream();
                    os.write(("{\"t\":\"auth\",\"code\":\"" + cd + "\"}\n").getBytes(UTF8));
                    os.flush();
                    attachRaw(c, new BufferedInputStream(c.getInputStream()));
                } catch (IOException e) { closeQuietly(c); }
            }
        }}, "lan-join").start();
    }

    /* ───────── player connections ───────── */

    private boolean attach(final Peer p, boolean web, final Runnable[] reader, String addr) {
        final Peer old = peer;
        /* someone else's device cannot push out an opponent who is still there; the same device (a reload, a new network
           connection after a drop) and a connection that has gone quiet are replaced */
        if (old != null && !addr.equals(peerAddr) && System.currentTimeMillis() - lastRx < QUIET_MS) { p.close(); return false; }
        peerAddr = addr; lastRx = System.currentTimeMillis();
        if (old != null) writer.execute(new Runnable() { public void run() { old.close(); } });
        peer = p;
        final int g = ++conn;
        out.onEvent("connected", "{\"web\":" + web + "}");
        new Thread(new Runnable() { public void run() {
            try { reader[0].run(); }
            finally {
                p.close();
                synchronized (LanLink.this) {
                    if (g == conn && peer == p) { peer = null; out.onEvent("disconnected", "{}"); }
                }
            }
        }}, "lan-read").start();
        return true;
    }

    private synchronized boolean deliver(int g, String line) {
        if (g != conn) return false;
        lastRx = System.currentTimeMillis();
        if (line.length() > 0 && !PING.equals(line)) out.onEvent("msg", line);
        return true;
    }

    /** App guest or host side of a TCP link: lines of JSON. */
    private void attachRaw(final Socket c, final InputStream in) throws IOException {
        final Writer w = new BufferedWriter(new OutputStreamWriter(c.getOutputStream(), UTF8));
        Peer p = new Peer() {
            public void write(String line) throws IOException { w.write(line.replace('\n', ' ')); w.write('\n'); w.flush(); }
            public void close() { closeQuietly(c); }
        };
        final int g = conn + 1;
        attach(p, false, new Runnable[]{ new Runnable() { public void run() {
            try {
                Reader r = new InputStreamReader(in, UTF8);
                StringBuilder b = new StringBuilder();
                char[] buf = new char[4096];
                int n;
                while ((n = r.read(buf)) >= 0) {
                    for (int i = 0; i < n; i++) {
                        char ch = buf[i];
                        if (ch == '\n') {
                            String line = b.toString().trim();
                            b.setLength(0);
                            if (!deliver(g, line)) return;
                        } else if (b.length() < MAX_LINE) b.append(ch);
                        else return; // message too long
                    }
                }
            } catch (IOException ignored) {}
        }}}, addrOf(c));
    }

    /* ───────── the web guest: files and WebSocket ───────── */

    private void http(Socket c, InputStream in, int g) throws IOException {
        String head = readHead(in);
        if (head == null) { closeQuietly(c); return; }
        String[] lines = head.split("\r\n");
        String[] rl = lines[0].split(" ");
        if (rl.length < 2) { closeQuietly(c); return; }
        String method = rl[0], path = rl[1];
        int qm = path.indexOf('?');
        String query = qm >= 0 ? path.substring(qm + 1) : "";
        if (qm >= 0) path = path.substring(0, qm);
        String key = null, upgrade = null, origin = null, hostHdr = null;
        for (int i = 1; i < lines.length; i++) {
            int k = lines[i].indexOf(':');
            if (k <= 0) continue;
            String name = lines[i].substring(0, k).trim().toLowerCase(Locale.ROOT), v = lines[i].substring(k + 1).trim();
            if (name.equals("sec-websocket-key")) key = v;
            else if (name.equals("upgrade")) upgrade = v;
            else if (name.equals("origin")) origin = v;
            else if (name.equals("host")) hostHdr = v;
        }
        OutputStream os = c.getOutputStream();
        if (path.equals("/ws") && key != null && "websocket".equalsIgnoreCase(upgrade)) {
            /* a web page opened from another site (not the page this host served) cannot join the game from the guest's browser */
            if (origin != null && !("http://" + hostHdr).equalsIgnoreCase(origin)) { respond(os, "403 Forbidden", "text/plain", null, null); closeQuietly(c); return; }
            String accept;
            try { accept = base64(MessageDigest.getInstance("SHA-1").digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(UTF8))); }
            catch (Exception e) { closeQuietly(c); return; }
            os.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n").getBytes(UTF8));
            os.flush();
            String given = null;
            for (String kv : query.split("&")) if (kv.startsWith("c=")) given = kv.substring(2);
            if (given == null || !given.matches("\\d{6}") || !codeOk(given)) { refuse(os, true); closeQuietly(c); return; }
            synchronized (this) {
                if (g != session) { closeQuietly(c); return; }
                attachWs(c, in, os);
            }
            return;
        }
        try {
            if (!method.equals("GET") && !method.equals("HEAD")) { respond(os, "405 Method Not Allowed", "text/plain", null, null); return; }
            if (path.equals("/") || path.equals("/index.html") || path.equals("/www/") || path.equals("/www")) {
                String cq = query.matches("(.*&)?c=\\d{6}(&.*)?") ? "&c=" + query.replaceAll(".*(^|&)c=(\\d{6}).*", "$2") : "";
                respond(os, "302 Found", "text/plain", "Location: /www/index.html?g=1" + cq + "\r\n", null); return;
            }
            if (!path.startsWith("/www/") || path.contains("..") || path.contains("//") || path.contains("\\") || path.contains("%")) {
                respond(os, "404 Not Found", "text/plain", null, null); return;
            }
            InputStream f;
            try { f = files.open(path.substring(1)); } catch (IOException e) { respond(os, "404 Not Found", "text/plain", null, null); return; }
            respond(os, "200 OK", mime(path), null, method.equals("HEAD") ? null : f);
            f.close();
        } finally {
            closeQuietly(c);
        }
    }

    private static void respond(OutputStream os, String status, String type, String extra, InputStream body) throws IOException {
        os.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n"
            + (extra == null ? "" : extra) + "\r\n").getBytes(UTF8));
        if (body != null) { byte[] b = new byte[16384]; int n; while ((n = body.read(b)) > 0) os.write(b, 0, n); }
        os.flush();
    }

    /** The request line and headers, up to the blank line (null if malformed or larger than 16 KB). */
    private static String readHead(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int last4 = 0;
        while (b.size() < 16384) {
            int ch = in.read();
            if (ch < 0) return null;
            b.write(ch);
            last4 = (last4 << 8) | ch;
            if (last4 == 0x0d0a0d0a) return new String(b.toByteArray(), 0, b.size() - 4, UTF8);
        }
        return null;
    }

    private void attachWs(final Socket c, final InputStream in, final OutputStream os) {
        Peer p = new Peer() {
            public void write(String line) throws IOException { frame(os, 0x1, line.getBytes(UTF8)); }
            public void close() { try { frame(os, 0x8, new byte[0]); } catch (IOException ignored) {} closeQuietly(c); }
        };
        final int g = conn + 1;
        attach(p, true, new Runnable[]{ new Runnable() { public void run() {
            try {
                ByteArrayOutputStream msg = new ByteArrayOutputStream();
                while (true) {
                    int b0 = in.read(), b1 = in.read();
                    if (b0 < 0 || b1 < 0) return;
                    int op = b0 & 0x0f;
                    long len = b1 & 0x7f;
                    if (len == 126) len = (read1(in) << 8) | read1(in);
                    else if (len == 127) { len = 0; for (int i = 0; i < 8; i++) len = (len << 8) | read1(in); }
                    if ((b1 & 0x80) == 0 || len < 0 || len > MAX_LINE || msg.size() + len > MAX_LINE) return; // clients must mask
                    byte[] mask = new byte[4], data = new byte[(int) len];
                    readFully(in, mask);
                    readFully(in, data);
                    for (int i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
                    if (op == 0x8) return;
                    if (op == 0x9) { synchronized (os) { frame(os, 0xA, data); } continue; }
                    if (op == 0xA) continue;
                    if (op != 0x1 && op != 0x0) return;
                    msg.write(data);
                    if ((b0 & 0x80) != 0) {
                        String line = new String(msg.toByteArray(), UTF8).trim();
                        msg.reset();
                        if (!deliver(g, line)) return;
                    }
                }
            } catch (IOException ignored) {}
        }}}, addrOf(c));
    }

    private static int read1(InputStream in) throws IOException { int b = in.read(); if (b < 0) throw new IOException("eof"); return b; }
    private static void readFully(InputStream in, byte[] b) throws IOException {
        int o = 0;
        while (o < b.length) { int n = in.read(b, o, b.length - o); if (n < 0) throw new IOException("eof"); o += n; }
    }
    /** One unmasked server-to-client WebSocket frame. */
    private static void frame(OutputStream os, int op, byte[] data) throws IOException {
        synchronized (os) {
            ByteArrayOutputStream f = new ByteArrayOutputStream(data.length + 10);
            f.write(0x80 | op);
            if (data.length < 126) f.write(data.length);
            else if (data.length < 65536) { f.write(126); f.write(data.length >> 8); f.write(data.length & 0xff); }
            else { f.write(127); for (int i = 7; i >= 0; i--) f.write(i >= 4 ? 0 : (data.length >>> (8 * i)) & 0xff); }
            f.write(data, 0, data.length);
            os.write(f.toByteArray());
            os.flush();
        }
    }

    /* ───────── sending, leaving ───────── */

    /** Queues one message (a line of JSON without newlines). Dropped when no one is connected. */
    void send(final String line) {
        final Peer p;
        synchronized (this) { p = peer; } // the connection current now: a leave() right after still sends this first
        if (p == null) return;
        writer.execute(new Runnable() { public void run() {
            try { p.write(line); } catch (IOException e) { p.close(); } // the reader notices and reports "disconnected"
        }});
    }

    /** Stops hosting and closes the connection, after the messages already queued have been sent. */
    synchronized void leave() {
        session++;
        conn++;
        if (server != null) { try { server.close(); } catch (IOException ignored) {} server = null; }
        final Peer p = peer;
        peer = null;
        if (p != null) writer.execute(new Runnable() { public void run() { p.close(); } });
    }

    void shutdown() {
        leave();
        pinger.shutdownNow();
        writer.shutdown();
    }

    private static String addrOf(Socket c) { try { return c.getInetAddress().getHostAddress(); } catch (Exception e) { return ""; } }

    private static void closeQuietly(Socket s) { if (s != null) { OPEN.remove(s); try { s.close(); } catch (IOException ignored) {} } }

    /* ───────── helpers ───────── */

    /** true for an address of the app's own pages, the only ones its WebView may load. */
    static boolean ownPage(String host, String url) { return url != null && url.startsWith("https://" + host + "/www/"); }

    static String mime(String path) {
        return path.endsWith(".html") ? "text/html; charset=utf-8" : path.endsWith(".css") ? "text/css; charset=utf-8"
            : path.endsWith(".js") ? "application/javascript; charset=utf-8" : path.endsWith(".wasm") ? "application/wasm"
            : path.endsWith(".woff2") ? "font/woff2" : path.endsWith(".svg") ? "image/svg+xml" : path.endsWith(".png") ? "image/png"
            : path.endsWith(".ogg") ? "audio/ogg" : path.endsWith(".json") ? "application/json" : path.endsWith(".txt") ? "text/plain; charset=utf-8" : "application/octet-stream";
    }

    /** This device's IPv4 addresses on local networks, as a JSON array (what the other player can type in). */
    static String addrs() {
        StringBuilder b = new StringBuilder("[");
        for (String a : addrList()) { if (b.length() > 1) b.append(','); b.append(q(a)); }
        return b.append(']').toString();
    }

    static java.util.List<String> addrList() {
        java.util.List<String> r = new java.util.ArrayList<String>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses()))
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) r.add(a.getHostAddress());
            }
        } catch (Exception ignored) {}
        return r;
    }

    private static final char[] B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".toCharArray();
    static String base64(byte[] d) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < d.length; i += 3) {
            int n = (d[i] & 0xff) << 16 | (i + 1 < d.length ? (d[i + 1] & 0xff) << 8 : 0) | (i + 2 < d.length ? d[i + 2] & 0xff : 0);
            b.append(B64[n >> 18 & 63]).append(B64[n >> 12 & 63]).append(i + 1 < d.length ? B64[n >> 6 & 63] : '=').append(i + 2 < d.length ? B64[n & 63] : '=');
        }
        return b.toString();
    }

    /** A JSON / JavaScript string literal that is safe to paste into script source: everything outside printable ASCII is escaped. */
    static String q(String s) {
        if (s == null) s = "";
        StringBuilder b = new StringBuilder(s.length() + 2).append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 0x20 || c > 0x7e || c == '<' || c == '>' || c == '&' || c == '\'') b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }
}
