/* Back up and restore (js/backup.js): the merging on its own, the reading of whole, damaged, newer and foreign files, and
   that every key the app stores is named as backed up or left out.
   Run: node tools/app-tests/backup.js */
const fs=require('fs'),path=require('path'),assert=require('assert');
const WWW=path.join(__dirname,'../../app/src/main/assets/www');
const B=require(path.join(WWW,'js/backup.js'));
let n=0,bad=0;const ok=(c,m,got)=>{n++;if(!c){bad++;console.error('FAIL: '+m+(got===undefined?'':'  → '+JSON.stringify(got)))}else console.log('ok  '+m)};
const same=(a,b,m)=>{try{assert.deepStrictEqual(a,b);ok(true,m)}catch(e){ok(false,m,a)}};

/* ───── nothing the app stores is forgotten ───── */
const known=new Set([...B.SETTINGS,...B.DATA,...B.LOCAL,'cos_games','cos_sync_']);
const stored=new Set();
for(const f of fs.readdirSync(path.join(WWW,'js'))){
 if(!f.endsWith('.js'))continue;
 const t=fs.readFileSync(path.join(WWW,'js',f),'utf8');
 for(const m of t.matchAll(/(?:['"`]|localStorage\.)(cos_[a-z0-9_]*)/g))stored.add(m[1]);
}
same([...stored].filter(k=>!known.has(k)),[],'every stored key is named as backed up or left out (backup.js)');
ok(!B.SETTINGS.concat(B.DATA).some(k=>/token|pass|secret|auth/i.test(k)),'no password or token is backed up');
ok(B.wanted('cos_sync_li_alice')&&!B.wanted('cos_updlast')&&!B.wanted('something_else'),'only named keys are read or written');

/* ───── saved games ───── */
const g=(id,ms,x={})=>({id,ms,pgn:'[Event "x"]\n'+ms,res:'*',mode:'flat',n:ms.split(' ').length,opp:'Fara',...x});
{
 const mine=[g(300,'e2e4 e7e5'),g(100,'d2d4')];
 const r=B.mergeHist(mine,[g(200,'c2c4'),g(100,'d2d4')]);
 same(r.list.map(x=>x.id),[300,200,100],'a game only in the file is put in its place, one in both is kept once');
 ok(r.added===1&&r.ids.get(200)===200&&r.ids.get(100)===100,'and counted');
 same(mine.map(x=>x.id),[300,100],'the phone’s own list is not changed in place');
 const twice=B.mergeHist(r.list,[g(200,'c2c4'),g(100,'d2d4')]);
 ok(twice.added===0&&twice.list.length===3,'restoring the same file again adds nothing');
 const c=B.mergeHist([g(100,'e2e4')],[g(100,'d2d4',{res:'1-0'})]);
 same(c.list.map(x=>[x.id,x.ms]),[[101,'d2d4'],[100,'e2e4']],'two different games with one id are both kept');
 ok(c.ids.get(100)===101,'and the new id is told');
 const on=B.mergeHist([g(100,'e2e4',{rv:{key:'k'}})],[g(100,'e2e4 e7e5')]);
 ok(on.list.length===1&&on.list[0].ms==='e2e4 e7e5','an unfinished game that went on in the file replaces its beginning');
 const back=B.mergeHist([g(100,'e2e4 e7e5')],[g(100,'e2e4')]);
 ok(back.list.length===1&&back.list[0].ms==='e2e4 e7e5','an older copy does not take moves away');
 const done=B.mergeHist([g(100,'e2e4',{res:'1-0',rv:{key:'mine'}})],[g(100,'e2e4')]);
 ok(done.list.length===1&&done.list[0].res==='1-0'&&done.list[0].rv.key==='mine','a finished game stays finished, with its review');
 ok(B.mergeHist([],[null,{},{id:1},g(2,'e2e4')]).list.length===1,'broken entries are left out');
}

/* ───── names and players ───── */
same(B.mergeMe({names:['Alice'],cc:'al_cc',li:''},{names:['alice','Al'],cc:'other',li:'al_li'}),{names:['Alice','Al','other'],cc:'al_cc',li:'al_li'},'your names are joined; the phone’s usernames stay first');
{
 const p=B.mergePlayers({groups:[['a','b']],acc:[{k:'cc',u:'A'}],own:['x'],asked:{a:3},v:2},{groups:[['b','c'],['d','e']],acc:[{k:'cc',u:'a'},{k:'li',u:'z'}],own:['y'],asked:{a:1,d:2},v:2});
 same(p.groups.map(x=>x.slice().sort()).sort(),[['a','b','c'],['d','e']],'joined names that share one are one group');
 same([p.acc.length,p.own,p.asked],[2,['x','y'],{a:3,d:2}],'accounts and file owners are joined once each');
}

/* ───── progress ───── */
same(B.mergeLearn({l:{a:{i:3},b:{done:true,i:0}},d:{m:{won:true,stars:1,best:9}}},{l:{a:{done:true},c:{i:2}},d:{m:{stars:3,best:12}}}),
 {l:{a:{i:0,done:true},b:{done:true,i:0},c:{i:2}},d:{m:{won:true,stars:3,best:9}}},'lessons and drills keep the better of the two');
{
 const p=B.mergePuzzles({r:{flat:1500},n:{flat:30},done:{flat:['1','2']},ok:{flat:20},set:'you'},{r:{flat:1300,cyl:1250},n:{flat:5,cyl:4},done:{flat:['2','3']},ok:{flat:2,cyl:3},set:'flat'});
 same([p.r,p.n,p.ok,p.set],[{flat:1500,cyl:1250},{flat:30,cyl:4},{flat:20,cyl:3},'you'],'each puzzle rating comes from where more were played');
 same(p.done.flat,['3','1','2'],'solved puzzles are joined');
 const q=B.mergePuzzles({r:{},n:{},done:{},ok:{}},{r:{flat:1700},n:{flat:80},done:{},ok:{}});
 ok(q.r.flat===1700&&q.n.flat===80,'a new phone gets the file’s rating');
}
{
 const m=(id,d,t=0)=>({id,d,t,f:'fen',b:'e2e4'});
 const r=B.mergeMistakes([m('a',1),m('b',5,1)],[m('a',1,4),m('c',3)]);
 same(r.map(x=>[x.id,x.t]),[['a',4],['c',0],['b',1]],'mistakes are joined, the more practised copy kept');
 const full=Array.from({length:200},(_,i)=>m('p'+i,1000+i));
 const f=B.mergeMistakes(full,[m('new',5000)]);
 ok(f.length===200&&full.every(x=>f.some(y=>y.id===x.id)),'a full list never drops one of the phone’s');
}
{
 const l=(id,moves,x={})=>({id,side:'w',mode:'flat',name:'n',moves,runs:0,clean:0,last:0,...x});
 const r=B.mergeRepertoire({lines:[l(1,['e2e4','e7e5','g1f3'],{runs:2}),l(2,['d2d4'])]},
  {lines:[l(1,['e2e4','e7e5','g1f3'],{runs:5,clean:1}),l(2,['d2d4','d7d5','c2c4']),l(2,['c2c4']),l(3,['e2e4'])]});
 same(r.lines.map(x=>[x.id,x.moves.length,x.runs]),[[1,3,5],[2,3,0],[3,1,0]],'repertoire lines are joined, a longer one taking the shorter one’s place');
}
{
 const ids=new Map([[10,11]]);
 const r=B.mergeBotLog([{b:'x',r:'w',g:5}],[{b:'x',r:'w',g:5},{b:'y',r:'l',g:10},{b:'z',r:'?'}],ids);
 same(r,[{b:'x',r:'w',g:5},{b:'y',r:'l',g:11}],'bot results are joined, following a game to its new id');
}
same(B.mergeCoords({side:'b',best:{w:10,b:3}},{side:'w',best:{w:4,b:9}}),{side:'b',best:{w:10,b:9}},'the best coordinate scores are kept');

/* ───── games in a file ───── */
const rec={id:5,key:'k',uci:'e2e4 e7e5',res:'1-0',w:'<img src=x>',b:'Bo',src:'pgn',url:'javascript:alert(1)',st:{v:4,x:'<b>'}};
{
 const c=B.cleanGame(rec);
 ok(c&&!/[<>]/.test(c.w)&&c.url===''&&c.st.x===' b '&&c.n===2,'a game is taken with no markup and no odd address',c);
 ok(!B.cleanGame({...rec,uci:'e2e4 nonsense'})&&!B.cleanGame({...rec,id:0})&&!B.cleanGame({...rec,res:'won'})&&!B.cleanGame(null),'what is not a game is refused');
}

/* ───── whole, damaged, newer and foreign files ───── */
const head='{"app":"chess-variants","kind":"backup","v":1,"made":1798700000000}';
const file=[head,'{"ls":"cos_theme","v":"walnut"}','{"ls":"cos_updlast","v":"1"}','{"game":'+JSON.stringify(rec)+'}','{"an":5,"q":"quick","pos":[["1-0"]]}','{"end":true,"games":1,"an":1,"ls":1}'].join('\n')+'\n';
const read=(t,step=7)=>{const R=B.reader();for(let i=0;i<t.length;i+=step)if(!R.push(t.slice(i,i+step)))break;return R.done()};
{
 const f=read(file);
 ok(f.whole&&f.games.length===1&&f.an.size===1&&f.head.made===1798700000000,'a whole file is read, however it is cut into pieces');
 same(f.ls,{cos_theme:'walnut'},'keys that are not backed up are ignored');
 const cut=read(file.slice(0,file.indexOf('{"an"')+10));
 ok(!cut.whole&&cut.games.length===1&&cut.an.size===0&&!cut.wrong,'a file cut short is told apart, and what is there is kept');
 const short=read(file.replace('{"an":5,"q":"quick","pos":[["1-0"]]}\n',''));
 ok(!short.whole,'a file with a part missing is not called whole');
 ok(read(file.replace('"v":1,','"v":2,')).newer,'a file from a newer app is refused');
 ok(read('[Event "a game"]\n\n1. e4 *\n').wrong==='other'&&read('{"app":"other"}\n').wrong==='other'&&read('\u0000\u0001\u0002').wrong==='other','other files are not backups');
 ok(!read('').head,'an empty file holds nothing');
}
console.log(bad?bad+' of '+n+' checks failed':n+' checks passed');process.exit(bad?1:0);
