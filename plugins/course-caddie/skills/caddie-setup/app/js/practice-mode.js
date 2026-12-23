/* Practice mode for winter (roadmap 2 item 11, built Dec 11; mock-up canvas "Winter practice mode").
   1 Pick: a session from this week's practice plan (window.__ccPP from js/practice-plan.js), TrackMan drills get targets and the club
     from your bag (mat carry medians, wedge part swings included); drills away from the sim are listed to log by hand.
   2 Run: one target at a time, tap per ball (the club per ball is kept, so a mid-target swap is known). TrackMan keeps the numbers.
   3 Import: a TrackMan CSV (through #csvIn) or any session already imported (S.imported). Shots are matched to targets by club
     and the order you hit them; shots before the first target are warm-up, after the last are cool-down
     (a file sorted by club is matched within each club).
   4 Score: each drill against its goal, per-target carries, clubs that carried short of your bag (it says so, and never changes
     your numbers by itself), and the scores go into this week's practice log (__ccPP.set).
   Entry: Play/Practice switch on the welcome screen, "Practice on TrackMan" in the phone menu, a button on the Weekly practice plan card.
   Saved: LS cc_pmLive (session in progress), LS cc_pmHist + db data/users/<id>/lists/practicesessions/<id> (scored sessions).
   window.__ccPractice={open,close,match}. */
(()=>{
const Q=s=>document.querySelector(s),C=()=>window.__cc||{},S=()=>C().S;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{if(v==null)localStorage.removeItem('cc_'+k);else localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const iso=d=>{const x=d||new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const r0=x=>Math.round(x);

document.head.insertAdjacentHTML('beforeend',`<style>
#pm{position:fixed;inset:0;z-index:61;background:var(--bg);color:var(--ink);overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
#pm[hidden]{display:none}
#pm .pmIn{max-width:480px;margin:0 auto;padding:max(18px,env(safe-area-inset-top,0px)) 20px max(28px,calc(16px + env(safe-area-inset-bottom,0px)));display:flex;flex-direction:column;gap:12px;min-height:100%;box-sizing:border-box}
#pm .pmTop{display:flex;justify-content:space-between;align-items:center;gap:10px}
#pm .pmTop b{font-weight:600;font-size:15px}
#pm .pmSeg,#ws .pmSeg{display:inline-flex;border:1px solid var(--line);border-radius:99px;padding:3px;background:var(--panel)}
#pm .pmSeg button,#ws .pmSeg button{min-height:38px;padding:0 14px;border:0;border-radius:99px;background:transparent;color:var(--mute);font:inherit;font-size:14px;cursor:pointer}
#pm .pmSeg button[aria-pressed=true],#ws .pmSeg button[aria-pressed=true]{background:var(--acc);color:var(--accInk);font-weight:600}
#ws .wsTop{align-items:center}
#pm h2{font-size:30px;line-height:1.05;font-weight:600;margin:2px 0 0;letter-spacing:-.01em}
#pm .pmK{font-size:14px;color:var(--mute)}
#pm .pmC{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:12px 14px}
#pm .pmD{display:flex;flex-direction:column;gap:6px}
#pm .pmD .h{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
#pm .pmD .h b{font-size:16px;font-weight:600}
#pm .pmD .h span{font-size:14px;color:var(--mute);white-space:nowrap}
#pm .pmPills{display:flex;flex-wrap:wrap;gap:6px}
#pm .pmPills span{font-size:13px;background:var(--soft);border-radius:8px;padding:4px 8px}
#pm .pmPills span i{font-style:normal;color:var(--mute)}
#pm .pmGoal{font-size:13px;color:var(--mute)}
#pm .pmChips{display:flex;flex-wrap:wrap;gap:6px}
#pm .pmChips button{min-height:40px;padding:0 13px;border-radius:99px;border:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
#pm .pmChips button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
#pm .pmBig{min-height:54px;border:0;border-radius:14px;background:var(--acc);color:var(--accInk);font:inherit;font-size:17px;font-weight:600;cursor:pointer;width:100%}
#pm .pmBig:disabled{opacity:.45;cursor:default}
#pm .pmSec{min-height:48px;border:1px solid var(--line);border-radius:14px;background:transparent;color:var(--ink);font:inherit;font-size:15px;cursor:pointer;width:100%}
#pm .pmLink{min-height:44px;border:0;background:transparent;color:var(--mute);font:inherit;font-size:15px;cursor:pointer;text-decoration:underline;text-underline-offset:3px;padding:0 4px}
#pm .pmGo{margin-top:auto;display:grid;gap:8px;padding-top:6px}
#pm .pmBar{display:flex;gap:6px}#pm .pmBar span{height:6px;border-radius:3px;background:var(--line)}
#pm .pmBar span.d{background:var(--mute)}#pm .pmBar span.c{background:var(--acc)}
#pm .pmTgt{font-size:68px;line-height:1;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
#pm .pmTgt small{font-size:24px;font-weight:500;color:var(--mute)}
#pm .pmDots{display:flex;flex-wrap:wrap;gap:9px}
#pm .pmDots i{width:22px;height:22px;border-radius:50%;border:2px solid var(--line);box-sizing:border-box}
#pm .pmDots i.y{background:var(--acc);border-color:var(--acc)}
#pm .pmRow{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 2px;border-bottom:1px solid var(--line);font-size:15px}
#pm .pmRow:last-child{border-bottom:0}
#pm .pmRow .m{color:var(--mute)}#pm .pmRow b{font-weight:600;white-space:nowrap}
#pm .pmMeter{position:relative;height:10px;border-radius:5px;background:var(--line);margin-top:5px}
#pm .pmMeter span{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:var(--acc)}
#pm .pmMeter em{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--ink)}
#pm .pmBad{color:var(--bad);font-weight:600}
#pm select{font:inherit;font-size:16px;min-height:44px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:0 10px;max-width:100%}
#pm button:focus-visible,#ws .pmSeg button:focus-visible{outline:3px solid var(--flag);outline-offset:2px}
#pm p{margin:0;font-size:15px;line-height:1.45}
@media(min-width:901px){#pm .pmIn{padding-top:40px}}
</style>`);
document.body.insertAdjacentHTML('beforeend','<div id="pm" role="dialog" aria-modal="true" aria-label="Practice" hidden><div class="pmIn" id="pmIn"></div></div><input type="file" id="pmCsv" accept=".csv,text/csv" hidden>');
const el=Q('#pm'),IN=Q('#pmIn');

/* ---------- drills that TrackMan can score ---------- */
const FALL={gate:{id:'gate',t:'Fairway gate',goal:8,hi:1},ladder:{id:'ladder',t:'Pin-high ladder, 110 to 160 yds',goal:10,hi:1},wedge:{id:'wedge',t:'Wedge distances, 50 to 90 yds',goal:8,hi:1}};
const SIM={gate:[0],ladder:[110,130,150,160],wedge:[50,70,90]};
const short=t=>t.replace(/,.*$/,'');
const missSide=()=>{const f=window.__ccPlan?.A?.fw||{};return (f.R||0)>=(f.L||0)?'right':'left'};
function bag(){const s=S()||{},out=[];
  for(const c of s.clubs||[])if(c.mat>0&&!/putter/i.test(c.id))out.push({id:c.id,name:c.name,mat:c.mat});
  for(const c of s.wclubs||[])if(c.mat>0)out.push({id:c.base,name:c.name,mat:c.mat,swing:c.swing});
  return out}
/* club for a target: nearest mat carry; on a tie the longer one, since course approaches tend to come up short */
function clubFor(y,B){let best=null;for(const c of B){const d=Math.abs(c.mat-y)-(c.mat>=y?.5:0);if(!best||d<best.d)best={...c,d}}return best}
function targets(id,B){if(id==='gate'){const dr=B.find(c=>c.id==='Driver')||B.filter(c=>!c.swing).sort((a,b)=>b.mat-a.mat)[0];return dr?[{y:0,gate:1,club:dr.id,name:dr.name,mat:dr.mat,n:14}]:[]}
  /* the plan's wedge drill: the longer targets go to a stronger wedge, not the lob wedge every time, when one is within 15 yds */
  const loft=c=>{const m=String(c.id).match(/^(\d+)\s*wedge$/i);return m?+m[1]:/lob/i.test(c.id)?60:/sand/i.test(c.id)?56:0},top=Math.max(0,...B.map(loft));
  return SIM[id].map(y=>{let P=B;if(id==='wedge'&&y>=85&&top){const alt=B.filter(c=>loft(c)&&loft(c)<top&&Math.abs(c.mat-y)<=15);if(alt.length)P=alt}const c=clubFor(y,P);return c?{y,club:c.id,name:c.name,mat:c.mat,n:5}:null}).filter(Boolean)}

/* the week's sessions from the practice plan; without one (no rounds imported yet) one TrackMan session with all three drills */
function sessions(){let R=null;try{R=window.__ccPP?.build?.()}catch(e){}
  if(!R||!R.S?.length)return{plan:false,list:[{n:1,min:60,sim:[[FALL.gate,15],[FALL.ladder,25],[FALL.wedge,20]],away:[]}]};
  return{plan:true,list:R.S.map((it,i)=>({n:i+1,min:it.reduce((s,x)=>s+x[1],0),sim:it.filter(x=>SIM[x[0].id]),away:it.filter(x=>!SIM[x[0].id])}))}}

/* ---------- state ---------- */
let V='pick',pickI=null,LIVE=LSg('pmLive',null),HIST=LSg('pmHist',[]),SCORE=null,impSel=null,db=null,uid=null,tick=0,poll=0;
const saveLive=()=>LSs('pmLive',LIVE);
function newLive(se){const B=bag(),wk=window.__ccPP?.week?.()||'';
  const drills=se.sim.map(([d,min])=>({id:d.id,t:short(d.t),goal:d.goal,hi:d.hi,unit:d.unit||'',min,tg:targets(d.id,B).map(t=>({...t,log:[]}))})).filter(d=>d.tg.length);
  return{id:'ps-'+Date.now().toString(36),date:iso(),start:Date.now(),week:wk,sess:se.n,drills,di:0,ti:0}}

/* ---------- 1 pick ---------- */
function seg(on){return`<div class="pmSeg" role="group" aria-label="Mode"><button type="button" data-pm-mode="play" aria-pressed="${on==='play'}">Play</button><button type="button" data-pm-mode="practice" aria-pressed="${on==='practice'}">Practice</button></div>`}
function drillCard(d,min,B){const tg=targets(d.id,B),sd=missSide();
  const pills=d.id==='gate'?(tg[0]?[`<span><b>14 drives</b> <i>${esc(tg[0].name)}</i></span>`,`<span><b>Aim</b> <i>the ${sd==='right'?'left':'right'} half</i></span>`,`<span><b>Gate</b> <i>30 yds wide</i></span>`]:[]):tg.map(t=>`<span><b>${t.y}</b> <i>${esc(t.name.replace(' wedge',''))}</i></span>`);
  const of=d.id==='gate'?14:SIM[d.id].length*5;
  return`<div class="pmC pmD"><div class="h"><b>${esc(short(d.t))}</b><span>${min} min</span></div><div class="pmPills">${pills.join('')}</div><div class="pmGoal">Goal: ${d.goal} of ${of} ${d.id==='gate'?'finish in the gate':'carry within 5 yds'}</div></div>`}
function paintPick(){const s=S(),B=bag(),SS=sessions(),L=SS.list;
  if(pickI==null||!L[pickI]){const wk=window.__ccPP?.week?.(),done=new Set(HIST.filter(h=>h.week===wk).map(h=>h.sess));pickI=Math.max(0,L.findIndex(x=>x.sim.length&&!done.has(x.n)));if(!L[pickI]?.sim.length)pickI=Math.max(0,L.findIndex(x=>x.sim.length))}
  const se=L[pickI],last=HIST[0];
  const top=`<div class="pmTop"><b>Course Caddie</b>${seg('practice')}</div>`;
  if(!s?.clubs?.length){IN.innerHTML=top+`<div><div class="pmK">TrackMan practice</div><h2>Load your shots first</h2></div><p>Practice mode picks a club for every target from your TrackMan numbers, then scores the session you hit. Import your TrackMan CSVs to start.</p><div class="pmGo"><button class="pmBig" type="button" data-pm-go="data">Load my data</button></div>`;return}
  const live=LIVE&&LIVE.drills?.length?LIVE:null;
  IN.innerHTML=top+
    `<div><div class="pmK">${esc(new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}))} · TrackMan</div><h2>${L.length>1?`Session ${se.n} of ${L.length}`:'TrackMan session'}</h2><div class="pmK" style="margin-top:6px">${SS.plan?`${se.min} minutes, from this week's practice plan`:'Import your 18Birdies rounds and the weekly plan picks the drills and the time for you'}</div></div>`+
    (L.length>1?`<div class="pmChips" role="group" aria-label="Session">${L.map((x,i)=>`<button type="button" data-pm-s="${i}" aria-pressed="${i===pickI}">Session ${x.n} · ${x.min} min</button>`).join('')}</div>`:'')+
    (se.sim.length?se.sim.map(([d,m])=>drillCard(d,m,B)).join(''):`<div class="pmC"><p>No TrackMan drills in this session: it's all on the practice green. Pick another session, or log these by hand on My game.</p></div>`)+
    (se.away.length?`<p class="pmK"><b style="color:var(--ink);font-weight:500">Away from the sim:</b> ${se.away.map(([d,m])=>`${esc(short(d.t))} ${m} min`).join(', ')}. Log those by hand on My game.</p>`:'')+
    (last?`<p class="pmK">Last session ${esc(last.date)}: ${last.res.map(r=>`${esc(r.t)} ${r.v} of ${r.of}`).join(', ')}.</p>`:'')+
    `<div class="pmGo">${live?`<button class="pmBig" type="button" data-pm-resume="1">Resume session (${live.drills.reduce((a,d)=>a+d.tg.reduce((b,t)=>b+t.log.length,0),0)} balls)</button><button class="pmSec" type="button" data-pm-start="1"${se.sim.length?'':' disabled'}>Start this one instead</button>`:`<button class="pmBig" type="button" data-pm-start="1"${se.sim.length?'':' disabled'}>Start practice</button>`}
    <button class="pmLink" type="button" data-pm-score="1"${se.sim.length?'':' disabled'}>Already hit it? Score a TrackMan session</button></div>`}

/* ---------- 2 run ---------- */
function cur(){const d=LIVE.drills[LIVE.di];return{d,t:d?.tg[LIVE.ti]}}
function paintRun(){const{d,t}=cur();if(!d){V='import';return paint()}
  const mins=r0((Date.now()-LIVE.start)/6e4),B=bag(),useClub=t.cur||t.club,cl=B.find(c=>c.id===useClub&&!c.swing)||B.find(c=>c.id===useClub),n=t.log.length,full=n>=t.n;
  const bar=LIVE.drills.map((x,i)=>`<span class="${i<LIVE.di?'d':i===LIVE.di?'c':''}" style="flex:${x.min}"></span>`).join('');
  const head=t.gate?`<div class="pmTgt">14<small> drives</small></div><p style="margin-top:8px;font-size:17px">${esc(cl?.name||t.name)} <span class="pmK">· aim down the ${missSide()==='right'?'left':'right'} half of a 30-yd gate</span></p>`
    :`<div class="pmTgt">${t.y}<small> yds</small></div><p style="margin-top:8px;font-size:17px">${esc(t.cur&&cl?cl.name:t.name)} <span class="pmK">· your mat carry ${r0(cl?cl.mat:t.mat)}</span></p>`;
  const opts=B.filter((c,i,a)=>a.findIndex(x=>x.id===c.id)===i).sort((a,b)=>b.mat-a.mat).map(c=>`<option value="${esc(c.id)}"${c.id===useClub?' selected':''}>${esc(c.name.replace(/, .*$/,''))}</option>`).join('');
  IN.innerHTML=`<div class="pmTop"><button class="pmLink" type="button" data-pm-end="1">Finish</button><span class="pmK">${mins} min in · Drill ${LIVE.di+1} of ${LIVE.drills.length}</span></div><div class="pmBar">${bar}</div>
  <div><div class="pmK">${esc(d.t)}${d.tg.length>1?` · target ${LIVE.ti+1} of ${d.tg.length}`:''}</div>${head}</div>
  <div class="pmC" style="display:grid;gap:12px"><div class="h" style="display:flex;justify-content:space-between"><span>Balls</span><b>${n} of ${t.n}</b></div>
   <div class="pmDots" aria-hidden="true">${Array.from({length:Math.max(t.n,n)},(_,i)=>`<i class="${i<n?'y':''}"></i>`).join('')}</div>
   <div style="display:flex;gap:8px"><button class="pmBig" type="button" data-pm-hit="1" style="flex:2"${full?' aria-describedby="pmFull"':''}>Ball hit</button><button class="pmSec" type="button" data-pm-next="1" style="flex:1;min-height:54px">${LIVE.ti<d.tg.length-1||LIVE.di<LIVE.drills.length-1?'Next target':'Finish'}</button></div>
   <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><label class="pmK" style="display:flex;align-items:center;gap:8px">Club <select id="pmClub">${opts}</select></label>${n?'<button class="pmLink" type="button" data-pm-undo="1">Undo last ball</button>':''}</div>
   ${full?`<p class="pmK" id="pmFull">That's ${t.n}. Extra balls are fine; they count too.</p>`:''}</div>
  <div>${d.tg.map((x,i)=>`<div class="pmRow"><span${i===LIVE.ti?' style="font-weight:600"':i<LIVE.ti?' class="m"':''}>${x.gate?'Gate':x.y+' yds'} · ${esc(x.name.replace(/, .*$/,''))}</span><span class="m">${i<LIVE.ti?x.log.length+' balls':i===LIVE.ti?'Now':'Next'}</span></div>`).join('')}</div>
  ${d.id==='ladder'?'<p class="pmK">Your approaches come up short on the course too: if this club keeps landing short, move up one club with the picker and keep going. The swap is kept for scoring.</p>':''}
  <p class="pmK" style="margin-top:auto;text-align:center">TrackMan records every number. The phone keeps the order and the club, so each shot can be matched to its target afterwards.</p>`}
function step(){const{d}=cur();if(LIVE.ti<d.tg.length-1)LIVE.ti++;else{LIVE.di++;LIVE.ti=0}saveLive();if(!cur().d){V='import';LIVE.end=Date.now();saveLive()}paint()}

/* ---------- 3 import + match ---------- */
/* blocks in hit order: each target splits into runs of one club (from the phone log; without one, the planned club and count) */
function blocks(L){const out=[];for(const d of L.drills)for(const t of d.tg){const runs=[];
    if(t.log.length){for(const c of t.log){const r=runs[runs.length-1];if(r&&r.club===c)r.n++;else runs.push({club:c,n:1})}}else runs.push({club:t.club,n:t.n});
    for(const r of runs)out.push({d:d.id,y:t.y,gate:t.gate,club:r.club,n:r.n})}return out}
/* walk the session's shots in order: each run takes the next shots with its club, up to its count; a club that never shows is skipped */
/* TrackMan's own CSV lists the shots club by club, so the order between clubs is lost: then each run takes the next shots of its own club,
   and extra balls with that club count as warm-up */
const byClub=shots=>{let runs=0;const seen=new Set();shots.forEach((r,i)=>{if(!i||r[0]!==shots[i-1][0])runs++;seen.add(r[0])});return seen.size>1&&runs===seen.size};
function match(BL,shots){if(byClub(shots))return matchClubs(BL,shots);const got=BL.map(()=>[]);let p=0,first=-1;
  for(let b=0;b<BL.length;b++){const want=BL[b].club;let j=p;while(j<shots.length&&shots[j][0]!==want)j++;if(j>=shots.length)continue;
    if(first<0){/* warm-up balls with the first drill's club sit right before it: take the last of that run, not the first */
      let e=j;while(e<shots.length&&shots[e][0]===want)e++;if(e-j>BL[b].n&&!BL.slice(b+1).some(x=>x.club===want))j=e-BL[b].n;first=j}
    while(j<shots.length&&shots[j][0]===want&&got[b].length<BL[b].n){got[b].push(j);j++}p=j}
  const used=new Set(got.flat());const warm=first<0?shots.length:first,cool=shots.length-(p||0),other=shots.length-used.size-warm-cool;
  return{got,warm,cool:first<0?0:cool,other:Math.max(0,other),n:used.size}}
function matchClubs(BL,shots){const Q={},want={},at={};shots.forEach((r,i)=>(Q[r[0]]=Q[r[0]]||[]).push(i));for(const b of BL)want[b.club]=(want[b.club]||0)+b.n;
  let warm=0,n=0;for(const c in want){at[c]=Math.max(0,(Q[c]?.length||0)-want[c]);warm+=at[c]}
  const got=BL.map(b=>{const a=(Q[b.club]||[]).slice(at[b.club],at[b.club]+b.n);at[b.club]+=a.length;n+=a.length;return a});return{got,warm,cool:0,other:shots.length-n-warm,n}}
function sessList(){return[...(S()?.imported||[])].sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.id).localeCompare(String(a.id)))}
function defaultSess(){const L=sessList(),day=LIVE?.any?'':LIVE?.date||iso();return L.find(s=>s.date>=day)||null}
function paintImport(){const L=sessList();if(!impSel||!L.some(s=>s.id===impSel))impSel=defaultSess()?.id||null;
  const s=L.find(x=>x.id===impSel),BL=blocks(LIVE),M=s?match(BL,s.shots):null,dn=k=>(S()?.clubs||[]).find(c=>c.id===k)?.name||k;
  const rows=[];if(M){if(M.warm)rows.push(['Warm-up','left out',M.warm,1]);
    for(const d of LIVE.drills){const idx=BL.map((b,i)=>b.d===d.id?i:-1).filter(i=>i>=0);
      const by={};for(const i of idx){const k=BL[i].gate?'gate':BL[i].y;(by[k]=by[k]||[]).push(i)}
      for(const[k,ii]of Object.entries(by)){const cnt=ii.reduce((a,i)=>a+M.got[i].length,0),cl=[...new Set(ii.filter(i=>M.got[i].length).map(i=>dn(BL[i].club).replace(/, .*$/,'')))];
        rows.push([`${short(d.t)}${k==='gate'?'':' '+k}`,cl.join(', then ')||'no shots with '+dn(BL[ii[0]].club),cnt,0])}}
    if(M.other)rows.push(['Other clubs','left out',M.other,1]);if(M.cool)rows.push(['Cool-down','left out',M.cool,1])}
  IN.innerHTML=`<div class="pmTop"><button class="pmLink" type="button" data-pm-back="1">Back</button><span class="pmK">${LIVE.end?'Session finished '+esc(new Date(LIVE.end).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})):'Score a session'}</span></div>
  <h2>Bring in TrackMan</h2>
  <div style="display:flex;gap:8px"><button class="pmSec" type="button" data-pm-csv="1">Choose the CSV</button><button class="pmSec" type="button" data-pm-go="data">Use the bookmark</button></div>
  ${L.length?`<label class="pmK" style="display:grid;gap:6px">TrackMan session<select id="pmSess"><option value="">Pick a session</option>${L.slice(0,12).map(x=>`<option value="${esc(x.id)}"${x.id===impSel?' selected':''}>${esc(x.date)} · ${x.shots.length} shots${x.surface?' · '+esc(x.surface):''}</option>`).join('')}</select></label>`:''}
  <p class="pmK" id="pmImpMsg">${s?`Matched ${M.n} of ${s.shots.length} shots by club and the order you hit them.`:'Export today\'s session from TrackMan as a CSV and choose it here, or run the TrackMan bookmark on the Data tab and come back: practice mode keeps your place.'}</p>
  ${M?`<div class="pmC" style="padding:4px 14px">${rows.map(r=>`<div class="pmRow"><span><span${r[3]?' class="m"':' style="font-weight:500"'}>${esc(r[0])}</span> <span class="m">· ${esc(r[1])}</span></span><b>${r[2]}</b></div>`).join('')}</div>`:''}
  ${M&&M.n===0?'<p class="pmBad">None of these shots used the planned clubs. Pick another session, or check the club names TrackMan saved.</p>':''}
  <div class="pmGo"><button class="pmBig" type="button" data-pm-doscore="1"${M&&M.n?'':' disabled'}>Score the session</button>${LIVE.end?'':'<button class="pmLink" type="button" data-pm-resume="1">Back to the session</button>'}</div>`}

/* ---------- 4 score ---------- */
function score(L,s){const BL=blocks(L),M=match(BL,s.shots),res=[],per=[],clubs={};
  for(const d of L.drills){const idx=BL.map((b,i)=>b.d===d.id?i:-1).filter(i=>i>=0);let v=0,hit=0;const rows={};
    for(const i of idx){const b=BL[i];for(const j of M.got[i]){const r=s.shots[j],carry=r[1],side=r[4]??r[3]??0;hit++;
        const ok=b.gate?Math.abs(side)<=15:Math.abs(carry-b.y)<=5;if(ok)v++;
        const k=b.gate?'gate':b.y,R=rows[k]=rows[k]||{y:b.y,gate:b.gate,n:0,ok:0,c:[],sd:[],cl:[]};R.n++;R.ok+=ok?1:0;R.c.push(carry);R.sd.push(side);if(!R.cl.includes(b.club))R.cl.push(b.club);
        if(!b.gate&&!(s.swing&&s.swing[j]&&s.swing[j]!=='full'))(clubs[b.club]=clubs[b.club]||[]).push(carry)}}
    const of=d.tg.reduce((a,t)=>a+t.n,0);res.push({id:d.id,t:d.t,v,of,hit,goal:d.goal,hi:d.hi});per.push({id:d.id,rows:Object.values(rows)})}
  const B=(S()?.clubs||[]),sh=[];
  for(const[c,a]of Object.entries(clubs)){if(a.length<3)continue;const m=a.slice().sort((x,y)=>x-y)[a.length>>1],cl=B.find(x=>x.id===c);if(cl&&cl.mat>0&&m-cl.mat<=-4)sh.push({c,name:cl.name,today:r0(m),bag:r0(cl.mat)})}
  return{res,per,short:sh,M}}
const mean=a=>a.reduce((s,x)=>s+x,0)/(a.length||1);
function paintScore(){const{res,per,short:sh}=SCORE.sc,met=res.filter(r=>r.v>=r.goal).length,dn=k=>(S()?.clubs||[]).find(c=>c.id===k)?.name||k;
  const prev=HIST.find(h=>h.id!==SCORE.id&&h.short?.length);
  const gate=per.find(p=>p.id==='gate')?.rows[0];
  const lines=sh.map(x=>{const again=prev?.short.find(y=>y.c===x.c);return`The ${esc(x.name)} carried ${x.today} against ${x.bag} in your bag${again?` (${again.today} last time too)`:''}`});
  IN.innerHTML=`<div class="pmTop"><span class="pmK">${SCORE.sess?'Session '+SCORE.sess+' · ':''}${SCORE.n} shots scored</span><span class="pmK">${esc(SCORE.date)}</span></div>
  <h2>${res.length>1?`${met} of ${res.length} goals met`:met?'Goal met':'Goal not met yet'}</h2>
  <div style="display:grid;gap:12px">${res.map(r=>`<div><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:15px"><span style="font-weight:500">${esc(r.t)}</span><span><b>${r.v}</b> <span class="pmK">of ${r.of} · goal ${r.goal}</span></span></div><div class="pmMeter" role="img" aria-label="${r.v} of ${r.of}, goal ${r.goal}"><span style="width:${Math.min(100,r0(100*r.v/r.of))}%;${r.v>=r.goal?'':'background:var(--mute)'}"></span><em style="left:${Math.min(99,r0(100*r.goal/r.of))}%"></em></div>${r.hit<r.of?`<div class="pmK" style="margin-top:4px">${r.hit} of ${r.of} balls found in the TrackMan file</div>`:''}</div>`).join('')}</div>
  ${per.filter(p=>p.id!=='gate'&&p.rows.length).map(p=>`<div class="pmC" style="padding:8px 14px"><div class="pmK" style="padding-top:4px">${esc(res.find(r=>r.id===p.id).t)}, target by target</div>${p.rows.map(R=>`<div class="pmRow"><span><b>${R.y}</b> <span class="m">${esc(R.cl.map(c=>dn(c).replace(/, .*$/,'')).join(', then '))}, carried ${r0(R.c.slice().sort((x,y)=>x-y)[R.c.length>>1])}</span></span><b>${R.ok}/${R.n}</b></div>`).join('')}</div>`).join('')}
  ${gate?`<p class="pmK">Drives finished ${(()=>{const m=r0(mean(gate.sd));return m===0?'on the line':Math.abs(m)+' yds '+(m>0?'right':'left')})()} on average; ${gate.ok} of ${gate.n} inside the gate.</p>`:''}
  ${lines.length?`<p><span class="pmBad">Ran short.</span> ${lines.join('. ')}. ${prev&&sh.some(x=>prev.short.some(y=>y.c===x.c))?'That is two sessions running. Your bag already counts recent shots more, so the caddie will move toward these numbers on its own pace; it won\'t replace them outright.':'One mat session isn\'t proof: the caddie keeps your bag numbers and will flag it again if the next session agrees.'}</p>`:''}
  <p class="pmK">${SCORE.logged?`Saved to week ${esc(String(SCORE.week).slice(6))} of your practice log: ${res.map(r=>`${({gate:'gate',ladder:'ladder',wedge:'wedges'})[r.id]||esc(r.t)} ${r.v}`).join(', ')}.`:'Saved with your practice sessions.'}</p>
  <div class="pmGo" style="grid-template-columns:1fr 1fr"><button class="pmSec" type="button" data-pm-plan="1">This week's plan</button><button class="pmBig" type="button" data-pm-done="1">Done</button></div>`}
async function doScore(){const s=sessList().find(x=>x.id===impSel);if(!s)return;const sc=score(LIVE,s);
  const wk=LIVE.week||window.__ccPP?.week?.()||'',P=window.__ccPP,logged=!!(P&&wk);
  if(logged)for(const r of sc.res)if(r.hit)P.set(wk,r.id,r.v);
  SCORE={id:LIVE.id,date:s.date||LIVE.date,week:wk,sess:LIVE.sess,tm:s.id,n:sc.M.n,sc,logged};
  const rec={id:LIVE.id,date:s.date||LIVE.date,week:wk,sess:LIVE.sess,tm:s.id,start:LIVE.start,end:LIVE.end||Date.now(),drills:LIVE.drills,res:sc.res.map(r=>({id:r.id,t:({gate:'Gate',ladder:'Ladder',wedge:'Wedges'})[r.id]||short(r.t),v:r.v,of:r.of,goal:r.goal})),short:sc.short};
  HIST=[rec,...HIST.filter(h=>h.id!==rec.id)].slice(0,30);LSs('pmHist',HIST);LIVE=null;saveLive();dispatchEvent(new CustomEvent('cc:practiced'));
  if(db&&uid)try{await db.collection(`data/users/${uid}/lists/practicesessions`).doc(rec.id).set(rec)}catch(e){console.warn('practice session save',e)}
  V='score';paint()}

/* ---------- paint, events ---------- */
function paint(){clearInterval(poll);
  if(V==='run'&&LIVE)paintRun();else if(V==='import'&&LIVE){paintImport();const n0=(S()?.imported||[]).length;poll=setInterval(()=>{if(el.hidden||V!=='import')return;if((S()?.imported||[]).length!==n0){impSel=null;paintImport()}},1500)}
  else if(V==='score'&&SCORE)paintScore();else{V='pick';paintPick()}}
IN.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const D=b.dataset;
  if(D.pmMode==='play'){close();window.__ccWelcome?.open?.();return}
  if(D.pmS!=null){pickI=+D.pmS;paintPick();return}
  if(D.pmGo==='data'){close();Q('nav [data-tab=data]')?.click();setTimeout(()=>(Q('#tmxBox')||Q('#dimCard'))?.scrollIntoView({block:'start'}),80);return}
  if(D.pmStart){const se=sessions().list[pickI];LIVE=newLive(se);saveLive();V='run';paint();return}
  if(D.pmResume){V=LIVE?.end?'import':'run';paint();return}
  if(D.pmScore){const se=sessions().list[pickI];LIVE=newLive(se);LIVE.end=Date.now();LIVE.any=1;saveLive();impSel=sessList()[0]?.id||null;V='import';paint();return}
  if(D.pmHit){const{t}=cur();t.log.push(t.cur||t.club);saveLive();paintRun();return}
  if(D.pmUndo){const{t}=cur();t.log.pop();saveLive();paintRun();return}
  if(D.pmNext){step();return}
  if(D.pmEnd){LIVE.end=Date.now();saveLive();V='import';paint();return}
  if(D.pmBack){if(LIVE&&!LIVE.end){V='run'}else{V='pick'}paint();return}
  if(D.pmCsv){Q('#pmCsv').click();return}
  if(D.pmDoscore){b.disabled=true;await doScore();return}
  if(D.pmPlan){close();Q('nav [data-tab=game]')?.click();setTimeout(()=>Q('#pp')?.scrollIntoView({block:'start'}),120);return}
  if(D.pmDone){SCORE=null;V='pick';close();return}});
IN.addEventListener('change',e=>{if(e.target.id==='pmClub'&&LIVE){const{t}=cur();t.cur=e.target.value===t.club?null:e.target.value;saveLive();paintRun()}
  if(e.target.id==='pmSess'){impSel=e.target.value||null;paintImport()}});
Q('#pmCsv').addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;const inp=Q('#csvIn'),before=new Set((S()?.imported||[]).map(s=>s.id));
  const msg=Q('#pmImpMsg');if(msg)msg.textContent='Reading '+f.name+'…';
  try{if(inp?.onchange)await inp.onchange({target:{files:[f],value:''}});}catch(err){console.warn('practice csv',err)}
  e.target.value='';const add=(S()?.imported||[]).find(s=>!before.has(s.id));
  if(add)impSel=add.id;else{const d=(f.name.match(/\d{4}-\d{2}-\d{2}/)||[])[0];const same=sessList().find(s=>s.file===f.name||(d&&s.date===d));if(same)impSel=same.id}
  paintImport();if(!add&&!impSel&&Q('#pmImpMsg'))Q('#pmImpMsg').textContent=`Couldn't read ${f.name} as a TrackMan session.`});
el.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
setInterval(()=>{if(!el.hidden&&V==='run')tick++,tick%6===0&&paintRun()},5000);

/* ---------- open / close, entry points ---------- */
function open(){const ws=Q('#ws');if(ws&&!ws.hidden){ws.hidden=true;document.documentElement.style.overflow=''}
  for(const d of document.querySelectorAll('dialog[open]'))try{d.close()}catch(e){}
  if(V!=='score')V=LIVE?(LIVE.end?'import':'run'):'pick';
  el.hidden=false;document.documentElement.style.overflow='hidden';
  const wait=(k=0)=>{if(S()?.course||k>25)paint();else setTimeout(()=>wait(k+1),200)};wait();
  setTimeout(()=>{/* focus the page, not the button: a ring nobody asked for read as an error (same fix as Home) */el.tabIndex=-1;el.style.outline='none';el.focus({preventScroll:true})},60)}
function close(){el.hidden=true;document.documentElement.style.overflow='';clearInterval(poll)}
{const top=Q('#ws .wsTop');if(top){top.insertAdjacentHTML('beforeend',seg('play'));}}
Q('#ws')?.addEventListener('click',e=>{const b=e.target.closest('[data-pm-mode]');if(!b)return;if(b.dataset.pmMode==='practice'){window.__ccWelcome?.close?.();open()}});
{const li=Q('#mcMenu ul li');if(li)li.insertAdjacentHTML('afterend','<li><button data-pm-menu="1">Practice on TrackMan</button></li>')}
Q('#mcMenu')?.addEventListener('click',e=>{if(!e.target.closest('[data-pm-menu]'))return;Q('#mcMenu').close();open()});
function ppBtn(){const h=Q('#pp .pt');if(!h||Q('#pmPP'))return;h.insertAdjacentHTML('beforeend','<button class="btn pri" type="button" id="pmPP">Start a TrackMan session</button>');Q('#pmPP').onclick=open}
ppBtn();addEventListener('cc:plan',()=>setTimeout(ppBtn,50));

/* scored sessions from your account (another device may have added some) */
(async()=>{try{if(!window.claude?.use)return;const d=await claude.use('db'),u=await claude.use('user');if(!d||!u)return;const id=await u.id();if(!id)return;db=d;uid=id;
  const ss=await db.collection(`data/users/${uid}/lists/practicesessions`).get();const got=ss.docs.map(x=>x.data()).filter(r=>r&&r.id&&r.res);
  if(got.length){const m=new Map(HIST.map(h=>[h.id,h]));for(const r of got)if(!m.has(r.id))m.set(r.id,r);HIST=[...m.values()].sort((a,b)=>(b.end||0)-(a.end||0)).slice(0,30);LSs('pmHist',HIST);if(!el.hidden&&V==='pick')paintPick()}}
  catch(e){console.warn('practice sessions db',e)}})();

/* one drill on its own, for the four-week focus (js/four-weeks.js) */
function drill(id,min=25){if(!SIM[id])return;const d=(window.__ccPP?.build?.()?.L||[]).find(x=>x.id===id)||FALL[id];if(!LIVE||!LIVE.drills?.some(x=>x.tg.some(t=>t.log.length))){LIVE=newLive({n:null,sim:[[d,min]]});if(!LIVE.drills.length)LIVE=null;saveLive()}SCORE=null;V='pick';open()}
window.__ccPractice={open,close,match,blocks,drill,get hist(){return HIST}};
})();
