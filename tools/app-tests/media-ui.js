/* Save as GIF and Read a board from a picture, in a real browser.
   GIF: a game opened from My games gives one picture per position (moves + 1), the last one is the final position, the
   last move is marked, and the button downloads a file that starts with GIF89a.
   Picture: a screenshot of the app's own board (its canvas, in the looks with flat squares) is read back into the same
   pieces, from White's side and from Black's, and a picture with no board is refused.
   Run: node tools/app-tests/media-ui.js   (needs playwright-core and an installed Google Chrome) */
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{const f=path.join(WWW,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([/\\])+/,''));
 if(!f.startsWith(WWW)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let bad=0;const ok=(c,m,got)=>{if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':' '+JSON.stringify(got)))}else console.log('ok  '+m)};
const PGN='[Event "t"]\n[White "a"]\n[Black "b"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 1-0';
(async()=>{
 await new Promise(r=>srv.listen(8772,r));
 const b=await chromium.launch({channel:'chrome'}),ctx=await b.newContext({bypassCSP:true,viewport:{width:412,height:860},acceptDownloads:true}),errs=[];
 await ctx.addInitScript(()=>localStorage.setItem('cos_look3','1'));
 const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text())});
 const until=(x,ms=60000)=>p.waitForFunction(x,null,{timeout:ms,polling:50});
 await p.goto('http://localhost:8772/index.html');await until("typeof MG==='object'&&typeof GifExport==='object'&&typeof BoardImage==='object'&&!!s");
 await p.evaluate(async pgn=>{await GDB.ready();await GDB.add(GDB.fromPGN(pgn).recs);await MG.open(GDB.all()[0].id)},PGN);
 const reopen=async()=>{await until("typeof MG==='object'&&typeof GifExport==='object'&&!!s");await p.evaluate(async()=>{await GDB.ready();await MG.open(GDB.all()[0].id)});await until('mlog.length===20');await p.waitForTimeout(800)};
 await until('mlog.length===20');
 /* ───── GIF ───── */
 const g=await p.evaluate(()=>{const f=GifExport.frames(),last=f[f.length-1];return{n:f.length,plies:mlog.length,w:f[0].w,sameSize:f.every(x=>x.w===f[0].w&&x.h===f[0].h),
  /* the square e4 (pawn moved there first) differs between the first and the last picture */
  differs:f[0].data.some((v,i)=>v!==last.data[i])}});
 ok(g.n===g.plies+1&&g.plies===20,'one picture per position: '+g.n+' for '+g.plies+' moves');
 ok(g.sameSize&&g.differs,'pictures are the same size and the last differs from the first');
 const dl=p.waitForEvent('download',{timeout:60000});
 await p.evaluate(()=>{document.getElementById('gifg').click()});
 const d=await dl,file=await d.path(),buf=fs.readFileSync(file);
 ok(/\.gif$/.test(d.suggestedFilename()),'a .gif is downloaded: '+d.suggestedFilename());
 ok(buf.slice(0,6).toString()==='GIF89a'&&buf[buf.length-1]===0x3B,'it is a GIF ('+buf.length+' bytes)');
 const im=await p.evaluate(()=>{const f=GifExport.frames();return{first:f[0].w}});
 ok(buf.length<im.first*im.first*21,'smaller than 21 whole pictures',buf.length);
 /* ───── the board from a picture ───── */
/* the pieces of what the board shows now (the review may show another move than the last after a flip) */
 const shown=()=>p.evaluate(()=>{const v=(typeof rvBoard==='function'&&rvBoard())||{s};let r=[];for(let y=0;y<8;y++){let t='',n=0;for(let x=0;x<8;x++){const q=v.s.b[y*8+x];if(q){if(n)t+=n;n=0;t+=q}else n++}if(n)t+=n;r.push(t)}return r.join('/')});
 for(const look of['club','scoresheet']){
  await p.evaluate(t=>localStorage.setItem('cos_theme',t),look);await p.reload();await reopen();
  for(const flip of[false,true]){
   await p.evaluate(async({look,flip})=>{
    if(flipped()!==flip)flipView();
    await new Promise(r=>setTimeout(r,1800));
   },{look,flip});
   /* a screenshot, as a person would take it: what is on the screen, not the canvas's own pixels */
   const FEN=await shown(),png=await p.locator('#cv').screenshot();
   const r=await p.evaluate(async u=>{const res=await BoardImage.read(await BoardImage.decode(u));return res&&{fen:res.fen,pieces:res.pieces,flipped:res.flipped}},'data:image/png;base64,'+png.toString('base64'));
   if(look==='club'&&!flip){
    /* the same screenshot with what sites and editors add on top: a yellow arrow across the board, a red glow on one square,
       a green badge, a white watermark in a corner. The pieces must still be read as they are. */
    const r2=await p.evaluate(async u=>{const i=new Image();await new Promise(r=>{i.onload=r;i.src=u});
     const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);
     const w=c.width/8,q=(x,y)=>[(x+.5)*w,(y+.5)*w];
     g.strokeStyle='#ffb400';g.lineWidth=w*.2;g.beginPath();g.moveTo(...q(7,4));g.lineTo(...q(6,3));g.stroke();
     const[kx,ky]=q(7,7);const rg=g.createRadialGradient(kx,ky,w*.1,kx,ky,w*.6);rg.addColorStop(0,'rgba(255,0,0,.9)');rg.addColorStop(1,'rgba(255,0,0,0)');     g.globalCompositeOperation='source-over';g.globalAlpha=.5;g.fillStyle=rg;g.fillRect(kx-w,ky-w,2*w,2*w);g.globalAlpha=1;
     g.fillStyle='#7bb33a';g.beginPath();g.arc(...q(7,4),w*.14,0,7);g.fill();
     g.fillStyle='#fff';g.font='bold '+w*.3+'px sans-serif';g.fillText('watermark',2,4.75*w);
     const res=await BoardImage.read(g.getImageData(0,0,c.width,c.height));return res&&res.fen},'data:image/png;base64,'+png.toString('base64'));
    ok(r2===FEN,'arrows, glows, badges and a watermark drawn over the board are not read as pieces',[r2,FEN]);
   }
   if(look==='scoresheet')ok(r===null,'a hatched board (Scoresheet) is refused, not misread',r);else
   ok(r&&r.fen===FEN,'read back from the app\'s own board ('+look+', '+(flip?'Black':'White')+' at the bottom)',[r&&r.fen,FEN]);
  }
 }
 const none=await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=c.height=400;const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,400,400);gr.addColorStop(0,'#123');gr.addColorStop(1,'#fed');g.fillStyle=gr;g.fillRect(0,0,400,400);return BoardImage.read(g.getImageData(0,0,400,400))});
 ok(none===null,'a picture without a board is refused',none);
 /* ───── review arrows: every line within 50 cp of the best, up to five ───── */
 const arrows=await p.evaluate(()=>{const L=(cp,u,mate)=>({cp:mate?null:cp,mate:mate||null,pv:[u]}),n=x=>rvGoodLines(x).length;
  return{one:n([L(300,'a1a2'),L(200,'b1b2')]),two:n([L(30,'a1a2'),L(-10,'b1b2'),L(-15,'c1c2'),L(-200,'d1d2')]),five:n([1,2,3,4,5,6].map(i=>L(10,'a1a'+i))),
   mate:n([L(0,'a1a2',3),L(0,'b1b2',5),L(900,'c1c2')]),none:n([])}});
 ok(arrows.one===1,'a clearly better move gets the only arrow',arrows);
 ok(arrows.two===3,'moves within 50 cp of the best all get an arrow',arrows);
 ok(arrows.five===5,'never more than five arrows',arrows);
 ok(arrows.mate===1&&arrows.none===0,'a mate in 3 hides a mate in 5 and a plain move; no lines, no arrows',arrows);
 ok(!errs.length,'no errors in the page',errs);
 await b.close();srv.close();
 if(bad){console.error(bad+' failed');process.exit(1)}console.log('all ok');
})().catch(e=>{console.error(e);process.exit(1)});
