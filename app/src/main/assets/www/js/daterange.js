/* Two dates picked on a calendar of the app's own, in the sheet Hold opens (the system's date and list dialogs do not
   follow the app's look). The grid always has six weeks, so nothing moves from one month to the next.
   DateRange.open({title, from, to ('YYYY-MM-DD' or ''), days: Set of days that have games, apply(from, to)}, button).
   DateRange.span(f, now) says which times a period filter covers, for GameStats.filter. Loaded before gamestats.js. */
const DateRange=(()=>{
 const two=n=>String(n).padStart(2,'0');
 const key=d=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
 const date=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||'');return m?new Date(+m[1],m[2]-1,+m[3]):null};
 /* the same day so many months earlier; 31 March less one month is the last day of February */
 function monthsBefore(now,n){
  const d=new Date(now),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()-n);
  d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d.getTime();
 }
 const MONTHS={m1:1,m3:3,y1:12};
 /* f: {days: '' | 'w1' | 'm1' | 'm3' | 'y1' | 'range', from, to} -> [since, before] in ms, or null for all time */
 function span(f,now){
  if(!f||!f.days)return null;
  now=now||Date.now();
  if(f.days==='span')return[f.since,f.until];
  if(f.days==='w1')return[now-7*864e5,Infinity];
  if(MONTHS[f.days])return[monthsBefore(now,MONTHS[f.days]),Infinity];
  if(f.days!=='range')return null;
  const a=date(f.from),b=date(f.to);if(!a&&!b)return null;
  if(b)b.setDate(b.getDate()+1);
  return[a?a.getTime():-Infinity,b?b.getTime():Infinity];
 }
 /* the period of the same length that ends where this one starts, or null when this one has no start */
 function before(f,now){
  now=now||Date.now();const s=span(f,now);if(!s||!isFinite(s[0]))return null;
  const end=isFinite(s[1])?s[1]:now;return end>s[0]?{days:'span',since:s[0]-(end-s[0]),until:s[0]}:null;
 }
 const locale=()=>typeof I18N!=='undefined'?I18N.locale:'en-GB';
 const show=s=>{const d=date(s);return d?d.toLocaleDateString(locale(),{day:'numeric',month:'short',year:'numeric'}):''};
 /* a custom period in words */
 const words=(from,to)=>from&&to?show(from)+' \u2013 '+show(to):from?tr('From {d}',{d:show(from)}):to?tr('Until {d}',{d:show(to)}):tr('All time');

 function open(o,button){
  let from=o.from||'',to=o.to||'',side=from&&!to?'to':'from';
  const start=date(from)||date(to)||new Date();let y=start.getFullYear(),m=start.getMonth();
  const body=document.createElement('div');body.className='dr';
  const nav=(d,label,t)=>'<button data-go="'+d+'" aria-label="'+label+'">'+t+'</button>';
  body.innerHTML='<div class="drf"><button data-side="from"><small></small><b></b></button><button data-side="to"><small></small><b></b></button></div>'+
   '<div class="drn">'+nav(-12,tr('Previous year'),'\u00ab')+nav(-1,tr('Previous month'),'\u2039')+'<b aria-live="polite"></b>'+nav(1,tr('Next month'),'\u203a')+nav(12,tr('Next year'),'\u00bb')+'</div>'+
   '<div class="drw" aria-hidden="true">'+[0,1,2,3,4,5,6].map(i=>'<span>'+new Date(2024,0,1+i).toLocaleDateString(locale(),{weekday:'narrow'})+'</span>').join('')+'</div>'+
   '<div class="drg">'+'<button></button>'.repeat(42)+'</div>';
  const cells=body.querySelectorAll('.drg button'),fields=body.querySelectorAll('.drf button');
  function paint(){
   fields.forEach(b=>{const k=b.dataset.side,v=k==='from'?from:to;b.classList.toggle('on',side===k);b.setAttribute('aria-pressed',side===k);
    b.querySelector('small').textContent=tr(k==='from'?'From':'To');b.querySelector('b').textContent=v?show(v):tr('Any date')});
   body.querySelector('.drn b').textContent=new Date(y,m,15).toLocaleDateString(locale(),{month:'long',year:'numeric'});
   const first=(new Date(y,m,1).getDay()+6)%7,last=new Date(y,m+1,0).getDate(),today=key(new Date());
   cells.forEach((b,i)=>{
    const n=i-first+1,d=n>=1&&n<=last?y+'-'+two(m+1)+'-'+two(n):'';
    b.textContent=d?n:'';b.disabled=!d;b.dataset.d=d;
    b.className=d?[d===from||d===to?'end':from&&to&&d>from&&d<to?'in':'',o.days&&o.days.has(d)?'has':'',d===today?'now':''].filter(Boolean).join(' '):'';
    if(d)b.setAttribute('aria-pressed',d===from||d===to);else b.removeAttribute('aria-pressed');
   });
  }
  body.addEventListener('click',e=>{
   e.stopPropagation();
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.side){side=b.dataset.side;const d=date(side==='from'?from:to);if(d){y=d.getFullYear();m=d.getMonth()}}
   else if(b.dataset.go){const d=new Date(y,m+ +b.dataset.go,1);y=d.getFullYear();m=d.getMonth()}
   else if(b.dataset.d){
    if(side==='from'){from=b.dataset.d;if(to&&to<from)to='';side='to'}
    else{to=b.dataset.d;if(from&&to<from){to=from;from=b.dataset.d}side='from'}
   }
   paint();
  });
  paint();
  Hold.open({title:o.title,body,items:[{label:tr('Show this period'),icon:'check',run:()=>o.apply(from,to)}]},button);
 }
 return{open,span,before,words,show,key,date};
})();
if(typeof module!=='undefined')module.exports=DateRange;
