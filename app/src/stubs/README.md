Compile-time stand-ins for Android APIs newer than the platform `build.sh` compiles against (the Debian package
ships API 23). They are only on javac's classpath, ahead of android.jar, and are **not** packaged: at run time the
device's real classes are used, and the app only calls these APIs after checking `Build.VERSION.SDK_INT`.
Keep the signatures identical to the real SDK.

- `android.net.wifi.WifiManager`: `startLocalOnlyHotspot` and its callback/reservation (API 26), used to create
  a Wi-Fi network for a guest without the app.
- `android.net.wifi.SoftApConfiguration`: hotspot name and password (API 30).
