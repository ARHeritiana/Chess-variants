package app.chessonsurfaces;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Brings games in for the page (www/js/online.js): downloads from the public APIs of chess.com and Lichess, and reads a
 * PGN file (or a .zip of them) the user picked. Text is handed over in pieces, the next one only when the page has asked
 * for it, so a file of any size never piles up in memory. No Android classes, so tools/net-tests runs it on the JVM.
 */
final class Importer {
    interface Out { void on(String type, String json); }

    /** The only addresses the page can ask for: one player's games on either site. */
    private static final Pattern ALLOWED = Pattern.compile(
        "https://api\\.chess\\.com/pub/player/[a-z0-9_-]{1,40}/games/(archives|\\d{4}/\\d{2})"
        + "|https://lichess\\.org/api/games/user/[A-Za-z0-9_-]{1,40}(\\?[A-Za-z0-9=&,]{0,300})?");
    private static final int PIECE = 1 << 16;

    private final Out out;
    private final String agent;
    private final Map<Integer, Semaphore> running = new ConcurrentHashMap<Integer, Semaphore>();

    Importer(Out out, String agent) { this.out = out; this.agent = agent; }

    static boolean allowed(String url) { return url != null && ALLOWED.matcher(url).matches(); }

    void get(final int id, final String url, final String accept) {
        final Semaphore next = open(id);
        new Thread(new Runnable() { public void run() {
            if (!allowed(url)) { end(id, "\"error\":\"address not allowed\""); return; }
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(90000);
                c.setRequestProperty("User-Agent", agent);
                c.setRequestProperty("Accept", "application/x-ndjson".equals(accept) ? accept : "application/json");
                int status = c.getResponseCode();
                if (status == 200) {
                    InputStream in = c.getInputStream();
                    try { pump(id, new InputStreamReader(in, "UTF-8"), next); } finally { in.close(); }
                }
                end(id, "\"status\":" + status);
            } catch (Exception e) {
                end(id, "\"error\":" + LanLink.q("No connection. Check the internet and try again."));
            } finally {
                if (c != null) c.disconnect();
            }
        }}, "import-get").start();
    }

    /** A picked file: PGN text, or a zip archive with .pgn files in it. Closes the stream. */
    void read(final int id, final InputStream file) {
        final Semaphore next = open(id);
        new Thread(new Runnable() { public void run() {
            try {
                BufferedInputStream in = new BufferedInputStream(file);
                in.mark(4);
                boolean gzip = in.read() == 0x1f && in.read() == 0x8b; // a backup (BackupWriter), or a packed PGN
                in.reset();
                in.mark(4);
                boolean zip = in.read() == 'P' && in.read() == 'K' && in.read() == 3 && in.read() == 4;
                in.reset();
                if (zip) {
                    ZipInputStream z = new ZipInputStream(in);
                    boolean any = false;
                    for (ZipEntry e = z.getNextEntry(); e != null; e = z.getNextEntry()) {
                        if (e.isDirectory() || !e.getName().toLowerCase(java.util.Locale.ROOT).endsWith(".pgn")) continue;
                        any = true;
                        if (!pump(id, new InputStreamReader(z, "UTF-8"), next) || !send(id, "\n\n", next)) break;
                    }
                    end(id, any ? "\"status\":200" : "\"error\":\"There is no PGN file in that archive.\"");
                } else {
                    pump(id, new InputStreamReader(gzip ? new GZIPInputStream(in) : in, "UTF-8"), next);
                    end(id, "\"status\":200");
                }
            } catch (Exception e) {
                end(id, "\"error\":\"That file could not be read.\"");
            } finally {
                try { file.close(); } catch (IOException ignored) {}
            }
        }}, "import-file").start();
    }

    /** The picker was closed without a file. */
    void cancelled(int id) { out.on("end", "{\"id\":" + id + ",\"cancelled\":true}"); }
    void failed(int id, String why) { out.on("end", "{\"id\":" + id + ",\"error\":" + LanLink.q(why) + "}"); }

    /** The page has dealt with the last piece. */
    void next(int id) { Semaphore s = running.get(id); if (s != null) s.release(); }
    void stop(int id) { Semaphore s = running.remove(id); if (s != null) s.release(1000); }

    private Semaphore open(int id) {
        Semaphore s = new Semaphore(1);
        running.put(id, s);
        return s;
    }

    /** false when the page gave up. */
    private boolean pump(int id, Reader r, Semaphore next) throws Exception {
        char[] buf = new char[PIECE];
        int n = 0;
        for (;;) {
            int got;
            try { got = r.read(buf, n, buf.length - n); }
            catch (java.io.IOException e) { // a file cut short: what was read before the cut is still passed on
                if (n > 0) send(id, new String(buf, 0, n), next);
                throw e;
            }
            if (got > 0) n += got;
            /* a full piece, or all that has arrived so far (a slow stream is passed on as it comes) */
            if (got < 0 || n >= buf.length - 1 || (n > 0 && !r.ready())) {
                /* never cut a character made of two halves */
                int keep = n > 0 && got >= 0 && Character.isHighSurrogate(buf[n - 1]) ? 1 : 0;
                if (n - keep > 0 && !send(id, new String(buf, 0, n - keep), next)) return false;
                if (keep == 1) buf[0] = buf[n - 1];
                n = keep;
            }
            if (got < 0) return true;
        }
    }

    private boolean send(int id, String text, Semaphore next) throws InterruptedException {
        /* the page answers each piece; if it stops answering (closed, reloaded) the thread ends */
        if (!next.tryAcquire(120, TimeUnit.SECONDS) || running.get(id) != next) return false;
        out.on("data", "{\"id\":" + id + ",\"text\":" + LanLink.q(text) + "}");
        return true;
    }

    private void end(int id, String rest) {
        if (running.remove(id) != null) out.on("end", "{\"id\":" + id + "," + rest + "}");
    }
}
