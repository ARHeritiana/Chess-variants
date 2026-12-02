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
import android.os.Bundle;
import android.os.Vibrator;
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

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        sp = getSharedPreferences("cos", MODE_PRIVATE);
        keepAwake = sp.getBoolean("keep", true);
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
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
        });
        applyKeepAwake();
        if (b != null) wv.restoreState(b); else wv.loadUrl("https://" + HOST + "/www/index.html");
    }

    private WebResourceResponse serve(String host, String path) {
        if (!HOST.equals(host) || path == null || !path.startsWith("/www/"))
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
        try {
            InputStream in = getAssets().open(path.substring(1));
            String mime = path.endsWith(".html") ? "text/html" : path.endsWith(".css") ? "text/css"
                : path.endsWith(".js") ? "application/javascript" : path.endsWith(".wasm") ? "application/wasm" : path.endsWith(".woff2") ? "font/woff2"
                : path.endsWith(".svg") ? "image/svg+xml" : path.endsWith(".png") ? "image/png" : "application/octet-stream";
            return new WebResourceResponse(mime, "UTF-8", in);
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

    @Override protected void onResume() { super.onResume(); wv.onResume(); wv.evaluateJavascript("window.__resume&&__resume()", null); applyKeepAwake(); applyImmersive(); }
    @Override protected void onPause() { wv.onPause(); super.onPause(); }
    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); wv.saveState(o); }
    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        wv.evaluateJavascript("window.__sysMode&&__sysMode()", null);
    }
    @Override protected void onDestroy() {
        destroyed = true;
        nsdStopHost(); nsdStopFind();
        if (lan != null) lan.shutdown();
        wv.destroy(); super.onDestroy();
    }

    /* ───────── play against another device on the same network (see LanLink and www/js/lan.js) ───────── */
    /** Passes a network event to the page: window.__lan(type, data). */
    private void toPage(final String type, final String data) {
        runOnUiThread(new Runnable() { public void run() {
            if (destroyed) return;
            wv.evaluateJavascript("window.__lan&&__lan(" + LanLink.q(type) + "," + LanLink.q(data) + ")", null);
        }});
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
            si.setServiceName("Chess Variants " + Build.MODEL);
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
                        toPage("found", "{\"id\":" + LanLink.q(si.getServiceName()) + ",\"name\":" + LanLink.q(si.getServiceName().replaceFirst("^Chess Variants ", ""))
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
        @JavascriptInterface public void menuState(boolean open) { menuOpen = open; }
        @JavascriptInterface public String lanName() { return Build.MODEL == null ? "Android" : Build.MODEL; }
        @JavascriptInterface public void lanHost() {
            runOnUiThread(new Runnable() { public void run() { nsdStopFind(); } });
            lan().host();
        }
        @JavascriptInterface public void lanFind() {
            lan().leave();
            runOnUiThread(new Runnable() { public void run() { nsdStopHost(); nsdFind(); } });
        }
        @JavascriptInterface public void lanStopFind() { runOnUiThread(new Runnable() { public void run() { nsdStopFind(); } }); }
        @JavascriptInterface public void lanJoin(String host, int port) {
            if (host == null || host.trim().isEmpty()) return;
            runOnUiThread(new Runnable() { public void run() { nsdStopHost(); } });
            lan().join(host.trim(), port);
        }
        @JavascriptInterface public void lanSend(String line) { if (line != null && lan != null) lan.send(line); }
        @JavascriptInterface public void lanLeave() {
            if (lan != null) lan.leave();
            runOnUiThread(new Runnable() { public void run() { nsdStopHost(); nsdStopFind(); } });
        }
    }
}
