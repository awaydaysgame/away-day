// Away Day question tools.
//   node tools/deck.mjs check                      validate every question, the deck and the built site
//   node tools/deck.mjs schedule --from YYYY-MM-DD  keep every day before that date exactly as it is, mix any new
//                                                  English questions into the days from that date on, and make
//                                                  sure the deck is planned at least 90 days ahead
//   node tools/deck.mjs show YYYY-MM-DD [days]      print the English questions planned for those days
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const FILES=['src/prompts.js','src/prompts2.js','src/prompts3.js','src/leagues.js','src/prompts-new.js']; // same order as the page
const RAW=new Function(FILES.map(rd).join('\n;\n')+'\n;return RAW')();
const NEW_FROM=new Function(FILES.slice(0,-1).map(rd).join('\n;\n')+'\n;return RAW')().length; // ids from here on are weekly additions
const deckFile=path.join(ROOT,'src/deck.json');const DECKJ=JSON.parse(fs.readFileSync(deckFile,'utf8'));
const DAY1=Date.parse('2026-11-30');const dayNo=ds=>Math.floor((Date.parse(ds)-DAY1)/864e5)+1;
const dateOf=n=>new Date(DAY1+(n-1)*864e5).toISOString().slice(0,10);
const hsh=s=>{let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619);return x>>>0};
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const shuffle=(arr,r)=>{const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const Q=RAW.map(([cat,q,note,s,lg],id)=>({id,cat,q,note,s,lg:lg||'eng'}));
const ENG=Q.filter(p=>p.lg==='eng').map(p=>p.id);
function dealByCat(ids,r){const by={};shuffle(ids,r).forEach(id=>{const c=Q[id].cat;(by[c]=by[c]||[]).push(id)});
  const out=[];let cats=shuffle(Object.keys(by),r);
  while(cats.length){for(const c of cats){const x=by[c].shift();if(x!==undefined)out.push(x)}cats=shuffle(cats.filter(c=>by[c].length),r)}return out}

function check(){
  const errs=[],seenQ=new Map();
  for(const p of Q){
    const tag=`#${p.id} "${p.q}"`;
    if(typeof p.cat!=='string'||typeof p.q!=='string'||typeof p.note!=='string'||typeof p.s!=='string'){errs.push(tag+': needs [category, question, note, answers]');continue}
    const k=p.q.toLowerCase().replace(/[^a-z0-9]/g,'');if(seenQ.has(k))errs.push(`${tag}: same question as #${seenQ.get(k)}`);seenQ.set(k,p.id);
    const a=p.s.split(';').map(x=>{const [n,t,...al]=x.split('|');return{n,t:+t,al}});
    if(p.id>=NEW_FROM&&a.length<6)errs.push(`${tag}: only ${a.length} answers (want 6 or more)`);
    for(const o of a){if(!o.n||!o.n.trim())errs.push(tag+': empty answer');if(!(o.t>=1&&o.t<=6&&Number.isInteger(o.t)))errs.push(`${tag}: "${o.n}" tier must be 1 to 6`)}
    const names=a.map(o=>o.n.trim().toLowerCase());if(new Set(names).size!==names.length)errs.push(tag+': duplicate answer');
    const top=Math.max(...a.map(o=>o.t));if(top<3)errs.push(`${tag}: no rare answers (top tier ${top}); every question needs a 100-mile answer`);
    if(!a.some(o=>o.t<=2))errs.push(tag+': no common answers (tier 1 or 2)');
    if(p.lg!=='eng'&&!['esp','ita','ger','fra'].includes(p.lg))errs.push(tag+': unknown league '+p.lg)}
  const deck=DECKJ.eng;
  for(const id of deck)if(!Q[id]||Q[id].lg!=='eng')errs.push(`deck: ${id} is not an English question`);
  const missing=ENG.filter(id=>!deck.includes(id));if(missing.length)errs.push(`deck: ${missing.length} English questions are not scheduled yet (${missing.join(', ')}); run schedule`);
  for(let i=0;i+7<=deck.length;i+=7){const w=deck.slice(i,i+7);if(new Set(w).size<7)errs.push(`deck: repeat within ${dateOf(i/7+1)}`)}
  const planned=Math.floor(deck.length/7),today=dayNo(new Date().toISOString().slice(0,10));
  if(planned<today+30)errs.push(`deck: only planned up to ${dateOf(planned)}; run schedule`);
  const site=path.join(ROOT,'site/index.html');
  if(fs.existsSync(site)){const h=fs.readFileSync(site,'utf8');for(const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)){try{new Function(m[1])}catch(e){errs.push('site/index.html: script error: '+e.message)}}
    if(!h.includes(JSON.stringify(deck).slice(0,40)))errs.push('site/index.html is out of date; run python3 build.py')}
  console.log(`${Q.length} questions (${ENG.length} English, ${Q.length-NEW_FROM} weekly additions); deck planned to ${dateOf(planned)}`);
  if(errs.length){console.error(errs.map(e=>'✗ '+e).join('\n'));process.exit(1)}console.log('✓ all checks passed')}

function schedule(from){
  const fd=dayNo(from);if(!(fd>=1))throw new Error('bad --from date');
  const deck=DECKJ.eng,keep=deck.slice(0,(fd-1)*7),rest=deck.slice((fd-1)*7);
  const fresh=ENG.filter(id=>!deck.includes(id));
  // lead with the new questions (mixed by category), then everything already planned, in its planned order
  const r=rng(hsh('sched-'+from));
    let future=[...dealByCat(fresh,r),...rest.filter((x,i)=>rest.indexOf(x)===i)];
  let out=[...keep,...future];
  // plan at least 90 days ahead: append whole new cycles, keeping recently used questions to the back
  let c=0;while(out.length<(fd+90)*7){const seen=new Set(out.slice(-14*7));const cyc=dealByCat(ENG,rng(hsh('cycle-'+from+'-'+(c++))));out.push(...cyc.filter(x=>!seen.has(x)),...cyc.filter(x=>seen.has(x)))}
  // fix any day that would show the same question twice
  for(let i=keep.length;i+7<=out.length;i+=7){for(let j=i;j<i+7;j++){if(out.slice(i,j).includes(out[j])){const k=out.findIndex((x,m)=>m>=i+7&&!out.slice(i,i+7).includes(x));if(k>0)[out[j],out[k]]=[out[k],out[j]]}}}
  DECKJ.eng=out;fs.writeFileSync(deckFile,JSON.stringify(DECKJ));
  console.log(`kept ${keep.length/7} days before ${from} unchanged; scheduled ${fresh.length} new question(s) from ${from}; planned to ${dateOf(Math.floor(out.length/7))}`)}

function show(from,days=7){const fd=dayNo(from);for(let n=fd;n<fd+days;n++){const ids=DECKJ.eng.slice((n-1)*7,(n-1)*7+7);console.log(`${dateOf(n)} (day ${n}; European days use their own questions instead):`);ids.forEach(id=>console.log(`   #${id} ${Q[id].cat}: ${Q[id].q}`))}}

const [cmd,...args]=process.argv.slice(2);
if(cmd==='check')check();
else if(cmd==='schedule'){const i=args.indexOf('--from');schedule(args[i+1])}
else if(cmd==='show')show(args[0],+(args[1]||7));
else{console.log('usage: check | schedule --from YYYY-MM-DD | show YYYY-MM-DD [days]');process.exit(1)}
