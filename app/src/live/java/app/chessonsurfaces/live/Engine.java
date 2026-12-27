package app.chessonsurfaces.live;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;

import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.LongBuffer;
import java.util.HashMap;
import java.util.Map;

/**
 * Kokoro-82M speaking any English sentence, run by ONNX Runtime (the "live" voice, Settings > Voice).
 *
 * This class and ONNX Runtime's Java classes are built into assets/live/engine.dex (build.sh), which the app loads with
 * its own class loader, so that ONNX Runtime's native libraries come from the voice pack the user downloaded rather than
 * from the APK. The pack (tools/voice/live-pack.py) holds: model.onnx (Kokoro v1.0, int8), tokens.txt (the model's
 * phoneme ids), lexicon-us.txt and lexicon-gb.txt (word -> phonemes, from the misaki dictionaries via sherpa-onnx) and
 * voices/NAME.bin (510 x 256 float32 style vectors, little-endian, one per voice).
 * Text -> phonemes: Phonemes.
 */
public final class Engine {
    private final OrtEnvironment env;
    private final OrtSession ses;
    private final File dir;
    private final Phonemes ph;
    private final Map<String, float[]> voices = new HashMap<String, float[]>();

    public Engine(String path, int threads) throws Exception {
        dir = new File(path);
        ph = new Phonemes(dir);
        env = OrtEnvironment.getEnvironment();
        OrtSession.SessionOptions o = new OrtSession.SessionOptions();
        o.setIntraOpNumThreads(Math.max(1, threads));
        o.setInterOpNumThreads(1);
        o.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
        ses = env.createSession(new File(dir, "model.onnx").getPath(), o);
    }

    /** The audio (24 kHz, -1..1) for one sentence. speed 1 is normal. */
    public synchronized float[] synth(String text, String voice, float speed) throws Exception {
        long[] ids = ph.ids(text, Phonemes.lang(voice));
        if (ids.length <= 2) return new float[0];
        float[] v = voice(voice);
        int n = Math.min(ids.length - 2, 509);
        float[] style = new float[256];
        System.arraycopy(v, n * 256, style, 0, 256);
        OnnxTensor a = OnnxTensor.createTensor(env, LongBuffer.wrap(ids), new long[]{1, ids.length});
        OnnxTensor b = OnnxTensor.createTensor(env, FloatBuffer.wrap(style), new long[]{1, 256});
        OnnxTensor c = OnnxTensor.createTensor(env, FloatBuffer.wrap(new float[]{speed}), new long[]{1});
        try {
            Map<String, OnnxTensor> in = new HashMap<String, OnnxTensor>();
            in.put("tokens", a); in.put("style", b); in.put("speed", c);
            OrtSession.Result res = ses.run(in);
            try {
                Object out = res.get(0).getValue();
                if (out instanceof float[]) return (float[]) out;
                if (out instanceof float[][]) return ((float[][]) out)[0];
                throw new IOException("unexpected model output");
            } finally { res.close(); }
        } finally { a.close(); b.close(); c.close(); }
    }

    /** load the lexicon and the voice ahead of the first sentence */
    public synchronized void warm(String voice) throws Exception { ph.warm(Phonemes.lang(voice)); voice(voice); }

    public synchronized void close() {
        try { ses.close(); } catch (Exception e) { }
    }

    private float[] voice(String name) throws IOException {
        float[] v = voices.get(name);
        if (v != null) return v;
        if (!name.matches("[a-z]{2}_[a-z]+")) throw new IOException("bad voice name");
        File f = new File(dir, "voices/" + name + ".bin");
        byte[] b = new byte[(int) f.length()];
        DataInputStream in = new DataInputStream(new FileInputStream(f));
        try { in.readFully(b); } finally { in.close(); }
        if (b.length != 510 * 256 * 4) throw new IOException("bad voice file");
        v = new float[510 * 256];
        ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(v);
        voices.put(name, v);
        return v;
    }
}
