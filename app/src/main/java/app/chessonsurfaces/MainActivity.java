package app.chessonsurfaces;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.net.wifi.WifiConfiguration;
import android.net.wifi.WifiManager;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.ArrayDeque;
import java.util.List;

/** Hosts the game (assets/www) in a WebView served from a private https origin. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView wv;
    private SharedPreferences sp;
    private boolean menuOpen, fullscreen, keepAwake = true, destroyed;
    private LanLink lan;
    private NsdManager nsd;
    private NsdManager.RegistrationListener nsdReg;
    private NsdManager.DiscoveryListener nsdFind;
    private final ArrayDeque<NsdServiceInfo> resolveQ = new ArrayDeque<NsdServiceInfo>();
    private boolean resolving;
    private static final String NSD_TYPE = "_cvchess._tcp.";
    private Updater updater;
    private TextToSpeech tts;
    private int ttsState; // 0 not started, 1 starting, 2 ready, -1 not available
    private String ttsPending;
    private static MainActivity current; // for UpdateReceiver
    private WifiManager.LocalOnlyHotspotReservation hotspot;
    private boolean hotspotAskedLocation;
    private static final int REQ_HOTSPOT = 7, REQ_MIC = 9;
    private VoiceInput voiceInput;
    private int micId; // a listen waiting for the microphone permission
    private String micGrammar;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        current = this;
        sp = getSharedPreferences("cos", MODE_PRIVATE);
        keepAwake = sp.getBoolean("keep", true);
        new Thread(new Runnable() { public void run() { // 2.3 could download a 115 MB Kokoro model; the voice is now built in
            delTree(new java.io.File(getFilesDir(), "kokoro")); delTree(new java.io.File(getFilesDir(), "kokoro.part"));
        } }).start();
        int bg = sp.getInt("bg", 0xFF17181A);
        getWindow().setBackgroundDrawable(new ColorDrawable(bg));
        wv = new WebView(this);
        wv.setBackgroundColor(bg);
        wv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(wv);
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        wv.addJavascriptInterface(new Bridge(), "NativeApp");
        wv.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return serve(r.getUrl().getHost(), r.getUrl().getPath());
            }
            /* The app's own page may load again (a reload asked by the page); every other address is refused.
               This older form is the one Android 5 and 6 call, and the newer one passes to it. */
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !LanLink.ownPage(HOST, url); }
        });
        applyKeepAwake();
        if (b != null) wv.restoreState(b); else wv.loadUrl("https://" + HOST + "/www/index.html");
    }

    private WebResourceResponse serve(String host, String path) {
        if (!HOST.equals(host) || path == null || !path.startsWith("/www/"))
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
        try {
            InputStream in = getAssets().open(path.substring(1));
            String mime = LanLink.mime(path);
            int semi = mime.indexOf(';');
            return new WebResourceResponse(semi < 0 ? mime : mime.substring(0, semi), "UTF-8", in);
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
        }
    }

    private void applyKeepAwake() {
        Window w = getWindow();
        if (keepAwake) w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else w.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (wv != null) wv.setKeepScreenOn(keepAwake);
    }

    private void applyImmersive() {
        int f = fullscreen ? (View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE) : View.SYSTEM_UI_FLAG_VISIBLE;
        if (!fullscreen) {
            if (sp.getBoolean("darkIcons", false)) {
                f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (android.os.Build.VERSION.SDK_INT >= 26) f |= 0x10; // LIGHT_NAVIGATION_BAR
            }
        }
        getWindow().getDecorView().setSystemUiVisibility(f);
    }

    @Override protected void onResume() { super.onResume(); wv.onResume(); wv.evaluateJavascript("window.__resume&&__resume();window.__updResume&&__updResume()", null); applyKeepAwake(); applyImmersive(); }
    @Override protected void onPause() { if (voiceInput != null) voiceInput.stop(); wv.onPause(); super.onPause(); }
    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); wv.saveState(o); }
    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        wv.evaluateJavascript("window.__sysMode&&__sysMode()", null);
    }
    @Override protected void onDestroy() {
        destroyed = true;
        if (current == this) current = null;
        hotspotStop();
        if (tts != null) try { tts.shutdown(); } catch (Exception ignored) {}
        nsdStopHost(); nsdStopFind();
        if (lan != null) lan.shutdown();
        if (live != null) live.destroy();
        if (voiceInput != null) voiceInput.destroy();
        closeBackup(false);
        wv.destroy(); super.onDestroy();
    }

    /* ───────── play against another device on the same network (see LanLink and www/js/lan.js) ───────── */
    /** Passes a network event to the page: window.__lan(type, data). */
    private void toPage(final String type, final String data) { call("__lan", type, data); }

    private void call(final String fn, final String type, final String data) {
        runOnUiThread(new Runnable() { public void run() {
            if (destroyed) return;
            wv.evaluateJavascript("window." + fn + "&&" + fn + "(" + LanLink.q(type) + "," + LanLink.q(data) + ")", null);
        }});
    }

    /* ───────── updates (Updater, UpdateReceiver) ───────── */
    /* ───────── the live Kokoro voice (LiveVoice, LiveService; www/js/voice.js) ───────── */
    private LiveVoice live;
    private synchronized LiveVoice live() {
        if (live == null) live = new LiveVoice(this, new LiveVoice.Out() {
            @Override public void on(String type, String json) { call("__voice", type, json); }
        });
        return live;
    }

    /* ───────── spoken moves (VoiceInput; www/js/listen.js) ───────── */
    private synchronized VoiceInput voiceInput() {
        if (voiceInput == null) voiceInput = new VoiceInput(this, new VoiceInput.Out() {
            @Override public void on(String type, String json) { call("__listen", type, json); }
        });
        return voiceInput;
    }

    private void startListening(int id, String grammar) {
        if (destroyed) return;
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission("android.permission.RECORD_AUDIO") != PackageManager.PERMISSION_GRANTED) {
            micId = id; micGrammar = grammar;
            requestPermissions(new String[]{"android.permission.RECORD_AUDIO"}, REQ_MIC);
            return;
        }
        micGrammar = null;
        voiceInput().listen(id, grammar);
    }

    /* ───────── game imports (Importer, www/js/online.js) and the battery, which the background analysis watches ───────── */
    private static final int REQ_PGN = 8, REQ_BACKUP = 10, REQ_SAVE = 11, REQ_IMAGE = 12;
    private Importer importer;
    private int pickId;
    private synchronized Importer importer() {
        if (importer == null) importer = new Importer(new Importer.Out() {
            @Override public void on(String type, String json) { call("__imp", type, json); }
        }, "ChessVariants/" + Updater.version(this) + " (Android app)");
        return importer;
    }

    private void pickPgn(int id) { pickFile(id, "Choose a PGN file"); }

    /** A file the user picks (a PGN, or a backup to restore): Importer reads it and hands the page its text. */
    private void pickFile(int id, String title) {
        pickId = id;
        android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_GET_CONTENT);
        i.addCategory(android.content.Intent.CATEGORY_OPENABLE);
        i.setType("*/*"); // .pgn files have no settled type: any file can be chosen
        try { startActivityForResult(android.content.Intent.createChooser(i, title), REQ_PGN); }
        catch (Exception e) { importer().failed(id, "No app on this device can pick a file."); }
    }

    /* ───────── pictures: a file the user saves (the game as a GIF, www/js/gif.js) and a picture the user picks (a board to read, www/js/boardimage.js) ───────── */
    private int saveId;
    private byte[] saveBytes;

    private void mediaSays(String type, String json) { call("__media", type, json); }

    private void saveFile(int id, String name, String mime, String base64) {
        try { saveBytes = android.util.Base64.decode(base64, android.util.Base64.DEFAULT); }
        catch (Exception e) { mediaSays("error", "{\"id\":" + id + "}"); return; }
        saveId = id;
        android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(android.content.Intent.CATEGORY_OPENABLE);
        i.setType(mime == null || mime.length() == 0 ? "application/octet-stream" : mime);
        i.putExtra(android.content.Intent.EXTRA_TITLE, name);
        try { startActivityForResult(i, REQ_SAVE); }
        catch (Exception e) { saveBytes = null; mediaSays("error", "{\"id\":" + id + "}"); }
    }

    private void writeSaved(android.net.Uri uri) {
        final byte[] bytes = saveBytes; saveBytes = null;
        final int id = saveId;
        new Thread(new Runnable() { public void run() {
            boolean ok = false;
            try {
                java.io.OutputStream out;
                try { out = getContentResolver().openOutputStream(uri, "wt"); }
                catch (Exception e) { out = getContentResolver().openOutputStream(uri); }
                try { out.write(bytes); out.flush(); ok = true; } finally { out.close(); }
            } catch (Exception ignored) {}
            mediaSays(ok ? "saved" : "error", "{\"id\":" + id + "}");
        }}).start();
    }

    private int imageId;

    private void pickImage(int id) {
        imageId = id;
        android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_GET_CONTENT);
        i.addCategory(android.content.Intent.CATEGORY_OPENABLE);
        i.setType("image/*");
        try { startActivityForResult(android.content.Intent.createChooser(i, "Choose a picture of a board"), REQ_IMAGE); }
        catch (Exception e) { mediaSays("error", "{\"id\":" + id + "}"); }
    }

    /** The picture, at most 1600 pixels on its longer side, as a PNG in base64 (a lossless copy: the page reads pixels). */
    private void readImage(final android.net.Uri uri) {
        final int id = imageId;
        new Thread(new Runnable() { public void run() {
            try {
                android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
                o.inJustDecodeBounds = true;
                java.io.InputStream in = getContentResolver().openInputStream(uri);
                try { android.graphics.BitmapFactory.decodeStream(in, null, o); } finally { in.close(); }
                int big = Math.max(o.outWidth, o.outHeight), step = 1;
                while (big / step > 3200) step *= 2;
                o.inJustDecodeBounds = false; o.inSampleSize = step;
                in = getContentResolver().openInputStream(uri);
                android.graphics.Bitmap b;
                try { b = android.graphics.BitmapFactory.decodeStream(in, null, o); } finally { in.close(); }
                if (b == null) throw new Exception("not a picture");
                int m = Math.max(b.getWidth(), b.getHeight());
                if (m > 1600) {
                    float f = 1600f / m;
                    b = android.graphics.Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * f)), Math.max(1, Math.round(b.getHeight() * f)), true);
                }
                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                b.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, bo);
                mediaSays("image", "{\"id\":" + id + ",\"png\":\"" + android.util.Base64.encodeToString(bo.toByteArray(), android.util.Base64.NO_WRAP) + "\"}");
            } catch (Throwable e) { mediaSays("error", "{\"id\":" + id + "}"); }
        }}).start();
    }

    /* ───────── backups (BackupWriter, www/js/backup.js): the user says where the file goes, the page writes it ───────── */
    private int backupId;
    private BackupWriter backup;
    private android.net.Uri backupUri;

    private void createBackup(int id, String name) {
        closeBackup(false);
        backupId = id;
        android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(android.content.Intent.CATEGORY_OPENABLE);
        i.setType("application/octet-stream");
        i.putExtra(android.content.Intent.EXTRA_TITLE, name);
        try { startActivityForResult(i, REQ_BACKUP); }
        catch (Exception e) { backupSays("error", id); }
    }

    private void backupSays(String type, int id) { call("__bak", type, "{\"id\":" + id + "}"); }

    private synchronized void openBackup(android.net.Uri uri) {
        backupUri = uri;
        try {
            java.io.OutputStream out;
            /* "wt" empties a file that is written over; a few file providers only know "w" */
            try { out = getContentResolver().openOutputStream(uri, "wt"); }
            catch (Exception e) { out = getContentResolver().openOutputStream(uri); }
            backup = new BackupWriter(out);
            backupSays("open", backupId);
        } catch (Exception e) {
            backup = null;
            deleteBackup();
            backupSays("error", backupId);
        }
    }

    private synchronized boolean writeBackup(String text) { return backup != null && backup.add(text); }

    /** Finishes the file, or throws it away: a half-written backup is never left looking like a whole one. */
    private synchronized boolean closeBackup(boolean keep) {
        if (backup == null) return false;
        boolean whole = backup.close();
        backup = null;
        if (!keep || !whole) deleteBackup();
        return keep && whole;
    }

    private void deleteBackup() {
        try { android.provider.DocumentsContract.deleteDocument(getContentResolver(), backupUri); }
        catch (Exception ignored) {} // a provider may not allow it: the page has already said that the backup failed
    }

    @Override protected void onActivityResult(int code, int result, android.content.Intent data) {
        if (code == REQ_BACKUP) {
            if (result != RESULT_OK || data == null || data.getData() == null) backupSays("cancel", backupId);
            else openBackup(data.getData());
            return;
        }
        if (code == REQ_SAVE) {
            if (result != RESULT_OK || data == null || data.getData() == null) { saveBytes = null; mediaSays("cancel", "{\"id\":" + saveId + "}"); }
            else writeSaved(data.getData());
            return;
        }
        if (code == REQ_IMAGE) {
            if (result != RESULT_OK || data == null || data.getData() == null) mediaSays("cancel", "{\"id\":" + imageId + "}");
            else readImage(data.getData());
            return;
        }
        if (code != REQ_PGN) return;
        if (result != RESULT_OK || data == null || data.getData() == null) { importer().cancelled(pickId); return; }
        try { importer().read(pickId, getContentResolver().openInputStream(data.getData())); }
        catch (Exception e) { importer().failed(pickId, "That file could not be read."); }
    }

    private synchronized Updater updater() {
        if (updater == null) updater = new Updater(this, new Updater.Out() {
            @Override public void on(String type, String json) { call("__upd", type, json); }
        });
        return updater;
    }

    static void updateStatus(final int st, final String msg) {
        final MainActivity a = current;
        if (a != null) a.runOnUiThread(new Runnable() { public void run() { a.updater().status(st, msg); } });
    }

    private static void delTree(java.io.File f) {
        java.io.File[] l = f.listFiles();
        if (l != null) for (java.io.File x : l) delTree(x);
        f.delete();
    }
    /* ───────── the phone voice (Settings > Voice > Phone; www/js/voice.js). The Kokoro voice is recorded clips in assets. ───────── */
    private float ttsRate = 1f, ttsVol = 1f;
    private String ttsLang = "en";
    /** The app's language: French, or British (else American) English. A phone without French voice data keeps English. */
    private void ttsApplyLanguage() {
        try {
            if ("fr".equals(ttsLang) && tts.setLanguage(java.util.Locale.FRANCE) >= 0) return;
            if (tts.setLanguage(java.util.Locale.UK) < 0) tts.setLanguage(java.util.Locale.US);
        } catch (Exception ignored) {}
    }
    private void ttsGo(String text) {
        try { tts.setSpeechRate(ttsRate); } catch (Exception ignored) {}
        Bundle p = new Bundle(); p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, ttsVol);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, p, "cv");
    }
    private void ttsOver() {
        runOnUiThread(new Runnable() { public void run() { if (!destroyed) call("__voice", "spoken", "{}"); } });
    }
    /** The phone's own speech engine, started the first time it is used. Runs on the UI thread. */
    private void ttsSay(String text) {
        if (ttsState == -1) { call("__voice", "phone", "{\"ok\":false}"); return; }
        if (ttsState == 2) { ttsGo(text); return; }
        ttsPending = text;
        if (ttsState == 1) return;
        ttsState = 1;
        try {
            tts = new TextToSpeech(getApplicationContext(), new TextToSpeech.OnInitListener() {
                @Override public void onInit(int st) {
                    runOnUiThread(new Runnable() { public void run() {
                        if (destroyed) return;
                        if (st != TextToSpeech.SUCCESS) { ttsState = -1; call("__voice", "phone", "{\"ok\":false}"); return; }
                        ttsState = 2;
                        ttsApplyLanguage();
                        // the page waits for the end of a sentence before it listens, so that it does not hear itself
                        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                            @Override public void onStart(String id) {}
                            @Override public void onDone(String id) { ttsOver(); }
                            @Override public void onError(String id) { ttsOver(); }
                        });
                        call("__voice", "phone", "{\"ok\":true}");
                        if (ttsPending != null) { ttsGo(ttsPending); ttsPending = null; }
                    }});
                }
            });
        } catch (Exception e) { ttsState = -1; call("__voice", "phone", "{\"ok\":false}"); }
    }

    /* ───────── a Wi-Fi network for a guest without the app (local-only hotspot, Android 8+) ───────── */
    private void hotspot(String st, String extra) { toPage("hotspot", "{\"st\":\"" + st + "\"" + (extra == null ? "" : "," + extra) + "}"); }

    private void hotspotStart() {
        if (Build.VERSION.SDK_INT < 26) { hotspot("error", "\"why\":\"Creating a network needs Android 8 or newer. Turn on this device's hotspot in the system settings instead.\""); return; }
        if (hotspot != null) { hotspotReport(hotspot, null); return; }
        List<String> need = new java.util.ArrayList<String>();
        if (Build.VERSION.SDK_INT >= 33) need.add("android.permission.NEARBY_WIFI_DEVICES");
        if (Build.VERSION.SDK_INT < 33 || hotspotAskedLocation) need.add("android.permission.ACCESS_FINE_LOCATION");
        List<String> missing = new java.util.ArrayList<String>();
        for (String p : need) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) missing.add(p);
        if (!missing.isEmpty()) { hotspot("permission", null); requestPermissions(missing.toArray(new String[0]), REQ_HOTSPOT); return; }
        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wm == null) { hotspot("error", "\"why\":\"This device has no Wi-Fi.\""); return; }
        final List<String> before = LanLink.addrList();
        hotspot("starting", null);
        try {
            wm.startLocalOnlyHotspot(new WifiManager.LocalOnlyHotspotCallback() {
                @Override public void onStarted(WifiManager.LocalOnlyHotspotReservation r) {
                    if (destroyed) { r.close(); return; }
                    hotspot = r;
                    hotspotReport(r, before);
                }
                @Override public void onStopped() { hotspot = null; hotspot("off", null); }
                @Override public void onFailed(int reason) {
                    hotspot = null;
                    hotspot("error", "\"why\":" + LanLink.q(
                        reason == ERROR_INCOMPATIBLE_MODE ? "This phone's own hotspot or tethering is on: turn it off, or let the other phone join that hotspot instead."
                        : reason == ERROR_TETHERING_DISALLOWED ? "Creating networks is disabled on this device."
                        : reason == ERROR_NO_CHANNEL ? "No free Wi-Fi channel. Try again in a moment."
                        : "The network could not be created. If Location is off, turn it on and try again."));
                }
            }, new Handler(Looper.getMainLooper()));
        } catch (SecurityException e) {
            if (Build.VERSION.SDK_INT >= 33 && !hotspotAskedLocation) { hotspotAskedLocation = true; hotspotStart(); return; }
            hotspot("error", "\"why\":\"Allow the permission Android asks for, and turn on Location, to create the network.\"");
        } catch (Exception e) {
            hotspot("error", "\"why\":" + LanLink.q("The network could not be created: " + e.getMessage()));
        }
    }

    /** Name, password and this phone's address on the new network (it can take a moment to get one). */
    private void hotspotReport(final WifiManager.LocalOnlyHotspotReservation r, final List<String> before) {
        String ssid = null, pass = null;
        try {
            if (Build.VERSION.SDK_INT >= 30) { ssid = r.getSoftApConfiguration().getSsid(); pass = r.getSoftApConfiguration().getPassphrase(); }
            else { WifiConfiguration c = r.getWifiConfiguration(); if (c != null) { ssid = c.SSID; pass = c.preSharedKey; } }
        } catch (Exception ignored) {}
        if (ssid != null && ssid.length() > 1 && ssid.startsWith("\"") && ssid.endsWith("\"")) ssid = ssid.substring(1, ssid.length() - 1);
        if (pass != null && pass.length() > 1 && pass.startsWith("\"") && pass.endsWith("\"")) pass = pass.substring(1, pass.length() - 1);
        final String fs = ssid, fp = pass;
        new Thread(new Runnable() { public void run() {
            String addr = null;
            for (int i = 0; i < 20 && addr == null; i++) {
                List<String> now = LanLink.addrList();
                for (String a : now) if (before == null || !before.contains(a)) { addr = a; break; }
                if (addr == null && before == null && !now.isEmpty()) addr = now.get(0);
                if (addr == null) try { Thread.sleep(400); } catch (InterruptedException e) { return; }
            }
            hotspot("on", "\"ssid\":" + LanLink.q(fs) + ",\"pass\":" + LanLink.q(fp) + ",\"addr\":" + LanLink.q(addr) + ",\"addrs\":" + LanLink.addrs());
        }}, "hotspot-addr").start();
    }

    private void hotspotStop() {
        if (hotspot != null) { try { hotspot.close(); } catch (Exception ignored) {} hotspot = null; if (!destroyed) hotspot("off", null); }
    }

    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code == REQ_MIC) {
            if (micGrammar == null) return;
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) voiceInput().listen(micId, micGrammar);
            else call("__listen", "error", "{\"id\":" + micId + ",\"why\":\"permission\"}");
            micGrammar = null;
            return;
        }
        if (code != REQ_HOTSPOT) return;
        boolean ok = res.length > 0;
        for (int r : res) ok &= r == PackageManager.PERMISSION_GRANTED;
        if (ok) hotspotStart();
        else hotspot("error", "\"why\":\"Without that permission the app cannot create a network. You can turn on this device's hotspot in the system settings instead.\"");
    }

    private synchronized LanLink lan() {
        if (lan == null) lan = new LanLink(new LanLink.Listener() {
            @Override public void onEvent(String type, String data) {
                if ("listening".equals(type)) {
                    int p = LanLink.PORT;
                    try { p = new org.json.JSONObject(data).getInt("port"); } catch (Exception ignored) {}
                    nsdHost(p);
                }
                toPage(type, data);
            }
        }, new LanLink.Files() {
            @Override public InputStream open(String path) throws java.io.IOException { return getAssets().open(path); }
        });
        return lan;
    }

    private NsdManager nsd() {
        if (nsd == null) nsd = (NsdManager) getSystemService(Context.NSD_SERVICE);
        return nsd;
    }

    /** Announces the hosted game so that "Join" on the other device lists it without typing an address. */
    private void nsdHost(final int port) {
        runOnUiThread(new Runnable() { public void run() {
            nsdStopHost();
            NsdManager m = nsd();
            if (m == null) return;
            NsdServiceInfo si = new NsdServiceInfo();
            si.setServiceName("Chess " + Build.MODEL);
            si.setServiceType(NSD_TYPE);
            si.setPort(port);
            nsdReg = new NsdManager.RegistrationListener() {
                public void onRegistrationFailed(NsdServiceInfo s, int e) {}
                public void onUnregistrationFailed(NsdServiceInfo s, int e) {}
                public void onServiceRegistered(NsdServiceInfo s) {}
                public void onServiceUnregistered(NsdServiceInfo s) {}
            };
            try { m.registerService(si, NsdManager.PROTOCOL_DNS_SD, nsdReg); } catch (Exception e) { nsdReg = null; }
        }});
    }

    private void nsdStopHost() {
        if (nsdReg != null && nsd != null) try { nsd.unregisterService(nsdReg); } catch (Exception ignored) {}
        nsdReg = null;
    }

    private void nsdFind() {
        nsdStopFind();
        NsdManager m = nsd();
        if (m == null) { toPage("error", "{\"why\":\"Network discovery is not available: type the host's address.\"}"); return; }
        nsdFind = new NsdManager.DiscoveryListener() {
            public void onStartDiscoveryFailed(String t, int e) { toPage("error", "{\"why\":\"Could not search the network: type the host's address.\"}"); }
            public void onStopDiscoveryFailed(String t, int e) {}
            public void onDiscoveryStarted(String t) {}
            public void onDiscoveryStopped(String t) {}
            public void onServiceFound(NsdServiceInfo s) { resolve(s); }
            public void onServiceLost(NsdServiceInfo s) { toPage("lost", "{\"id\":" + LanLink.q(s.getServiceName()) + "}"); }
        };
        try { m.discoverServices(NSD_TYPE, NsdManager.PROTOCOL_DNS_SD, nsdFind); } catch (Exception e) { nsdFind = null; }
    }

    private void nsdStopFind() {
        if (nsdFind != null && nsd != null) try { nsd.stopServiceDiscovery(nsdFind); } catch (Exception ignored) {}
        nsdFind = null;
        synchronized (resolveQ) { resolveQ.clear(); }
    }

    /** NsdManager resolves one service at a time, so found services wait in a queue. */
    private void resolve(NsdServiceInfo s) {
        synchronized (resolveQ) {
            if (s != null) resolveQ.add(s);
            if (resolving || resolveQ.isEmpty() || nsd == null) return;
            resolving = true;
            s = resolveQ.poll();
        }
        try {
            nsd.resolveService(s, new NsdManager.ResolveListener() {
                public void onResolveFailed(NsdServiceInfo si, int e) { done(); }
                public void onServiceResolved(NsdServiceInfo si) {
                    if (nsdFind != null && si.getHost() != null)
                        toPage("found", "{\"id\":" + LanLink.q(si.getServiceName()) + ",\"name\":" + LanLink.q(si.getServiceName().replaceFirst("^Chess (Variants )?", ""))
                            + ",\"host\":" + LanLink.q(si.getHost().getHostAddress()) + ",\"port\":" + si.getPort() + "}");
                    done();
                }
                private void done() { synchronized (resolveQ) { resolving = false; } resolve(null); }
            });
        } catch (Exception e) { synchronized (resolveQ) { resolving = false; } }
    }


    @Override public void onBackPressed() {
        wv.evaluateJavascript("window.__back?__back():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) finish(); }
        });
    }

    private class Bridge {
        @JavascriptInterface public boolean systemDark() {
            return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        }
        @JavascriptInterface public void setBars(final String hex, final boolean dark) {
            runOnUiThread(new Runnable() { public void run() {
                int c;
                try { c = Color.parseColor(hex); } catch (Exception e) { return; }
                getWindow().setStatusBarColor(c);
                getWindow().setNavigationBarColor(c);
                getWindow().setBackgroundDrawable(new ColorDrawable(c));
                wv.setBackgroundColor(c);
                sp.edit().putInt("bg", c).putBoolean("darkIcons", !dark).apply();
                applyImmersive();
            }});
        }
        @JavascriptInterface public void vibrate(String json) {
            try {
                String[] p = json.replace("[", "").replace("]", "").split(",");
                long[] pat = new long[p.length + 1];
                for (int i = 0; i < p.length; i++) pat[i + 1] = Long.parseLong(p[i].trim());
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null) v.vibrate(pat, -1);
            } catch (Exception ignored) {}
        }
        @JavascriptInterface public void keepAwake(final boolean on) {
            keepAwake = on; sp.edit().putBoolean("keep", on).apply();
            runOnUiThread(new Runnable() { public void run() { applyKeepAwake(); }});
        }
        @JavascriptInterface public void setFullscreen(final boolean on) {
            fullscreen = on;
            runOnUiThread(new Runnable() { public void run() { applyImmersive(); }});
        }
        @JavascriptInterface public void copy(final String t) {
            runOnUiThread(new Runnable() { public void run() {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("chess", t));
            }});
        }
        /** The text on the clipboard, for Import > Paste: the WebView does not let the page read it itself. */
        @JavascriptInterface public String paste() {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData c = cm == null ? null : cm.getPrimaryClip();
                if (c == null || c.getItemCount() == 0) return "";
                CharSequence t = c.getItemAt(0).coerceToText(MainActivity.this);
                return t == null ? "" : t.length() > 500000 ? t.subSequence(0, 500000).toString() : t.toString();
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void menuState(boolean open) { menuOpen = open; }
        @JavascriptInterface public String lanName() { return Build.MODEL == null ? "Android" : Build.MODEL; }
        @JavascriptInterface public void lanHost(final String code) {
            runOnUiThread(new Runnable() { public void run() { nsdStopFind(); } });
            lan().host(code);
        }
        @JavascriptInterface public void lanFind() {
            lan().leave();
            runOnUiThread(new Runnable() { public void run() { nsdStopHost(); nsdFind(); } });
        }
        @JavascriptInterface public void lanStopFind() { runOnUiThread(new Runnable() { public void run() { nsdStopFind(); } }); }
        @JavascriptInterface public void lanJoin(String host, int port, String code) {
            if (host == null || host.trim().isEmpty()) return;
            runOnUiThread(new Runnable() { public void run() { nsdStopHost(); } });
            lan().join(host.trim(), port, code);
        }
        @JavascriptInterface public void lanSend(String line) { if (line != null && lan != null) lan.send(line); }
        @JavascriptInterface public void lanHotspot(final boolean on) {
            runOnUiThread(new Runnable() { public void run() { if (on) hotspotStart(); else hotspotStop(); } });
        }
        @JavascriptInterface public void netGet(int id, String url, String accept) { importer().get(id, url, accept); }
        @JavascriptInterface public void netNext(int id) { importer().next(id); }
        @JavascriptInterface public void netStop(int id) { importer().stop(id); }
        @JavascriptInterface public void pickBackup(final int id, final String title) {
            runOnUiThread(new Runnable() { public void run() { MainActivity.this.pickFile(id, title); } });
        }
        @JavascriptInterface public void backupCreate(final int id, final String name) {
            runOnUiThread(new Runnable() { public void run() { createBackup(id, name); } });
        }
        @JavascriptInterface public void saveFile(final int id, final String name, final String mime, final String base64) {
            runOnUiThread(new Runnable() { public void run() { MainActivity.this.saveFile(id, name, mime, base64); } });
        }
        @JavascriptInterface public void pickImage(final int id) {
            runOnUiThread(new Runnable() { public void run() { MainActivity.this.pickImage(id); } });
        }
        @JavascriptInterface public boolean backupWrite(String text) { return writeBackup(text); }
        @JavascriptInterface public boolean backupClose(boolean keep) { return closeBackup(keep); }
        @JavascriptInterface public void pickPgn(final int id) {
            runOnUiThread(new Runnable() { public void run() { MainActivity.this.pickPgn(id); } });
        }
        /** {"level": 0-100 or -1, "charging": true|false} */
        @JavascriptInterface public String battery() {
            try {
                android.content.Intent b = getApplicationContext().registerReceiver(null,
                    new android.content.IntentFilter(android.content.Intent.ACTION_BATTERY_CHANGED));
                if (b == null) return "";
                int level = b.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, -1), scale = b.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, 100);
                int plug = b.getIntExtra(android.os.BatteryManager.EXTRA_PLUGGED, 0);
                return "{\"level\":" + (level < 0 || scale <= 0 ? -1 : level * 100 / scale) + ",\"charging\":" + (plug != 0) + "}";
            } catch (Exception e) { return ""; }
        }
        /** Loads the page afresh, for a setting that needs it (the language). A load by the app itself cannot be refused. */
        @JavascriptInterface public void reload() {
            runOnUiThread(new Runnable() { public void run() {
                if (destroyed) return;
                if (tts != null) try { tts.stop(); } catch (Exception ignored) {}
                if (live != null) live.stop();
                wv.loadUrl("https://" + HOST + "/www/index.html");
            }});
        }
        @JavascriptInterface public String appVersion() { return Updater.version(MainActivity.this); }
        @JavascriptInterface public void updCheck() { updater().check(); }
        @JavascriptInterface public void componentCheck(String id, String url) {
            Updater.look(id, url, new Updater.Answer() {
                public void on(final String i, final String body, final String error) {
                    runOnUiThread(new Runnable() { public void run() {
                        if (!destroyed) wv.evaluateJavascript("window.__comp&&__comp(" + LanLink.q(i) + "," + LanLink.q(body) + "," + LanLink.q(error) + ")", null);
                    }});
                }
            });
        }
        @JavascriptInterface public void updDownload() { updater().download(); }
        @JavascriptInterface public void updInstall() { runOnUiThread(new Runnable() { public void run() { updater().install(); } }); }
        /** rate 0.5..2 (1 normal), volume 0..1 */
        @JavascriptInterface public void ttsLanguage(final String lang) {
            runOnUiThread(new Runnable() { public void run() {
                String l = "fr".equals(lang) ? "fr" : "en";
                if (l.equals(ttsLang)) return;
                ttsLang = l;
                if (ttsState == 2) ttsApplyLanguage();
            }});
        }
        @JavascriptInterface public void ttsSpeakAt(final String text, final float rate, final float vol) {
            if (text == null) return;
            final String t = text.length() > 600 ? text.substring(0, 600) : text;
            runOnUiThread(new Runnable() { public void run() {
                if (destroyed) return;
                ttsRate = Math.max(.5f, Math.min(2f, rate)); ttsVol = Math.max(0f, Math.min(1f, vol));
                ttsSay(t);
            } });
        }
        @JavascriptInterface public void listenState() { voiceInput().state(); }
        @JavascriptInterface public void listenDownload() { voiceInput().download(); }
        @JavascriptInterface public void listenCancel() { voiceInput().cancelDownload(); }
        @JavascriptInterface public void listenDelete() { voiceInput().delete(); }
        @JavascriptInterface public void listenStart(final int id, final String grammar) {
            runOnUiThread(new Runnable() { public void run() { startListening(id, grammar); } });
        }
        @JavascriptInterface public void listenStop() {
            runOnUiThread(new Runnable() { public void run() { micGrammar = null; if (voiceInput != null) voiceInput.stop(); } });
        }
        @JavascriptInterface public void liveState() { live().state(); }
        @JavascriptInterface public void liveDownload() { live().download(); }
        @JavascriptInterface public void liveCancel() { live().cancelDownload(); }
        @JavascriptInterface public void liveDelete() { live().delete(); }
        @JavascriptInterface public void liveSpeak(int id, String text, String voice, float speed, float vol) { live().speak(id, text, voice, speed, vol); }
        @JavascriptInterface public void livePrepare(String text, String voice, float speed) { live().prepare(text, voice, speed); }
        @JavascriptInterface public void liveStop() { if (live != null) live.stop(); }
        @JavascriptInterface public void ttsStop() {
            runOnUiThread(new Runnable() { public void run() { ttsPending = null; if (tts != null && ttsState == 2) tts.stop(); } });
        }
        @JavascriptInterface public void lanLeave() {
            if (lan != null) lan.leave();
            runOnUiThread(new Runnable() { public void run() { nsdStopHost(); nsdStopFind(); } });
        }
    }
}
