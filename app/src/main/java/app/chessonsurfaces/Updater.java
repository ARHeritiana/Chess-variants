package app.chessonsurfaces;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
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

/**
 * In-app updates from the GitHub releases of this repository.
 * check(): reads update.json from the latest release (tools/apkdelta.py writes it). An update is offered when its
 * versionCode is higher than ours. The download is a delta against the APK we are running when the release has one
 * for it (usually a few percent of the APK), otherwise the full APK. A heavy one is asked about first. The rebuilt or downloaded APK must match the
 * SHA-256 in update.json; Android then installs it only if it is signed with the same key as the installed app.
 * Events for the page (window.__upd): checking, none, available, progress, ready, needperm, installing, failed, error.
 */
final class Updater {
    static final String REPO = "ARHeritiana/Chess-variants";
    /** A download of this size or more never starts without the player's yes (Heavy.limit in www/js/heavy.js). */
    private static final long HEAVY = 5L << 20;
    private static final String LATEST = "https://github.com/" + REPO + "/releases/latest/download/update.json";
    private static final String BASE = "https://github.com/" + REPO + "/releases/download/";

    interface Out { void on(String type, String json); }

    private final Activity act;
    private final Out out;
    private volatile JSONObject info;      // the offered update
    private volatile JSONObject delta;     // the delta for our APK, or null
    private volatile File ready;           // verified APK waiting to be installed
    private volatile boolean busy;

    Updater(Activity a, Out o) { act = a; out = o; }

    static String version(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return "{\"name\":" + LanLink.q(p.versionName) + ",\"code\":" + p.versionCode + "}";
        } catch (Exception e) { return "{\"name\":\"?\",\"code\":0}"; }
    }

    private String myName() {
        try { return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    /** The APK that was kept after an install is no use any more: the app is the new version. */
    private void cleanCache() {
        File[] old = new File(act.getCacheDir(), "update").listFiles();
        if (old != null) for (File f : old) f.delete();
    }

    private int myCode() {
        try { return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
    }

    void check() {
        if (busy) return;
        busy = true;
        out.on("checking", "{}");
        new Thread(new Runnable() { public void run() {
            try {
                JSONObject j = new JSONObject(new String(get(LATEST, 256 * 1024), "UTF-8"));
                int code = j.getInt("versionCode");
                String base = j.optString("base", "");
                if (!base.toLowerCase(java.util.Locale.ROOT).startsWith(BASE.toLowerCase(java.util.Locale.ROOT)) || base.contains("..")) throw new IOException("unexpected download address in update.json");
                if (code <= myCode()) { info = null; cleanCache(); out.on("none", "{}"); return; }
                String mine = ApkDelta.sha256(new File(act.getApplicationInfo().sourceDir));
                JSONObject d = null;
                JSONArray ds = j.optJSONArray("deltas");
                if (ds != null) for (int i = 0; i < ds.length(); i++) if (mine.equalsIgnoreCase(ds.getJSONObject(i).optString("from"))) d = ds.getJSONObject(i);
                JSONObject apk = j.getJSONObject("apk");
                /* why there is no small update, for the page to say: "none" (this release has none), "older" (ours is older than
                   the ones it covers, or not one of them) */
                String nod = d != null ? "" : (ds == null || ds.length() == 0) ? "none" : "older";
                String oldest = "", newest = "";
                if (d == null && ds != null) for (int i = 0; i < ds.length(); i++) {
                    String n = ds.getJSONObject(i).optString("fromName", "");
                    if (n.length() == 0) continue;
                    newest = n; if (oldest.length() == 0 || versionLess(n, oldest)) oldest = n;
                }
                info = j; delta = d;
                out.on("available", "{\"name\":" + LanLink.q(j.optString("versionName")) + ",\"code\":" + code
                    + ",\"size\":" + (d != null ? d.getLong("size") : apk.getLong("size")) + ",\"full\":" + apk.getLong("size")
                    + ",\"delta\":" + (d != null) + ",\"nodelta\":" + LanLink.q(nod) + ",\"have\":" + LanLink.q(myName())
                    + ",\"oldest\":" + LanLink.q(oldest) + ",\"notes\":" + LanLink.q(j.optString("notes")) + "}");
            } catch (Exception e) {
                out.on("error", "{\"why\":" + LanLink.q(why(e)) + "}");
            } finally { busy = false; }
        }}, "update-check").start();
    }

    void download() {
        final JSONObject j = info;
        if (busy || j == null) return;
        busy = true;
        new Thread(new Runnable() { public void run() {
            File dir = new File(act.getCacheDir(), "update");
            try {
                dir.mkdirs();
                File[] stale = dir.listFiles();
                if (!dir.isDirectory()) throw new IOException("Could not use the storage for the update.");
                if (stale != null) for (File f : stale) f.delete();
                JSONObject apk = j.getJSONObject("apk");
                String base = j.getString("base"), want = apk.getString("sha256");
                long full = apk.getLong("size");
                File res = new File(dir, "update.apk");
                boolean ok = false;
                String why = "";
                if (delta != null) {
                    try {
                        File d = new File(dir, "update.cvd");
                        fetch(base + name(delta.getString("name")), d, delta.getLong("size"));
                        out.on("progress", "{\"phase\":\"apply\"}");
                        InputStream in = new FileInputStream(d);
                        try { ApkDelta.apply(new File(act.getApplicationInfo().sourceDir), in, res, full, null); } finally { in.close(); }
                        d.delete();
                        ok = want.equalsIgnoreCase(ApkDelta.sha256(res));
                    } catch (IOException e) { ok = false; why = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage(); }
                    if (!ok && full >= HEAVY) { // the whole APK instead, but only on the player's yes: the next download() fetches it
                        delta = null;
                        out.on("heavy", "{\"size\":" + full + ",\"why\":" + LanLink.q(why) + "}");
                        return;
                    }
                    if (!ok) out.on("progress", "{\"phase\":\"fallback\",\"why\":" + LanLink.q(why) + "}"); // something did not match: get the whole APK instead
                }
                if (!ok) {
                    fetch(base + name(apk.getString("name")), res, full);
                    if (!want.equalsIgnoreCase(ApkDelta.sha256(res))) { res.delete(); throw new IOException("the download is damaged (checksum mismatch)"); }
                }
                ready = res;
                out.on("ready", "{}");
            } catch (Exception e) {
                out.on("error", "{\"why\":" + LanLink.q(why(e)) + "}");
            } finally { busy = false; }
        }}, "update-download").start();
    }

    /** Hands the verified APK to the system installer (which asks the user to confirm). */
    void install() {
        final File f = ready;
        if (f == null || !f.exists()) { out.on("error", "{\"why\":\"Download the update first.\"}"); return; }
        if (Build.VERSION.SDK_INT >= 26 && !canInstall()) {
            out.on("needperm", "{}");
            try { act.startActivity(new Intent("android.settings.MANAGE_UNKNOWN_APP_SOURCES", Uri.parse("package:" + act.getPackageName()))); } catch (Exception ignored) {}
            return;
        }
        new Thread(new Runnable() { public void run() {
            try {
                PackageInstaller pi = act.getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                sp.setAppPackageName(act.getPackageName());
                sp.setSize(f.length());
                tell(sp);
                int id = pi.createSession(sp);
                PackageInstaller.Session s = pi.openSession(id);
                try {
                    OutputStream o = s.openWrite("base.apk", 0, f.length());
                    InputStream in = new FileInputStream(f);
                    try { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); s.fsync(o); }
                    finally { in.close(); o.close(); }
                    Intent i = new Intent(act, UpdateReceiver.class);
                    int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? 0x02000000 /* FLAG_MUTABLE: the installer adds the result */ : 0);
                    s.commit(PendingIntent.getBroadcast(act, id, i, fl).getIntentSender());
                } finally { s.close(); }
                out.on("installing", "{}");
            } catch (Exception e) {
                out.on("error", "{\"why\":" + LanLink.q(why(e)) + "}");
            }
        }}, "update-install").start();
    }

    /** What the system installer may be told about this update (each call exists only on newer Android, so it is looked up
     *  when it is needed and skipped when it is not there): that it comes from a file we downloaded, and that the person has
     *  only to confirm it once (no second screen where the system allows that). None of this changes who may update the
     *  app: the signature check stays. Google Play Protect's own "App scan recommended" prompt for apps that do not come
     *  from Google Play is the system's and cannot be switched off by the app. */
    private static void tell(PackageInstaller.SessionParams sp) {
        try { if (Build.VERSION.SDK_INT >= 31) sp.getClass().getMethod("setRequireUserAction", int.class).invoke(sp, 2); } catch (Throwable ignored) {} // USER_ACTION_NOT_REQUIRED
        try { if (Build.VERSION.SDK_INT >= 33) sp.getClass().getMethod("setPackageSource", int.class).invoke(sp, 4); } catch (Throwable ignored) {} // PACKAGE_SOURCE_DOWNLOADED_FILE
    }

    private boolean canInstall() {
        try { return (Boolean) act.getPackageManager().getClass().getMethod("canRequestPackageInstalls").invoke(act.getPackageManager()); }
        catch (Exception e) { return true; }
    }

    /** Called by UpdateReceiver with the installer's verdict (success never arrives: the app is replaced). */
    void status(int st, String msg) {
        if (st == PackageInstaller.STATUS_SUCCESS) return;
        String why = st == PackageInstaller.STATUS_FAILURE_ABORTED ? "Update cancelled."
            : st == PackageInstaller.STATUS_FAILURE_CONFLICT || st == PackageInstaller.STATUS_FAILURE_INCOMPATIBLE
                ? "This update is signed with a different key than the installed app, so Android refuses it."
            : st == PackageInstaller.STATUS_FAILURE_STORAGE ? "Not enough storage to install the update."
            : "The update could not be installed" + (msg != null ? ": " + msg : ".");
        out.on("failed", "{\"why\":" + LanLink.q(why) + ",\"cancel\":" + (st == PackageInstaller.STATUS_FAILURE_ABORTED) + "}");
    }

    /** "2.9" is older than "2.30": compared number by number. */
    static boolean versionLess(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? num(x[i]) : 0, q = i < y.length ? num(y[i]) : 0;
            if (p != q) return p < q;
        }
        return false;
    }
    private static int num(String s) { try { return Integer.parseInt(s.trim()); } catch (Exception e) { return 0; } }

    /* ───────── newer versions of the parts the app relies on (www/js/components.js) ───────── */

    /** The only places the page may ask about. */
    private static final String[] SOURCES = {"https://registry.npmjs.org/", "https://repo1.maven.org/maven2/",
        "https://api.github.com/repos/", "https://huggingface.co/api/models/", "https://database.lichess.org/standard/list.txt"};

    interface Answer { void on(String id, String body, String error); }

    /** Fetches one of those addresses for the page, which cannot reach other sites itself. */
    static void look(final String id, final String url, final Answer a) {
        boolean known = false;
        for (String s : SOURCES) if (url != null && url.startsWith(s)) known = true;
        if (!known || url.contains("..")) { a.on(id, "", "unknown address"); return; }
        new Thread(new Runnable() { public void run() {
            try { a.on(id, new String(get(url, 4 * 1024 * 1024), "UTF-8"), ""); }
            catch (Exception e) { a.on(id, "", why(e)); }
        }}, "component-check").start();
    }

    /* ───────── HTTP ───────── */

    private static String name(String n) throws IOException {
        if (!n.matches("[A-Za-z0-9._-]+")) throw new IOException("unexpected file name in update.json");
        return n;
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true); // github.com -> its download host, https only
        c.setRequestProperty("User-Agent", "ChessVariants-updater");
        int rc = c.getResponseCode();
        if (rc == 404) throw new IOException("no published update was found");
        if (rc != 200) throw new IOException("the server answered " + rc);
        if (!"https".equals(c.getURL().getProtocol())) throw new IOException("insecure redirect");
        return c;
    }

    private static byte[] get(String url, int max) throws IOException {
        HttpURLConnection c = open(url);
        try {
            InputStream in = c.getInputStream();
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) { b.write(buf, 0, n); if (b.size() > max) throw new IOException("update.json is too large"); }
            return b.toByteArray();
        } finally { c.disconnect(); }
    }

    private void fetch(String url, File to, long size) throws IOException {
        HttpURLConnection c = open(url);
        try {
            InputStream in = c.getInputStream();
            OutputStream o = new FileOutputStream(to);
            try {
                byte[] buf = new byte[65536]; int n; long done = 0, t = 0;
                while ((n = in.read(buf)) > 0) {
                    done += n;
                    if (done > size + 1024) throw new IOException("the download is larger than announced");
                    o.write(buf, 0, n);
                    long now = System.currentTimeMillis();
                    if (now - t > 250 || done == size) { t = now; out.on("progress", "{\"done\":" + done + ",\"total\":" + size + "}"); }
                }
                if (done != size) throw new IOException("the download was cut off");
            } finally { o.close(); }
        } finally { c.disconnect(); }
    }

    private static String why(Exception e) {
        if (e instanceof java.net.UnknownHostException) return "No internet connection.";
        if (e instanceof java.net.SocketTimeoutException) return "The connection timed out.";
        String m = e.getMessage();
        return m == null || m.length() == 0 ? e.getClass().getSimpleName() : m;
    }
}
