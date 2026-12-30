/* Every outside piece this app relies on, the version or date it was taken at, and where a newer one would show. Read by
   the app (updates of the parts, Settings > Updates, components-ui.js) and by the weekly repository check
   (tools/updates/check.js). When one of them is updated here, change its "have".
   kind: npm / maven: "have" is a version. commit: the newest commit of a repository (of one path, if given) is later than
   the day "have". sha: the newest commit is not "have". release: the newest GitHub release is later than the day "have".
   model: a Hugging Face model changed after the day "have". month: the Lichess database has a later month than "have". */
const COMPONENTS=[
 {id:'stockfish',name:'Stockfish.js',use:'moves and scores',kind:'npm',pkg:'stockfish',have:'19.0.2'},
 {id:'fairy',name:'Fairy-Stockfish evaluation',use:'theme breakdown',kind:'commit',repo:'fairy-stockfish/Fairy-Stockfish',path:'src/evaluate.cpp',have:'2026-12-28'},
 {id:'maia',name:'Maia networks',use:'the Maia opponent and reviews',kind:'commit',repo:'CSSLab/maia-chess',path:'maia_weights',have:'2026-12-28'},
 {id:'maia3',name:'Maia-3',use:'the bots',kind:'model',model:'UofTCSSLab/Maia3-ablate-3M',have:'2026-05-23'},
 {id:'kokoro',name:'Kokoro voice model',use:'voices',kind:'model',model:'hexgrad/Kokoro-82M',have:'2026-12-28'},
 {id:'kokoro-onnx',name:'kokoro-onnx',use:'the voice model’s export',kind:'release',repo:'thewh1teagle/kokoro-onnx',have:'2026-12-28'},
 {id:'sherpa',name:'sherpa-onnx',use:'the live voice’s word lists',kind:'release',repo:'k2-fsa/sherpa-onnx',have:'2026-12-28'},
 {id:'onnxruntime',name:'ONNX Runtime',use:'the live voice',kind:'maven',group:'com/microsoft/onnxruntime/onnxruntime-android',have:'1.32.0'},
 {id:'vosk',name:'Vosk',use:'voice moves',kind:'maven',group:'com/alphacephei/vosk-android',have:'0.3.75'},
 {id:'vosk-model',name:'Vosk English model',use:'voice moves',kind:'commit',repo:'alphacep/vosk-android-demo',path:'models/src/main/assets/model-en-us',have:'2026-12-29'},
 {id:'jna',name:'JNA',use:'voice moves',kind:'maven',group:'net/java/dev/jna/jna',have:'5.18.1'},
 {id:'openings',name:'Lichess opening names',use:'opening names and explorer',kind:'sha',repo:'lichess-org/chess-openings',have:'48a8c0e'},
 {id:'lichess-db',name:'Lichess game database',use:'opening setups, puzzles, lessons, bot strengths',kind:'month',have:'2026-11'},
 {id:'accuracy',name:'Lichess accuracy formula',use:'review accuracy',kind:'commit',repo:'lichess-org/lila',path:'modules/analyse/src/main/AccuracyPercent.scala',have:'2026-12-28'},
 {id:'advice',name:'Lichess move-label rule',use:'review labels',kind:'commit',repo:'lichess-org/lila',path:'modules/tree/src/main/Advice.scala',have:'2026-12-28'},
 {id:'phases',name:'Lichess game-phase rule',use:'review by phase',kind:'commit',repo:'lichess-org/scalachess',path:'core/src/main/scala/Divider.scala',have:'2026-12-28'},
 {id:'structures',name:'Chess Lab pawn structures',use:'opening setups',kind:'commit',repo:'tung1883/chess-lab',path:'crates/analysis/src/structure.rs',have:'2026-12-28'}
];
const Components=(()=>{
 const url=c=>c.kind==='npm'?'https://registry.npmjs.org/'+c.pkg+'/latest'
  :c.kind==='maven'?'https://repo1.maven.org/maven2/'+c.group+'/maven-metadata.xml'
  :c.kind==='commit'||c.kind==='sha'?'https://api.github.com/repos/'+c.repo+'/commits?per_page=1'+(c.path?'&path='+c.path:'')
  :c.kind==='release'?'https://api.github.com/repos/'+c.repo+'/releases/latest'
  :c.kind==='model'?'https://huggingface.co/api/models/'+c.model
  :'https://database.lichess.org/standard/list.txt';
 /* a is a later version than b */
 function later(a,b){const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);
  for(let i=0;i<Math.max(x.length,y.length);i++)if((x[i]||0)!==(y[i]||0))return(x[i]||0)>(y[i]||0);return false}
 const day=s=>{const d=String(s||'').slice(0,10);if(!/^\d{4}-\d\d-\d\d$/.test(d))throw new Error('no date');return d};
 const version=s=>{if(!/^\d+(\.\d+)+$/.test(String(s)))throw new Error('no version');return String(s)};
 /* what the source answered -> {newer: true/false, found: a short text}; throws when the answer is not as expected */
 function read(c,body){
  if(c.kind==='npm'){const v=version(JSON.parse(body).version);return{newer:later(v,c.have),found:v}}
  if(c.kind==='maven'){const v=version((/<release>([^<]+)<\/release>/.exec(body)||[])[1]);return{newer:later(v,c.have),found:v}}
  if(c.kind==='commit'){const d=day(JSON.parse(body)[0].commit.committer.date);return{newer:d>c.have,found:d}}
  if(c.kind==='sha'){const h=String(JSON.parse(body)[0].sha).slice(0,7);if(!/^[0-9a-f]{7}$/.test(h))throw new Error('no commit');return{newer:h!==c.have,found:h}}
  if(c.kind==='release'){const j=JSON.parse(body),d=day(j.published_at),t=String(j.tag_name).replace(/[^\w.+-]/g,'').slice(0,30);return{newer:d>c.have,found:t+' ('+d+')'}}
  if(c.kind==='model'){const d=day(JSON.parse(body).lastModified);return{newer:d>c.have,found:d}}
  const m=/lichess_db_standard_rated_(\d{4}-\d\d)/.exec(body);if(!m)throw new Error('no month');return{newer:m[1]>c.have,found:m[1]};
 }
 return{url,read,later};
})();
if(typeof module!=='undefined')module.exports={COMPONENTS,Components};
