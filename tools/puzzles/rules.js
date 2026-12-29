// The app's own rules (step, adv, gen, attacked, check, apply, legal, parseFEN, insuffB), taken from www/js/app.js,
// so puzzles are generated and checked with exactly the move generator the app plays with.
const fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../../app/src/main/assets/www/js/app.js'),'utf8');
function fn(name){const i=src.indexOf('function '+name+'(');if(i<0)throw new Error('no '+name);let j=src.indexOf('{',i),d=0,k=j;for(;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(!d)break}}return src.slice(i,k+1)}
const code=['let mode="flat";',fn('step'),fn('adv'),fn('gen'),fn('attacked'),fn('check'),fn('apply'),fn('legal'),fn('castles'),fn('insuffB'),
 "const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';",fn('parseFEN'),
 'globalThis.R={setMode:m=>{mode=m},getMode:()=>mode,legal,apply,check,insuffB,parseFEN,START};'].join('\n');
const ctx=vm.createContext({Math,Array,Set,Map,Object,String,parseInt});ctx.globalThis=ctx;
vm.runInContext(code,ctx);
const R=ctx.R;
R.fen=s=>{const r=[];for(let y=0;y<8;y++){let t='',n=0;for(let x=0;x<8;x++){const p=s.b[y*8+x];if(p){if(n)t+=n;n=0;t+=p}else n++}if(n)t+=n;r.push(t)}
 return r.join('/')+' '+s.t+' '+(s.c||'-')+' '+(s.ep?'abcdefgh'[s.ep.sq[0]]+(8-s.ep.sq[1]):'-')+' '+(s.hm||0)+' 1'};
R.uci=m=>'abcdefgh'[m.fx]+(8-m.fy)+'abcdefgh'[m.tx]+(8-m.ty)+(m.pr&&m.pr!=='q'?m.pr:'');
/* engine moves never name a queen promotion; the app's puzzles write it as q */
R.uciP=(s,m)=>{const p=s.b[m.fy*8+m.fx];const pro=(p==='P'&&m.ty===0)||(p==='p'&&m.ty===7);return 'abcdefgh'[m.fx]+(8-m.fy)+'abcdefgh'[m.tx]+(8-m.ty)+(pro?(m.pr||'q'):'')};
R.find=(s,u)=>{const L=R.legal(s),fx='abcdefgh'.indexOf(u[0]),fy=8-+u[1],tx='abcdefgh'.indexOf(u[2]),ty=8-+u[3];const m=L.find(m=>m.fx===fx&&m.fy===fy&&m.tx===tx&&m.ty===ty);return m&&(u[4]?{...m,pr:u[4]}:m)};
module.exports=R;
