package app.chessonsurfaces;

import android.content.Context;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * The Kokoro voice (Settings > Voice): a one-time download of about 115 MB, kept in the app's private storage and
 * served to the page at https://appassets.androidplatform.net/www/kokoro/... (MainActivity.serve). The page itself
 * never reaches the internet. Files with a known SHA-256 (the ONNX runtime and the voices, both published on npm) are
 * checked; the model and its small config files come from the model's page on Hugging Face over https.
 * Events for the page (window.__voice): dl {done,total}, ready {bytes}, error {why}, deleted.
 */
final class VoiceStore {
    interface Out { void on(String type, String json); }

    private static final String HF = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/";
    private static final String NPM = "https://cdn.jsdelivr.net/npm/";
    /** local name, address, size (-1 unknown), SHA-256 (null unknown), size limit */
    private static final Object[][] FILES = {
        {"ort-wasm-simd-threaded.jsep.wasm", NPM + "@huggingface/transformers@3.8.1/dist/ort-wasm-simd-threaded.jsep.wasm", 21596019L,
            "c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39", 0L},
        {"m/config.json", HF + "config.json", -1L, null, 1L << 20},
        {"m/tokenizer_config.json", HF + "tokenizer_config.json", -1L, null, 1L << 20},
        {"m/tokenizer.json", HF + "tokenizer.json", -1L, null, 8L << 20},
        {"m/onnx/model_quantized.onnx", HF + "onnx/model_quantized.onnx", -1L, null, 200L << 20},
        {"voices/af_heart.bin", NPM + "kokoro-js@1.2.1/voices/af_heart.bin", 522240L, "d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b", 0L},
        {"voices/af_bella.bin", NPM + "kokoro-js@1.2.1/voices/af_bella.bin", 522240L, "f69d836209b78eb8c66e75e3cda491e26ea838a3674257e9d4e5703cbaf55c8b", 0L},
        {"voices/am_michael.bin", NPM + "kokoro-js@1.2.1/voices/am_michael.bin", 522240L, "1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1", 0L},
        {"voices/bf_emma.bin", NPM + "kokoro-js@1.2.1/voices/bf_emma.bin", 522240L, "669fe0647f9dd04fcab92f1439a40eeb4c8b4ab1f82e4996fe3d918ce4a63b73", 0L},
        {"voices/bm_george.bin", NPM + "kokoro-js@1.2.1/voices/bm_george.bin", 522240L, "c4b235a4c1f2cd3b939fed08b899ce9385638b763f7b73a59616c4fc9bd6c9bc", 0L},
    };
    /** what the settings show before the download (the model is about 92 MB) */
    static final long ABOUT = 115L << 20;

    private final Context ctx;
    private final Out out;
    private volatile boolean busy, cancel;

    VoiceStore(Context c, Out o) { ctx = c; out = o; }

    File dir() { return new File(ctx.getFilesDir(), "kokoro"); }
    private File ready() { return new File(dir(), "READY"); }

    String state() {
        boolean ok = ready().exists();
        return "{\"installed\":" + ok + ",\"busy\":" + busy + ",\"bytes\":" + (ok ? size(dir()) : 0) + ",\"about\":" + ABOUT + "}";
    }

    /** The downloaded file for a path under /www/kokoro/, or null. */
    File file(String rel) {
        if (rel == null || !rel.matches("[A-Za-z0-9_][A-Za-z0-9._/-]*") || rel.contains("..") || rel.contains("//")) return null;
        if (!ready().exists()) return null;
        File f = new File(dir(), rel);
        return f.isFile() ? f : null;
    }

    void download() {
        if (busy) return;
        busy = true; cancel = false;
        new Thread(new Runnable() { public void run() {
            File part = new File(ctx.getFilesDir(), "kokoro.part");
            try {
                del(part);
                long total = 0;
                for (Object[] f : FILES) total += (Long) f[2] > 0 ? (Long) f[2] : 0;
                long[] done = {0};
                long est = Math.max(total, ABOUT);
                for (Object[] f : FILES) {
                    if (cancel) throw new IOException("cancelled");
                    File to = new File(part, (String) f[0]);
                    to.getParentFile().mkdirs();
                    String sha = fetch((String) f[1], to, (Long) f[2], (Long) f[4], done, est);
                    if (f[3] != null && !((String) f[3]).equalsIgnoreCase(sha)) throw new IOException("a downloaded file is damaged (checksum mismatch)");
                }
                if (!new File(part, "READY").createNewFile()) throw new IOException("could not save the voice");
                del(dir());
                if (!part.renameTo(dir())) throw new IOException("could not save the voice");
                out.on("ready", "{\"bytes\":" + size(dir()) + "}");
            } catch (Exception e) {
                del(part);
                out.on("error", "{\"why\":" + LanLink.q(cancel ? "cancelled" : why(e)) + "}");
            } finally { busy = false; }
        }}, "voice-download").start();
    }

    void cancel() { cancel = true; }

    void delete() {
        if (busy) { cancel = true; return; }
        del(dir()); del(new File(ctx.getFilesDir(), "kokoro.part"));
        out.on("deleted", "{}");
    }

    private String fetch(String url, File to, long size, long cap, long[] done, long est) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true); // huggingface.co sends large files on to its storage host, https only
        c.setRequestProperty("User-Agent", "ChessVariants-voice");
        try {
            int rc = c.getResponseCode();
            if (rc != 200) throw new IOException("the server answered " + rc);
            if (!"https".equals(c.getURL().getProtocol())) throw new IOException("insecure redirect");
            long max = size > 0 ? size : cap;
            long len = c.getContentLength(); // (the long version needs Android 7)
            if (len > max) throw new IOException("a file is larger than expected");
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            InputStream in = c.getInputStream();
            OutputStream o = new FileOutputStream(to);
            long got = 0, t = 0;
            try {
                byte[] buf = new byte[65536]; int n;
                while ((n = in.read(buf)) > 0) {
                    if (cancel) throw new IOException("cancelled");
                    got += n; done[0] += n;
                    if (got > max) throw new IOException("a file is larger than expected");
                    o.write(buf, 0, n); md.update(buf, 0, n);
                    long now = System.currentTimeMillis();
                    if (now - t > 300) { t = now; out.on("dl", "{\"done\":" + done[0] + ",\"total\":" + Math.max(est, done[0]) + "}"); }
                }
            } finally { o.close(); in.close(); }
            if (size > 0 && got != size || len > 0 && got != len) throw new IOException("the download was cut off");
            StringBuilder h = new StringBuilder();
            for (byte b : md.digest()) h.append(String.format("%02x", b));
            return h.toString();
        } finally { c.disconnect(); }
    }

    private static long size(File f) {
        if (f.isFile()) return f.length();
        long s = 0; File[] l = f.listFiles();
        if (l != null) for (File x : l) s += size(x);
        return s;
    }

    private static void del(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) del(x);
        f.delete();
    }

    private static String why(Exception e) {
        if (e instanceof java.net.UnknownHostException) return "No internet connection.";
        if (e instanceof java.net.SocketTimeoutException) return "The connection timed out.";
        String m = e.getMessage();
        return m == null || m.length() == 0 ? e.getClass().getSimpleName() : m;
    }
}
