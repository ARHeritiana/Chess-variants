package app.chessonsurfaces;

import android.app.ActivityManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Message;
import android.os.Messenger;
import android.os.RemoteException;

import org.json.JSONObject;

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
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * The live Kokoro voice (Settings > Voice > Kokoro > Live voice, a test): Kokoro-82M speaks any sentence, so the review
 * can read its full comments in the Kokoro voice. The recorded clips stay the fallback (www/js/voice.js).
 *
 * The voice pack (about 80 MB: the model, five voices, two lexicons and ONNX Runtime for arm64 phones) is downloaded once
 * from this repository's release kokoro-live-1 (tools/voice/live-pack.py, .github/workflows/voice-pack.yml), checked
 * file by file against assets/live/pack.json, and kept in files/live. Speech is made in LiveService, in a process of its
 * own, sentence by sentence; sentences are kept for a while, so one asked for ahead of time (prepare) plays at once.
 *
 * Events for the page (window.__voice): live {st: none|downloading|unpacking|ready|failed|unsupported, done, total, why},
 * liveStart {id}, liveEnd {id, ok}.
 */
final class LiveVoice {
    interface Out { void on(String type, String json); }

    static final String PACK = "kokoro-live-1";
    private static final String URL_PACK = "https://github.com/" + Updater.REPO + "/releases/download/" + PACK + "/" + PACK + ".zip";
    private static final long MAX_ZIP = 130L << 20;
    private static final int RATE = 24000;

    private final Context ctx;
    private final Out out;
    private final Handler h;               // everything below runs on this thread
    private String st = "none", why = "";
    private long done, total;
    private volatile boolean cancel;
    private Messenger svc;
    private boolean binding, ready, loading;
    private String loadedVoice;
    private int crashes;
    private final Messenger replies;

    /** a sentence to make: key, words, voice, speed; play: wanted for what is being said now */
    private static final class Job { String key, text, voice; float speed; boolean now; int id; }
    private final ArrayDeque<Job> hi = new ArrayDeque<Job>(), lo = new ArrayDeque<Job>();
    private Job cur;
    private int nextId = 1;
    private final Map<String, short[]> cache = new LinkedHashMap<String, short[]>(64, .75f, true);
    private long cacheSamples;
    private static final long CACHE_MAX = 12L * 1024 * 1024; // samples (24 MB)

    /** what is being said */
    private Play play;
    private static final class Play {
        int id; List<String> keys = new ArrayList<String>(); float vol; volatile boolean stop; boolean failed;
        Thread t;
    }

    LiveVoice(Context c, Out o) {
        ctx = c.getApplicationContext(); out = o;
        HandlerThread t = new HandlerThread("live-voice-client");
        t.start();
        h = new Handler(t.getLooper());
        replies = new Messenger(new Handler(t.getLooper()) { @Override public void handleMessage(Message m) { reply(m); } });
        h.post(new Runnable() { public void run() { check(); } });
    }

    private File dir() { return new File(ctx.getFilesDir(), "live"); }

    /* ───────── state ───────── */

    private void check() {
        String u = unsupported();
        if (u != null) { st = "unsupported"; why = u; }
        else if (complete(dir())) st = "ready";
        else st = "none";
        send();
    }

    /** why this phone or this build cannot have the live voice, or null */
    private String unsupported() {
        if (Build.VERSION.SDK_INT < 24) return "The live voice needs Android 7 or newer.";
        boolean arm64 = false;
        for (String a : Build.SUPPORTED_ABIS) if ("arm64-v8a".equals(a)) arm64 = true;
        if (!arm64) return "The live voice needs a 64-bit phone.";
        try {
            ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            if (mi.totalMem < 3000L * 1024 * 1024) return "The live voice needs a phone with at least 3 GB of memory.";
        } catch (Exception ignored) { }
        try { ctx.getAssets().open("live/engine.dex").close(); } catch (IOException e) { return "This build of the app has no live voice."; }
        return null;
    }

    private void send() {
        try {
            JSONObject j = new JSONObject();
            j.put("st", st); j.put("why", why); j.put("done", done); j.put("total", total);
            j.put("size", dirSize(dir()));
            out.on("live", j.toString());
        } catch (Exception ignored) { }
    }

    void state() { h.post(new Runnable() { public void run() { send(); } }); }

    /* ───────── the pack ───────── */

    private JSONObject expected() throws Exception {
        InputStream in = ctx.getAssets().open("live/pack.json");
        try {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            return new JSONObject(b.toString("UTF-8")).getJSONObject("files");
        } finally { in.close(); }
    }

    /** every file of the pack is there with its size (the hashes were checked when it was unpacked) */
    private boolean complete(File d) {
        try {
            JSONObject f = expected();
            for (Iterator<String> it = f.keys(); it.hasNext(); ) {
                String k = it.next();
                File x = new File(d, k);
                if (!x.isFile() || x.length() != f.getJSONObject(k).getLong("size")) return false;
            }
            return new File(d, "ok").isFile();
        } catch (Exception e) { return false; }
    }

    void download() {
        h.post(new Runnable() { public void run() {
            if (!"none".equals(st) && !"failed".equals(st)) return;
            cancel = false; st = "downloading"; why = ""; done = 0; total = 0; send();
            new Thread(new Runnable() { public void run() { fetchPack(); } }, "live-pack").start();
        }});
    }

    void cancelDownload() { cancel = true; }

    void delete() {
        h.post(new Runnable() { public void run() {
            stopNow(); unbind();
            delTree(dir()); delTree(new File(ctx.getCacheDir(), PACK + ".zip"));
            check();
        }});
    }

    private void fetchPack() {
        File zip = new File(ctx.getCacheDir(), PACK + ".zip"), tmp = new File(ctx.getFilesDir(), "live.tmp");
        try {
            if (ctx.getFilesDir().getUsableSpace() < 300L << 20) throw new IOException("Not enough free space: the voice needs about 300 MB while it is set up.");
            long have = zip.isFile() ? zip.length() : 0;
            HttpURLConnection c = (HttpURLConnection) new URL(URL_PACK).openConnection();
            c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setInstanceFollowRedirects(true);
            c.setRequestProperty("User-Agent", "ChessVariants-voice");
            if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
            int rc = c.getResponseCode();
            if (rc == 404) throw new IOException("The voice pack is not published yet.");
            if (rc != 200 && rc != 206) throw new IOException("The server answered " + rc + ".");
            if (!"https".equals(c.getURL().getProtocol())) throw new IOException("insecure redirect");
            if (rc == 200) have = 0;
            long len = c.getContentLength();
            total = len < 0 ? 0 : have + len;
            if (total > MAX_ZIP) throw new IOException("The voice pack is larger than expected.");
            InputStream in = c.getInputStream();
            OutputStream o = new FileOutputStream(zip, have > 0);
            try {
                byte[] buf = new byte[65536]; int n; long t = 0; done = have;
                while ((n = in.read(buf)) > 0) {
                    if (cancel) throw new InterruptedException();
                    o.write(buf, 0, n); done += n;
                    if (done > MAX_ZIP) throw new IOException("The voice pack is larger than expected.");
                    long now = System.currentTimeMillis();
                    if (now - t > 300) { t = now; post("downloading"); }
                }
            } finally { o.close(); c.disconnect(); }
            if (total > 0 && done != total) throw new IOException("The download was cut off. Try again to go on from where it stopped.");
            post("unpacking");
            unpack(zip, tmp);
            delTree(dir());
            if (!tmp.renameTo(dir())) throw new IOException("Could not store the voice.");
            zip.delete();
            h.post(new Runnable() { public void run() { st = "ready"; why = ""; send(); } });
        } catch (InterruptedException e) {
            delTree(tmp);
            h.post(new Runnable() { public void run() { st = "none"; send(); } });
        } catch (final Exception e) {
            delTree(tmp);
            if (e instanceof SecurityException || String.valueOf(e.getMessage()).startsWith("damaged")) zip.delete();
            h.post(new Runnable() { public void run() {
                st = "failed";
                why = e instanceof java.net.UnknownHostException ? "No internet connection." : e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                send();
            }});
        }
    }

    private void post(final String s) { h.post(new Runnable() { public void run() { st = s; send(); } }); }

    /** only the files pack.json names, each checked for size and SHA-256 */
    private void unpack(File zip, File to) throws Exception {
        delTree(to); to.mkdirs();
        JSONObject want = expected();
        int got = 0;
        ZipInputStream z = new ZipInputStream(new FileInputStream(zip));
        try {
            byte[] buf = new byte[65536];
            for (ZipEntry e; (e = z.getNextEntry()) != null; ) {
                String n = e.getName();
                if (e.isDirectory() || !want.has(n)) continue;
                if (n.contains("..") || n.startsWith("/")) throw new SecurityException("damaged: bad name");
                JSONObject w = want.getJSONObject(n);
                File f = new File(to, n);
                f.getParentFile().mkdirs();
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                long size = 0;
                OutputStream o = new FileOutputStream(f);
                try {
                    for (int k; (k = z.read(buf)) > 0; ) {
                        if (cancel) throw new InterruptedException();
                        size += k;
                        if (size > w.getLong("size")) throw new SecurityException("damaged: " + n + " is too large");
                        md.update(buf, 0, k); o.write(buf, 0, k);
                    }
                } finally { o.close(); }
                if (size != w.getLong("size") || !hex(md.digest()).equalsIgnoreCase(w.getString("sha256"))) throw new SecurityException("damaged: " + n + " does not match");
                got++;
            }
        } finally { z.close(); }
        if (got != want.length()) throw new SecurityException("damaged: files are missing from the voice pack");
        new FileOutputStream(new File(to, "ok")).close();
    }

    private static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x & 0xff)); return s.toString(); }

    private static long dirSize(File f) { if (f.isFile()) return f.length(); long n = 0; File[] l = f.listFiles(); if (l != null) for (File x : l) n += dirSize(x); return n; }

    private static void delTree(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) delTree(x); f.delete(); }

    /* ───────── the engine process ───────── */

    private final ServiceConnection conn = new ServiceConnection() {
        @Override public void onServiceConnected(ComponentName n, final IBinder b) {
            h.post(new Runnable() { public void run() { binding = false; svc = new Messenger(b); ready = false; loadedVoice = null; pump(); } });
        }
        @Override public void onServiceDisconnected(ComponentName n) {
            h.post(new Runnable() { public void run() { lost("The live voice stopped."); } });
        }
    };

    /** the engine process ended (crashed, or the phone ran out of memory): what was waiting is said with the clips */
    private void lost(String w) {
        svc = null; ready = false; loading = false; binding = false; loadedVoice = null;
        crashes++;
        if (cur != null) { cur = null; }
        failNow();
        try { ctx.unbindService(conn); } catch (Exception ignored) { }
        if (crashes >= 2) { st = "failed"; why = "The live voice stopped twice on this device, so the recorded voice is used until the app restarts."; send(); }
    }

    private void unbind() {
        if (svc != null || binding) { try { ctx.unbindService(conn); } catch (Exception ignored) { } }
        svc = null; ready = false; binding = false; loading = false; loadedVoice = null; cur = null;
    }

    private boolean usable() { return "ready".equals(st); }

    /** send the next sentence to the engine process, starting it first if needed */
    private void pump() {
        if (!usable()) return;
        if (svc == null) {
            if (!binding && (!hi.isEmpty() || !lo.isEmpty())) {
                binding = true;
                if (!ctx.bindService(new Intent(ctx, LiveService.class), conn, Context.BIND_AUTO_CREATE)) { binding = false; st = "failed"; why = "The live voice could not start."; send(); failNow(); }
            }
            return;
        }
        if (cur != null || loading) return;
        Job j = !hi.isEmpty() ? hi.peekFirst() : lo.peekFirst();
        if (j == null) { scheduleIdle(); return; }
        if (!ready || !j.voice.equals(loadedVoice)) {
            loading = true;
            Message m = Message.obtain(null, LiveService.INIT);
            Bundle b = new Bundle(); b.putString("dir", dir().getPath()); b.putString("voice", j.voice);
            b.putInt("threads", Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
            m.setData(b); m.replyTo = replies;
            final String v = j.voice;
            loadedVoice = v;
            try { svc.send(m); } catch (RemoteException e) { lost("The live voice stopped."); }
            return;
        }
        if (!hi.isEmpty()) hi.pollFirst(); else lo.pollFirst();
        if (cache.containsKey(j.key)) { pump(); return; }
        cur = j; j.id = nextId++;
        Message m = Message.obtain(null, LiveService.SYNTH, j.id, 0);
        Bundle b = new Bundle(); b.putString("text", j.text); b.putString("voice", j.voice); b.putFloat("speed", j.speed);
        b.putString("out", new File(ctx.getCacheDir(), "live-" + j.id + ".pcm").getPath());
        m.setData(b); m.replyTo = replies;
        try { svc.send(m); } catch (RemoteException e) { lost("The live voice stopped."); }
    }

    private void reply(Message m) {
        Bundle d = m.getData();
        if (m.what == LiveService.READY) { loading = false; ready = true; pump(); }
        else if (m.what == LiveService.FAIL) {
            loading = false; ready = false;
            st = "failed"; why = "The live voice could not start: " + d.getString("why") + ".";
            send(); failNow(); unbind();
        } else if (m.what == LiveService.DONE || m.what == LiveService.ERR) {
            Job j = cur;
            File f = new File(ctx.getCacheDir(), "live-" + m.arg1 + ".pcm");
            if (j != null && j.id == m.arg1) {
                cur = null;
                if (m.what == LiveService.DONE) {
                    short[] a = read(f);
                    if (a != null) put(j.key, a); else failKey(j.key);
                } else failKey(j.key);
            }
            f.delete();
            pump();
        }
    }

    private static short[] read(File f) {
        try {
            byte[] b = new byte[(int) f.length()];
            InputStream in = new FileInputStream(f);
            try { int o = 0, n; while (o < b.length && (n = in.read(b, o, b.length - o)) > 0) o += n; } finally { in.close(); }
            short[] s = new short[b.length / 2];
            for (int i = 0; i < s.length; i++) s[i] = (short) ((b[2 * i] & 0xff) | (b[2 * i + 1] << 8));
            return s;
        } catch (Exception e) { return null; }
    }

    private synchronized void put(String k, short[] a) {
        cache.put(k, a); cacheSamples += a.length;
        for (Iterator<Map.Entry<String, short[]>> it = cache.entrySet().iterator(); cacheSamples > CACHE_MAX && it.hasNext(); ) {
            Map.Entry<String, short[]> e = it.next();
            if (play != null && play.keys.contains(e.getKey())) continue;
            cacheSamples -= e.getValue().length; it.remove();
        }
        notifyAll();
    }

    private synchronized short[] got(String k) { return cache.get(k); }

    private final java.util.Set<String> bad = new java.util.HashSet<String>();
    private synchronized void failKey(String k) { bad.add(k); notifyAll(); }
    private synchronized void failNow() { if (play != null) play.failed = true; notifyAll(); }

    private Runnable idle;
    /** nothing to say for two minutes: end the engine process and give its memory back */
    private void scheduleIdle() {
        if (idle != null) h.removeCallbacks(idle);
        idle = new Runnable() { public void run() { if (hi.isEmpty() && lo.isEmpty() && cur == null && play == null) unbind(); } };
        h.postDelayed(idle, 120000);
    }

    /* ───────── speaking ───────── */

    /** sentences of at most about 200 characters: the engine makes one at a time, and the first can play sooner */
    static List<String> sentences(String text) {
        List<String> r = new ArrayList<String>();
        for (String s : text.trim().split("(?<=[.!?])\\s+")) {
            s = s.trim();
            while (s.length() > 220) {
                int k = s.lastIndexOf(", ", 200);
                if (k < 40) k = s.lastIndexOf(' ', 200);
                if (k < 40) k = 200;
                r.add(s.substring(0, k + 1).trim()); s = s.substring(k + 1).trim();
            }
            if (s.length() > 0) r.add(s);
        }
        return r;
    }

    private static String key(String voice, float speed, String s) { return voice + "|" + speed + "|" + s; }

    private boolean queued(String k) {
        if (cur != null && cur.key.equals(k)) return true;
        for (Job j : hi) if (j.key.equals(k)) return true;
        return false;
    }

    private Job job(String k, String s, String voice, float speed) { Job j = new Job(); j.key = k; j.text = s; j.voice = voice; j.speed = speed; return j; }

    /** make these sentences ahead of time, after whatever is being said */
    void prepare(final String text, final String voice, final float speed) {
        h.post(new Runnable() { public void run() {
            if (!usable() || text == null) return;
            for (String s : sentences(text)) {
                String k = key(voice, speed, s);
                if (got(k) != null || queued(k)) continue;
                boolean dup = false; for (Job j : lo) if (j.key.equals(k)) dup = true;
                if (!dup) lo.addLast(job(k, s, voice, speed));
            }
            while (lo.size() > 40) lo.pollFirst();
            pump();
        }});
    }

    /** say this now; liveEnd {ok:false} without liveStart means nothing was said */
    void speak(final int id, final String text, final String voice, final float speed, final float vol) {
        h.post(new Runnable() { public void run() {
            stopNow();
            if (!usable()) { out.on("liveEnd", "{\"id\":" + id + ",\"ok\":false}"); return; }
            hi.clear();
            final Play p = new Play(); p.id = id; p.vol = vol;
            for (String s : sentences(text)) {
                String k = key(voice, speed, s);
                p.keys.add(k);
                synchronized (LiveVoice.this) { bad.remove(k); }
                if (got(k) == null && !queued(k)) hi.addLast(job(k, s, voice, speed));
            }
            synchronized (LiveVoice.this) { play = p; }
            p.t = new Thread(new Runnable() { public void run() { playAll(p); } }, "live-voice-play");
            p.t.start();
            pump();
        }});
    }

    void stop() { h.post(new Runnable() { public void run() { stopNow(); hi.clear(); } }); }

    private void stopNow() {
        Play p;
        synchronized (this) { p = play; play = null; if (p != null) p.stop = true; notifyAll(); }
    }

    /** plays the sentences in order as they are made (on its own thread) */
    private void playAll(Play p) {
        AudioTrack t = null;
        boolean started = false, ok = true;
        try {
            int min = AudioTrack.getMinBufferSize(RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
            t = new AudioTrack(AudioManager.STREAM_MUSIC, RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, RATE), AudioTrack.MODE_STREAM);
            t.setStereoVolume(p.vol, p.vol);
            long frames = 0;
            short[] gap = new short[RATE / 8];
            for (int i = 0; i < p.keys.size(); i++) {
                String k = p.keys.get(i);
                short[] a;
                synchronized (this) {
                    long until = System.currentTimeMillis() + 25000;
                    while ((a = cache.get(k)) == null && !p.stop && !p.failed && !bad.contains(k) && System.currentTimeMillis() < until) {
                        try { wait(200); } catch (InterruptedException e) { p.stop = true; }
                    }
                }
                if (p.stop) break;
                if (a == null) { ok = false; break; }
                if (!started) { started = true; t.play(); out.on("liveStart", "{\"id\":" + p.id + "}"); }
                else { t.write(gap, 0, gap.length); frames += gap.length; }
                for (int o = 0; o < a.length && !p.stop; ) { int n = t.write(a, o, Math.min(4096, a.length - o)); if (n <= 0) { ok = false; break; } o += n; }
                frames += a.length;
            }
            if (started && !p.stop) {
                // the end of the last sentence
                long until = System.currentTimeMillis() + frames * 1000 / RATE + 2000;
                while (!p.stop && (t.getPlaybackHeadPosition() & 0xffffffffL) < frames && System.currentTimeMillis() < until) Thread.sleep(40);
            }
        } catch (Exception e) { ok = false; }
        finally {
            if (t != null) { try { t.pause(); t.flush(); } catch (Exception ignored) { } t.release(); }
            synchronized (this) { if (play == p) play = null; }
            if (!p.stop) out.on("liveEnd", "{\"id\":" + p.id + ",\"ok\":" + (ok && started) + ",\"started\":" + started + "}");
            h.post(new Runnable() { public void run() { pump(); } });
        }
    }

    void destroy() { h.post(new Runnable() { public void run() { stopNow(); unbind(); h.getLooper().quitSafely(); } }); }
}
