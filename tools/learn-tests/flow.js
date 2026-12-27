/* Plays through every lesson (a wrong move first, then the right one) and a few drills, in the app's own code with learn.js loaded,
   and checks that the game in progress and its surface are never touched. node tools/learn-tests/flow.js */
const {load}=require('./rules.js');
const R=load(['learn-data.js','learn.js']),c=R.c,ev=R.ev;
let Q=[];c.setTimeout=(f,ms)=>{Q.push(f);return Q.length};
const run=async()=>{for(let k=0;k<50;k++){await new Promise(r=>setImmediate(r));if(!Q.length)continue;const q=Q;Q=[];q.forEach(f=>f())}};
/* a quick engine for the tests: the built-in search, synchronously, with a short think */
ev("Eng.searchAsync=(m,s,o)=>{Eng.setMode(m);return Promise.resolve(Eng.search(s,{...o,ms:Math.min(o.ms||100,80)}))}");
let fails=0,n=0;const ok=(x,msg)=>{n++;if(!x){fails++;console.log('FAIL '+msg)}};
const LN=ev('LN'),game0=ev('JSON.stringify(s)');
/* a move given as uci; a pawn reaching the last rank comes with its piece (a queen unless the uci names one) */
const play=u=>{const m=R.find(LN.m,LN.s,u.slice(0,4));if(!m)throw new Error('not legal: '+u);const p=LN.s.b[m.fy*8+m.fx];
 const pr=(p==='P'&&m.ty===0)||(p==='p'&&m.ty===7)?(u[4]||'q'):undefined;c.lnTry(pr?{...m,pr}:m)};
(async()=>{
 const L=ev('LEARN');
 for(let li=0;li<L.lessons.length;li++){
  const ls=L.lessons[li];c.lnOpen('lesson',li);c.lnStep(0);
  ok(LN.on&&LN.kind==='lesson'&&ev('mode')==='flat',ls.id+': opens without changing the game surface');
  for(let i=0;i<ls.steps.length;i++){
   const st=ls.steps[i],tag=ls.id+' step '+(i+1);
   ok(LN.i===i,tag+': shown');
   if(st.ok||st.goal){
    ok(!LN.solved&&c.lnIn(),tag+': waits for a move');
    const P=LN.s,all=R.legal(ls.m,P).map(R.toU),sol=all.filter(u=>{const m=R.find(ls.m,P,u),Qp=R.apply(P,m);return st.ok?st.ok.some(x=>x.slice(0,4)===u):st.goal==='mate'?R.check(ls.m,Qp,Qp.t==='w')&&!R.legal(ls.m,Qp).length:R.check(ls.m,Qp,Qp.t==='w')});
    const bad=all.find(u=>!sol.includes(u))||(st.ok&&st.ok[0].length===5?st.ok[0].slice(0,4)+(st.ok[0][4]==='q'?'n':'q'):null);
    if(bad){play(bad);ok(LN.tone==='bad'&&!c.lnIn(),tag+': a wrong move ('+bad+') gets feedback and blocks input');await run();ok(LN.s===P&&!LN.busy&&c.lnIn(),tag+': the wrong move is taken back')}
    let u=sol[0];if(st.ok)u=st.ok[0];
    play(u);
    ok(LN.solved&&LN.tone==='ok',tag+': '+u+' solves it');
    await run();
    if(st.reply)ok(LN.last&&R.toU({fx:LN.last[0],fy:LN.last[1],tx:LN.last[2],ty:LN.last[3]})===st.reply,tag+': the reply is played');
   }else ok(LN.solved&&!c.lnIn(),tag+': text step, board is not playable');
   c.lnNext();
  }
  ok(LN.fin&&ev('LP').l[ls.id].done,ls.id+': finished and saved');
  ok(ev('mode')==='flat'&&ev('JSON.stringify(s)')===game0,ls.id+': the game is untouched');
 }
 /* drills: let the engine play the learner's side too */
 const drill=async(id,maxPlies)=>{
  const i=L.drills.findIndex(d=>d.id===id);c.lnOpen('drill',i);
  for(let k=0;k<maxPlies&&!LN.res;k++){
   await run();if(LN.res)break;
   if(!c.lnIn())continue;
   ev("Eng.setMode(LN.m)");const r=ev('Eng').search(LN.s,{ms:150,maxDepth:64,hist:LN.past});
   const m=c.lnMoves().find(x=>x.fx===r.move.fx&&x.fy===r.move.fy&&x.tx===r.move.tx&&x.ty===r.move.ty);c.lnTry(r.move.pr?{...m,pr:r.move.pr}:m);
  }
  await run();return LN.res;
 };
 let r=await drill('kqk',200);ok(r&&r.won,'kqk: the engine wins it ('+JSON.stringify(r)+')');ok(ev('LP').d.kqk&&ev('LP').d.kqk.stars>=1,'kqk: stars saved');
  /* undo, restart, close */
 c.lnOpen('drill',0);await run();const P0=LN.s;play('d1d4');await run();
 ok(LN.s.t==='w'&&LN.past.length===2,'drill: the computer answers');
 c.lnTakeBack();ok(LN.s===P0&&LN.help===1,'drill: undo goes back to before your move and counts as help');
 play('d1d4');c.lnClose();await run();
 ok(!LN.on&&ev('mode')==='flat'&&ev('JSON.stringify(s)')===game0,'closing mid-thought drops the computer’s answer and leaves the game as it was');
 /* the wrong promotion piece gets its own message */
 c.lnOpen('lesson',L.lessons.findIndex(x=>x.id==='promo'));c.lnStep(0);play('e7e8r');ok(LN.tone==='bad'&&/rook is legal/.test(LN.msg),'a rook instead of a queen gets the lesson’s message');await run();
 ok(c.lnIn()&&LN.s.b[1*8+4]==='P','and the pawn goes back');c.lnClose();
 /* a lost mate drill: stalemate */
  /* no lesson asks for a mate that can stalemate, so add such a step here to check the message */
 const dr=L.lessons.find(x=>x.id==='draws');dr.steps.push({t:'test',fen:'7k/4Q3/6K1/8/8/8/8/8 w - - 0 1',goal:'mate'});
 c.lnOpen('lesson',L.lessons.indexOf(dr));c.lnStep(dr.steps.length-1);play('e7f7');ok(LN.tone==='bad'&&/stalemate/.test(LN.msg),'stalemating gets the stalemate message');
 c.lnClose();
 console.log((fails?fails+' of '+n+' checks failed':n+' checks passed'));process.exit(fails?1:0);
})().catch(e=>{console.log('FAIL',e.stack);process.exit(1)});
