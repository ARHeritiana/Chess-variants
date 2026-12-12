/* Kokoro voice for Chess Variants: runs in a module Web Worker so speaking never stalls the board.
   Everything it loads is local: the scripts next to this file, and the model, voices and ONNX runtime that the app
   downloaded once (Settings > Voice) and serves at /www/kokoro/. Nothing is fetched from the internet here.
   Messages in:  {t:'load'}  {t:'say',id,text,voice,speed}
   Messages out: {t:'ready'} {t:'audio',id,pcm:Float32Array,rate} {t:'error',id?,why} */
import {KokoroTTS} from './kokoro.js';
import {env} from './transformers.min.js';

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = '/www/kokoro/';
env.useBrowserCache = false;
const W = env.backends.onnx.wasm;
// The runtime's JavaScript glue is built into transformers.min.js; only its WebAssembly file is downloaded.
W.wasmPaths = {wasm: '/www/kokoro/ort-wasm-simd-threaded.jsep.wasm'};
W.numThreads = 1; // the page is not cross-origin isolated, so no threads
W.proxy = false;

let tts = null, loading = null;
function load() {
  if (!loading) loading = KokoroTTS.from_pretrained('m', {dtype: 'q8', device: 'wasm'})
    .then(t => { tts = t; postMessage({t: 'ready'}); return t; })
    .catch(e => { loading = null; postMessage({t: 'error', why: String(e && e.message || e)}); throw e; });
  return loading;
}

// One sentence at a time, in order, so a long review comment starts playing before it is all made.
let queue = Promise.resolve();
onmessage = ev => {
  const m = ev.data || {};
  if (m.t === 'load') { load().catch(() => {}); return; }
  if (m.t !== 'say') return;
  queue = queue.then(async () => {
    try {
      const t = await load();
      const a = await t.generate(String(m.text || '').slice(0, 600), {voice: m.voice || 'af_heart', speed: m.speed || 1});
      const pcm = a.audio instanceof Float32Array ? a.audio : new Float32Array(a.audio);
      postMessage({t: 'audio', id: m.id, pcm, rate: a.sampling_rate || 24000}, [pcm.buffer]);
    } catch (e) {
      postMessage({t: 'error', id: m.id, why: String(e && e.message || e)});
    }
  });
};
