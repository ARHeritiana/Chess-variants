package android.net.wifi;

/** Compile-only stub (see app/src/stubs/README.md): the members of the real class that the app uses. */
public class WifiManager {
    public void startLocalOnlyHotspot(LocalOnlyHotspotCallback callback, android.os.Handler handler) { throw new RuntimeException("Stub!"); }

    public static class LocalOnlyHotspotCallback {
        public static final int ERROR_NO_CHANNEL = 1;
        public static final int ERROR_GENERIC = 2;
        public static final int ERROR_INCOMPATIBLE_MODE = 3;
        public static final int ERROR_TETHERING_DISALLOWED = 4;
        public LocalOnlyHotspotCallback() {}
        public void onStarted(LocalOnlyHotspotReservation reservation) {}
        public void onStopped() {}
        public void onFailed(int reason) {}
    }

    public class LocalOnlyHotspotReservation implements AutoCloseable {
        public WifiConfiguration getWifiConfiguration() { throw new RuntimeException("Stub!"); }
        public SoftApConfiguration getSoftApConfiguration() { throw new RuntimeException("Stub!"); }
        @Override public void close() { throw new RuntimeException("Stub!"); }
    }
}
