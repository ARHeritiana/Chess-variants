/* Chess Variants — play against another device on the same Wi-Fi network or phone hotspot.
   One device hosts (it picks the surface, sides and clock), the other joins. Both run the full rules: each move is checked
   on the receiving side, and the host's game is the reference when they disagree (for example after a reconnection).
   Transports: the Android app (LanLink.java: TCP, plus network service discovery so that Join lists hosted games);
   the web guest, a phone without the app that opened http://host:47323/ in its browser (the host serves these files and
   a WebSocket at /ws; see the QR codes in lanQR); and, in a plain browser, a BroadcastChannel between two tabs of the
   same origin that stands in for the network (development, tests).
   Loaded after app.js and shares its globals; app.js calls lanMoved, lanEnd, lanFlag, lanQuit and lanUI.
   Messages (one JSON object per line, field t):
     hi {v,name,gid,n}           sent by both sides on connecting
     sync {gid,m,f,hw,tc,mv,k,end} host -> guest: the whole game (start, rematch, resynchronisation)
     sync? {}                    guest -> host: please send sync
     mv {gid,n,m:{fx,fy,tx,ty,pr},k}  a move; n = plies after it, k = both clocks (ms) after the mover's increment
     end {gid,txt}               resignation, flag, claimed or agreed draw (the result line)
     draw? / draw-no             draw offer / declined
     again? / again! / again-no  rematch request / accepted / declined
     bye {}                      the other player left */
const LAN_V=1;
const LAN={hs:{st:'off'},qrKey:'',role:null,st:'idle',found:new Map(),addrs:[],port:0,peer:'',target:null,code:'',err:'',retryT:0,tries:0,flag0:0,want:false,joinBusy:false};
const lanEsc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const lanClean=t=>String(t==null?'':t).replace(/[^\w .\-'()+]/g,'').trim().slice(0,32);
/* this page was served by a hosting phone to a browser: play as its guest over a WebSocket */
const LAN_WEB=!NA&&typeof WebSocket!=='undefined'&&location.protocol==='http:'&&(/[?&]g=1(&|$)/.test(location.search)||location.port==='47323');
function lanWebName(){const u=navigator.userAgent||'';return(/iPhone/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?tr('Android phone'):tr('Browser'))+' (browser)'}

/* ───────── transport ───────── */
const LanT=(()=>{
 if(NA&&typeof NA.lanHost==='function')return{
  native:true,host:()=>NA.lanHost(String(LAN.code||'')),find:()=>NA.lanFind(),stopFind:()=>NA.lanStopFind(),join:(h,p,c)=>NA.lanJoin(String(h),p|0,String(c||'')),
  send:t=>NA.lanSend(t),leave:()=>NA.lanLeave(),name:()=>{try{return NA.lanName()}catch(e){return 'Android'}}
 };
 if(LAN_WEB){
  let ws=null,pt=0;
  const T={native:false,web:true,host(){},find(){},stopFind(){},
   join(h,p,c){T.leave();try{if(/^\d{6}$/.test(c||''))sessionStorage.setItem('cos_lancode',c)}catch(e){}const w=new WebSocket('ws://'+location.host+'/ws?c='+encodeURIComponent(String(c||'')));let opened=false;ws=w;
    w.onopen=()=>{if(ws!==w)return;opened=true;clearInterval(pt);pt=setInterval(()=>{if(w.readyState===1)w.send('{"t":"_p"}')},4000);lanEvt('connected',{})};
    w.onmessage=e=>{if(ws===w)lanEvt('msg',String(e.data))};
    w.onclose=()=>{if(ws!==w)return;ws=null;clearInterval(pt);if(opened)lanEvt('disconnected',{});else lanEvt('error',{why:tr('Could not reach the host phone.')})}},
   send(t){if(ws&&ws.readyState===1)ws.send(t)},
   leave(){clearInterval(pt);if(ws){const w=ws;ws=null;try{w.close()}catch(e){}}},
   name:lanWebName};
  return T;
 }
 if(typeof BroadcastChannel==='undefined')return null;
 /* development stand-in: two tabs of the same site talk over a BroadcastChannel */
 const me=Math.random().toString(36).slice(2,8),nm='Browser '+me.slice(0,4);let bc=null,role=null,peer=null,want=null,jt=0;
 const post=o=>{if(!bc){bc=new BroadcastChannel('cos-lan');bc.onmessage=e=>on(e.data)}bc.postMessage(Object.assign({from:me},o))};
 function on(d){
  if(!d||d.from===me)return;
  if(d.k==='ad'&&role==='find')lanEvt('found',{id:d.from,name:d.name,host:d.from,port:0});
  else if(d.k==='gone'&&role==='find')lanEvt('lost',{id:d.from});
  else if(d.k==='find'&&role==='host')post({k:'ad',name:nm});
  else if(d.k==='join'&&d.to===me&&role==='host'){if(peer&&peer!==d.from)post({k:'bye',to:peer});peer=d.from;post({k:'ok',to:peer});lanEvt('connected',{})}
  else if(d.k==='ok'&&d.to===me&&role==='join'&&want===d.from){clearTimeout(jt);peer=d.from;lanEvt('connected',{})}
  else if(d.k==='msg'&&d.to===me&&d.from===peer)lanEvt('msg',d.d);
  else if(d.k==='bye'&&d.to===me&&d.from===peer){peer=null;lanEvt('disconnected',{})}
 }
 addEventListener('pagehide',()=>{if(peer)post({k:'bye',to:peer});if(role==='host')post({k:'gone'})});
 const T={native:false,
  host(){T.leave();role='host';post({k:'ad',name:nm});lanEvt('listening',{port:0,addrs:[]})},
  find(){T.leave();role='find';post({k:'find'})},
  stopFind(){if(role==='find')role=null},
  join(h){T.leave();role='join';want=h;post({k:'join',to:h});jt=setTimeout(()=>{if(!peer&&role==='join')lanEvt('error',{why:tr('No answer from that game.')})},3000)},
  send(t){if(peer)post({k:'msg',to:peer,d:t})},
  leave(){if(peer)post({k:'bye',to:peer});if(role==='host')post({k:'gone'});clearTimeout(jt);role=peer=want=null},
  name:()=>nm};
 return T;
})();
const lanSend=o=>{if(LanT&&LAN.st==='connected')try{LanT.send(JSON.stringify(o))}catch(e){}};
const myC=()=>hw?'w':'b';

/* ───────── events from the transport ───────── */
window.__lan=(t,d)=>{if(t!=='msg'&&typeof d==='string'){try{d=JSON.parse(d)}catch(e){d={}}}lanEvt(t,d)};
function lanEvt(t,d){
 d=d||{};
 if(t==='listening'){if(/^\d{6}$/.test(d.code||''))lanCode(d.code);LAN.st='hosting';LAN.addrs=Array.isArray(d.addrs)?d.addrs.map(String).slice(0,4):[];LAN.port=d.port|0;LAN.err=''}
 else if(t==='code'){if(/^\d{6}$/.test(d.code||''))lanCode(d.code)}
 else if(t==='hotspot'){LAN.hs={st:String(d.st||'off'),ssid:String(d.ssid||''),pass:String(d.pass||''),addr:String(d.addr||''),why:String(d.why||'')};if(Array.isArray(d.addrs))LAN.addrs=d.addrs.map(String).slice(0,4)}
 else if(t==='found'){if(LAN.role==='join')LAN.found.set(String(d.id||d.name),{name:lanClean(d.name)||tr('Game'),host:String(d.host),port:d.port|0})}
 else if(t==='lost')LAN.found.delete(String(d.id));
 else if(t==='connected'){
  LAN.st='connected';LAN.err='';LAN.tries=0;clearTimeout(LAN.retryT);LAN.joinBusy=false;
  if(LAN.role==='join'&&LanT)LanT.stopFind();
  lanSend({t:'hi',v:LAN_V,name:LanT.name(),gid:net?net.gid:'',n:mlog.length});
  if(net)lanBar(null);else if(LanT.web)lanBar(tr('Connected. Waiting for the other phone to start the game\u2026'));
 }
 else if(t==='disconnected'){
  if(!LAN.role||(LAN.role==='join'&&!LAN.target))return;/* after a wrong code the guest waits for a new one */
  LAN.st=LAN.role==='host'?'hosting':'lost';LAN.want=false;
  if(net&&!over)lanBar((LAN.role==='host'?tr('Connection lost — waiting for the other device to come back…'):tr('Connection lost — reconnecting…')),[tr('Leave game'),lanQuit]);
  else if(LanT.web)lanBar(tr('Lost the connection to the other phone \u2014 reconnecting\u2026'));
  if(LAN.role==='join')lanRetry();
 }
 else if(t==='error'){
  LAN.joinBusy=false;
  if(LAN.role==='join'&&LAN.target&&(net||LanT.web)){LAN.st='lost';lanRetry()}
  else{LAN.err=tr(String(d.why||'Network error')).slice(0,160);if(LAN.role==='join')LAN.st='finding';else if(LAN.role==='host'&&LAN.st!=='connected')LAN.st='idle'}
 }
 else if(t==='msg'){let o;try{o=JSON.parse(d)}catch(e){return}if(o&&typeof o==='object')lanMsg(o)}
 lanUI();
}
/* the guest keeps trying to get back to the host while a network game is unfinished */
function lanRetry(){
 clearTimeout(LAN.retryT);
 if(LAN.role!=='join'||!LAN.target||!LanT)return;
 if(!LanT.web&&(!net||over)){if(LAN.st==='lost'){LAN.st='finding';LanT.find()}return}
 LAN.retryT=setTimeout(()=>{if(LAN.st==='lost'&&LAN.role==='join'){LAN.tries++;LanT.join(LAN.target.host,LAN.target.port,LAN.target.code)}},Math.min(10000,1500+LAN.tries*1000));
}

/* ───────── messages from the other device ───────── */
function lanMsg(o){
 const mine=net&&o.gid===net.gid;
 switch(o.t){
  case 'badcode':
   LAN.err=tr('That code is not right. Check the code shown on the host.');lanLeaveQuiet();return;
  case 'hi':
   if(o.v!==LAN_V){LAN.err=tr('The other device has a different version of the app: update both.');lanSend({t:'bye'});lanLeave();return}
   LAN.peer=lanClean(o.name)||tr('Opponent');if(net){net.peer=LAN.peer;saveGame();renderList()}
   if(LAN.role==='host'&&net)lanSend(lanSyncMsg());
   return;
  case 'sync?':if(LAN.role==='host'&&net)lanSend(lanSyncMsg());return;
  case 'sync':if(LAN.role==='join')lanAdopt(o);return;
  case 'mv':if(mine)lanRecvMove(o);return;
  case 'end':if(mine&&!over&&typeof o.txt==='string'){lanBar(null);end(o.txt.slice(0,120),true)}return;
  case 'draw?':if(net&&!over)lanBar(tr('The other player offers a draw'),[tr('Accept'),()=>{lanBar(null);end('Draw by agreement')}],[tr('Decline'),()=>{lanSend({t:'draw-no'});lanBar(null)}]);return;
  case 'draw-no':lanBar(tr('Draw offer declined'),null,null,2500);return;
  case 'again?':
   if(!net||!over)return;
   if(LAN.want){lanRematchGo();return}
   lanBar(tr('The other player wants a rematch'),[tr('Accept'),()=>{lanBar(null);lanRematchGo()}],[tr('Decline'),()=>{lanSend({t:'again-no'});lanBar(null)}]);return;
  case 'again!':if(LAN.role==='host'&&net&&over)lanRematch(true);return;
  case 'again-no':LAN.want=false;lanBar(tr('Rematch declined'),null,null,2500);return;
  case 'bye':
   LAN.st=LAN.role==='host'?'hosting':'idle';if(LAN.role==='join'){LAN.role=null;LanT.leave()}
   if(net){const was=!over;net=null;vsAI=false;LAN.want=false;saveGame();renderList();status();
    lanBar(was?tr('The other device left. You can finish the game here, playing both sides.'):tr('The other device left.'),null,null,was?6000:3000)}
   return;
 }
}
const okSq=v=>Number.isInteger(v)&&v>=0&&v<8;
function lanMv(q){return q&&okSq(q.fx)&&okSq(q.fy)&&okSq(q.tx)&&okSq(q.ty)?{fx:q.fx,fy:q.fy,tx:q.tx,ty:q.ty,pr:'qrbn'.includes(q.pr)&&q.pr?q.pr:undefined}:null}
const okClk=k=>Array.isArray(k)&&k.length===2&&k.every(v=>Number.isFinite(v)&&v>=0&&v<1e9);
function lanRecvMove(o){
 if(over)return;
 const q=lanMv(o.m);
 if(o.n<=mlog.length&&q){const p=mlog[o.n-1];if(p&&p.fx===q.fx&&p.fy===q.fy&&p.tx===q.tx&&p.ty===q.ty)return}/* already have it */
 const m=q&&o.n===mlog.length+1&&aiT()&&moves.find(x=>x.fx===q.fx&&x.fy===q.fy&&x.tx===q.tx&&x.ty===q.ty);
 if(!m){if(LAN.role==='host')lanSend(lanSyncMsg());else lanSend({t:'sync?'});return}
 const p=s.b[m.fy*8+m.fx],promo=(p==='P'&&m.ty===0)||(p==='p'&&m.ty===7),i=s.t==='w'?0:1;
 LAN.flag0=0;lanBar(null);
 doMove(promo?{...m,pr:q.pr||'q'}:m);
 if(okClk(o.k)&&TCS[tc][0]){clk[i]=o.k[i];saveGame();updClk()}
}
/* the move just played (by colour c): tell the other device when it was ours */
function lanMoved(c){
 if(!net||c!==myC())return;
 const q=mlog[mlog.length-1];
 if(LAN.bar&&LAN.bar.offer)lanBar(null);/* playing on declines a pending draw offer */
 lanSend({t:'mv',gid:net.gid,n:mlog.length,m:{fx:q.fx,fy:q.fy,tx:q.tx,ty:q.ty,pr:q.pr},k:clk.slice()});
}
/* a result decided on this device (resignation, flag, claim, agreement) */
function lanEnd(t){if(net)lanSend({t:'end',gid:net.gid,txt:t})}
/* a clock reached zero. Our own: we lost on time. Theirs: give their last move a moment to arrive, then call it. */
function lanFlag(i){
 const mineI=hw?0:1,w=i===0,txt=(w?'White':'Black')+' ran out of time — '+(w?'Black':'White')+' wins';
 if(i===mineI){end(txt);return}
 if(!LAN.flag0)LAN.flag0=Date.now();else if(Date.now()-LAN.flag0>3000){LAN.flag0=0;end(txt)}
}

/* ───────── starting, syncing and leaving games ───────── */
function lanSyncMsg(){
 return{t:'sync',gid:net.gid,m:mode,f:startFen||'',hw,tc:[tc?1:0,TCS[1][0],TCS[1][1]],
  mv:mlog.map(q=>({fx:q.fx,fy:q.fy,tx:q.tx,ty:q.ty,pr:q.pr})),k:clk.slice(),end:over?resText():null};
}
/* set the board to the game described by a sync message; myW = this device plays White */
function lanSetup(o,myW){
 const mv=(Array.isArray(o.mv)?o.mv:[]).slice(0,3000).map(lanMv);
 if(!MODES[o.m]||mv.includes(null)||typeof o.gid!=='string')return false;
 const t=Array.isArray(o.tc)?o.tc:[0],tm=+t[1],ti=+t[2];
 if(typeof RV!=='undefined'&&RV.on)closeReview();
 net=null;mode=o.m;vsAI=true;mlv=slv=0;side=myW?'w':'b';tc=t[0]&&tm>0&&tm<=180&&ti>=0&&ti<=60?1:0;if(tc)TCS[1]=[tm,ti,tcl(tm,ti)];
 newGame(typeof o.f==='string'&&o.f&&parseFEN(o.f,o.m==='frc')?o.f:undefined);
 net={gid:o.gid.slice(0,40),role:LAN.role==='host'?'host':'guest',peer:LAN.peer,host:LAN.target?LAN.target.host:'',port:LAN.target?LAN.target.port:0,code:LAN.role==='host'?LAN.code:LAN.target?LAN.target.code||'':''};
 if(mv.length&&!replayMoves(mv)){newGame();net=null;return false}
 if(okClk(o.k))clk=o.k.slice();tk=Date.now();LAN.flag0=0;LAN.want=false;
 sel=null;ANIM=null;FXL=[];status();draw();
 if(o.end&&!over)end(String(o.end).slice(0,120),true);
 maybeAI();return true;
}
/* guest: the host's game, unless ours is the same game with moves the host has not seen yet (then send those) */
function lanAdopt(o){
 const mv=Array.isArray(o.mv)?o.mv.map(lanMv):[];
 if(net&&o.gid===net.gid&&!mv.includes(null)&&mv.length<=mlog.length&&mv.every((q,i)=>{const p=mlog[i];return p.fx===q.fx&&p.fy===q.fy&&p.tx===q.tx&&p.ty===q.ty})){
  for(let i=mv.length;i<mlog.length;i++){const q=mlog[i];lanSend({t:'mv',gid:net.gid,n:i+1,m:{fx:q.fx,fy:q.fy,tx:q.tx,ty:q.ty,pr:q.pr},k:clk.slice()})}
  if(o.end&&!over)end(String(o.end).slice(0,120),true);
  lanBar(null);return;
 }
 const fresh=!net||o.gid!==net.gid;
 if(!lanSetup(o,!o.hw)){lanBar(tr('Could not load the game from the other device.'),null,null,4000);return}
 closeMenu();if(fresh){sfx('start');lanBar((hw?tr('Game started — you play White'):tr('Game started — you play Black')),null,null,2500)}
}
/* host: Start game */
function lanStart(){
 if(LAN.role!=='host'||LAN.st!=='connected')return;
 const myW=sS==='r'?Math.random()<.5:sS==='w';
 try{localStorage.setItem('cos_tc2',sT);localStorage.setItem('cos_tcv',JSON.stringify([sMin,sInc]))}catch(e){}
 const gid=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 if(!lanSetup({gid,m:sM,f:'',tc:[sT,sMin,sInc],mv:[]},myW))return;
 lanSend(lanSyncMsg());sfx('start');closeMenu();
}
function lanRematch(){
 if(LAN.role!=='host'||!net)return;
 const gid=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 lanSetup({gid,m:mode,f:mode==='frc'?startFen:'',tc:[tc,TCS[1][0],TCS[1][1]],mv:[]},!hw);/* a Fischer random rematch keeps the position */lanSend(lanSyncMsg());sfx('start');lanBar(null);
}
function lanRematchGo(){if(LAN.role==='host')lanRematch();else lanSend({t:'again!'})}
/* result card Rematch */
function lanAskRematch(){
 if(!net||!over)return;
 if(LAN.st!=='connected'){lanBar(tr('The other device is not connected.'),null,null,2500);return}
 LAN.want=true;lanSend({t:'again?'});lanBar(tr('Rematch requested — waiting for the other player…'),null,null,8000);
}
function lanDrawOffer(){
 if(!net||over)return;
 if(LAN.st!=='connected'){lanBar(tr('The other device is not connected.'),null,null,2500);return}
 lanSend({t:'draw?'});lanBar(tr('Draw offered'),null,null,2500);
}
/* leave the network game: tell the other device, keep the board as a local game */
function lanQuit(){
 lanDrop();
 if(net){net=null;vsAI=false;saveGame();renderList();status()}
 lanUI();
}
/* tell the other device we are gone and close the link (the board is left alone) */
function lanDrop(){lanSend({t:'bye'});lanLeave();lanBar(null)}
/* a wrong code: stop trying (the host would only count the tries) and ask for the code again */
function lanLeaveQuiet(){clearTimeout(LAN.retryT);if(LanT)LanT.leave();const w=LanT&&LanT.web,e=LAN.err;LAN.st=w?'needcode':'finding';LAN.joinBusy=false;lanBar(null);LAN.target=null;LAN.codeTyped='';try{sessionStorage.removeItem('cos_lancode')}catch(e){}if(LanT&&!w)LanT.find();LAN.err=e;lanUI()}
function lanLeave(){clearTimeout(LAN.retryT);if(LAN.hs.st==='on'||LAN.hs.st==='starting')lanHotspot(false);if(LanT)LanT.leave();LAN.role=null;LAN.st='idle';LAN.found.clear();LAN.target=null;LAN.joinBusy=false;LAN.want=false}
function lanRole(r){
 if(!LanT)return;
 if(LAN.role===r){lanUI();return}
 if(net)lanQuit();else lanLeave();
 LAN.role=r;LAN.err='';LAN.peer='';
 if(LanT.web){if(r!=='join'){LAN.role=null;return}LAN.target={host:location.host,port:0,code:lanWebCode()};LAN.st='connecting';LanT.join(location.host,0,LAN.target.code);lanUI();return}
 if(r==='host'){LAN.code='';LAN.st='starting';LanT.host()}else{LAN.st='finding';LanT.find()}
 lanUI();
}
/* the join code: the host shows it (and puts it in its QR code), a guest types it. Nobody joins without it. */
function lanCode(c){LAN.code=c;if(net&&net.role==='host'){net.code=c;saveGame()}LAN.qrKey=''}
const lanDigits=t=>String(t||'').replace(/\D/g,'').slice(0,6);
function lanWebCode(){const m=/[?&]c=(\d{6})(&|$)/.exec(location.search);let k='';try{k=sessionStorage.getItem('cos_lancode')||''}catch(e){}return LAN.codeTyped||(m?m[1]:'')||k}
function lanGroup(c){return c.length===6?c.slice(0,3)+' '+c.slice(3):c}
function lanJoin(host,port){
 host=String(host||'').trim();if(!host||!LanT)return;
 const code=lanDigits(document.getElementById('lancode').value);
 if((LanT.native||LanT.web)&&code.length!==6){/* (the two-tab stand-in for development has no codes) */LAN.err=tr('Type the 6-digit code shown on the host.');lanUI();document.getElementById('lancode').focus();return}
 const m=/^\[?([^\]]+?)\]?(?::(\d{1,5}))?$/.exec(host);if(m&&!/:.*:/.test(host)){host=m[1];if(m[2])port=+m[2]}
 LAN.target={host,port:port|0,code};LAN.st='connecting';LAN.err='';LAN.joinBusy=true;LanT.join(host,port|0,code);lanUI();
}

/* ───────── on-board banner (offers, connection state) ───────── */
function lanBar(t,a,b,ms){
 const el=document.getElementById('lanbar');if(!el)return;
 clearTimeout(LAN.barT);LAN.bar=t?{offer:/offers a draw/.test(t)}:null;
 el.hidden=!t;if(!t)return;if(typeof freshen==='function')freshen(el,700);/* Accept or Decline: not by a tap that was on its way */
 el.querySelector('span').textContent=t;
 for(const [id,x] of[['lanb1',a],['lanb2',b]]){const e=document.getElementById(id);e.hidden=!x;if(x){e.textContent=x[0];e.onclick=x[1]}}
 if(ms)LAN.barT=setTimeout(()=>lanBar(null),ms);
}

/* ───────── the "Other device" part of the Play tab ───────── */
function lanUI(){
 const $=i=>document.getElementById(i),box=$('lanbox');if(!box)return;
 const on=sO==='n',R=LAN.role,st=LAN.st,cn=st==='connected',guest=on&&R==='join';
 box.hidden=!on;
 for(const id of['lb_m','wd','vbox','tm','sinfo','sc','lb_t','tpre','tcs','tcsF'])if($(id)){const e=$(id);if(guest)e.style.display='none';else if(e.style.display==='none'&&id!=='sc')e.style.display=''}
 if(!guest&&on&&$('sc'))$('sc').style.display='block';
 if(guest)$('pend').hidden=true;
 if(!on){$('ng').disabled=false;$('ng').style.display='';return}
 if(!LanT){$('lanst').textContent=tr('Playing on two devices needs the Android app.');$('ng').disabled=true;return}
 $('lan_h').classList.toggle('on',R==='host');$('lan_j').classList.toggle('on',R==='join');
 const pr=LAN.peer?lanEsc(LAN.peer):tr('the other device'),addr=LAN.addrs.length?LAN.addrs.join(' '+tr('or')+' ')+(LAN.port&&LAN.port!==47323?':'+LAN.port:''):'';
 let h='';
 if(!R)h=LanT.web?tr('You are playing in the browser. Tap Join a game to connect to the phone that showed you this page.'):tr('One device hosts and chooses the settings; the other joins, with this app or, if it does not have the app, with its web browser. Both need the same Wi-Fi, or the host can create one.');
 else if(R==='host')h=cn?tr('Connected to <b>{name}</b>. Choose the surface, side and clock, then start the game.',{name:pr}):st==='hosting'?tr('Waiting for the other phone\u2026')+(LanT.native?'<br>'+tr('<b>With the app:</b> Play › 2 devices › Join a game')+(addr?' ('+tr('or type')+' <b>'+lanEsc(addr)+'</b>)':'')+'.':''):tr('Starting\u2026');
 else h=cn?tr('Connected to <b>{name}</b>. The host chooses the surface, side and clock and starts the game.',{name:pr}):st==='connecting'?tr('Connecting…'):st==='lost'?tr('Connection lost — reconnecting…'):tr('Looking for games on this network…');

 if(R==='host'&&!cn&&LAN.code&&st==='hosting')h+='<br>'+tr('Join code: <b>{code}</b>',{code:lanGroup(LAN.code)});
 if(R==='join'&&st==='needcode')h=tr('Type the join code shown on the host.');
 if(LAN.err)h+='<br><span class="bad">'+lanEsc(LAN.err)+'</span>';
 $('lanst').innerHTML=h;
 $('lan_h').parentNode.hidden=!!LanT.web;
 lanQR(R==='host'&&!cn&&st==='hosting'&&LanT.native);
 $('lancrow').hidden=!(!cn&&R==='join'&&LanT.native&&st!=='connecting');$('lancode').disabled=LAN.joinBusy;
 { const w=$('lanweb');w.hidden=!(LanT.web&&st==='needcode');$('lanwmsg').textContent=LAN.err||''}
 const fl=$('lanfound'),showJ=R==='join'&&!cn;fl.innerHTML='';fl.hidden=!showJ||!LAN.found.size;
 if(showJ)for(const [,g] of LAN.found){const b=document.createElement('button');b.innerHTML='<span>'+lanEsc(g.name)+'</span><b class="sw on">'+tr('Join')+'</b>';b.disabled=LAN.joinBusy;b.onclick=()=>lanJoin(g.host,g.port);fl.appendChild(b)}
 $('lanman').hidden=!showJ||!LanT.native;$('lango').disabled=LAN.joinBusy;
 $('lanx').hidden=!R;$('lanx').textContent=net&&!over?tr('Leave this game'):cn?tr('Disconnect'):R==='host'?tr('Stop hosting'):tr('Stop looking');/* what it would do now */
 const ng=$('ng');
 ng.style.display=R==='host'?'':'none';/* only the host starts the game */
 ng.disabled=!(R==='host'&&cn);
 ng.textContent=R==='host'?(cn?(net&&!over?tr('Start a new game on both devices'):tr('Start game on both devices')):tr('Waiting for the other device')):R==='join'?(cn?tr('The host starts the game'):tr('Join a game first')):tr('Host or join first');
 ng.classList.remove('attn');
}
/* host: QR codes for a phone without the app: join this network (when we created one), then open the game's address */
function lanHotspot(on){if(NA&&typeof NA.lanHotspot==='function')try{NA.lanHotspot(!!on)}catch(e){}if(!on)LAN.hs={st:'off'}}
function lanWifiQR(ssid,pass){const e=t=>String(t).replace(/([\\;,:"])/g,'\\$1');return'WIFI:T:WPA;S:'+e(ssid)+';P:'+e(pass)+';;'}
function lanQR(show){
 const box=document.getElementById('lanqr');if(!box)return;
 box.hidden=!show;if(!show){LAN.qrKey='';return}
 const H=LAN.hs,on=H.st==='on',ip=(on&&H.addr)||LAN.addrs[0]||'',url=ip?'http://'+ip+(LAN.port&&LAN.port!==80?':'+LAN.port:'')+'/'+(LAN.code?'?c='+LAN.code:''):'';
 const key=[H.st,H.ssid,H.pass,H.why,url].join('|');if(key===LAN.qrKey)return;LAN.qrKey=key;const shown=url.replace(/\?c=\d+$/,'');
 const fig=(svg,cap)=>'<figure>'+svg+'<figcaption>'+cap+'</figcaption></figure>';
 let h='<div class="lb">'+tr('Other phone without the app?')+'</div>';
 if(on&&H.ssid)h+='<div class="qrs">'+fig(QR.svg(lanWifiQR(H.ssid,H.pass),168),'<b>1.</b> '+tr('Scan with its camera to join the Wi-Fi')+' <b>'+lanEsc(H.ssid)+'</b>'+(H.pass?'<br>'+tr('password')+' <code>'+lanEsc(H.pass)+'</code>':''))+
  (url?fig(QR.svg(url,168),'<b>2.</b> '+tr('Then scan this, or open <b>{url}</b> in its browser and type the code {code}',{url:lanEsc(shown),code:lanGroup(LAN.code)})):fig('','<b>2.</b> '+tr('Waiting for this device\'s address on the new network…')))+'</div>';
 else if(url)h+='<div class="qrs">'+fig(QR.svg(url,168),tr('On the same Wi-Fi: scan with its camera, or open <b>{url}</b> in its browser and type the code {code}.',{url:lanEsc(shown),code:lanGroup(LAN.code)}))+'</div>';
 else h+='<div class="cap">'+tr('Connect this device to Wi-Fi, or create a network for the other phone:')+'</div>';
 const msg=H.st==='starting'?tr('Creating the network\u2026'):H.st==='permission'?tr('Allow the permission Android asks for.'):H.st==='error'?'<span class="bad">'+lanEsc(tr(H.why))+'</span>':on?tr('This phone may leave its own Wi-Fi while the network is on; no internet is needed to play.'):tr('Not on the same Wi-Fi? This phone can create a network that the other phone joins by scanning a code.');
 h+='<div class="cap">'+msg+'</div><div class="list"><button id="lanhs">'+(on||H.st==='starting'?tr('Turn off the network'):tr('Create a Wi-Fi network for it'))+'</button></div>';
 box.innerHTML=h;
 document.getElementById('lanhs').onclick=()=>{const want=!(on||H.st==='starting');lanHotspot(want);if(!want){LAN.qrKey='';lanUI()}};
}
{
 const $=i=>document.getElementById(i);
 $('lan_h').onclick=()=>lanRole('host');$('lan_j').onclick=()=>lanRole('join');
 $('lanx').onclick=()=>{if(net)lanQuit();else lanLeave();lanUI()};
 $('lango').onclick=()=>lanJoin($('lanip').value,0);
 $('lanwgo').onclick=()=>{LAN.codeTyped=lanDigits($('lanwcode').value);if(LAN.codeTyped.length!==6){LAN.err=tr('Type the 6-digit code shown on the host.');lanUI();return}LAN.err='';LAN.target={host:location.host,port:0,code:LAN.codeTyped};LAN.st='connecting';LanT.join(location.host,0,LAN.codeTyped);lanUI()};
 $('lanwcode').addEventListener('keydown',e=>{if(e.key==='Enter')$('lanwgo').click()});$('lancode').addEventListener('keydown',e=>{if(e.key==='Enter')$('lango').click()});
 $('lanip').addEventListener('keydown',e=>{if(e.key==='Enter')lanJoin($('lanip').value,0)});
 if(LAN_WEB&&LanT){/* opened from the host's address or QR code: join it straight away */
  if(!net){vsAI=false;newGame()}/* an empty board until the host starts the game */
  sO='n';LAN.peer=net&&net.peer||'';LAN.role='join';LAN.target={host:location.host,port:0,code:lanWebCode()};LAN.st='connecting';LanT.join(location.host,0,LAN.target.code);
  lanBar(tr('Connecting to the other phone\u2026'));
 }else
 /* a network game restored after the app was closed: get back in touch with the other device */
 if(net&&LanT&&!over){
  LAN.peer=net.peer||'';
  if(net.role==='host'){LAN.role='host';LAN.code=/^\d{6}$/.test(net.code||'')?net.code:'';LAN.st='starting';LanT.host()}
  else if(net.host){LAN.role='join';LAN.target={host:net.host,port:net.port|0,code:net.code||''};LAN.st='lost';LanT.join(net.host,net.port|0,net.code||'')}
  lanBar(tr('Reconnecting to {name}…',{name:LAN.peer||tr('the other device')}),['Leave game',lanQuit]);
 }else if(net&&!LanT){net=null;vsAI=false;status()}
 lanUI();
}
