/* Chess Variants — piece sets.
   Two sets:  merida (book diagrams, Scoresheet)  ·  classic (flat cburnett, Club and Walnut).
   Each set turns a piece letter (PNBRQK white, pnbrqk black) into an SVG string on a 45x45 grid.
   Colours come from the look's `pc` block:  wf/ws  white fill/stroke,  bf/bs  black fill/stroke,  bd  black detail.
   Pieces.use(pc) builds the 12 images once per theme; Pieces.img(p) is what the canvas draws, Pieces.url(p) is for <img> tags. */
(function(){
const NS='xmlns="http://www.w3.org/2000/svg"',KINDS='pnbrqk';

/* ───────── helpers ───────── */
function svgWrap(inner){return '<svg '+NS+' viewBox="0 0 45 45" width="180" height="180">'+inner+'</svg>'}
function classicSVG(p,K){
 const white=p<'a',src=window.PIECES_CLASSIC[white?p:p.toLowerCase()===p?p:p];
 return svgWrap(src&&src.replace(/@([DLM])/g,(m,t)=>white?(t==='D'?K.s:K.f):(t==='D'?K.f:K.d)));
}
const BUILD={merida:p=>window.PIECES_MERIDA[p],classic:classicSVG};

/* ───────── per-theme cache ───────── */
let IM={},UR={},cur='';
function colours(pc,white){
 return white?{f:pc.wf,s:pc.ws,d:pc.ws}:{f:pc.bf,s:pc.bs,d:pc.bd||pc.bs};
}
function svgOf(set,p,pc){return (BUILD[set]||BUILD.classic)(p,colours(pc,p<'a'))}
const dataUrl=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
/* use(pc): (re)builds the 12 piece images for a theme; cb runs once they are decoded */
function use(pc,cb){
 const key=pc.set+'|'+['wf','ws','bf','bs','bd'].map(k=>pc[k]||'').join(','),next={},nu={};
 if(key===cur){if(cb)cb();return}
 cur=key;let left=12;
 for(const c of'PNBRQKpnbrqk'){
  const url=dataUrl(svgOf(pc.set,c,pc)),im=new Image();nu[c]=url;
  const done=()=>{if(--left===0&&cur===key){IM=next;UR=nu;if(cb)cb()}};
  im.onload=done;im.onerror=done;im.src=url;next[c]=im;
 }
 UR=nu;
}
window.Pieces={use,img:p=>IM[p]||null,url:p=>UR[p]||'',svgOf};
})();
