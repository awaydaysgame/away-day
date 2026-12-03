# Builds the website version of Away Day from the same source as the claude.ai version.
import json,re,os,shutil
os.chdir(os.path.dirname(os.path.abspath(__file__)))
G='src/'
t=open(G+'template2.html').read()
s=t.replace('__MAP__',open(G+'eu.json').read()).replace('__LEAGUES__',open(G+'leagues.js').read()).replace('__PROMPTS3__',open(G+'prompts3.js').read()).replace('__PROMPTS2__',open(G+'prompts2.js').read()).replace('__PROMPTS__',open(G+'prompts.js').read()).replace('__PROMPTS_NEW__',open(G+'prompts-new.js').read()).replace('__DECK__',open(G+'deck.json').read())
def R(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:80],s.count(a));s=s.replace(a,b)
# head: self-hosted fonts, share previews, config and the Supabase library
head_old=s[s.index('<link rel="artifact-thumbnail" href="thumb.png">'):s.index('<style>')]
fontcss=''.join(f"@font-face{{font-family:'Barlow Condensed';font-style:{st};font-weight:{w};font-display:swap;src:url(fonts/barlow-condensed-latin-{w}-{st}.woff2) format('woff2')}}" for st,w in [('normal',600),('normal',700),('normal',800),('italic',700),('italic',800),('italic',900)])
fontcss+=''.join(f"@font-face{{font-family:'Barlow';font-style:normal;font-weight:{w};font-display:swap;src:url(fonts/barlow-latin-{w}-normal.woff2) format('woff2')}}" for w in (400,500,600,700,800))
R(head_old,'''<meta name="description" content="Away Day is a free daily football quiz. Answer 7 Premier League and European football questions a day: the rarer your answer, the further your coach travels. Play with mates in leagues.">
<meta property="og:title" content="Away Day · football's daily away day quiz">
<meta property="og:description" content="7 questions a day. Go rare to go further.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://awaydaysgame.github.io/away-day/og.png">
<meta property="og:url" content="https://awaydaysgame.github.io/away-day/">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#121a26">
<meta name="google-site-verification" content="bsW-ZcnBl-lEjTI2ICXu4jX97SkTj6q_o7QBoUwsFLU">
<link rel="canonical" href="https://awaydaysgame.github.io/away-day/">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Away Day">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebApplication","name":"Away Day","alternateName":"Away Day football quiz","url":"https://awaydaysgame.github.io/away-day/","description":"A free daily football quiz. 7 questions a day about the Premier League and European football; the rarer your answer, the further your coach travels between grounds.","applicationCategory":"GameApplication","operatingSystem":"Any","inLanguage":"en","isAccessibleForFree":true,"offers":{"@type":"Offer","price":"0","priceCurrency":"EUR"}}</script>
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/barlow-condensed-latin-800-italic.woff2" as="font" type="font/woff2" crossorigin>
<script src="config.js"></script>
<script src="vendor/supabase-2.119.0.js"></script>
''')
R('<style>','<style>\n'+fontcss,1)
R('<title>Away Day</title>','<title>Away Day: daily football quiz and Premier League trivia game</title>')
# database layer: Supabase instead of the claude.ai database
db_old=s[s.index('/* ---------- shared stats + leagues (db) ---------- */'):s.index('function liveTier(qid,name){')]
R(db_old,open('src/web-db.js.part').read())
# joining a league checks the code with the database
join_old=s[s.index("  on('lgJoin',()=>{"):s.index("  on('lgLeave',")]
R(join_old,r"""  on('lgJoin',async()=>{const n=needName();if(!n)return;const c=String($('lgCode').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
    if(!/^[A-Z0-9]{6}$/.test(c)){lgMsg={t:'League codes are 6 letters and numbers.',bad:1};return renderLeagues()}
    if(myLeagues().includes(c)){lgSel=c;return renderLeagues()}
    try{if(!(await leagueExists(c))){lgMsg={t:`No league with the code ${c}. Check it with whoever sent it.`,bad:1};return renderLeagues()}
      joinPrefill='';await meSave({name:n,leagues:[...myLeagues(),c].slice(-20)});lgSel=c;lgMsg={t:`You're in ${leagueName(c)}.`}}
    catch(e){lgMsg={t:NOWRITE,bad:1}}renderLeagues()});
""")
R("const NOWRITE='Leagues need edit access to this game page. Ask whoever shared it with you to invite you as an editor. Until then you can still compare with mates below.';",
  "const NOWRITE='That didn\\'t save. Check your connection and try again in a minute.';")
R("const act=async(f,ok)=>{try{await f();lgMsg={t:ok}}catch(e){CAN_WRITE=false;lgMsg={t:NOWRITE,bad:1}}","const act=async(f,ok)=>{try{await f();lgMsg={t:ok}}catch(e){lgMsg={t:NOWRITE,bad:1}}")
# footer links and a one-time privacy note
R('<canvas id="confetti" aria-hidden="true"></canvas>','''<canvas id="confetti" aria-hidden="true"></canvas>
<div id="pnote" class="pnote hide" role="dialog" aria-label="Privacy"><p>Away Day saves your answers, scores and an anonymous player ID to run daily stats and leagues. No ads and no tracking cookies. <a href="privacy.html">Privacy</a></p><button class="btn" id="pok">Got it</button></div>''')
R("/* european days */",""".pnote{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(560px,calc(100% - 24px));z-index:12;background:#121a26;color:#fff;border-radius:12px;padding:12px 14px;display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:14px}
.pnote p{margin:0;flex:1}.pnote a{color:#ffcf3a}.pnote .btn{width:auto;min-height:40px;padding:0 16px;font-size:16px}
.legal{text-align:center;font-size:12px;margin-top:10px}.legal a{color:var(--mute)}
.acct{margin:12px 0 0;text-align:center;font-size:14px;color:var(--mute)}.acct p{margin:6px 0 0}.acct b{color:var(--ink)}
.gbtn{display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:0 18px;border-radius:999px;border:1.5px solid var(--line);background:var(--chip);color:var(--ink);font:700 15px Barlow,sans-serif;cursor:pointer}
.gbtn:hover{border-color:var(--blue)}.gbtn svg{width:20px;height:20px}.gbtn:disabled{opacity:.6}
.linkbtn{border:0;background:none;padding:0;color:var(--blue2);text-decoration:underline;cursor:pointer;font:inherit}
.acct-msg{color:var(--red)!important;font-weight:700}
/* european days */""")
R('''<span>${(st.grounds||[]).length} of ${ALLG.filter(g=>!g[8]).length} grounds visited</span></div>`;''','''<span>${(st.grounds||[]).length} of ${ALLG.filter(g=>!g[8]).length} grounds visited</span></div>
  ${installHtml()}${acctHtml()}
  <p class="legal"><a href="privacy.html">Privacy</a> · Fan-made. Not affiliated with any league or club.</p>`;''')
R("renderHome();\nconst readJoin","renderHome();\ntry{if(!localStorage.getItem('ad-privacy')){$('pnote').classList.remove('hide');$('pok').onclick=()=>{try{localStorage.setItem('ad-privacy','1')}catch(e){}$('pnote').classList.add('hide')}}}catch(e){}\nconst readJoin")
out='site/'
os.makedirs(out,exist_ok=True)
for f in ['config.js','favicon.svg','og.png','privacy.html','_headers','manifest.webmanifest','sw.js','robots.txt','sitemap.xml','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png']: shutil.copy('assets/'+f,out+f)
os.makedirs(out,exist_ok=True)
open(out+'index.html','w').write(s)
m=re.search(r'<script>\n(\{.*\})\n</script>',s,re.S);pass
print('built',len(s))

# Make index.html self-contained: fonts, the Supabase library and the settings go inside it,
# so uploading just the files (without subfolders) still works.
import base64, re as _re
_p='site/index.html'; _h=open(_p).read()
def _b64(m):
    fn=m.group(1); return "url(data:font/woff2;base64,"+base64.b64encode(open('assets/'+fn,'rb').read()).decode()+")"
_h=_re.sub(r"url\((fonts/[^)]+\.woff2)\)",_b64,_h)
_h=_re.sub(r'<link rel="preload" href="fonts/[^"]+"[^>]*>\n?','',_h)
_cfg=open('assets/config.js').read()
_h=_h.replace('<script src="config.js"></script>','<script>\n'+_cfg+'\n</script>',1)
_lib=open('assets/vendor/supabase-2.119.0.js').read().replace('</script','<\\/script')
_h=_h.replace('<script src="vendor/supabase-2.119.0.js"></script>','<script>'+_lib+'</script>',1)
open(_p,'w').write(_h); os.remove('site/config.js'); print('inlined', len(_h))
