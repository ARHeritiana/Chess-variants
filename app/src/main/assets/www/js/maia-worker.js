/* Maia's network runs here so the 25M-multiply forward pass never blocks the UI thread. */
let chain=Promise.resolve();
importScripts('maia.js','maia3.js');
let net3=null;
const bytes=async u=>{const r=await fetch((self.MAIA_BASE||'')+u);if(!r.ok)throw new Error('HTTP '+r.status+' '+u);return r.arrayBuffer()};
const load3=()=>net3||(net3=Promise.all([bytes('js/maia3.wasm'),bytes('maia3/maia3.bin')]).then(([w,b])=>Maia3Core.open(w,b)).catch(e=>{net3=null;throw e}));
async function handle(m){
 let r=null,err=null;
 try{
  if(m.cmd==='init'){self.MAIA_BASE=m.base;r=true}
  else if(m.cmd==='human'){r=Maia3Core.pairs(await load3(),m.hist,m.legal,m.elo)}
  else if(m.cmd==='load3'){await load3();r=true}
  else{
   const net=await MaiaCore.load(m.elo);
   if(m.cmd==='load')r=true;
   else if(m.cmd==='pick'){const p=MaiaCore.pick(net,m.hist,m.legal,m.opt);r=p&&{move:p.move}}
   else if(m.cmd==='analyse')r=MaiaCore.analyse(net,m.hist,m.legal,m.played);
  }
 }catch(e){err=String(e&&e.message||e)}
 postMessage({id:m.id,r,err});
}
onmessage=e=>{chain=chain.then(()=>handle(e.data))};
