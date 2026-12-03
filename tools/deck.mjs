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
  for(const [lg,vs] of Object.entries(DECKJ.lg||{}))vs.forEach((v,i)=>{if(v.length!==7||new Set(v).size!==7)errs.push(`europe: ${lg} visit ${i+1} needs 7 different questions`);for(const id of v)if(!Q[id]||Q[id].lg!==lg)errs.push(`europe: ${lg} visit ${i+1} has #${id}, not a ${lg} question`);if(i>=(DECKJ.lgLocked||{})[lg]&&v.some(id=>(DECKJ.retired||[]).includes(id)))errs.push(`europe: ${lg} visit ${i+1} uses a retired question`)});
  for(const lg of ['esp','ita','ger','fra'])if(!(DECKJ.lg||{})[lg])errs.push(`europe: no visits planned for ${lg}; run plan-europe`);
  {const last=new Map();for(let i=0;i<deck.length;i++){const d=Math.floor(i/7);if(last.has(deck[i])&&d-last.get(deck[i])<14&&d>=dayNo(new Date().toISOString().slice(0,10))-1)errs.push(`deck: #${deck[i]} comes back after only ${d-last.get(deck[i])} days (${dateOf(d+1)})`);last.set(deck[i],d)}}
  for(let i=0;i+7<=deck.length;i+=7){const w=deck.slice(i,i+7);if(new Set(w).size<7)errs.push(`deck: repeat within ${dateOf(i/7+1)}`)}
  const planned=Math.floor(deck.length/7),today=dayNo(new Date().toISOString().slice(0,10));
  if(planned<today+30)errs.push(`deck: only planned up to ${dateOf(planned)}; run schedule`);
  const site=path.join(ROOT,'site/index.html');
  if(fs.existsSync(site)){const h=fs.readFileSync(site,'utf8');for(const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)){try{new Function(m[1])}catch(e){errs.push('site/index.html: script error: '+e.message)}}
    if(!h.includes(JSON.stringify(deck).slice(0,40)))errs.push('site/index.html is out of date; run python3 build.py')}
  console.log(`${Q.length} questions (${ENG.length} English, ${Q.length-NEW_FROM} weekly additions); deck planned to ${dateOf(planned)}`);
  if(errs.length){console.error(errs.map(e=>'✗ '+e).join('\n'));process.exit(1)}console.log('✓ all checks passed')}

// Plans every day from `from` onwards: days before it never change. Each day takes the 7 questions that have
// gone longest without being asked (new questions count as never asked), with different categories where possible,
// so every question waits roughly a full cycle (and at least 14 days) before it comes back.
function schedule(from){
  const fd=dayNo(from);if(!(fd>=1))throw new Error('bad --from date');
  const keep=DECKJ.eng.slice(0,(fd-1)*7),last=new Map(ENG.map(id=>[id,-1e9]));
  keep.forEach((id,i)=>{if(last.has(id))last.set(id,Math.floor(i/7))});
  const fresh=ENG.filter(id=>!keep.includes(id)).length,out=[...keep],r=rng(hsh('lru-'+from)),tie=new Map(ENG.map(id=>[id,r()]));
  for(let d=fd-1;out.length<(Math.max(fd,dayNo(new Date().toISOString().slice(0,10)))+120)*7;d++){
    const key=id=>{const l=last.get(id);return l<0?l:Math.floor(l/2)}; // questions last asked on neighbouring days are mixed together
    const order=[...ENG].sort((a,b)=>key(a)-key(b)||tie.get(a)-tie.get(b)),pick=[],cats=new Set();
    // strict "longest since asked" order; categories only decide among questions last asked on the same day
    for(let k=0;k<order.length&&pick.length<7;){const lv=key(order.at(k));let g=k;while(g<order.length&&key(order.at(g))===lv)g++;
      const grp=order.slice(k,g),need=7-pick.length;
      if(grp.length<=need)grp.forEach(id=>{pick.push(id);cats.add(Q[id].cat)});
      else{for(const id of grp)if(pick.length<7&&!cats.has(Q[id].cat)){pick.push(id);cats.add(Q[id].cat)}for(const id of grp)if(pick.length<7&&!pick.includes(id))pick.push(id)}
      k=g}
    pick.forEach(id=>{last.set(id,d);tie.set(id,r())});out.push(...pick)}
  DECKJ.eng=out;fs.writeFileSync(deckFile,JSON.stringify(DECKJ));
  console.log(`kept ${keep.length/7} days before ${from} unchanged; ${fresh} question(s) not yet asked; planned to ${dateOf(Math.floor(out.length/7))}`)}

function planEurope(){
  const L=DECKJ.lg=DECKJ.lg||{},locked=DECKJ.lgLocked=DECKJ.lgLocked||{},ret=new Set(DECKJ.retired||[]);
  for(const lg of ['esp','ita','ger','fra']){
    const keep=(L[lg]||[]).slice(0,locked[lg]||0),used=new Set(keep.flat());
    const pool=Q.filter(p=>p.lg===lg&&!ret.has(p.id)).map(p=>p.id);
    const fresh=pool.filter(id=>!used.has(id)),old=pool.filter(id=>used.has(id));
    let seq=[...dealByCat(fresh,rng(hsh('eu-fresh-'+lg+'-'+keep.length))),...dealByCat(old,rng(hsh('eu-old-'+lg+'-'+keep.length)))],c=0;
    while(seq.length<40*7){const last=new Set(seq.slice(-Math.min(pool.length-7,14)));const cyc=dealByCat(pool,rng(hsh('eu-cyc-'+lg+'-'+(c++))));seq.push(...cyc.filter(x=>!last.has(x)),...cyc.filter(x=>last.has(x)))}
    const visits=[...keep];
    for(let i=0;visits.length<40;i+=7){let v=[...new Set(seq.slice(i,i+7))];let k=i+7;while(v.length<7&&k<seq.length){if(!v.includes(seq[k]))v.push(seq[k]);k++}visits.push(v.slice(0,7))}
    L[lg]=visits}
  fs.writeFileSync(deckFile,JSON.stringify(DECKJ));
  console.log('European visits planned:',Object.entries(DECKJ.lg).map(([k,v])=>`${k} ${v.length} (locked ${locked[k]||0})`).join(', '))}

function show(from,days=7){const fd=dayNo(from);for(let n=fd;n<fd+days;n++){const ids=DECKJ.eng.slice((n-1)*7,(n-1)*7+7);console.log(`${dateOf(n)} (day ${n}; European days use their own questions instead):`);ids.forEach(id=>console.log(`   #${id} ${Q[id].cat}: ${Q[id].q}`))}}

const [cmd,...args]=process.argv.slice(2);
if(cmd==='check')check();
else if(cmd==='schedule'){const i=args.indexOf('--from');schedule(args[i+1])}
else if(cmd==='plan-europe')planEurope();
else if(cmd==='show')show(args[0],+(args[1]||7));
else{console.log('usage: check | schedule --from YYYY-MM-DD | show YYYY-MM-DD [days]');process.exit(1)}
