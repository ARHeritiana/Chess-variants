/* Writes www/js/bot-art.js, the drawn parts the bots' portraits are made of, straight from the Open Peeps package, so
   that every part keeps the place its artist gave it. Nothing here is drawn or moved by hand.
     npm install --ignore-scripts @dicebear/core@9 @dicebear/open-peeps@9     (in a folder outside the repo)
     node tools/bot-faces/art.mjs <that folder>/node_modules           writes the file, then checks every bot against
                                                                       the package's own drawing of the same parts */
import fs from 'fs';
import path from 'path';
import {createRequire} from 'module';
import {pathToFileURL,fileURLToPath} from 'url';
const here=path.dirname(fileURLToPath(import.meta.url)),www=path.join(here,'../../app/src/main/assets/www/js/');
const mods=path.resolve(process.argv[2]||'node_modules');
const load=f=>import(pathToFileURL(path.join(mods,'@dicebear',f)).href);
const style=await load('open-peeps/lib/index.js'),{createAvatar}=await load('core/lib/index.js');
const parts={};
for(const g of ['head','face','facialHair','accessories'])parts[g]=(await load('open-peeps/lib/components/'+g+'.js'))[g];
const require=createRequire(import.meta.url),ROSTER=require(www+'bot-roster.js');

/* the bust, with a gap left for each part */
const none={seed:'x',head:[],face:[],facialHair:[],mask:[],accessories:[],facialHairProbability:0,maskProbability:0,accessoriesProbability:0,
 skinColor:['000001'],clothingColor:['000002'],headContrastColor:['000003']};
const strip=svg=>svg.slice(svg.indexOf('>',svg.indexOf('<svg'))+1,svg.lastIndexOf('</svg>')).replace(/<metadata[\s\S]*?<\/metadata>/,'');
let body=strip(createAvatar(style,none).toString()).split('#000001').join('{s}').split('#000002').join('{c}');
const slots={head:'matrix(.99789 0 0 1 156 62)',face:'translate(315 248)',facialHair:'translate(279 400)',accessories:'translate(203 303)'};
for(const [g,at] of Object.entries(slots)){const empty='<g transform="'+at+'"></g>';
 if(!body.includes(empty))throw new Error('no gap for '+g);body=body.replace(empty,'<g transform="'+at+'">{'+g+'}</g>')}

/* only the parts some bot wears */
const rows=Object.values(ROSTER).flat().map(r=>r.split(','));
const used={head:2,face:3,facialHair:4,accessories:5};
const art={body};
for(const [g,i] of Object.entries(used)){art[g]={};
 for(const name of [...new Set(rows.map(r=>r[i]).filter(Boolean))].sort()){
  if(!parts[g][name])throw new Error('no '+g+' '+name);
  art[g][name]=parts[g][name]({},{skin:'{s}',clothing:'{c}',headContrast:'{h}'});
 }}
const licence=fs.readFileSync(path.join(mods,'@dicebear/open-peeps/LICENSE'),'utf8');
const mit=licence.slice(licence.indexOf('MIT License')).trim();
fs.writeFileSync(www+'bot-art.js','/* Written by tools/bot-faces/art.mjs: change that, not this file.\n'
 +'   Drawings: "Open Peeps" by Pablo Stanley (https://www.openpeeps.com/), released under CC0 1.0\n'
 +'   (https://creativecommons.org/publicdomain/zero/1.0/). Taken from the package @dicebear/open-peeps, under:\n\n'+mit+'\n*/\n'
 +'const BOT_ART='+JSON.stringify(art)+';\nif(typeof module!==\'undefined\')module.exports=BOT_ART;\n');

/* every bot, drawn by the app and drawn by the package: the same marks */
global.BOT_ROSTER=ROSTER;global.BOT_ART=art;
const Faces=require(www+'bot-faces.js');
let same=0,wrong=[];
for(const k of Object.keys(ROSTER))for(let l=600;l<=2600;l+=100){const w=Faces.who(k,l);
 const theirs=strip(createAvatar(style,{seed:'x',head:[w.hair],face:[w.face],facialHair:w.beard?[w.beard]:[],facialHairProbability:w.beard?100:0,
  accessories:w.glasses?[w.glasses]:[],accessoriesProbability:w.glasses?100:0,mask:[],maskProbability:0,
  skinColor:[Faces.SKIN[w.skin]],clothingColor:[Faces.STYLE[k].slice(1)],headContrastColor:[w.hc||'000000']}).toString());
 const ours=Faces.face(k,l);
 if(ours.includes(theirs))same++;else wrong.push(k+' '+l);
}
console.log('parts',Object.keys(art.head).length,'heads',Object.keys(art.face).length,'faces',Object.keys(art.facialHair).length,'beards',Object.keys(art.accessories).length,'glasses');
console.log(same,'bots match the package\'s own drawing;',wrong.length,'differ',wrong.slice(0,5).join(', '));
if(wrong.length)process.exit(1);
