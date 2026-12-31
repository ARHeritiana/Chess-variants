package app.chessonsurfaces;

import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.util.zip.GZIPOutputStream;

/**
 * Writes a backup file (www/js/backup.js): the text the page hands over, part by part, gzipped as UTF-8. A part that
 * cannot be written is remembered, so that close() never calls a damaged file whole. No Android classes, so
 * tools/net-tests runs it on the JVM.
 */
final class BackupWriter {
    private Writer out;
    private boolean failed;

    BackupWriter(OutputStream file) throws IOException {
        if (file == null) throw new IOException("no file");
        try { out = new OutputStreamWriter(new GZIPOutputStream(file), "UTF-8"); }
        catch (IOException e) {
            try { file.close(); } catch (IOException ignored) {}
            throw e;
        }
    }

    synchronized boolean add(String text) {
        if (out == null || failed || text == null) return false;
        try { out.write(text); return true; }
        catch (IOException e) { failed = true; return false; }
    }

    /** true when every part and the end of the file were written. */
    synchronized boolean close() {
        if (out == null) return false;
        try { out.close(); }
        catch (IOException e) { failed = true; }
        out = null;
        return !failed;
    }
}
