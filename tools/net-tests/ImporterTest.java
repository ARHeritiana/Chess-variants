package app.chessonsurfaces;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/** The importer on the JVM: which addresses it takes, and that files and zip archives arrive whole, piece by piece. */
public class ImporterTest {
    static int bad;
    static void ok(String name, boolean v) { System.out.println((v ? "ok   " : "FAIL ") + name); if (!v) bad++; }

    static final LinkedBlockingQueue<String[]> EVENTS = new LinkedBlockingQueue<String[]>();

    /** Reads a file through the importer, asking for each next piece; returns the text, or "ERR:..." */
    static String read(Importer im, int id, byte[] data) throws Exception {
        im.read(id, new ByteArrayInputStream(data));
        StringBuilder all = new StringBuilder();
        for (;;) {
            String[] e = EVENTS.poll(10, TimeUnit.SECONDS);
            if (e == null) return "ERR: no answer";
            if ("data".equals(e[0])) { all.append(unquote(e[1].substring(e[1].indexOf("\"text\":") + 7, e[1].length() - 1))); im.next(id); }
            else return e[1].contains("\"status\":200") ? all.toString() : "ERR:" + e[1];
        }
    }

    /** The reverse of LanLink.q, for the few escapes it writes. */
    static String unquote(String s) {
        StringBuilder b = new StringBuilder();
        for (int i = 1; i < s.length() - 1; i++) {
            char c = s.charAt(i);
            if (c != '\\') { b.append(c); continue; }
            char n = s.charAt(++i);
            if (n == 'u') { b.append((char) Integer.parseInt(s.substring(i + 1, i + 5), 16)); i += 4; }
            else b.append(n);
        }
        return b.toString();
    }

    /** A file the disk refuses part of the way, as a full one does. */
    static final class Full extends java.io.OutputStream {
        int room;
        Full(int room) { this.room = room; }
        @Override public void write(int b) throws java.io.IOException { if (room-- <= 0) throw new java.io.IOException("full"); }
    }

    /** All the pieces that arrive, then how it ended. */
    static String[] drain(Importer im, int id, byte[] data) throws Exception {
        im.read(id, new ByteArrayInputStream(data));
        StringBuilder all = new StringBuilder();
        for (;;) {
            String[] e = EVENTS.poll(10, TimeUnit.SECONDS);
            if (e == null) return new String[] { all.toString(), "no answer" };
            if (!"data".equals(e[0])) return new String[] { all.toString(), e[1] };
            all.append(unquote(e[1].substring(e[1].indexOf("\"text\":") + 7, e[1].length() - 1)));
            im.next(id);
        }
    }

    /** Backups: written gzipped by BackupWriter, read back by the importer. */
    static void backups(Importer im) throws Exception {
        StringBuilder text = new StringBuilder();
        java.util.Random r = new java.util.Random(1);
        for (int i = 0; i < 9000; i++) text.append("{\"game\":\"Rabé ♞ 𝔸 ").append(r.nextLong()).append("\"}\n");
        String all = text.toString();
        ByteArrayOutputStream file = new ByteArrayOutputStream();
        BackupWriter w = new BackupWriter(file);
        boolean wrote = true;
        for (int at = 0, to; at < all.length(); at = to) {
            to = all.indexOf('\n', Math.min(at + 60000, all.length() - 1)) + 1;
            wrote &= w.add(all.substring(at, to));
        }
        ok("a backup is written", wrote && w.close());
        byte[] bytes = file.toByteArray();
        ok("and is gzip, smaller than its text", bytes.length > 2 && bytes[0] == 0x1f && bytes[1] == (byte) 0x8b && bytes.length < all.length());
        ok("it reads back as written", all.equals(read(im, 11, bytes)));
        String[] cut = drain(im, 12, java.util.Arrays.copyOf(bytes, bytes.length * 2 / 3));
        ok("a file cut short gives what it holds and says so", cut[0].length() > all.length() / 3 && all.startsWith(cut[0]) && cut[1].contains("\"error\""));
        ok("nothing can be added after the end", !w.add("x") && !w.close());
        BackupWriter full = new BackupWriter(new Full(100));
        boolean took = true;
        for (int i = 0; i < 50; i++) took &= full.add(all.substring(0, 20000));
        ok("a full disk is never called a whole file", !(took & full.close()));
    }

    public static void main(String[] args) throws Exception {
        ok("chess.com archives", Importer.allowed("https://api.chess.com/pub/player/erik/games/archives"));
        ok("chess.com month", Importer.allowed("https://api.chess.com/pub/player/erik/games/2026/12"));
        ok("lichess games", Importer.allowed("https://lichess.org/api/games/user/Thibault?max=100&perfType=bullet,blitz"));
        ok("other hosts refused", !Importer.allowed("https://example.com/pub/player/erik/games/archives")
            && !Importer.allowed("https://lichess.org.example.com/api/games/user/a"));
        ok("other paths refused", !Importer.allowed("https://lichess.org/api/account")
            && !Importer.allowed("https://api.chess.com/pub/player/erik/games/../../x")
            && !Importer.allowed("http://api.chess.com/pub/player/erik/games/archives")
            && !Importer.allowed("file:///data/x") && !Importer.allowed(null));

        Importer im = new Importer(new Importer.Out() {
            @Override public void on(String type, String json) { EVENTS.add(new String[] { type, json }); }
        }, "test");

        StringBuilder big = new StringBuilder();
        for (int i = 0; i < 6000; i++) big.append("[White \"Rabé ♞ ").append(i).append("\"]\n\n1. e4 e5 𝔸 *\n\n");
        ok("a large file arrives whole, accents and all", big.toString().equals(read(im, 1, big.toString().getBytes("UTF-8"))));

        ByteArrayOutputStream zipped = new ByteArrayOutputStream();
        ZipOutputStream z = new ZipOutputStream(zipped);
        z.putNextEntry(new ZipEntry("a.pgn")); z.write("1. e4 e5 *".getBytes("UTF-8"));
        z.putNextEntry(new ZipEntry("notes.txt")); z.write("skip me".getBytes("UTF-8"));
        z.putNextEntry(new ZipEntry("b.PGN")); z.write("1. d4 d5 *".getBytes("UTF-8"));
        z.close();
        ok("a zip gives its PGN files", "1. e4 e5 *\n\n1. d4 d5 *\n\n".equals(read(im, 2, zipped.toByteArray())));

        ByteArrayOutputStream empty = new ByteArrayOutputStream();
        ZipOutputStream z2 = new ZipOutputStream(empty);
        z2.putNextEntry(new ZipEntry("notes.txt")); z2.write('x'); z2.close();
        ok("a zip without PGN says so", read(im, 3, empty.toByteArray()).startsWith("ERR:"));

        im.get(4, "https://example.com/", "application/json");
        String[] e = EVENTS.poll(10, TimeUnit.SECONDS);
        ok("a refused address ends with an error", e != null && "end".equals(e[0]) && e[1].contains("not allowed"));
        backups(im);
        if (bad > 0) System.exit(1);
    }
}
