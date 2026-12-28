/* The weekly check of the outside pieces the app relies on (app/src/main/assets/www/js/components.js): prints the ones
   that have a newer version, as the body of an issue. Exit code 0 whatever it finds; 1 when nothing could be checked.
   Run: node tools/updates/check.js   (GITHUB_TOKEN, when set, is sent to api.github.com only) */
const {COMPONENTS,Components}=require('../../app/src/main/assets/www/js/components.js');
async function check(get){
 const newer=[],failed=[];
 for(const c of COMPONENTS){
  try{const r=Components.read(c,await get(Components.url(c)));if(r.newer)newer.push({c,found:r.found})}
  catch(e){failed.push({c,why:String(e.message||e)})}
 }
 return{newer,failed};
}
/* each part on its own line; the versions found are in the text, so a new one changes it */
function report({newer,failed}){
 if(!newer.length&&!failed.length)return'';
 let t='';
 if(newer.length)t+='Newer versions of parts the app relies on:\n\n'+newer.map(x=>'- **'+x.c.name+'** ('+x.c.use+'): the app has '+x.c.have+', newer: '+x.found).join('\n')+
  '\n\nUpdate the part, change its `have` in `app/src/main/assets/www/js/components.js`, and release. Nothing ships without a release.\n';
 if(failed.length)t+='\nCould not be checked:\n\n'+failed.map(x=>'- '+x.c.name+': '+x.why).join('\n')+'\n';
 return t;
}
async function get(url){
 const h={'User-Agent':'component-check'};
 if(url.startsWith('https://api.github.com/')&&process.env.GITHUB_TOKEN)h.Authorization='Bearer '+process.env.GITHUB_TOKEN;
 const r=await fetch(url,{headers:h,signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw new Error('HTTP '+r.status);
 return r.text();
}
module.exports={check,report};
if(require.main===module)check(get).then(r=>{process.stdout.write(report(r));process.exit(r.failed.length===COMPONENTS.length?1:0)});
