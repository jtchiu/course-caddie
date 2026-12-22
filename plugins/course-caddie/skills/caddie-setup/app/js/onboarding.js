/* Onboarding and "Ask Claude" (Dec 11).
   1. Visitors on a shared link can look but never save (db refuses writes below Contributor), so they get a
      "Get your own Course Caddie" card on Data and a strip on Play: Claude desktop app -> add the plugin marketplace
      -> one prompt that runs the plugin's caddie-setup skill and makes them a private copy.
   2. "Load your data": one checklist on Data with a live count per source (TrackMan range sessions, TrackMan rounds,
      18Birdies) and how to get each file. Files still go through the one import card (#dimCard, data-act=import).
   3. "Ask" tab: a chat with Claude (sample capability) that reads the golfer's bag, game and the hole on screen through
      page tools. Where chat isn't available, "Open in Claude" prefills a new chat with the same summary.
   Loaded after data-import.js and tm-export.js, before layout.js. Nothing here writes to db. */
(()=>{
const Q=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MARKET='jtchiu/course-caddie';
const SETUP_PROMPT='Use the Course Caddie plugin to set up my own private Course Caddie app, then walk me through loading my TrackMan and 18Birdies data.';
const DL='https://claude.ai/download';
const r0=v=>v==null||!isFinite(v)?null:Math.round(v),r1=v=>v==null||!isFinite(v)?null:Math.round(v*10)/10;

const css=`
#onbCard{margin-bottom:20px;border-color:var(--acc)}
a.btn{display:inline-flex;align-items:center;color:var(--ink);text-decoration:none}a.btn.pri{color:var(--accInk)}a.btn:focus-visible,.akChips .btn:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
#onbCard h3,#ldCard h3{margin:0 0 4px}
.onbSteps{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:10px;counter-reset:onb}
.onbSteps>li{display:grid;grid-template-columns:32px minmax(0,1fr);gap:4px 12px;align-items:start;counter-increment:onb}
.onbSteps>li::before{content:counter(onb);display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--soft);font-weight:600}
.onbSteps b{display:block;margin-top:4px}
.onbSteps p{margin:2px 0 0;color:var(--mute);font-size:15px}
.onbRow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
.onbCode{font:14px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--soft);padding:8px 12px;border-radius:10px;overflow-wrap:anywhere}
.onbMsg{font-size:13px;color:var(--mute)}
#onbStrip{margin-top:10px}#onbStrip[hidden]{display:none}
#ldCard{margin-bottom:20px}
.ldList{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:8px}
.ldList>li{padding:12px 14px;border-radius:14px;background:var(--soft)}
.ldTop{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:10px;align-items:center}
.ldDot{width:22px;height:22px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center;font-size:13px;font-weight:700}
.ldList li.ok .ldDot{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
.ldN{font-size:14px;color:var(--mute);white-space:nowrap}
.ldList details{margin:6px 0 0 36px;font-size:15px;color:var(--mute)}
.ldList summary{cursor:pointer;width:max-content;padding:4px 0;color:var(--ink)}
.ldList ol{margin:4px 0 0;padding-left:20px}.ldList ol li{margin:4px 0}
#ask .wrap{max-width:860px}
.akLog{display:flex;flex-direction:column;gap:10px;margin:16px 0;min-height:120px}
.akMsg{max-width:min(640px,92%);padding:10px 14px;border-radius:16px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px;line-height:1.5}
.akMsg.u{align-self:flex-end;background:var(--acc);color:var(--accInk);border-bottom-right-radius:6px}
.akMsg.a{align-self:flex-start;background:var(--panel);border:1px solid var(--line);border-bottom-left-radius:6px}
.akMsg.a.wait{color:var(--mute)}
.akMsg.err{align-self:flex-start;background:var(--soft);color:var(--mute);font-size:14px}
.akChips{display:flex;flex-wrap:wrap;gap:8px}
.akChips .btn{font-size:14px}
.akForm[hidden],.akChips[hidden],.akLog[hidden],#onbStripM[hidden]{display:none}
#ldCard.done .ldList{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}#ldCard.done .ldList>li{padding:10px 12px}#ldCard.done .ldList details{display:none}#ldCard .ldIntro{margin:0}
.akForm{position:sticky;bottom:0;display:flex;gap:8px;align-items:flex-end;padding:10px 0 12px;background:var(--bg)}
.akForm textarea{flex:1;min-height:48px;max-height:160px;resize:vertical;padding:12px 14px;border-radius:16px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:inherit;font-size:16px}
.akForm textarea:focus-visible{outline:2px solid var(--acc);outline-offset:1px}
.akNote{font-size:13px;color:var(--mute);margin:0}
#ask.akNoChat .akLog{margin-bottom:12px}#ask.akNoChat .akChips::before{content:"Try asking";flex:0 0 100%;font-size:13px;color:var(--mute)}#ask.akNoChat .akOut{margin-top:12px}.akChips .btn{min-height:44px;text-align:left}
.akOut{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
@media(max-width:900px){.akForm{bottom:calc(var(--tabH,72px) + 6px + var(--rtH,0px))}#ask .wrap{padding-bottom:96px}}
@media(max-width:600px){.ldTop{grid-template-columns:26px minmax(0,1fr)}.ldN{grid-column:2}.ldList details{margin-left:0}}
`;
document.head.insertAdjacentHTML('beforeend',`<style id="onbCss">${css}</style>`);

/* ---------- copy helper (clipboard needs a click; fall back to a selected textarea) ---------- */
async function copy(t,msgEl,ok){try{await navigator.clipboard.writeText(t);if(msgEl)msgEl.textContent=ok}catch(e){const ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();let done=false;try{done=document.execCommand('copy')}catch(_){}ta.remove();if(msgEl)msgEl.textContent=done?ok:'Copy was blocked here. Select the text and copy it yourself.'}}
const goTab=t=>{document.querySelector(`nav [data-tab="${t}"]`)?.click();window.scrollTo(0,0)};

/* ---------- 1. visitors: get your own copy ---------- */
function onbHtml(){return`<div class="card" id="onbCard">
  <h3>Get your own Course Caddie</h3>
  <p class="muted" style="margin:0">You're looking at someone else's Course Caddie. You can try everything with the sample golfer, but it can't save your shots here. Your own copy is free, private to you, and takes about five minutes.</p>
  <ol class="onbSteps">
    <li><div><b>Get the Claude desktop app</b><p>Course Caddie's setup runs in the Claude app for Mac or Windows. Sign in with your Claude account.</p>
      <div class="onbRow"><a class="btn" href="${DL}" target="_blank" rel="noopener">Download Claude</a></div></div></li>
    <li><div><b>Add the Course Caddie plugin</b><p>In Claude, open <i>Customize</i>, then <i>Plugins</i>, then <i>Add marketplace</i>, and paste this. Then install <i>course-caddie</i> from it.</p>
      <div class="onbRow"><span class="onbCode">${MARKET}</span><button class="btn" type="button" id="onbCpM">Copy</button></div></div></li>
    <li><div><b>Ask Claude to set it up</b><p>Start a new task in Claude and send this. Claude makes your own private copy and gives you its link. If it asks to use Artifacts, say yes.</p>
      <div class="onbRow"><span class="onbCode" id="onbPr">${esc(SETUP_PROMPT)}</span></div>
      <div class="onbRow"><a class="btn pri" id="onbOpen" href="claude://cowork/new?q=${encodeURIComponent(SETUP_PROMPT)}">Open in Claude</a><button class="btn" type="button" id="onbCpP">Copy the prompt</button></div></div></li>
    <li><div><b>Load your data</b><p>Open your copy, go to <i>Data</i>, and follow <i>Load your data</i>: TrackMan range sessions and rounds in one tap, plus your 18Birdies history.</p></div></li>
  </ol>
  <p class="onbMsg" id="onbMsg" aria-live="polite" style="margin:10px 0 0"></p>
</div>`}
function mountVisitor(){
  const host=Q('#data .wrap');if(!host||Q('#onbCard'))return;
  host.insertAdjacentHTML('afterbegin',onbHtml());
  const m=Q('#onbMsg');
  Q('#onbCpM').onclick=()=>copy(MARKET,m,'Copied. Paste it into Add marketplace in Claude.');
  Q('#onbCpP').onclick=()=>copy(SETUP_PROMPT,m,'Copied. Paste it into a new task in Claude.');
  Q('#onbOpen').addEventListener('click',()=>{m.textContent='If nothing opened, install the Claude desktop app first, or copy the prompt and paste it into a new task.'});
  const rec=Q('#rec');
  if(rec&&!Q('#onbStrip'))rec.insertAdjacentHTML('beforebegin',`<div class="samp" id="onbStrip"><span>Shared copy: it can't save your shots.</span> <button type="button" class="lnk" id="onbGo">Get your own Course Caddie</button></div>`);
  const mb=Q('#mcBody');if(mb&&!Q('#onbStripM'))mb.insertAdjacentHTML('beforebegin',`<div class="samp" id="onbStripM" style="margin:0 0 8px"><span>Shared copy: it can't save your shots.</span> <button type="button" class="lnk" data-onb-go>Get your own</button></div>`);
  const mm=document.querySelector('.mcMenu ul');if(mm&&!mm.querySelector('[data-go=data][data-onb]'))mm.insertAdjacentHTML('afterbegin','<li><button data-go="data" data-onb>Get your own Course Caddie</button></li><li class="sep" aria-hidden="true"></li>');
  const go=()=>{goTab('data');setTimeout(()=>Q('#onbCard')?.scrollIntoView({block:'start'}),60)};
  Q('#onbGo')?.addEventListener('click',go);Q('[data-onb-go]')?.addEventListener('click',go);
  document.querySelector('.mcMenu [data-onb]')?.addEventListener('click',()=>setTimeout(()=>Q('#onbCard')?.scrollIntoView({block:'start'}),120));
}

/* ---------- 2. load your data checklist ---------- */
const SRC=[
  {k:'sessions',t:'TrackMan range sessions',u:['session','sessions'],how:`<ol>
    <li>Open <i>Get all your TrackMan data</i> below and add its bookmark once.</li>
    <li>Sign in at <b>portal.trackmangolf.com</b> and tap the bookmark. It saves every range session and every round in one file.</li>
    <li>Drop that file on this page.</li></ol>
    <p style="margin:6px 0 0">Just one session? Export it as CSV from TrackMan and drop it here.</p>`},
  {k:'courserounds',t:'TrackMan course rounds',u:['round','rounds'],how:`<p style="margin:4px 0 0">The same bookmark brings these in with your range sessions. Run it again after new rounds: rounds you already have are matched, not doubled.</p>`},
  {k:'rounds18b',t:'18Birdies round history',u:['round','rounds'],how:`<ol>
    <li>Go to <a href="https://18birdies.com/download-account-data/" target="_blank" rel="noopener">18birdies.com/download-account-data</a> and sign in with your 18Birdies account.</li>
    <li>Download your account data, then drop the <i>.json</i> file (or the whole .zip) on this page.</li></ol>
    <p style="margin:6px 0 0">Get a newer archive any time: only new rounds are added.</p>`},
];
let uid=null,db=null;
async function counts(){
  const n={sessions:null,courserounds:null,rounds18b:null};
  const S=window.__cc&&window.__cc.S;if(S&&Array.isArray(S.imported))n.sessions=S.imported.length;
  if(db&&uid)for(const k of['courserounds','rounds18b','sessions']){try{const s=await db.collection(`data/users/${uid}/lists/${k}`).get();if(!(s.metadata&&s.metadata.fromCache&&!s.docs.length))n[k]=Math.max(n[k]||0,s.docs.length)}catch(e){}}
  try{if(n.courserounds==null){const v=JSON.parse(localStorage.getItem('cc_trounds')||'null');if(Array.isArray(v))n.courserounds=v.length}}catch(e){}
  return n}
function mountLoad(){
  const host=Q('#data .wrap'),dim=Q('#dimCard');if(!host||Q('#ldCard'))return;
  const html=`<div class="card" id="ldCard">
    <h3>Load your data</h3>
    <p class="muted ldIntro">Three sources make your caddie yours. Each is optional; add files with <i>Import your data</i> below, or drop them anywhere on this page.</p>
    <ul class="ldList">${SRC.map(s=>`<li data-ld="${s.k}"><div class="ldTop"><span class="ldDot" aria-hidden="true"></span><b>${s.t}</b><span class="ldN" data-ldn>Checking…</span></div>
      <details><summary>How to get it</summary>${s.how}</details></li>`).join('')}</ul>
  </div>`;
  if(dim)dim.insertAdjacentHTML('beforebegin',html);else host.insertAdjacentHTML('afterbegin',html);
  /* the TrackMan bookmark lives in #dimCard: open it from the first "How" */
  Q('#ldCard').addEventListener('toggle',e=>{if(e.target.open&&e.target.closest('[data-ld=sessions]')){const b=Q('#tmxBox');if(b)b.open=true}},true);
  paint()}
let painting=false;
async function paint(){if(painting||!Q('#ldCard'))return;painting=true;
  try{const n=await counts();
    for(const s of SRC){const li=Q(`[data-ld="${s.k}"]`);if(!li)continue;const v=n[s.k];
      li.classList.toggle('ok',v>0);li.querySelector('.ldDot').textContent=v>0?'✓':'';
      li.querySelector('[data-ldn]').textContent=v==null?'Not checked':v>0?`${v} ${s.u[v===1?0:1]}`:'Nothing yet'}
    const all=SRC.every(s=>n[s.k]>0),card=Q('#ldCard'),intro=card.querySelector('.ldIntro');card.classList.toggle('done',all);
    if(intro){if(!intro.dataset.t)intro.dataset.t=intro.innerHTML;if(all)intro.textContent='All three sources are loaded. Add new files any time with Import your data below.';else intro.innerHTML=intro.dataset.t}}
  finally{painting=false}}

/* ---------- 3. Ask Claude ---------- */
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>';
function bag(){const S=window.__cc&&window.__cc.S;if(!S||!S.clubs)return{clubs:[],note:'No shots loaded yet.'};
  return{sample:!!S.sampleOn,onCourseDistancePct:S.adj,clubs:S.clubs.map(c=>({club:c.name,carry:r0(c.carry),total:r0(c.total),carrySpread:r1(c.csd),sideBias:r1(c.bias),sideSpread:r1(c.wsd),shots:c.n,mishitsFiltered:c.bad,onCourseCarry:c.oc?r0(c.oc):null})),
    units:'yards; side + is right, - is left; spreads are one standard deviation'}}
function game(){const P=window.__ccPlan;const out={};
  if(P&&P.A){const A=P.A;out.from18Birdies={rounds:A.rounds,overParPer18:r1(A.toPar),fairwaysPct:r0(A.fir*100),greensPer18:r1(A.gir),puttsPer18:r1(A.putts),doublesPer18:r1(A.dbl),
    estimatedHandicap:P.ix!=null?r1(P.ix):null,benchmarkHandicap:P.b&&P.b.h,strokesGainedVsBenchmark:P.sg&&{tee:r1(P.sg.tee),approach:r1(P.sg.app),aroundGreen:r1(P.sg.arg),putting:r1(P.sg.putt),total:r1(P.sg.total)},
    practicePlan:(P.P||[]).slice(0,5).map(i=>({area:i.t,strokes:r1(i.save)}))}}
  const cs=window.__ccCourseShots;if(Array.isArray(cs)&&cs.length)out.trackmanCourseShots=cs.length;
  if(!Object.keys(out).length)out.note='No round history imported yet (18Birdies or TrackMan course rounds).';
  return out}
function hole(){const c=window.__cc;if(!c||!c.S||!c.S.course)return{note:'No hole on screen.'};const S=c.S;
  let h=null;try{h=c.holeData&&c.holeData().h}catch(e){}
  const opts=(S.lastRes||[]).slice(0,4).map(r=>({club:r.club&&r.club.name,expectedStrokes:r1(r.e),putt:!!r.putt}));
  let d=null;try{d=r0(c.dist(S.ball,S.pin))}catch(e){}
  return{course:S.course.name,tee:S.tee,hole:h&&h.n,par:h&&h.par,yardsToPin:d,caddieOptions:opts,note:'Options are sorted best first by expected strokes to hole out.'}}
const TOOLS=[
  {name:'get_bag',description:"The golfer's clubs from their own TrackMan shots: median carry and total, spread, left/right bias.",execute:async()=>bag()},
  {name:'get_game',description:"The golfer's round history: scoring, fairways, greens, putts, strokes gained by area and practice priorities.",execute:async()=>game()},
  {name:'get_hole',description:'The hole on screen in the Play tab: course, tee, hole, par, yards to the pin and the caddie\'s top club options.',execute:async()=>hole()},
];
const SYS=`You are Course Caddie, a golf caddie and coach inside a golf app. Answer the golfer briefly and concretely, like a good caddie: a club, a target, a number. Use their real data (given below) for advice about their clubs, game or the current hole; never invent numbers. If data is missing, say what to import (Data tab). Plain text only, no markdown headings or tables, at most about 150 words unless asked for more.`;
function summaryText(){return`Here is my golf data from Course Caddie.\n\nMy bag: ${JSON.stringify(bag())}\n\nMy game: ${JSON.stringify(game())}\n\nBe my caddie and coach. Start by telling me the two things that would save me the most strokes.`.slice(0,6000)}
let sample=null,hist=[],busy=false,ctl=null;
function mountAsk(){
  const nav=Q('nav.rail'),main=Q('main');if(!nav||!main||Q('#ask'))return;
  const gameBtn=nav.querySelector('[data-tab=game]');
  const b=document.createElement('button');b.setAttribute('role','tab');b.dataset.tab='ask';b.setAttribute('aria-selected','false');b.innerHTML=ICON+'Ask';
  (gameBtn?gameBtn.after(b):nav.appendChild(b));
  b.addEventListener('click',()=>{nav.querySelectorAll('button[data-tab]').forEach(x=>x.setAttribute('aria-selected',x===b));main.querySelectorAll(':scope>section').forEach(s=>s.classList.toggle('on',s.id==='ask'));setTimeout(()=>Q('#akIn')?.focus({preventScroll:true}),50)});
  main.insertAdjacentHTML('beforeend',`<section id="ask"><div class="wrap">
    <h2>Ask Claude</h2>
    <p class="muted" style="margin:0">Your caddie can read your bag, your rounds and the hole on the Play screen. Ask about a shot, a club or what to practice.</p>
    <div class="akLog" id="akLog" aria-live="polite"><div class="akChips" id="akChips">
      <button class="btn" type="button">How should I play the hole on screen?</button>
      <button class="btn" type="button">Which club do I hit 150 yards into a breeze?</button>
      <button class="btn" type="button">Where am I losing the most strokes?</button>
      <button class="btn" type="button">Give me a 45-minute practice plan for this week</button>
    </div></div>
    <form class="akForm" id="akForm" autocomplete="off"><textarea id="akIn" rows="1" placeholder="Ask your caddie" aria-label="Ask your caddie"></textarea><button class="btn pri" id="akSend" type="submit">Send</button></form>
    <p class="akNote" id="akNote">Answers come from Claude using your own data in this app. Your questions aren't saved.</p>
    <div class="akOut"><a class="btn" id="akOpen" href="https://claude.ai/new" target="_blank" rel="noopener">Open in Claude</a><button class="btn" type="button" id="akCopy">Copy my data for Claude</button><span class="onbMsg" id="akMsg" aria-live="polite"></span></div>
  </div></section>`);
  /* bottom-of-the-menu entry on phones (js/mobile-round.js handles any data-go that names a tab) */
  const mg=document.querySelector('.mcMenu [data-go=game]');if(mg&&!document.querySelector('.mcMenu [data-go=ask]'))mg.closest('li').insertAdjacentHTML('afterend','<li><button data-go="ask">Ask Claude</button></li>');
  const open=Q('#akOpen');
  open.addEventListener('pointerdown',()=>{open.href='https://claude.ai/new?q='+encodeURIComponent(summaryText())});
  open.addEventListener('focus',()=>{open.href='https://claude.ai/new?q='+encodeURIComponent(summaryText())});
  Q('#akCopy').onclick=()=>copy(summaryText(),Q('#akMsg'),'Copied. Paste it into any chat with Claude.');
  Q('#akChips').addEventListener('click',e=>{const t=e.target.closest('button');if(t)ask(t.textContent)});
  Q('#akForm').addEventListener('submit',e=>{e.preventDefault();const v=Q('#akIn').value.trim();if(v){Q('#akIn').value='';ask(v)}});
  Q('#akIn').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();Q('#akForm').requestSubmit()}});
}
function bubble(cls,t){const d=document.createElement('div');d.className='akMsg '+cls;d.textContent=t;Q('#akLog').appendChild(d);d.scrollIntoView({block:'end',behavior:'smooth'});return d}
/* no chat here: the example questions stay and each opens Claude with the question and the golfer's data filled in */
function noChat(why){const f=Q('#akForm');if(f)f.hidden=true;Q('#ask')?.classList.add('akNoChat');Q('#akOpen')?.classList.add('pri');
  Q('#akNote').textContent=why||'Chat isn\'t available in this view. Pick a question or open Claude: it starts a new chat with your bag and game already filled in.'}
function askOut(q){let h='';try{h=`The hole on screen: ${JSON.stringify(hole())}\n\n`}catch(e){}
  const t=`${q}\n\n${h}${summaryText().replace(/\n\nBe my caddie and coach\.[\s\S]*$/,'')}`.slice(0,6000);
  copy(t,Q('#akMsg'),'Question and your data copied, in case the new chat opens empty.');
  window.open('https://claude.ai/new?q='+encodeURIComponent(t),'_blank','noopener')}
async function ask(text){
  if(busy)return;if(!sample){noChat();askOut(text);return}
  busy=true;Q('#akSend').disabled=true;Q('#akChips')?.remove();
  bubble('u',text);const a=bubble('a wait','Thinking…');
  hist.push({role:'user',content:text});
  /* no page tools: the iPhone app can't run them (Dec 11), so the data goes in the first turn, fresh on every call */
  const data=()=>{const j=x=>JSON.stringify(x,(k,v)=>v===null?undefined:v);return`\n\nTheir bag: ${j(bag())}\nTheir game: ${j(game())}\nThe hole on the Play screen: ${j(hole())}`.slice(0,24000)};
  const msgs=hist.map((m,i)=>i===0&&m.role==='user'?{role:'user',content:SYS+data()+'\n\nGolfer: '+m.content}:m);
  ctl=new AbortController();
  try{const r=await sample(msgs,{signal:ctl.signal,cache:false,onText:({text:t})=>{if(t){a.classList.remove('wait');a.textContent=t}}});
    const out=(r&&r.text||'').trim()||'(no answer)';a.classList.remove('wait');a.textContent=out;hist.push({role:'assistant',content:out});if(hist.length>20)hist=hist.slice(-20)}
  catch(e){hist.pop();a.remove();const code=e&&e.code;
    if(code==='not_granted'){noChat('Chat needs your OK to use Claude. Open Claude instead, or reload and allow it.');}
    else bubble('err',code==='rate_limited'?'Claude is busy right now. Try again in a minute.':'That didn\'t go through'+(code?' ('+code+')':'')+'. Try again.');console.warn('ask',e)}
  finally{busy=false;const s=Q('#akSend');if(s)s.disabled=false}}

/* ---------- start ---------- */
async function start(){
  mountAsk();mountLoad();
  let user=null;
  try{if(window.claude&&claude.use){[db,user,sample]=await Promise.all([claude.use('db'),claude.use('user'),claude.use('sample')])}}catch(e){}
  if(!sample)noChat();
  let canW=null,own=false;
  if(user){try{own=!!(await user.isOwner?.())}catch(e){}try{const c=await user.can?.('data.write');canW=c==null?null:!!c}catch(e){}try{uid=await user.id()}catch(e){}}
  if(!own&&canW===false){window.__ccVisitor=true;try{window.__ccRefresh?.()}catch(e){}mountVisitor();const ld=Q('#ldCard');if(ld)ld.hidden=true}
  paint()}
start();
window.addEventListener('cc:plan',()=>setTimeout(paint,300));
document.addEventListener('click',e=>{if(e.target.closest('nav [data-tab=data],.mcMenu [data-go=data]'))setTimeout(paint,50)});
const out=Q('#dimOut');if(out)new MutationObserver(()=>setTimeout(paint,800)).observe(out,{childList:true});
window.__ccOnb={paint,bag,game,hole,summaryText};
})();
