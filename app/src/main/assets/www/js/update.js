/* Chess Variants — in-app updates (Updater.java does the work). Settings > Updates, and a banner when one is found.
   Checks once a day when "Check automatically" is on. The download is a delta against the installed app when the
   release has one, otherwise the whole APK; Android's installer asks the user to confirm. Only in the Android app. */
const UPD={st:'idle',info:null,auto:true,pct:-1,msg:'',manual:false,ver:{name:'?',code:0}};
function updSize(n){return n>=1048576?tr('{n} MB',{n:(n/1048576).toLocaleString(I18N.locale,{minimumFractionDigits:1,maximumFractionDigits:1})}):tr('{n} KB',{n:Math.max(1,Math.round(n/1024))})}
/* why the whole app is offered instead of only the changes (the app says so, so that it is never a mystery) */
function updWhyWhole(I){
 if(I.nodelta==='none')return tr('This release has no small update, so the whole app is downloaded.');
 if(I.nodelta==='older')return I.oldest?tr('You have version {have}. Small updates exist only from version {oldest} on, so the whole app is downloaded.',{have:I.have,oldest:I.oldest})
  :tr('This copy (version {have}) is not one the small updates are made for, so the whole app is downloaded.',{have:I.have});
 return'';
}
function updRender(){
 const c=document.getElementById('updc'),a=document.getElementById('upda'),m=document.getElementById('updmsg');if(!c)return;
 const I=UPD.info,st=UPD.st;
 const [l,v]=st==='checking'?[tr('Checking for updates…'),'']:st==='available'?[tr('Update to {name}',{name:I.name}),updSize(I.size)]
  :st==='downloading'?[UPD.pct<0?tr('Preparing the update…'):tr('Downloading…'),UPD.pct<0?'':UPD.pct+'%']:st==='ready'||st==='needperm'?[tr('Install version {name}',{name:I.name}),'']
  :st==='installing'?[tr('Installing…'),'']:[tr('Check for updates'),'v'+UPD.ver.name];
 swr(c,l,v,st==='available'||st==='ready'||st==='needperm');c.disabled=st==='checking'||st==='downloading'||st==='installing';
 swr(a,tr('Check automatically'),UPD.auto?tr('On'):tr('Off'),UPD.auto);
 let t=UPD.msg;
 if(I&&(st==='available'||st==='ready'))t=(t?t+' ':'')+(I.delta?tr('Only the changes are downloaded ({size} instead of {full}).',{size:updSize(I.size),full:updSize(I.full)}):updWhyWhole(I))+(I.notes?'\n'+I.notes:'');
 m.textContent=t;
}
function updBar(t,a,b){
 const el=document.getElementById('updbar');if(!el)return;el.hidden=!t;if(!t)return;if(typeof freshen==='function')freshen(el,700);
 el.querySelector('span').textContent=t;
 for(const [id,x] of[['updb1',a],['updb2',b]]){const e=document.getElementById(id);e.hidden=!x;if(x){e.textContent=x[0];e.onclick=x[1]}}
}
function updCheck(manual){if(!NA||UPD.st==='downloading'||UPD.st==='installing')return;UPD.manual=!!manual;UPD.msg='';try{localStorage.setItem('cos_updlast',Date.now())}catch(e){}NA.updCheck();if(window.compCheck)compCheck()}
function updDownload(){UPD.st='downloading';UPD.pct=-1;UPD.msg='';updRender();NA.updDownload()}
function updGo(){
 if(!NA)return;updBar(null);
 if(UPD.st==='available'){
  const I=UPD.info;
  if(I.size<Heavy.limit)updDownload();/* a small one: its size is already on the button */
  else Heavy.ask(tr('Download version {name}?',{name:I.name}),(UPD.msg?UPD.msg+' ':'')+tr('This update is a download of {size}. Use Wi-Fi if your mobile data is limited.',{size:updSize(I.size)}),tr('Download'))
   .then(yes=>{if(yes&&UPD.st==='available'&&UPD.info===I)updDownload()});
 }
 else if(UPD.st==='ready'||UPD.st==='needperm'){UPD.msg='';NA.updInstall()}
}
window.__upd=(t,d)=>{
 try{d=JSON.parse(d)}catch(e){d={}}
 if(t==='checking')UPD.st='checking';
 else if(t==='none'){UPD.st='idle';UPD.info=null;UPD.msg=UPD.manual?tr('You have the latest version.'):''}
 else if(t==='available'){
  UPD.st='available';UPD.info=d;UPD.msg='';
  let skip=0;try{skip=+localStorage.getItem('cos_updskip')||0}catch(e){}
  if(UPD.manual||skip!==d.code)updBar(tr('Version {name} is available ({size})',{name:d.name,size:updSize(d.size)}),[tr('Update'),updGo],[tr('Later'),()=>{try{localStorage.setItem('cos_updskip',d.code)}catch(e){}updBar(null)}]);
 }
 else if(t==='progress'){UPD.st='downloading';if(d.total)UPD.pct=Math.floor(d.done*100/d.total);else if(d.phase==='apply'){UPD.pct=-1}else if(d.phase==='fallback'){UPD.pct=0;UPD.msg=tr('The small update did not fit this copy of the app: downloading the whole app instead.')+(d.why?' ('+tr(String(d.why))+')':'')}}
 else if(t==='ready'){UPD.st='ready';UPD.msg='';NA.updInstall()}
 else if(t==='heavy'){/* the small update cannot be used, and the whole app is heavy: ask first */
  UPD.st='available';UPD.info={...UPD.info,size:d.size,delta:false};UPD.msg=tr('The small update could not be used, so the whole app is needed.')+(d.why?' ('+tr(String(d.why))+')':'');updRender();updGo();return}
 else if(t==='needperm'){UPD.st='needperm';UPD.msg=tr('Allow “Install unknown apps” for Chess, then come back here.')}
 else if(t==='installing'){UPD.st='installing';UPD.msg=tr('Confirm the installation. The app closes while it updates; open it again afterwards.');setTimeout(()=>{if(UPD.st==='installing'){UPD.st='ready';updRender()}},15000)}
 else if(t==='failed'){UPD.st='ready';UPD.msg=d.cancel?tr('Update cancelled. Tap Install to try again.'):tr(String(d.why||''))}
 else if(t==='error'){UPD.st=UPD.info&&UPD.st!=='checking'?'available':'idle';UPD.msg=UPD.manual||UPD.st!=='idle'?tr('Update failed: {why}',{why:tr(String(d.why||''))}):''}
 updRender();
};
/* back from the "Install unknown apps" settings page */
window.__updResume=()=>{if(UPD.st==='needperm')NA.updInstall()};
{
 const ok=!!NA&&typeof NA.updCheck==='function',sec=document.getElementById('updsec');
 if(sec)sec.hidden=!ok;
 if(ok){
  try{UPD.ver=JSON.parse(NA.appVersion())}catch(e){}
  try{UPD.auto=localStorage.getItem('cos_updauto')!=='0'}catch(e){}
  document.getElementById('updc').onclick=()=>{if(UPD.st==='available'||UPD.st==='ready'||UPD.st==='needperm')updGo();else updCheck(true)};
  document.getElementById('upda').onclick=()=>{UPD.auto=!UPD.auto;sv('cos_updauto',UPD.auto);updRender()};
  updRender();
  let last=0;try{last=+localStorage.getItem('cos_updlast')||0}catch(e){}
  if(UPD.auto&&Date.now()-last>20*3600e3)setTimeout(()=>updCheck(false),4000);
 }
}
