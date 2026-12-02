package app.chessonsurfaces;

import java.io.BufferedWriter;
import java.io.IOException;
import java.io.InputStreamReader;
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
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * One TCP link between two copies of the app on the same network (Wi-Fi or a phone hotspot).
 * The host listens, the guest connects; both then exchange newline-delimited JSON messages that the game (lan.js) reads.
 * Plain java.net only, so it can be tested on a desktop JVM. Events go to {@link Listener}:
 * listening {"port":p,"addrs":[...]}, connected {}, disconnected {}, error {"why":...}, msg (the raw line).
 */
final class LanLink {
    interface Listener { void onEvent(String type, String data); }

    static final int PORT = 47323;
    private static final String PING = "{\"t\":\"_p\"}";
    private static final int MAX_LINE = 256 * 1024;
    private static final Charset UTF8 = Charset.forName("UTF-8");

    private final Listener out;
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private final ScheduledExecutorService pinger = Executors.newSingleThreadScheduledExecutor();
    private ServerSocket server;
    private Socket sock;
    private Writer w;
    private int session; // bumped by host/join/leave: an accept or connect from an older call is dropped
    private int conn;    // bumped by every new connection and by leave: events from older sockets are dropped

    LanLink(Listener l) {
        out = l;
        pinger.scheduleWithFixedDelay(new Runnable() { public void run() { send(PING); } }, 4, 4, TimeUnit.SECONDS);
    }

    /** Listens on {@link #PORT} (or any free port) and accepts guests; a new guest replaces the previous connection. */
    synchronized void host() {
        leave();
        final int g = session;
        final ServerSocket ss;
        try {
            ss = open();
        } catch (IOException e) {
            out.onEvent("error", "{\"why\":" + q("Could not listen on this device: " + e.getMessage()) + "}");
            return;
        }
        server = ss;
        out.onEvent("listening", "{\"port\":" + ss.getLocalPort() + ",\"addrs\":" + addrs() + "}");
        new Thread(new Runnable() { public void run() {
            while (true) {
                Socket c;
                try { c = ss.accept(); } catch (IOException e) { return; } // server closed
                synchronized (LanLink.this) {
                    if (g != session) { closeQuietly(c); return; }
                    attach(c);
                }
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

    /** Connects to a host; reports connected or error. */
    synchronized void join(final String host, final int port) {
        leave();
        final int g = session;
        new Thread(new Runnable() { public void run() {
            Socket c = new Socket();
            try {
                c.connect(new InetSocketAddress(host, port > 0 ? port : PORT), 8000);
            } catch (Exception e) {
                closeQuietly(c);
                synchronized (LanLink.this) {
                    if (g == session) out.onEvent("error", "{\"why\":" + q("Could not reach " + host + ": " + e.getMessage()) + "}");
                }
                return;
            }
            synchronized (LanLink.this) {
                if (g != session) { closeQuietly(c); return; }
                attach(c);
            }
        }}, "lan-join").start();
    }

    private void attach(final Socket c) {
        final Socket old = sock;
        if (old != null) writer.execute(new Runnable() { public void run() { closeQuietly(old); } });
        try {
            c.setTcpNoDelay(true);
            c.setKeepAlive(true);
            c.setSoTimeout(15000); // the other side pings every 4 s: silence means the link is gone
            w = new BufferedWriter(new OutputStreamWriter(c.getOutputStream(), UTF8));
        } catch (IOException e) {
            closeQuietly(c);
            sock = null; w = null;
            return;
        }
        sock = c;
        final int g = ++conn;
        out.onEvent("connected", "{}");
        new Thread(new Runnable() { public void run() { read(c, g); }}, "lan-read").start();
    }

    private void read(Socket c, int g) {
        try {
            Reader r = new InputStreamReader(c.getInputStream(), UTF8);
            StringBuilder b = new StringBuilder();
            char[] buf = new char[4096];
            int n;
            while ((n = r.read(buf)) >= 0) {
                for (int i = 0; i < n; i++) {
                    char ch = buf[i];
                    if (ch == '\n') {
                        String line = b.toString().trim();
                        b.setLength(0);
                        if (line.length() == 0 || PING.equals(line)) continue;
                        synchronized (this) { if (g != conn) return; out.onEvent("msg", line); }
                    } else if (b.length() < MAX_LINE) b.append(ch);
                    else throw new IOException("message too long");
                }
            }
        } catch (IOException ignored) {
        } finally {
            closeQuietly(c);
            synchronized (this) {
                if (g == conn && sock == c) { sock = null; w = null; out.onEvent("disconnected", "{}"); }
            }
        }
    }

    /** Queues one message (a line of JSON without newlines). Dropped when not connected. */
    void send(final String line) {
        final Writer ww; final Socket s;
        synchronized (this) { ww = w; s = sock; } // the connection current now: a leave() right after still sends this first
        if (ww == null) return;
        writer.execute(new Runnable() { public void run() {
            try { ww.write(line.replace('\n', ' ')); ww.write('\n'); ww.flush(); }
            catch (IOException e) { closeQuietly(s); } // the reader notices and reports "disconnected"
        }});
    }

    /** Stops hosting and closes the connection, after the messages already queued have been sent. */
    synchronized void leave() {
        session++;
        conn++;
        if (server != null) { try { server.close(); } catch (IOException ignored) {} server = null; }
        final Socket s = sock;
        sock = null; w = null;
        if (s != null) writer.execute(new Runnable() { public void run() {
            try { s.shutdownOutput(); } catch (IOException ignored) {}
            closeQuietly(s);
        }});
    }

    void shutdown() {
        leave();
        pinger.shutdownNow();
        writer.shutdown();
    }

    private static void closeQuietly(Socket s) { if (s != null) try { s.close(); } catch (IOException ignored) {} }

    /** This device's IPv4 addresses on local networks, as a JSON array (what the other player can type in). */
    static String addrs() {
        StringBuilder b = new StringBuilder("[");
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    if (b.length() > 1) b.append(',');
                    b.append(q(a.getHostAddress()));
                }
            }
        } catch (Exception ignored) {}
        return b.append(']').toString();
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
