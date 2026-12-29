/* lines of a pzstd file (skippable frame with the size, then a frame), tolerating a cut end */
const fs=require('fs'),zlib=require('zlib');
exports.lines=function(path,fn){
 const fd=fs.openSync(path,'r');let off=0,rest='';const h=Buffer.alloc(12);
 for(;;){
  if(fs.readSync(fd,h,0,12,off)<12||h.readUInt32LE(0)!==0x184D2A50)break;
  const n=h.readUInt32LE(8),b=Buffer.alloc(n);if(fs.readSync(fd,b,0,n,off+12)<n)break;off+=12+n;
  const t=rest+zlib.zstdDecompressSync(b).toString(),L=t.split('\n');rest=L.pop();
  for(const l of L)if(fn(l)===false)return;
 }
};
