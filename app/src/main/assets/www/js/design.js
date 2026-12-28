/* Icons and easy-to-read text, for every screen.
   Icons: one line-icon set drawn on a 24px grid in the style of Lucide (lucide.dev, ISC licence, see NOTICE).
   They use currentColor, so each theme colours them. Buttons get their icon from the maps below; a
   MutationObserver puts it back whenever a script rewrites a button's label, so the other scripts need no change.
   Text: fmtText() turns a light markup (**bold**, and lines that start with "- " into a list) into safe HTML.
   Loaded before app.js; everything here is optional for the other scripts (they check typeof first). */
const ICO_P={
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 more:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
 back:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
 x:'<path d="M18 6L6 18M6 6l12 12"/>',
 play:'<path d="M7 4.5l12 7.5-12 7.5z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 crown:'<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5z"/><path d="M5 21h14"/>',
 cap:'<path d="M22 9L12 4 2 9l10 5 10-5z"/><path d="M6 11.5V16c3 2.7 9 2.7 12 0v-4.5M22 9v6"/>',
 book:'<path d="M12 7v14"/><path d="M3 18V4h5a4 4 0 014 4 4 4 0 014-4h5v14h-6a3 3 0 00-3 3 3 3 0 00-3-3z"/>',
 sliders:'<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',
 palette:'<path d="M12 2a10 10 0 000 20c1 0 1.6-.7 1.6-1.6 0-.5-.2-.8-.5-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.7 1.7-1.7h2A5.6 5.6 0 0022 11c0-5-4.5-9-10-9z"/><circle cx="7" cy="12" r="1.2"/><circle cx="9" cy="7.5" r="1.2"/><circle cx="14.5" cy="7" r="1.2"/><circle cx="18" cy="11" r="1.2"/>',
 grid:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
 move:'<path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>',
 volume:'<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14"/>',
 mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v2a7 7 0 01-14 0v-2M12 19v3"/>',
 phone:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M11 18h2"/>',
 download:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
 upload:'<path d="M12 15V3M7 8l5-5 5 5M5 21h14"/>',
 chart:'<path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6"/>',
 scale:'<path d="M12 3v18M7 21h10M3 7h18"/><path d="M6 7l-3 7a3 3 0 006 0zM18 7l-3 7a3 3 0 006 0z"/>',
 users:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 014-4h6a4 4 0 014 4v2M16 3.1a4 4 0 010 7.8M22 21v-2a4 4 0 00-3-3.9"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 011-1h11"/>',
 clip:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/>',
 dots:'<circle cx="7" cy="7" r="1.7"/><circle cx="17" cy="7" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="7" cy="17" r="1.7"/><circle cx="17" cy="17" r="1.7"/>',
 hash:'<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
 zap:'<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>',
 eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 updown:'<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>',
 rotate:'<path d="M3 12a9 9 0 0115.5-6.3L21 8M21 3v5h-5M21 12a9 9 0 01-15.5 6.3L3 16M3 21v-5h5"/>',
 layout:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
 sparkle:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16v5M16.5 18.5h5"/>',
 vibrate:'<rect x="7" y="4" width="10" height="16" rx="1.5"/><path d="M3 9v6M21 9v6"/>',
 cpu:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
 expand:'<path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 wifi:'<path d="M5 12.6a10 10 0 0114 0M8.5 16.1a5 5 0 017 0M2 8.8a15 15 0 0120 0"/><circle cx="12" cy="19.5" r=".8"/>',
 link:'<path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7.1-7.1l-1.7 1.7"/><path d="M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007.1 7.1l1.7-1.7"/>',
 unlink:'<path d="M18.8 13.4l1.4-1.4a5 5 0 00-7.1-7.1l-1.4 1.4M5.2 10.6L3.8 12a5 5 0 007.1 7.1l1.4-1.4M8 2v3M2 8h3M16 22v-3M22 16h-3"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 trash:'<path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>',
 puzzle:'<path d="M19.4 14.6c.6.6 1.6.6 2.2 0s.5-1.6-.1-2.2l-1.6-1.6a1 1 0 01-.3-.8V4.9a1 1 0 00-1-1H13a1 1 0 01-.7-.3l-1.6-1.6a1.6 1.6 0 00-2.3 2.3c.6.6.6 1.5 0 2.1L7 7.8V18a2 2 0 002 2h10.1a1 1 0 001-1v-3.2a1 1 0 00-.3-.7z"/>',
 chat:'<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>',
 compass:'<circle cx="12" cy="12" r="10"/><path d="M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
 alert:'<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>'
};
function ico(n,cls){const p=ICO_P[n];return p?'<svg class="ico'+(cls?' '+cls:'')+'" data-i="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+p+'</svg>':''}
/* button id -> icon */
const ICO_ID={rvg:'chart',cl:'scale',ag:'users',cpg:'copy',cfn:'clip',
 hint:'dots',crd:'hash',aq:'zap',vw:'eye',flip:'updown',fp:'rotate',mst:'layout',anm:'sparkle',snd:'volume',hap:'vibrate',
 voe:'chart',vog:'cpu',vot:'play',fs:'expand',wake:'sun',updc:'rotate',upda:'clock',
 lan_h:'wifi',lan_j:'link',lanx:'unlink',impGo:'upload',impPaste:'clip',ng:'play',
 coach:'chat',xpOpen:'compass',rpOpen:'target',rpX:'x',
 rm:'rotate',rvb:'chart',rn:'plus',rvX:'x',lnX:'x',xpX:'x',pzX:'x',pzOpen:'puzzle',pzMineGo:'alert',opOpen:'book',opX:'x',cdOpen:'target',cdX:'x'};
/* buttons that show only an icon: their text label is replaced (aria-label stays) */
const ICO_ONLY={mn:'more',mx:'x',bk:'back',mgX:'back',vdX:'x'};
const ICO_TAB={new:'play',pz:'puzzle',learn:'cap',lib:'chart',set:'sliders'};
const ICO_SEC={look:'palette',board:'grid',analysis:'chart',moves:'move',sound:'volume',voice:'mic',screen:'phone',upd:'download'};
function icoPut(el,n){
 if(!el||!n||!ICO_P[n])return;
 const f=el.firstElementChild;
 if(f&&f.classList.contains('ico')){if(f.getAttribute('data-i')===n)return;f.remove()}
 el.insertAdjacentHTML('afterbegin',ico(n));el.classList.add('hasi');
}
function icoAll(){
 icoQ=0;
 for(const id in ICO_ID)icoPut(document.getElementById(id),ICO_ID[id]);
 for(const id in ICO_ONLY){const b=document.getElementById(id);if(b&&!b.querySelector('.ico'))b.innerHTML=ico(ICO_ONLY[id])}
 document.querySelectorAll('#tabs>button[data-t]').forEach(b=>icoPut(b,ICO_TAB[b.dataset.t]));
 document.querySelectorAll('details.sec[data-k]>summary').forEach(s=>icoPut(s,ICO_SEC[s.parentNode.dataset.k]));
 document.querySelectorAll('#lnL>button').forEach(b=>icoPut(b,'book'));
 document.querySelectorAll('#lnTr>button').forEach(b=>icoPut(b,'alert'));
 document.querySelectorAll('#lnD>button,#lnV>button').forEach(b=>icoPut(b,'target'));
}
let icoQ=0;
if(typeof MutationObserver==='function'&&typeof requestAnimationFrame==='function'&&document.body){
 new MutationObserver(()=>{if(!icoQ)icoQ=requestAnimationFrame(icoAll)}).observe(document.body,{childList:true,subtree:true});
 icoAll();
}
/* **bold**, and lines starting "- " as a list. Everything else is escaped. */
function fmtText(s){
 const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
 let h='',ul=false;
 for(const ln of String(s||'').split('\n')){
  const li=/^- /.test(ln);
  if(li&&!ul){h+='<ul>';ul=true}else if(!li&&ul){h+='</ul>';ul=false}
  if(li)h+='<li>'+esc(ln.slice(2))+'</li>';else if(ln.trim())h+='<p>'+esc(ln)+'</p>';
 }
 return h+(ul?'</ul>':'');
}
/* the rules card under the board's ⋯ button */
function rulesHTML(m,n){
 const I=typeof MODES!=='undefined'&&MODES[m]?MODES[m]:{name:'',info:''};
 return fmtText('**'+tr(I.name)+'.** '+tr(I.info)+'\n'+
   (m==='frc'?(n>=0?tr('- **Start position** number {n}.',{n})+'\n':'')+
    tr('- **Castling:** tap the king, then your own rook (or the square the king will land on). The king ends on the g or c file and the rook on the f or d file, wherever they started. The squares between must be empty, and the king may not cross or land on an attacked square.')+'\n'
    :tr('- **Castling** uses the usual squares.')+'\n')+
  tr('- **Draw at once:** stalemate, too little material to mate, the same position five times, or 75 moves each with no capture and no pawn move.')+'\n'+
  tr('- **Draw you can claim:** the same position three times, or 50 moves each with no capture and no pawn move.')+
  (m==='flat'||m==='frc'?'':'\n'+tr('- On this surface only **bare kings** count as too little material.')));
}
