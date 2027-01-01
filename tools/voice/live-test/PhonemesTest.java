import app.chessonsurfaces.live.Phonemes;
import java.io.File;
import java.util.Arrays;

/* The live voice's text front end (app/src/live/java/.../Phonemes.java) on a small lexicon:
   java -cp CLASSES:. PhonemesTest DIR   (tools/voice/live-test.sh builds and runs it) */
public class PhonemesTest {
    static int fails = 0;
    static void ok(boolean c, String m) { System.out.println((c ? "ok  " : "FAIL: ") + m); if (!c) fails++; }
    public static void main(String[] a) throws Exception {
        Phonemes p = new Phonemes(new File(a[0]));
        long[] x = p.ids("Knight takes e6.", "us");
        ok(x[0] == 0 && x[x.length - 1] == 0, "wrapped in the pad token");
        ok(Arrays.equals(p.ids("Knight takes e6.", "us"), p.ids("knight takes e six.", "us")), "a square is said as its letter and number");
        ok(Arrays.equals(p.ids("That just hangs the knight", "us"), p.ids("That  just hangs  the knight", "us")), "extra spaces change nothing");
        long[] c = p.ids("Blunder, check!", "us");
        ok(c[c.length - 2] == 5 && contains(c, 3), "punctuation is kept: comma and exclamation mark");
        ok(Arrays.equals(p.ids("Blunder , check", "us"), p.ids("Blunder, check", "us")), "no space before punctuation");
        ok(Arrays.equals(p.ids("21", "us"), p.ids("twenty one", "us")), "numbers are said in words");
        ok(Arrays.equals(p.ids("5%", "us"), p.ids("five percent", "us")), "percent");
        ok(p.ids("White's bishop", "us").length > p.ids("White bishop", "us").length, "a possessive adds its s sound");
        ok(p.ids("bab", "us").length > 4, "an unknown word is spelt, not dropped");
        ok(p.ids("mistakes", "us").length == p.ids("mistake", "us").length + 1, "a plural missing from the lexicon is its word plus s, not spelt");
        ok(p.ids("moments", "us").length == p.ids("moment", "us").length + 1, "moments: stem plus z");
        ok(p.ids("defended", "us").length == p.ids("defend", "us").length + 2, "defended: stem plus id");
        ok(p.ids("xab", "us").length > p.ids("mistakes", "us").length - 4 && contains(p.ids("xab", "us"), 156), "the letter a is spelt with its name, stressed, not a weak vowel");
        ok(p.ids("", "us").length == 2, "nothing to say: only the pads");
        System.out.println(fails == 0 ? "all live text checks passed" : fails + " failed");
        System.exit(fails == 0 ? 0 : 1);
    }
    static boolean contains(long[] a, long v) { for (long x : a) if (x == v) return true; return false; }
}
