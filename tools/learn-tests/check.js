/* Checks every lesson step and drill in learn-data.js against the app's own move rules (app.js), on the surface each one is for.
   node tools/learn-tests/check.js          fast checks (run in CI)
   node tools/learn-tests/check.js --tb     also solves the 3-man endgames (about 40 s each) to confirm the drills' results and par */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {load,W}=require('./rules.js');
const R=load();
const D={};vm.runInContext(fs.readFileSync(W+'learn-data.js','utf8')+';this.__L=LEARN',vm.createContext(D));const L=D.__L;
let fails=0,n=0;
const ok=(c,msg)=>{n++;if(!c){fails++;console.log('FAIL '+msg)}};
const xy=q=>['abcdefgh'.indexOf(q[0]),8-+q[1]];
const mate=(m,Q)=>R.check(m,Q,Q.t==='w')&&!R.legal(m,Q).length;
const stale=(m,Q)=>!R.check(m,Q,Q.t==='w')&&!R.legal(m,Q).length;
const solves=(m,st,P,u)=>{const mv=R.find(m,P,u);if(!mv)return false;const Q=R.apply(P,mv);return st.ok?st.ok.includes(u):st.goal==='mate'?mate(m,Q):R.check(m,Q,Q.t==='w')};
const allU=(m,P)=>{const o=[];for(const a of R.legal(m,P)){const u=R.toU(a),p=P.b[a.fy*8+a.fx];if((p==='P'&&a.ty===0)||(p==='p'&&a.ty===7))for(const z of'qrbn')o.push(u+z);else o.push(u)}return o};
/* a position that cannot come up in a game: the side that has just moved is still in check (the side to move could take
   its king), more than two pieces give check, or more pieces or pawns than a side starts with */
const impossible=(m,P)=>{
 const why=[],cnt=f=>P.b.filter(x=>x&&f(x)).length,W=x=>x<'a';
 if(R.check(m,P,P.t!=='w'))why.push('the side that has just moved is in check, so its king could be taken');
 for(const [s,f] of[['White',W],['Black',x=>!W(x)]]){
  if(cnt(x=>f(x))>16)why.push(s+' has more than 16 pieces');
  if(cnt(x=>f(x)&&/p/i.test(x))>8)why.push(s+' has more than 8 pawns');
 }
 /* count the checkers: remove each enemy piece in turn and see whether the check goes */
 if(R.check(m,P,P.t==='w')){let k=0;for(let i=0;i<64;i++){const x=P.b[i];if(!x||/k/i.test(x)||W(x)===(P.t==='w'))continue;const b=P.b.slice();b[i]=null;if(!R.check(m,{...P,b},P.t==='w'))k++}if(k>2)why.push('more than two pieces give check')}
 return why;
};
const ids=new Set();
for(const ls of L.lessons){
 ok(!ids.has(ls.id),'duplicate id '+ls.id);ids.add(ls.id);
 ls.steps.forEach((st,i)=>{
  const tag=ls.id+' step '+(i+1),m=ls.m,f=R.fen(st.fen);
  ok(!!f,tag+': bad FEN');if(!f)return;const P=f.s;
  for(const w of impossible(m,P))ok(false,tag+': impossible position: '+w);
  ok(st.t&&st.t.length<=480,tag+': text missing or longer than the lesson card fits');
  if(st.show){const [x,y]=xy(st.show),p=P.b[y*8+x];ok(p&&((p<'a')===(P.t==='w')),tag+': no piece of the side to move on '+st.show);ok(R.legal(m,P).some(a=>a.fx===x&&a.fy===y),tag+': '+st.show+' has no moves')}
  for(const q of st.hl||[]){const [x,y]=xy(q);ok(x>=0&&x<8&&y>=0&&y<8,tag+': bad square '+q)}
  if(st.arrow)ok(!!R.find(m,P,st.arrow),tag+': arrow '+st.arrow+' is not a legal move');
  const task=!!(st.ok||st.goal);
  if(!task){ok(!st.no&&!st.reply&&!st.done,tag+': feedback on a step with no task');return}
  ok(R.legal(m,P).length>0,tag+': no legal moves');
  const sol=allU(m,P).filter(u=>solves(m,st,P,u));
  ok(sol.length>0,tag+': nothing solves it');
  for(const u of st.ok||[])ok(!!R.find(m,P,u),tag+': '+u+' is not legal here');
  if(st.goal)ok(!st.ok,tag+': both ok and goal');
  for(const u in st.no||{}){ok(!!R.find(m,P,u),tag+': no '+u+' is not legal');ok(!sol.includes(u),tag+': no '+u+' is also a solution')}
  if(st.reply)for(const u of sol){const Q=R.apply(P,R.find(m,P,u));ok(!!R.find(m,Q,st.reply),tag+': reply '+st.reply+' is not legal after '+u)}
  /* a solved move must not leave the other side stalemated (the lessons call that a draw) */
  for(const u of sol){const Q=R.apply(P,R.find(m,P,u));ok(!stale(m,Q),tag+': '+u+' stalemates')}
 });
}
/* claims the variant lessons make, each against the flat board */
const claim=(m,fen,u,test,msg)=>{const P=R.fen(fen).s;ok(test(P),msg)};
const legalOn=(m,fen,u)=>!!R.find(m,R.fen(fen).s,u);
const checks=(m,fen,u)=>{const P=R.fen(fen).s,a=R.find(m,P,u);if(!a)return false;const Q=R.apply(P,a);return R.check(m,Q,Q.t==='w')};
for(const [fen,u] of[['k7/8/8/8/1R1p2n1/8/8/7K w - - 0 1','b4g4'],['k7/8/8/8/8/8/6r1/N6K w - - 0 1','a1g2'],['k7/8/8/8/8/7p/P7/7K w - - 0 1','a2h3']])
 ok(legalOn('cyl',fen,u)&&!legalOn('flat',fen,u),'cylinder claim: '+u+' should be legal only on the Cylinder');
{const P=R.fen('k7/pp6/8/8/8/8/8/3R2K1 w - - 0 1').s,a=R.find('cyl',P,'d1d8'),Q=R.apply(P,a);
 ok(mate('flat',Q)&&!mate('cyl',Q)&&!!R.find('cyl',Q,'a8h7'),'cylinder claim: Rd8 is mate on the flat board, only check on the Cylinder (Kh7 escapes)')}
ok(legalOn('bs','k7/8/8/8/1r6/8/8/2B4K w - - 0 1','c1b4')&&!legalOn('flat','k7/8/8/8/1r6/8/8/2B4K w - - 0 1','c1b4'),'bounce claim: Bc1xb4 only bounces');
for(const u of['d1d2','d1g6','d1b5','d1c6'])ok(checks('bs','8/8/1k6/8/8/8/8/3QK3 w - - 0 1',u)&&!checks('flat','8/8/1k6/8/8/8/8/3QK3 w - - 0 1',u),'bounce sides claim: '+u+' checks only by bouncing');
for(const u of['c1e3','c1d6','c1c5'])ok(checks('ba','1k6/8/8/8/8/8/8/2B1K3 w - - 0 1',u)&&!checks('flat','1k6/8/8/8/8/8/8/2B1K3 w - - 0 1',u),'bounce all claim: '+u+' checks only by bouncing');
ok(checks('flat','1k6/8/8/8/8/8/8/2B1K3 w - - 0 1','c1f4'),'bounce all claim: Bf4 checks on any board');
/* insufficient material: only bare kings on the other surfaces */
for(const m of['cyl','bs','ba'])ok(!R.with(m,()=>R.c.insuffB(R.fen('8/8/3k4/8/8/4N3/3K4/8 w - - 0 1').s.b)),m+': king and knight is not a draw by material there');
ok(R.with('flat',()=>R.c.insuffB(R.fen('8/8/3k4/8/8/4N3/3K4/8 w - - 0 1').s.b)),'flat: king and knight against king is insufficient');
/* drills */
for(const d of L.drills){
 ok(!ids.has(d.id),'duplicate id '+d.id);ids.add(d.id);
 const f=R.fen(d.fen);ok(!!f,d.id+': bad FEN');if(!f)continue;
 for(const w of impossible(d.m,f.s))ok(false,d.id+': impossible position: '+w);
 ok(R.legal(d.m,f.s).length>0&&!R.check(d.m,f.s,f.s.t!=='w'),d.id+': start position is not playable');
 ok(['mate','promote','hold'].includes(d.goal),d.id+': unknown goal');
 ok(d.goal!=='mate'||d.par>0,d.id+': a mate drill needs par');
 ok(d.limit>0&&(d.goal!=='mate'||d.limit>=d.par*2),d.id+': move limit too tight');
 ok(d.t&&d.tip,d.id+': text or tip missing');
}
/* the 3-man endgames, solved with the app's rules: each drill's result and par */
if(process.argv.includes('--tb')){
 const TB=require('./tb.js'),T={};
 const tb=(m,p)=>{const k=m+p;if(!T[k]){const sub={};if(p==='P'){sub.Q=tb(m,'Q');sub.R=tb(m,'R')}console.log('solving K+'+p+' v K on '+m+' …');T[k]=TB.build(R,m,p,sub)}return T[k]};
 const probe=(m,p,fen)=>{const P=R.fen(fen).s;return TB.probe(tb(m,p),P.b,P.t)};
 for(const d of L.drills){
  const pcs=d.fen.split(' ')[0].replace(/[^a-zA-Z]/g,'').replace(/[kK]/g,'');if(pcs.length!==1)continue;
  const p=pcs.toUpperCase(),r=probe(d.m,p,d.fen);
  if(d.goal==='mate'){ok(r.r==='win'&&r.moves===d.par,d.id+': par '+d.par+' but the table says '+JSON.stringify(r))}
  else if(d.goal==='promote')ok(r.r==='win',d.id+': should be a win, table says '+r.r);
  else if(d.goal==='hold'){
   ok(r.r==='draw',d.id+': should be a draw, table says '+r.r);
   const P=R.fen(d.fen).s,good=R.legal(d.m,P).filter(a=>{const Q=R.apply(P,a);return TB.probe(tb(d.m,p),Q.b,Q.t).r==='draw'}).map(R.toU);
   console.log('  '+d.id+': holding moves '+good.join(' '));ok(good.length>0,d.id+': nothing holds');
  }
 }
 ok(probe('flat','P','k7/8/1K6/P7/8/8/8/8 w - - 0 1').r==='draw','the cyl a-pawn drill should be a draw on the flat board (its text says so)');
 const kr=tb('cyl','R');let win=0,all=0;for(let i=0;i<kr.kind.length;i+=2)if(kr.valid?kr.valid[i]:1){all++;if(kr.kind[i]===1)win++}
 console.log('  cylinder K+R v K: white to move wins '+win+' of '+all+' positions');ok(win*4<all,'the cylinder lesson says K+R v K is usually a draw there');
}
console.log((fails?fails+' of '+n+' checks failed':n+' checks passed')+' ('+L.lessons.length+' lessons, '+L.drills.length+' drills)');
process.exit(fails?1:0);
