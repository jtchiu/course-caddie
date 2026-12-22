/* Desktop layouts (Dec 11, Justin: "when desktop is detected, optimize every page for its platform").
   Desktop (min-width 901px) is for research and planning. Every rule here sits inside @media(min-width:901px),
   and the only DOM change that phones also get is a display:contents wrapper on Home, so phone layouts don't move.
   - Home, Practice and Trips stop covering the whole window: they open beside the rail, which stays usable
     (a rail tab closes them; Home or Trips in the rail is marked while its page is open).
   - Home: two columns. Left = course and tees, today's target, how you feel. Right (sticky) = before you tee off,
     last round, Start round.
   - Practice: drills side by side, the session's later steps in a wider column.
   - Trips: cards flow in two columns under the trip header.
   - My bag: the cards under the dispersion chart pair up (grass-day + learn-from-a-round beside the scoring curve,
     wedge matrix full width). Data: "Load your data" beside "Import your data". My game: Putting cards and the
     weekly plan's drill list use the width. Ask: the chat gets a side column with what the caddie can read.
   Loaded after layout.js. Ids it relies on: #ws .wsIn #wsReadyC #wsLast .wsGo, #pm .pmIn, #tv .tvIn, #wsRail #tvRail,
   #grCard #rlCard #wmCard #curveCard, #ldCard #dimCard, #pp, #pwCard #pCard #gnCard, #ask .wrap #akLog #akForm. */
(()=>{
const Q=s=>document.querySelector(s),QA=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RAIL=92;
const css=`
.dkSide{display:contents}
#dkAsk{display:none}
/* Home and Trips are destinations like the tabs: the rail shows which one is open, at every width */
body.dk-ov nav.rail button[aria-selected=true]{background:transparent;color:var(--mute)}
nav.rail .wsRail[aria-current=page]{background:var(--panel);color:var(--ink)}
@media(min-width:901px){
 /* ---- full-window pages open beside the rail ---- */
 #ws,#pm,#tv,#mt{left:${RAIL}px}

 /* ---- Home ---- */
 #ws .wsIn{max-width:1160px;padding:36px 40px 40px;display:grid;grid-template-columns:minmax(0,1.45fr) minmax(340px,1fr);gap:16px 24px;align-content:start;align-items:start}
 #ws .wsTop{grid-column:1/-1;padding:0 2px 6px;border-bottom:1px solid var(--line)}
 #ws .wsTop b{font-size:28px;font-weight:400;letter-spacing:-.01em}
 #ws .wsTop .pmSeg{margin-left:auto}
 #ws .wsIn>.wsC{grid-column:1}
 #ws .wsC{padding:18px 20px;border-radius:20px}
 #ws .wsCourse h2{font-size:24px}
 #ws #wsPlan .wsTgt b{font-size:96px;letter-spacing:-.03em}
 #ws #wsPlan .wsTgt span{font-size:17px}
 #ws #wsPlan .wsKeys{font-size:15px;gap:6px}
 #ws .dkSide{display:flex;flex-direction:column;gap:12px;grid-column:2;grid-row:2/span 4;position:sticky;top:0}
 #ws .dkSide .wsGo{position:static;margin:0;padding:4px 0 0;background:none}
 #ws .wsLast{padding:0 6px}

 /* ---- Practice ---- */
 #pm .pmIn{max-width:960px;padding:36px 40px 40px;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px 16px;align-content:start;min-height:0}
 #pm .pmIn>*{grid-column:1/-1}
 #pm .pmIn>.pmD{grid-column:auto;align-self:stretch}
 #pm .pmTop{padding-bottom:6px;border-bottom:1px solid var(--line)}
 #pm h2{font-size:34px}
 #pm .pmGo{margin-top:6px;grid-template-columns:minmax(0,360px) auto;justify-content:start;align-items:center;gap:12px}
 #pm .pmGo>*{width:auto}
 #pm .pmIn:not(:has(>.pmD)){max-width:760px}

 /* ---- Trips ---- */
 #tv .tvIn{max-width:1120px;padding:36px 40px 40px;display:block;columns:2;column-gap:20px;min-height:0}
 #tv .tvIn>*{break-inside:avoid;margin:0 0 14px}
 #tv .tvIn>.tvTop,#tv .tvIn>.go,#tv .tvIn>.note:only-of-type{column-span:all}
 #tv .tvTop{padding-bottom:10px;border-bottom:1px solid var(--line);margin-bottom:18px}
 #tv .tvTop h2{font-size:30px}
 #tv .go{position:static;background:none;padding:6px 0 0;grid-template-columns:minmax(0,360px) auto;justify-content:start;align-items:center;gap:12px}
 #tv .tvC{padding:16px 18px}
 /* Trips is a rail destination here, so it needs no Close */
 #tv .tvTop [data-a=close]{display:none}
}
@media(min-width:1200px){
 /* ---- My bag: cards under the chart pair up ---- */
 #bag .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:16px;grid-template-areas:"h h" "p p" "ph ph" "r r" "b b" "gr curve" "rl curve" "wm wm"}
 #bag .wrap>h2{grid-area:h}#bag .wrap>#bagSub{grid-area:p}#bag .wrap>#bagSub+details.how{grid-area:ph}#bag .wrap>.row{grid-area:r}#bag .wrap>.bag{grid-area:b}
 #bag .wrap>*{grid-column:1/-1}
 #bag .wrap>.card{margin-top:16px!important}
 #bag #grCard{grid-area:gr;grid-column:auto}
 #bag #rlCard{grid-area:rl;grid-column:auto}
 #bag #curveCard{grid-area:curve;grid-column:auto}
 #bag #wmCard{grid-area:wm;grid-column:1/-1}
 #bag #wmPlan ol{columns:2;column-gap:36px}
 #bag #wmPlan ol>li{break-inside:avoid}
 #bag #curveCard .scroll{max-height:none}

 /* ---- Data: the two ways in sit side by side ---- */
 #data .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:20px;align-items:start}
 #data .wrap>*{grid-column:1/-1}
 #data .wrap>#ldCard{grid-column:1;margin-top:0}
 #data .wrap>#dimCard{grid-column:2;margin-top:0}
 #data #ldCard~#dimCard,#data #ldCard{align-self:stretch}

 /* ---- My game ---- */
 #game[data-sec=putting] .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:16px;align-items:stretch}
 #game[data-sec=putting] .wrap>*{grid-column:1/-1}
 #game[data-sec=putting] .wrap>#pwCard,#game[data-sec=putting] .wrap>#gnCard{grid-column:auto;grid-row:auto}
 #game[data-sec=putting] .wrap>#pwCard{order:1}#game[data-sec=putting] .wrap>#gnCard{order:2}#game[data-sec=putting] .wrap>#pCard{order:3}
 #game[data-sec=putting] .wrap>h2,#game[data-sec=putting] .wrap>#gSub,#game[data-sec=putting] .wrap>.row,#game[data-sec=putting] .wrap>#b18Msg,#game[data-sec=putting] .wrap>.gnav{order:0}
 #game[data-sec=putting] .wrap>[data-g]+[data-g]{margin-top:16px}
 #game #pp ol{columns:2;column-gap:36px}
 #game #pp ol>li{break-inside:avoid;padding-bottom:4px}
 #game #pp ol>li p,#game #pp ol>li div{max-width:none}

 /* ---- Ask: chat + what the caddie can read ---- */
 #ask .wrap{max-width:1180px;display:grid;grid-template-columns:minmax(0,1fr) 300px;column-gap:32px;align-items:start}
 #ask .wrap>*{grid-column:1}
 #ask #dkAsk{display:block;grid-column:2;grid-row:1/span 8;position:sticky;top:28px;margin-top:6px}
 #dkAsk h3{margin:0 0 8px}
 #dkAsk dl{margin:0;display:grid;gap:0}
 #dkAsk dt{font-size:13px;color:var(--mute);margin-top:10px}
 #dkAsk dt:first-child{margin-top:0}
 #dkAsk dd{margin:2px 0 0;font-size:15px;line-height:1.4}
 #dkAsk p{font-size:13px;color:var(--mute);margin:12px 0 0}
}
@media(min-width:1281px){
 /* dispersion chart: as tall as the club table beside it, and wider */
 #bag .bag{grid-template-columns:minmax(340px,1fr) minmax(720px,1.3fr);align-items:stretch}
 #bag .bag>.fig{align-self:stretch;min-height:520px}
}
@media(min-width:1600px){
 #bag .wrap,#game .wrap,#data .wrap{max-width:1440px}
}
`;
document.head.insertAdjacentHTML('beforeend',`<style id="desktopCss">${css}</style>`);

/* ---------- Home: right column wrapper (display:contents on phones, so nothing moves there) ---------- */
function homeCols(){const inn=Q('#ws .wsIn'),ready=Q('#wsReadyC'),last=Q('#wsLast'),go=Q('#ws .wsGo');
  if(!inn||!ready||!go||Q('#ws .dkSide'))return;
  const side=document.createElement('div');side.className='dkSide';
  inn.insertBefore(side,ready);side.append(ready);if(last)side.append(last);side.append(go)}
homeCols();

/* ---------- rail: tabs close the full-window pages; Home/Trips show which one is open ---------- */
const desk=matchMedia('(min-width:901px)');
const open=id=>{const e=Q(id);return!!e&&!e.hidden};
const PAGES=['#ws','#pm','#tv','#rx','#mt'];/* full-window pages over the tabs: Home, Practice, Trips, Plan a round (phones), All tools */
function railState(){const ws=open('#ws'),pm=open('#pm'),tv=open('#tv'),mt=open('#mt'),rx=open('#rx'),ph=!desk.matches,over=ws||pm||tv||mt||rx;
  document.body.classList.toggle('dk-ov',over);
  /* phones have no tab for Trips, Practice, Ask or Data: More is lit when it opened them, else Home */
  const more=!ws&&(mt||rx||(ph&&(pm||tv)&&window.__ccVia==='more')||(ph&&!over&&!!Q('nav.rail [data-tab=ask][aria-selected=true],nav.rail [data-tab=data][aria-selected=true]')));
  const mark=(id,on)=>{const b=Q(id);if(!b)return;if(on){if(!b.hasAttribute('aria-current'))b.setAttribute('aria-current','page')}else if(b.hasAttribute('aria-current'))b.removeAttribute('aria-current')};
  mark('#mtRail',more);mark('#wsRail',!more&&(ws||pm||(tv&&ph)));mark('#tvRail',tv)}
const mo=new MutationObserver(railState);
/* js/app-nav.js and js/research.js add their pages: watch the body for all of them */
function closeAll(){if(open('#tv'))window.__ccTrip?.close();if(open('#pm'))window.__ccPractice?.close();if(open('#rx'))window.__ccResearch?.close();if(open('#mt'))window.__ccTools?.close();
  const ws=Q('#ws');if(ws&&!ws.hidden){ws.hidden=true;setTimeout(()=>window.__ccRefresh?.(),0)}document.documentElement.style.overflow=''}
window.__ccShell={closeAll,sync:railState};
function watch(){for(const id of PAGES)if(Q(id))mo.observe(Q(id),{attributes:true,attributeFilter:['hidden']});const n=Q('nav.rail');if(n)mo.observe(n,{subtree:true,attributes:true,attributeFilter:['aria-selected']});railState()}
watch();document.addEventListener('DOMContentLoaded',watch);
Q('nav.rail')?.addEventListener('click',e=>{if(e.target.closest('[data-tab],#wsRail,#tvRail')){window.__ccVia='';closeAll()}},true);

/* ---------- Ask: what the caddie can read ---------- */
function askPanel(){const w=Q('#ask .wrap');if(!w)return;let box=Q('#dkAsk');
  if(!box){w.insertAdjacentHTML('beforeend','<aside class="card" id="dkAsk" aria-label="What your caddie can read"></aside>');box=Q('#dkAsk')}
  const S=window.__cc?.S||{},c=S.course,rows=[];
  if(c){const t=(c.teeSets||[]).find(x=>x.name===S.tee);rows.push(['Course on Play',`${esc(c.name)}${S.tee?`, ${esc(S.tee)} tees`:''}${S.hole?`, hole ${S.hole}`:''}${t?.total?` (${t.total.toLocaleString()} yds)`:''}`])}
  const K=S.clubs||[],bag=K.reduce((a,k)=>a+k.shots.length,0);rows.push(['Your bag',bag?`${bag.toLocaleString()} clean shots across ${K.length} clubs.`:'No TrackMan sessions yet. Add them on the Data tab.']);
  const g=(Q('#gSub')?.textContent||'').match(/^\d+ rounds imported[^.]*\./);rows.push(['18Birdies rounds',g?esc(g[0]):'None imported yet.']);
  const cr=(window.__ccCourseShots||[]).length;if(cr)rows.push(['TrackMan course shots',`${cr.toLocaleString()} shots blended into your clubs.`]);
  try{const P=window.__ccProfile;const h=P?.hcp?.();if(h!=null&&isFinite(h))rows.push(['Handicap',`${(+h).toFixed(1)}`])}catch(e){}
  box.innerHTML=`<h3>What your caddie can read</h3><dl>${rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl><p>Ask about any of it.</p>`}
Q('nav.rail')?.addEventListener('click',e=>{if(e.target.closest('[data-tab=ask]'))setTimeout(askPanel,50)});
addEventListener('cc:plan',()=>{if(Q('#ask.on'))askPanel()});
const boot=(k=0)=>{if(window.__cc?.S?.course||k>40)askPanel();else setTimeout(()=>boot(k+1),250)};boot();
})();
