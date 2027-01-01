package app.chessonsurfaces;

import android.app.Service;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Message;
import android.os.Messenger;
import android.os.RemoteException;

import java.io.BufferedOutputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.reflect.Constructor;
import java.lang.reflect.Method;

import dalvik.system.DexClassLoader;

/**
 * The live Kokoro voice runs here, in a process of its own (":live" in the manifest), so that a model that runs out of
 * memory or crashes only ends this process: the app sees the service disconnect and falls back to the recorded clips.
 *
 * The engine (assets/live/engine.dex: live/Engine.java with ONNX Runtime's Java classes) is loaded with a class loader
 * whose native library path is the downloaded voice pack, so ONNX Runtime's libraries come from the pack, not the APK.
 * Messages (LiveVoice is the only client): INIT {dir, voice, threads} -> READY {ms} or FAIL {why};
 * SYNTH arg1=id {text, voice, speed, out} -> DONE arg1 {n} (16-bit PCM, 24 kHz, little-endian, written to out) or ERR arg1 {why}.
 */
public final class LiveService extends Service {
    static final int INIT = 1, SYNTH = 2, READY = 11, FAIL = 12, DONE = 21, ERR = 22;
    private HandlerThread th;
    private Messenger me;
    private Object engine;
    private Method synth, warm;

    @Override public void onCreate() {
        super.onCreate();
        th = new HandlerThread("live-voice");
        th.start();
        me = new Messenger(new Handler(th.getLooper()) {
            @Override public void handleMessage(Message m) { work(m); }
        });
    }

    @Override public IBinder onBind(Intent i) { return me.getBinder(); }

    @Override public boolean onUnbind(Intent i) {
        // nobody needs the voice any more: give the memory back
        stopSelf();
        android.os.Process.killProcess(android.os.Process.myPid());
        return false;
    }

    private void reply(Message m, int what, int arg, Bundle b) {
        if (m.replyTo == null) return;
        Message r = Message.obtain(null, what, arg, 0);
        r.setData(b == null ? new Bundle() : b);
        try { m.replyTo.send(r); } catch (RemoteException ignored) { }
    }

    private static Bundle one(String k, String v) { Bundle b = new Bundle(); b.putString(k, v); return b; }

    private void work(Message m) {
        Bundle d = m.getData();
        if (m.what == INIT) {
            long t0 = System.currentTimeMillis();
            try {
                if (engine == null) load(d.getString("dir"), d.getInt("threads", 2));
                warm.invoke(engine, d.getString("voice"));
                Bundle b = new Bundle(); b.putLong("ms", System.currentTimeMillis() - t0);
                reply(m, READY, 0, b);
            } catch (Throwable e) {
                engine = null;
                reply(m, FAIL, 0, one("why", why(e)));
            }
        } else if (m.what == SYNTH) {
            try {
                if (engine == null) throw new IllegalStateException("the voice is not loaded");
                float[] a = (float[]) synth.invoke(engine, d.getString("text"), d.getString("voice"), d.getFloat("speed", 1f));
                File out = new File(d.getString("out"));
                DataOutputStream o = new DataOutputStream(new BufferedOutputStream(new FileOutputStream(out), 65536));
                try {
                    for (float x : a) {
                        int v = Math.round(Math.max(-1f, Math.min(1f, x)) * 32767f);
                        o.write(v & 0xff); o.write((v >> 8) & 0xff);
                    }
                } finally { o.close(); }
                Bundle b = new Bundle(); b.putInt("n", a.length);
                reply(m, DONE, m.arg1, b);
            } catch (Throwable e) {
                reply(m, ERR, m.arg1, one("why", why(e)));
            }
        }
    }

    /** the engine from the APK's assets, with ONNX Runtime's libraries from the pack */
    private void load(String dir, int threads) throws Exception {
        File lib = new File(dir, "lib/arm64-v8a");
        if (!new File(lib, "libonnxruntime.so").isFile()) throw new IllegalStateException("the voice pack is incomplete");
        // Android 14 only loads code from read-only files; a new app version brings a new engine
        File dd = new File(getNoBackupFilesDir(), "live-dex");
        dd.mkdirs();
        int code = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
        File dex = new File(dd, "engine-" + code + ".dex");
        if (!dex.isFile()) {
            File[] old = dd.listFiles();
            if (old != null) for (File f : old) f.delete();
            File tmp = new File(dd, "engine.tmp");
            InputStream in = getAssets().open("live/engine.dex");
            try {
                OutputStream o = new FileOutputStream(tmp);
                try { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); } finally { o.close(); }
            } finally { in.close(); }
            if (!tmp.renameTo(dex)) throw new IllegalStateException("could not store the voice engine");
        }
        dex.setWritable(false, false);
        dex.setReadOnly();
        File opt = new File(getCodeCacheDir(), "live");
        opt.mkdirs();
        ClassLoader cl = new DexClassLoader(dex.getPath(), opt.getPath(), lib.getPath(), getClassLoader());
        Class<?> c = cl.loadClass("app.chessonsurfaces.live.Engine");
        Constructor<?> k = c.getConstructor(String.class, int.class);
        engine = k.newInstance(dir, threads);
        synth = c.getMethod("synth", String.class, String.class, float.class);
        warm = c.getMethod("warm", String.class);
    }

    private static String why(Throwable e) {
        Throwable c = e;
        while (c.getCause() != null && c != c.getCause()) c = c.getCause();
        if (c instanceof OutOfMemoryError) return "not enough memory";
        if (c instanceof UnsatisfiedLinkError) return "this device cannot run the voice engine";
        String m = c.getMessage();
        return m == null || m.length() == 0 ? c.getClass().getSimpleName() : m;
    }
}
