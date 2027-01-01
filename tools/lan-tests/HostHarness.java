package app.chessonsurfaces;
// Runs LanLink as a hosting phone would, for tools/app-tests/web-guest-e2e.js: commands on stdin
// ("host", "leave", "send <json>"), events on stdout ("evt <type> <data>"). Files are served from app/src/main/assets.
import java.io.*;
import java.nio.file.*;
public class HostHarness {
  public static void main(String[] a) throws Exception {
    Path root = Paths.get(a.length > 0 ? a[0] : "app/src/main/assets");
    final PrintStream o = new PrintStream(new FileOutputStream(FileDescriptor.out), true, "UTF-8");
    LanLink L = new LanLink((t, d) -> { synchronized (o) { o.println("evt " + t + " " + d.replace('\n', ' ')); } }, p -> Files.newInputStream(root.resolve(p)));
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));
    for (String line; (line = in.readLine()) != null; ) {
      if (line.equals("host")) L.host(); else if (line.startsWith("host ")) L.host(line.substring(5).trim());
      else if (line.equals("leave")) L.leave();
      else if (line.startsWith("send ")) L.send(line.substring(5));
    }
    L.shutdown(); System.exit(0);
  }
}
