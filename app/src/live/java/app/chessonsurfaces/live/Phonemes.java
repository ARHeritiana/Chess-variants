package app.chessonsurfaces.live;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * English text -> Kokoro phoneme ids, after sherpa-onnx's Kokoro lexicon front end: words are looked up in the
 * lexicon, punctuation becomes its own token, and the sentence is wrapped in the pad token 0. Numbers, squares like
 * "e4", possessives and hyphenated words are handled here; anything else unknown is spelt out letter by letter.
 * Separate from Engine so that it can be tested without ONNX Runtime (tools/voice/live-test.sh).
 */
public final class Phonemes {
    private final File dir;
    final Map<String, Integer> tok = new HashMap<String, Integer>();
    private final Map<String, Map<String, byte[]>> lex = new HashMap<String, Map<String, byte[]>>();

    public Phonemes(File dir) throws IOException {
        this.dir = dir;
        BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(new File(dir, "tokens.txt")), "UTF-8"));
        try {
            for (String l; (l = r.readLine()) != null; ) {
                int k = l.lastIndexOf(' ');
                if (k < 0) continue;
                String t = k == 0 ? " " : l.substring(0, k);
                tok.put(t, Integer.parseInt(l.substring(k + 1).trim()));
            }
        } finally { r.close(); }
    }

    /** British voices (bf_, bm_) use the British lexicon */
    public static String lang(String voice) { return voice.startsWith("b") ? "gb" : "us"; }

    public synchronized void warm(String lang) throws IOException { lexicon(lang); }

    /** the ids, pad first and last, for the lexicon "us" or "gb" */
    public synchronized long[] ids(String text, String lang) throws IOException { return tokens(text, lang); }

    private Map<String, byte[]> lexicon(String lang) throws IOException {
        Map<String, byte[]> m = lex.get(lang);
        if (m != null) return m;
        m = new HashMap<String, byte[]>(1 << 18);
        BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(new File(dir, "lexicon-" + lang + ".txt")), "UTF-8"), 1 << 16);
        try {
            for (String l; (l = r.readLine()) != null; ) {
                String[] p = l.trim().split(" +");
                if (p.length < 2) continue;
                byte[] ids = new byte[p.length - 1];
                int k = 0;
                for (int i = 1; i < p.length; i++) { Integer t = tok.get(p[i]); if (t != null && t < 256) ids[k++] = (byte) (int) t; }
                if (k == 0) continue;
                if (k < ids.length) { byte[] c = new byte[k]; System.arraycopy(ids, 0, c, 0, k); ids = c; }
                String key = p[0].toLowerCase(Locale.ROOT);
                if (!m.containsKey(key)) m.put(key, ids);
            }
        } finally { r.close(); }
        lex.put(lang, m);
        return m;
    }

    private static final String[] ONES = {"zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
        "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"};
    private static final String[] TENS = {"", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"};

    static String number(long n) {
        if (n < 0) return "minus " + number(-n);
        if (n < 20) return ONES[(int) n];
        if (n < 100) return TENS[(int) (n / 10)] + (n % 10 != 0 ? " " + ONES[(int) (n % 10)] : "");
        if (n < 1000) return ONES[(int) (n / 100)] + " hundred" + (n % 100 != 0 ? " " + number(n % 100) : "");
        if (n < 1000000) return number(n / 1000) + " thousand" + (n % 1000 != 0 ? " " + number(n % 1000) : "");
        return Long.toString(n).replaceAll("(.)", "$1 ").trim().replace("0", "zero");
    }

    /** words, punctuation and spaces, as sherpa-onnx splits them */
    static List<String> split(String text) {
        String s = Normalizer.normalize(text, Normalizer.Form.NFC)
            .replace('\u2019', '\'').replace('\u2018', '\'').replace("\u2026", "...").replace("\u2013", ",").replace("\u2014", ",")
            .replace(':', ',').replace(';', ',');
        // 12.5% and the like
        StringBuilder w = new StringBuilder();
        List<String> out = new ArrayList<String>();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (Character.isWhitespace(c)) { flush(w, out); out.add(" "); }
            else if (c == ',' || c == '.' || c == '!' || c == '?') {
                // a decimal point stays inside the number
                if (c == '.' && w.length() > 0 && Character.isDigit(w.charAt(w.length() - 1)) && i + 1 < s.length() && Character.isDigit(s.charAt(i + 1))) { w.append(c); continue; }
                flush(w, out); out.add(String.valueOf(c));
            }
            else if (Character.isLetterOrDigit(c) || c == '\'' || c == '-' || c == '%' || c == '+' || c == '#' || c == '=') w.append(c);
            else { flush(w, out); out.add(" "); }
        }
        flush(w, out);
        return out;
    }

    private static void flush(StringBuilder w, List<String> out) { if (w.length() > 0) { out.add(w.toString()); w.setLength(0); } }

    /** pad, phonemes, pad */
    private long[] tokens(String text, String lang) throws IOException {
        Map<String, byte[]> L = lexicon(lang);
        List<String> ws = split(text);
        List<Integer> ids = new ArrayList<Integer>();
        Integer sp = tok.get(" ");
        int i = 0, n = ws.size();
        boolean lastSpace = true;
        while (i < n) {
            String x = ws.get(i);
            if (x.equals(" ")) { if (!lastSpace && sp != null) ids.add(sp); lastSpace = true; i++; continue; }
            if (x.equals(",") || x.equals(".") || x.equals("!") || x.equals("?")) {
                // no space before punctuation
                if (lastSpace && !ids.isEmpty() && sp != null && ids.get(ids.size() - 1).equals(sp)) ids.remove(ids.size() - 1);
                Integer t = tok.get(x); if (t != null) ids.add(t); lastSpace = false; i++; continue;
            }
            lastSpace = false;
            i++;
            word(x, L, ids, sp);
        }
        while (!ids.isEmpty() && sp != null && ids.get(ids.size() - 1).equals(sp)) ids.remove(ids.size() - 1);
        long[] a = new long[Math.min(ids.size(), 510) + 2];
        for (int k = 0; k < a.length - 2; k++) a[k + 1] = ids.get(k);
        return a;
    }

    private void word(String raw, Map<String, byte[]> L, List<Integer> ids, Integer sp) {
        String w = raw.toLowerCase(Locale.ROOT);
        byte[] p = L.get(w);
        if (p != null) { add(ids, p); return; }
        if (w.endsWith("%")) { word(w.substring(0, w.length() - 1), L, ids, sp); space(ids, sp); word("percent", L, ids, sp); return; }
        if (w.matches("[0-9]+")) { words(number(Long.parseLong(w.length() > 15 ? w.substring(0, 15) : w)), L, ids, sp); return; }
        if (w.matches("[0-9]+\\.[0-9]+")) { int d = w.indexOf('.'); words(number(Long.parseLong(w.substring(0, d))) + " point " + w.substring(d + 1).replaceAll("(.)", "$1 "), L, ids, sp); return; }
        if (w.matches("[a-h][1-8]")) { words(w.charAt(0) + " " + ONES[w.charAt(1) - '0'], L, ids, sp); return; }
        if (w.endsWith("'s") && w.length() > 2) {
            byte[] b = L.get(w.substring(0, w.length() - 2));
            if (b != null) { add(ids, b); suffixS(ids, b); return; }
        }
        if (inflected(w, L, ids)) return;
        if (w.indexOf('-') >= 0) { boolean first = true; for (String part : w.split("-+")) { if (part.length() == 0) continue; if (!first) space(ids, sp); word(part, L, ids, sp); first = false; } return; }
        String clean = w.replaceAll("[^a-z0-9']", "");
        if (clean.length() > 0 && !clean.equals(w)) { word(clean, L, ids, sp); return; }
        // unknown: say the letters (and digits)
        // (the letter a is "a" in the lexicon, the article, a weak schwa that is not heard when spelt: say its name)
        boolean first = true;
        for (char c : clean.toCharArray()) {
            if (c == '\'') continue;
            if (!first) space(ids, sp);
            first = false;
            if (Character.isDigit(c)) words(ONES[c - '0'], L, ids, sp);
            else if (c == 'a' && idOf("A") >= 0) { if (idOf("ˈ") >= 0) ids.add(idOf("ˈ")); ids.add(idOf("A")); }
            else { byte[] b = L.get(String.valueOf(c)); if (b != null) add(ids, b); }
        }
    }

    /** a word the lexicon lacks only because of its ending (mistakes, moments, defended): its stem plus the ending's sound */
    private boolean inflected(String w, Map<String, byte[]> L, List<Integer> ids) {
        int n = w.length();
        if (n > 3 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("'")) {
            byte[] b = L.get(w.substring(0, n - 1));
            if (b == null && n > 4 && w.endsWith("es")) b = L.get(w.substring(0, n - 2));
            if (b != null) { add(ids, b); suffixS(ids, b); return true; }
        }
        if (n > 4 && w.endsWith("ed")) {
            byte[] b = L.get(w.substring(0, n - 2));
            if (b == null) b = L.get(w.substring(0, n - 1));
            if (b != null) {
                add(ids, b);
                int l = b[b.length - 1];
                if (l == idOf("t") || l == idOf("d")) { ids.add(idOf("ɪ")); ids.add(idOf("d")); }
                else if (l == idOf("p") || l == idOf("k") || l == idOf("f") || l == idOf("s") || l == idOf("θ") || l == idOf("ʃ") || l == idOf("ʧ")) ids.add(idOf("t"));
                else ids.add(idOf("d"));
                return true;
            }
        }
        return false;
    }

    private int idOf(String t) { Integer v = tok.get(t); return v == null ? -1 : v; }

    private boolean sibilant(byte[] b) {
        if (b.length == 0) return false;
        int l = b[b.length - 1];
        return l == idOf("s") || l == idOf("z") || l == idOf("ʃ") || l == idOf("ʒ") || l == idOf("ʧ") || l == idOf("ʤ");
    }

    /** the possessive 's: "iz" after s, z, sh..., "s" after p, t, k, f, th, otherwise "z" */
    private void suffixS(List<Integer> ids, byte[] b) {
        int l = b.length == 0 ? -1 : b[b.length - 1];
        if (sibilant(b)) { ids.add(idOf("ɪ")); ids.add(idOf("z")); }
        else if (l == idOf("p") || l == idOf("t") || l == idOf("k") || l == idOf("f") || l == idOf("θ")) ids.add(idOf("s"));
        else ids.add(idOf("z"));
    }

    private void words(String s, Map<String, byte[]> L, List<Integer> ids, Integer sp) {
        boolean first = true;
        for (String w : s.split(" +")) { if (w.length() == 0) continue; if (!first) space(ids, sp); word(w, L, ids, sp); first = false; }
    }

    private static void space(List<Integer> ids, Integer sp) { if (sp != null && (ids.isEmpty() || !ids.get(ids.size() - 1).equals(sp))) ids.add(sp); }

    private static void add(List<Integer> ids, byte[] p) { for (byte x : p) ids.add(x & 0xff); }
}
