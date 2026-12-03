package app.chessonsurfaces;

import java.io.BufferedOutputStream;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.security.MessageDigest;
import java.util.zip.InflaterInputStream;

/**
 * Rebuilds a new APK from the installed one plus a small delta file, so an update downloads only what changed
 * (tools/apkdelta.py makes the deltas when a release is published).
 *
 * Format: "CVD1", then a zlib stream of operations, big-endian:
 *   1, offset:u32, length:u32  copy bytes from the old APK;
 *   2, length:u32, bytes        insert new bytes;
 *   0                           end.
 * The result is checked against the SHA-256 published for the new APK before it is installed.
 */
final class ApkDelta {
    private ApkDelta() {}

    interface Progress { void at(long done); }

    static void apply(File old, InputStream delta, File out, long maxOut, Progress pr) throws IOException {
        byte[] magic = new byte[4];
        readFully(delta, magic);
        if (magic[0] != 'C' || magic[1] != 'V' || magic[2] != 'D' || magic[3] != '1') throw new IOException("not an update delta");
        DataInputStream ops = new DataInputStream(new InflaterInputStream(delta));
        RandomAccessFile src = new RandomAccessFile(old, "r");
        OutputStream o = new BufferedOutputStream(new FileOutputStream(out), 65536);
        try {
            long oldLen = src.length(), written = 0, lastReport = 0;
            byte[] buf = new byte[65536];
            while (true) {
                int op = ops.read();
                if (op == 0) break;
                if (op == 1) {
                    long off = ops.readInt() & 0xffffffffL, len = ops.readInt() & 0xffffffffL;
                    if (off + len > oldLen) throw new IOException("delta does not match the installed app");
                    if (written + len > maxOut) throw new IOException("delta too large");
                    src.seek(off);
                    while (len > 0) { int n = (int) Math.min(buf.length, len); src.readFully(buf, 0, n); o.write(buf, 0, n); len -= n; written += n; }
                } else if (op == 2) {
                    long len = ops.readInt() & 0xffffffffL;
                    if (written + len > maxOut) throw new IOException("delta too large");
                    while (len > 0) { int n = (int) Math.min(buf.length, len); ops.readFully(buf, 0, n); o.write(buf, 0, n); len -= n; written += n; }
                } else throw new IOException("damaged delta");
                if (pr != null && written - lastReport > 262144) { pr.at(written); lastReport = written; }
            }
        } finally {
            src.close();
            o.close();
        }
    }

    static String sha256(File f) throws IOException {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            InputStream in = new FileInputStream(f);
            try { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) md.update(b, 0, n); } finally { in.close(); }
            return hex(md.digest());
        } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e.toString()); }
    }

    static String hex(byte[] d) {
        StringBuilder b = new StringBuilder(d.length * 2);
        for (byte x : d) b.append(Character.forDigit((x >> 4) & 15, 16)).append(Character.forDigit(x & 15, 16));
        return b.toString();
    }

    private static void readFully(InputStream in, byte[] b) throws IOException {
        int o = 0;
        while (o < b.length) { int n = in.read(b, o, b.length - o); if (n < 0) throw new IOException("truncated delta"); o += n; }
    }
}
