/* Runs the theme breakdown off the UI thread: fsf/fsf-eval.wasm is Fairy-Stockfish's classical evaluation built for one
   thread (tools/breakdown/build.sh). It is a WASI module; it needs no files, so the few system calls are stand-ins.
   Message in: {id, fen}. Message out: {id, text, name} or {id, err}. */
let ready=null;
function load(){
 return ready||(ready=(async()=>{
  const r=await fetch('fsf/fsf-eval.wasm');if(!r.ok)throw new Error('HTTP '+r.status);
  const mod=await WebAssembly.compile(await r.arrayBuffer());
  let mem=null;const dv=()=>new DataView(mem.buffer),wasi={};
  for(const i of WebAssembly.Module.imports(mod))wasi[i.name]=()=>8;/* "bad file": nothing can be opened */
  Object.assign(wasi,{
   environ_sizes_get:(a,b)=>{dv().setUint32(a,0,true);dv().setUint32(b,0,true);return 0},environ_get:()=>0,
   clock_time_get:(id,p,out)=>{dv().setBigUint64(out,BigInt(Date.now())*1000000n,true);return 0},
   fd_write:(fd,iov,n,nw)=>{let t=0;for(let i=0;i<n;i++)t+=dv().getUint32(iov+8*i+4,true);dv().setUint32(nw,t,true);return 0},
   proc_exit:c=>{throw new Error('the evaluation stopped ('+c+')')}});
  const x=(await WebAssembly.instantiate(mod,{wasi_snapshot_preview1:wasi})).exports;mem=x.memory;x._initialize();
  const str=p=>{const u=new Uint8Array(mem.buffer);let e=p;while(u[e])e++;return new TextDecoder().decode(u.slice(p,e))};
  const name=str(x.engine_name());
  return fen=>{const b=new TextEncoder().encode(fen+'\0');if(b.length>256)throw new Error('bad position');
   new Uint8Array(mem.buffer).set(b,x.fen_buffer());return{text:str(x.eval_fen()),name}};
 })());
}
onmessage=async e=>{
 const{id,fen}=e.data;
 try{const run=await load();postMessage({id,...run(fen)})}
 catch(err){ready=null;postMessage({id,err:String(err&&err.message||err)})}
};
