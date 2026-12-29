package app.chessonsurfaces;
// Applies deltas made by tools/apkdelta.py with the app's ApkDelta and checks the result byte for byte.
// Run: tools/update-tests/run.sh [OLD.apk NEW.apk]
import java.io.*;
import java.nio.file.*;
public class ApkDeltaTest {
  public static void main(String[] a) throws Exception {
    int bad = 0;
    for (int i = 0; i + 2 < a.length; i += 3) {
      File old = new File(a[i]), out = File.createTempFile("apkdelta", ".bin");
      try (InputStream d = new FileInputStream(a[i + 1])) { ApkDelta.apply(old, d, out, 200L << 20, null); }
      boolean ok = Files.mismatch(out.toPath(), Paths.get(a[i + 2])) == -1 && ApkDelta.sha256(out).equals(ApkDelta.sha256(new File(a[i + 2])));
      System.out.println((ok ? "ok   " : "FAIL ") + a[i + 2] + " (delta " + new File(a[i + 1]).length() + " bytes)");
      if (!ok) bad++;
      out.delete();
    }
    // a delta for another APK must be refused, not produce garbage
    try (InputStream d = new FileInputStream(a[1])) {
      File tiny = File.createTempFile("tiny", ".apk"); Files.write(tiny.toPath(), new byte[10]);
      ApkDelta.apply(tiny, d, File.createTempFile("out", ".apk"), 200L << 20, null);
      System.out.println("FAIL delta applied to the wrong base"); bad++;
    } catch (IOException e) { System.out.println("ok   wrong base refused: " + e.getMessage()); }
    if (bad > 0) System.exit(1);
    System.out.println("ALL OK");
  }
}
