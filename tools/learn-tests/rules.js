/* Loads the app's own rules (app.js) in a sandbox, so lesson and drill checks use exactly the move generator the app plays with. */
const vm=require('vm'),fs=require('fs'),path=require('path');
const W=path.join(__dirname,'../../app/src/main/assets/www/js/');
function stub(){const f=function(){};return new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:stub(),set:()=>true,apply:()=>stub(),construct:()=>stub(),has:()=>true})}
function load(extra){
 const store={},ls={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
 const doc=stub();doc.getElementById=()=>stub();doc.querySelectorAll=()=>[];doc.querySelector=()=>stub();doc.createElement=()=>stub();doc.addEventListener=()=>{};doc.documentElement=stub();doc.fonts=undefined;
 const c=vm.createContext({Pieces:{url:()=>'',img:()=>null,use(){},svgOf(){}},document:doc,localStorage:ls,performance:{now:()=>Date.now()},navigator:{},setInterval:()=>0,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,console,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener(){},Date,Math,JSON,Promise,Map,Set,Array,Object,String,Number,Float32Array,Int16Array,Uint16Array,Int32Array,Uint8Array,Int8Array,TextDecoder,fetch:()=>Promise.reject(new Error('x')),Worker:function(){throw new Error('no')}});
 c.window=c;c.globalThis=c;
 for(const f of['i18n.js','theme.js','maia.js','maia-proxy.js','sf.js','engine.js','engine-proxy.js','app.js'].concat(extra||[]))vm.runInContext(fs.readFileSync(W+f,'utf8'),c,{filename:f});
 const ev=x=>vm.runInContext(x,c);
 /* rules under a surface: mode is the app's global, set only for the call */
 const R={c,ev,
  fen:f=>c.parseFEN(f),
  with(m,fn){const m0=vm.runInContext('mode',c);vm.runInContext('mode='+JSON.stringify(m),c);try{return fn()}finally{vm.runInContext('mode='+JSON.stringify(m0),c)}},
  legal:(m,s)=>R.with(m,()=>c.legal(s)),
  check:(m,s,w)=>R.with(m,()=>c.check(s,w)),
  apply:(s,mv)=>c.apply(s,mv),
  uci:u=>({fx:'abcdefgh'.indexOf(u[0]),fy:8-+u[1],tx:'abcdefgh'.indexOf(u[2]),ty:8-+u[3],pr:u[4]}),
  find:(m,s,u)=>{const q=R.uci(u),L=R.legal(m,s),x=L.find(a=>a.fx===q.fx&&a.fy===q.fy&&a.tx===q.tx&&a.ty===q.ty);return x?(q.pr?{...x,pr:q.pr}:x):null},
  sq:(x,y)=>'abcdefgh'[x]+(8-y),
  toU:a=>R.sq(a.fx,a.fy)+R.sq(a.tx,a.ty)+(a.pr||''),
 };
 return R;
}
module.exports={load,W};
