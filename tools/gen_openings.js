#!/usr/bin/env node
/* Builds www/js/openings-data.js for the opening explorer.
   node tools/gen_openings.js <folder with a.tsv … e.tsv> [--engine MS]

   Names: the lichess chess-openings data set (github.com/lichess-org/chess-openings, CC0), one line per named opening:
   ECO code, name, moves as PGN. Every line is replayed with the app's own rules (app.js), so a move the app would not
   accept fails the build. The moves are stored as a tree of UCI moves from the start position; the app matches
   positions (transpositions included) when the explorer opens.

   --engine MS: also searches every first move of the Cylinder and Bounce surfaces with the built-in engine for MS ms
   (default 1500), so the explorer can show them at once. Without it the previous engine table is kept. */
const vm=require('vm'),fs=require('fs'),path=require('path');
const W=path.join(__dirname,'../app/src/main/assets/www/js/'),OUT=W+'openings-data.js';
const args=process.argv.slice(2),dir=args[0];
if(!dir){console.error('usage: node tools/gen_openings.js <folder with a.tsv … e.tsv> [--engine MS]');process.exit(2)}
const ei=args.indexOf('--engine'),engMs=ei>=0?(+args[ei+1]||1500):0;

/* the app's rules in a sandbox (same stubs as tools/app-tests/replay.js) */
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
const doc=stub();doc.getElementById=()=>stub();doc.querySelectorAll=()=>[];doc.querySelector=()=>stub();doc.createElement=()=>stub();doc.addEventListener=()=>{};doc.documentElement=stub();doc.fonts=undefined;
const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},Date,Math,JSON,Promise,Map,Set,Array,Object,String,Number,Float32Array,Int8Array,Int16Array,Uint16Array,Int32Array,Uint32Array,TextDecoder,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
c.window=c;c.globalThis=c;
for(const f of['i18n.js','theme.js','maia.js','maia-proxy.js','sf.js','engine.js','app.js'])vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
const A=vm.runInContext('({legal,apply,san,check,parseFEN,START,setMode:m=>{mode=m}})',c);
const start=()=>A.parseFEN(A.START).s,FL='abcdefgh';
const uciOf=(P,m)=>{const p=P.b[m.fy*8+m.fx],pr=(p==='P'&&m.ty===0)||(p==='p'&&m.ty===7)?(m.pr||'q'):'';return FL[m.fx]+(8-m.fy)+FL[m.tx]+(8-m.ty)+pr};

/* ───── names ───── */
const rows=[];
for(const f of['a','b','c','d','e']){
 const t=fs.readFileSync(path.join(dir,f+'.tsv'),'utf8').split('\n');
 if(t[0].trim()!=='eco\tname\tpgn')throw new Error(f+'.tsv: unexpected header '+t[0]);
 for(const l of t.slice(1)){if(!l.trim())continue;const [eco,name,pgn]=l.split('\t');rows.push({eco,name,pgn})}
}
A.setMode('flat');
const root={u:'',e:[],k:[]},fams=[],famI=new Map(),ents=[];let bad=0;
for(const r of rows){
 const toks=r.pgn.replace(/\d+\.(\.\.)?/g,' ').trim().split(/\s+/).filter(Boolean);
 let P=start(),node=root,ok=true;
 for(const tk of toks){
  const L=A.legal(P),want=tk.replace(/[+#!?]+$/,'');
  const m=L.map(x=>{const p=P.b[x.fy*8+x.fx];return(p==='P'&&x.ty===0)||(p==='p'&&x.ty===7)?['q','r','b','n'].map(pr=>({...x,pr})):[x]}).flat()
   .find(x=>A.san(P,x,L)===want);
  if(!m){console.error('cannot play',tk,'in',r.eco,r.name,'|',r.pgn);ok=false;bad++;break}
  const u=uciOf(P,m);let ch=node.k.find(n=>n.u===u);
  if(!ch){ch={u,e:[],k:[]};node.k.push(ch)}
  node=ch;P=A.apply(P,m);
 }
 if(!ok)continue;
 const ci=r.name.indexOf(':'),fam=ci<0?r.name:r.name.slice(0,ci),vr=ci<0?'':r.name.slice(ci+1).trim();
 if(!famI.has(fam)){famI.set(fam,fams.length);fams.push(fam)}
 node.e.push(ents.length);ents.push([r.eco,famI.get(fam),vr]);
}
if(bad){console.error(bad+' line(s) could not be replayed');process.exit(1)}
/* compact tree: [uci, entry or -1, child, child, …]; the root has no move */
const enc=n=>[n.u,n.e.length?n.e[0]:-1].concat(n.k.map(enc));
let nodes=0;(function cnt(n){nodes++;n.k.forEach(cnt)})(root);

/* ───── engine table for the variant surfaces: every first move, searched by the built-in engine ───── */
let eng=null;
const old=fs.existsSync(OUT)?fs.readFileSync(OUT,'utf8').match(/^OPEN_DATA\.eng=(.*);$/m):null;
if(engMs){
 eng={ms:engMs,engine:'built-in (JS)',pos:{}};
 for(const md of['cyl','bs','ba']){
  A.setMode(md);vm.runInContext('Eng.setMode('+JSON.stringify(md)+')',c);
  const P=start(),L=A.legal(P),out=[];
  for(const m of L){
   const Q=A.apply(P,m);c.__Q=Q;
   const r=vm.runInContext('Eng.search(__Q,{ms:'+engMs+',maxDepth:64,noise:0})',c);
   out.push([uciOf(P,m),r?-r.cp:0,r?r.depth:0]);
  }
  out.sort((a,b)=>b[1]-a[1]);
  eng.pos[md]=out;console.error(md,out.slice(0,5).map(x=>x[0]+' '+x[1]+' d'+x[2]).join(', '));
 }
 A.setMode('flat');
}else if(old)eng=JSON.parse(old[1]);

const head='/* Generated by tools/gen_openings.js: do not edit by hand.\n   Opening names: lichess-org/chess-openings (CC0 1.0, public domain), '+rows.length+' named lines, '+nodes+' positions.\n   t = tree of UCI moves from the start position: [move, name or -1, children…]; n = [ECO, family, variation]; f = families.\n   eng = the built-in engine\'s view of every first move on the Cylinder and Bounce surfaces: [move, centipawns for the mover, depth]. */\n';
let js=head+'var OPEN_DATA={f:'+JSON.stringify(fams)+',\nn:'+JSON.stringify(ents)+',\nt:'+JSON.stringify(enc(root))+'};\n';
if(eng)js+='OPEN_DATA.eng='+JSON.stringify(eng)+';\n';
fs.writeFileSync(OUT,js);
console.error('wrote',path.relative(process.cwd(),OUT),(js.length/1024).toFixed(0)+' KB,',rows.length,'lines,',nodes,'positions,',fams.length,'families');
