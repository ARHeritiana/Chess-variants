package app.chessonsurfaces;

import android.content.Context;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;

import org.json.JSONArray;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Listens for a spoken move (www/js/listen.js) with Vosk (alphacephei.com/vosk, Apache-2.0), which runs on the phone:
 * no sound leaves it. The page passes the phrases to expect, so the recogniser only chooses between the legal moves.
 *
 * Vosk's native library, JNA's bridge to it and the small English model are not in the APK. They are downloaded once,
 * after the page has asked, from the files assets/listen/pack.json names (Maven Central and the projects' own GitHub
 * repositories, at fixed versions), each checked for size and SHA-256, and kept in files/listen/VERSION. A new version of
 * the list removes the old folder. Only the Java classes of the two libraries are in the APK (app/listen-libs).
 *
 * Events for the page (window.__listen): state {st: none|downloading|unpacking|ready|failed|unsupported, done, total,
 * size, download, disk, why}, listening {id}, result {id, texts}, error {id, why}.
 */
final class VoiceInput {
    interface Out { void on(String type, String json); }

    private static final int RATE = 16000;
    private static final long LISTEN_MS = 9000, IDLE_MS = 120000;

    private final Context ctx;
    private final Out out;
    private final Handler h; // state, download control, listening and the model: everything below runs on this thread
    private final HandlerThread thread;
    private String st = "none", why = "";
    private long done, total;
    private volatile boolean cancel;
    private volatile int wanted; // the id of the listen that should go on; 0: none
    private Model model;

    VoiceInput(Context c, Out o) {
        ctx = c.getApplicationContext();
        out = o;
        thread = new HandlerThread("voice-input");
        thread.start();
        h = new Handler(thread.getLooper());
        h.post(new Runnable() { public void run() { check(); } });
    }

    /* ───────── what there is to download ───────── */

    private JSONObject pack() throws Exception {
        InputStream in = ctx.getAssets().open("listen/pack.json");
        try {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
            return new JSONObject(b.toString("UTF-8"));
        } finally { in.close(); }
    }

    /** the processor type the libraries are wanted for, or null */
    private static String abi() {
        for (String a : Build.SUPPORTED_ABIS)
            if (a.equals("arm64-v8a") || a.equals("armeabi-v7a") || a.equals("x86_64") || a.equals("x86")) return a;
        return null;
    }

    /** the entries of the list that this phone needs */
    private List<JSONObject> needed() throws Exception {
        JSONArray all = pack().getJSONArray("files");
        String abi = abi();
        List<JSONObject> r = new ArrayList<JSONObject>();
        for (int i = 0; i < all.length(); i++) {
            JSONObject f = all.getJSONObject(i);
            if (!f.has("abi") || f.getString("abi").equals(abi)) r.add(f);
        }
        return r;
    }

    private static long installedSize(JSONObject f) throws Exception {
        return f.has("out") ? f.getJSONObject("out").getLong(abi()) : f.getLong("size");
    }

    private File root() { return new File(ctx.getFilesDir(), "listen"); }
    private File dir() throws Exception { return new File(root(), pack().getString("version")); }
    private File tmp() throws Exception { return new File(root(), pack().getString("version") + ".tmp"); }

    private boolean complete() {
        try {
            File d = dir();
            for (JSONObject f : needed()) {
                File x = new File(d, f.getString("to"));
                if (!x.isFile() || x.length() != installedSize(f)) return false;
            }
            return new File(d, "ok").isFile();
        } catch (Exception e) { return false; }
    }

    /* ───────── state and download ───────── */

    private boolean busy() { return "downloading".equals(st) || "unpacking".equals(st); }

    private void check() {
        if (busy()) return;
        if (abi() == null) { st = "unsupported"; why = "Voice moves are not available for this device's processor."; }
        else if (complete()) st = "ready";
        else if (!"failed".equals(st)) st = "none";
        send();
    }

    private void send() {
        try {
            JSONObject j = new JSONObject();
            long download = 0, disk = 0;
            if (abi() != null) for (JSONObject f : needed()) { download += f.getLong("size"); disk += installedSize(f); }
            j.put("st", st).put("why", why).put("done", done).put("total", total)
             .put("size", treeSize(root())).put("download", download).put("disk", disk);
            out.on("state", j.toString());
        } catch (Exception ignored) { }
    }

    void state() { h.post(new Runnable() { public void run() { check(); } }); }

    void download() {
        h.post(new Runnable() { public void run() {
            if (!"none".equals(st) && !"failed".equals(st)) { send(); return; }
            cancel = false; st = "downloading"; why = ""; done = 0; total = 0; send();
            new Thread(new Runnable() { public void run() { fetch(); } }, "voice-input-download").start();
        }});
    }

    void cancelDownload() { cancel = true; }

    void delete() {
        h.post(new Runnable() { public void run() {
            if (busy()) return;
            wanted = 0;
            closeModel();
            delTree(root());
            st = "none"; why = "";
            check();
        }});
    }

    private void progress(final String s, final long n) {
        h.post(new Runnable() { public void run() { st = s; done = n; send(); } });
    }

    private void finish(final String s, final String w) {
        h.post(new Runnable() { public void run() { st = s; why = w; send(); } });
    }

    /* Files already fetched and checked stay in the .tmp folder, so a download that was cut off goes on from there. */
    private void fetch() {
        try {
            List<JSONObject> files = needed();
            long all = 0, disk = 0;
            for (JSONObject f : files) { all += f.getLong("size"); disk += installedSize(f); }
            final long sum = all;
            h.post(new Runnable() { public void run() { total = sum; } });
            File t = tmp();
            File[] others = root().listFiles();
            if (others != null) for (File o : others) if (!o.equals(t) && !o.equals(dir())) delTree(o); // an older version
            t.mkdirs();
            if (t.getUsableSpace() < disk + (60L << 20)) throw new IOException("Not enough free space on this device for voice moves.");
            long got = 0;
            for (JSONObject f : files) {
                File to = new File(t, f.getString("to"));
                if (!to.isFile() || to.length() != installedSize(f)) {
                    to.getParentFile().mkdirs();
                    File part = new File(t, "download.part");
                    get(f, part, got);
                    if (f.has("unzip")) {
                        progress("unpacking", got + f.getLong("size"));
                        File un = new File(t, "unzip.part");
                        extract(part, f.getString("unzip").replace("{abi}", abi()), un, installedSize(f));
                        part.delete();
                        part = un;
                    }
                    if (part.length() != installedSize(f) || !part.renameTo(to)) throw new IOException("Could not store the download.");
                    if (to.getName().endsWith(".so")) to.setReadOnly();
                }
                got += f.getLong("size");
                progress("downloading", got);
            }
            new FileOutputStream(new File(t, "ok")).close();
            File d = dir();
            delTree(d);
            if (!t.renameTo(d)) throw new IOException("Could not store the download.");
            finish("ready", "");
        } catch (InterruptedException e) {
            finish("none", "");
        } catch (Exception e) {
            finish("failed", e instanceof java.net.UnknownHostException ? "No internet connection."
                    : e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage());
        }
    }

    /** one file of the list, checked for size and SHA-256 */
    private void get(JSONObject f, File to, long before) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(f.getString("url")).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setRequestProperty("User-Agent", "ChessVariants-voice-input");
        c.setRequestProperty("Accept-Encoding", "identity");
        try {
            int rc = c.getResponseCode();
            if (rc != 200) throw new IOException("The download server answered " + rc + ". Try again later.");
            if (!"https".equals(c.getURL().getProtocol())) throw new IOException("insecure redirect");
            long want = f.getLong("size"), n = 0, last = 0;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            InputStream in = c.getInputStream();
            OutputStream o = new FileOutputStream(to);
            try {
                byte[] buf = new byte[65536];
                for (int k; (k = in.read(buf)) > 0; ) {
                    if (cancel) throw new InterruptedException();
                    n += k;
                    if (n > want) throw new IOException("A downloaded file is larger than expected.");
                    md.update(buf, 0, k);
                    o.write(buf, 0, k);
                    long now = System.currentTimeMillis();
                    if (now - last > 300) { last = now; progress("downloading", before + n); }
                }
            } finally { o.close(); in.close(); }
            StringBuilder hex = new StringBuilder();
            for (byte x : md.digest()) hex.append(String.format("%02x", x & 0xff));
            if (n != want) throw new IOException("The download was cut off. Try again to go on from where it stopped.");
            if (!hex.toString().equalsIgnoreCase(f.getString("sha256"))) throw new IOException("A downloaded file does not match what was expected.");
        } finally { c.disconnect(); }
    }

    private static void extract(File zip, String name, File to, long size) throws Exception {
        ZipInputStream z = new ZipInputStream(new FileInputStream(zip));
        try {
            for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
                if (!name.equals(e.getName())) continue;
                OutputStream o = new FileOutputStream(to);
                try {
                    byte[] buf = new byte[65536];
                    long n = 0;
                    for (int k; (k = z.read(buf)) > 0; ) {
                        n += k;
                        if (n > size) throw new IOException("A downloaded file is larger than expected.");
                        o.write(buf, 0, k);
                    }
                } finally { o.close(); }
                return;
            }
        } finally { z.close(); }
        throw new IOException("A downloaded file is missing what was expected.");
    }

    private static long treeSize(File f) {
        if (f.isFile()) return f.length();
        long n = 0;
        File[] l = f.listFiles();
        if (l != null) for (File x : l) n += treeSize(x);
        return n;
    }

    private static void delTree(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) delTree(x);
        f.delete();
    }

    /* ───────── listening ───────── */

    private final Runnable idle = new Runnable() { public void run() { closeModel(); } };

    private void closeModel() {
        if (model != null) { model.close(); model = null; }
    }

    /** JNA looks for its own bridge and for Vosk in these folders; set before either class is first used */
    private void loadModel() throws Exception {
        if (model != null) return;
        String lib = new File(dir(), "lib").getAbsolutePath();
        System.setProperty("jna.boot.library.path", lib);
        System.setProperty("jna.library.path", lib);
        model = new Model(new File(dir(), "model").getAbsolutePath());
    }

    /** Listens once, until the speaker pauses or the time is up. The microphone permission is already granted. */
    void listen(final int id, final String grammar) {
        wanted = id;
        h.post(new Runnable() { public void run() { hear(id, grammar); } });
    }

    void stop() { wanted = 0; }

    private void event(String type, int id, String key, Object value) {
        try {
            JSONObject j = new JSONObject().put("id", id);
            if (key != null) j.put(key, value);
            out.on(type, j.toString());
        } catch (Exception ignored) { }
    }

    private void hear(int id, String grammar) {
        if (wanted != id) return;
        h.removeCallbacks(idle);
        AudioRecord mic = null;
        Recognizer rec = null;
        try {
            if (!complete()) throw new IOException("not downloaded");
            loadModel();
            rec = new Recognizer(model, RATE, grammar);
            rec.setMaxAlternatives(5);
            int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            try {
                mic = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO,
                        AudioFormat.ENCODING_PCM_16BIT, Math.max(min, RATE));
                if (mic.getState() != AudioRecord.STATE_INITIALIZED) throw new IOException("mic");
                mic.startRecording();
                if (mic.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) throw new IOException("mic");
            } catch (RuntimeException e) { throw new IOException("mic"); }
            event("listening", id, null, null);
            byte[] buf = new byte[RATE / 5]; // a tenth of a second
            long until = System.currentTimeMillis() + LISTEN_MS;
            JSONArray texts = null;
            while (texts == null && wanted == id && System.currentTimeMillis() < until) {
                int n = mic.read(buf, 0, buf.length);
                if (n < 0) throw new IOException("mic");
                if (rec.acceptWaveForm(buf, n)) texts = texts(rec.getResult()); // null when it was only silence or noise
            }
            if (wanted != id) return;
            if (texts == null) texts = texts(rec.getFinalResult());
            event("result", id, "texts", texts == null ? new JSONArray() : texts);
        } catch (Throwable e) { // also an UnsatisfiedLinkError from the native libraries
            String m = e.getMessage();
            event("error", id, "why", "mic".equals(m) ? "mic" : m == null || m.length() == 0 ? e.getClass().getSimpleName() : m);
        } finally {
            if (mic != null) { try { mic.stop(); } catch (Exception ignored) { } mic.release(); }
            if (rec != null) rec.close();
            h.postDelayed(idle, IDLE_MS);
        }
    }

    /** what the recogniser heard, best first; null when it heard no phrase */
    private static JSONArray texts(String result) throws Exception {
        JSONObject j = new JSONObject(result);
        JSONArray alt = j.optJSONArray("alternatives"), r = new JSONArray();
        if (alt == null) r.put(j.optString("text"));
        else for (int i = 0; i < alt.length(); i++) r.put(alt.getJSONObject(i).optString("text"));
        for (int i = 0; i < r.length(); i++) if (r.getString(i).replace("[unk]", "").trim().length() > 0) return r;
        return null;
    }

    void destroy() {
        wanted = 0;
        cancel = true;
        h.post(new Runnable() { public void run() { closeModel(); thread.quit(); } });
    }
}
