/* Welcome screen (Dec 11, roadmap 2 item 1, Justin picked layout B "Today's round").
   Opens over the app on launch (unless a round is already going today) and from "Home" in the phone menu / desktop rail.
   One screen for the first tee: course + tee (Change opens the course picker), today's target and key holes
   (window.__ccRound.sheet()), the check-in chips (__ccRound.setCheckin), a ready-to-play list (window.__ccReady from
   js/ready-check.js when loaded, else a short fallback), the last finished round (LS cc_lastFinish / 'cc:roundDone'
   from js/finish-round.js), then Start round (__ccRound.start()) or Resume.
   Tee choice is remembered per course in LS cc_wsTee. window.__ccWelcome = {open, close}. */
(()=>{
const Q=s=>document.querySelector(s),C=()=>window.__cc||{},S=()=>C().S,R=()=>window.__ccRound;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const iso=d=>{const x=d||new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const tw=o=>o<.35?'par':o<1.35?'bogey':o<2.35?'double':'triple';
const sgn=x=>{const r=Math.round(x);return r>0?'+'+r:r<0?'−'+(-r):'even'};

document.head.insertAdjacentHTML('beforeend',`<style>
#ws{position:fixed;inset:0;z-index:60;background:var(--bg);color:var(--ink);overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
#ws[hidden]{display:none}
#ws .wsIn{max-width:480px;margin:0 auto;padding:max(18px,env(safe-area-inset-top,0px)) 20px max(34px,calc(16px + env(safe-area-inset-bottom,0px)));display:flex;flex-direction:column;gap:12px;min-height:100%}
#ws .wsTop{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:2px 2px 0}
#ws .wsTop b{font-weight:600;font-size:15px;white-space:nowrap}#ws .wsTop span{color:var(--mute);font-size:14px}
#ws .wsC{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:14px 16px}
#ws .wsK{font-size:13px;color:var(--mute)}
#ws .wsCourse{display:flex;justify-content:space-between;align-items:center;gap:12px}
#ws .wsCourse h2{font-size:20px;font-weight:500;margin:0;line-height:1.2;letter-spacing:-.01em}
#ws .wsChips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
#ws .wsChips button{min-height:40px;padding:0 13px;border-radius:99px;border:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
#ws .wsChips button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
#ws .wsChg{flex:none;min-height:44px}
#ws .wsTgt{display:flex;align-items:baseline;gap:10px;margin-top:2px}
#ws .wsTgt b{font-size:52px;font-weight:300;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
#ws .wsTgt span{font-size:15px}
#ws .wsSub{font-size:14px;color:var(--mute);margin:4px 0 0}
#ws .wsKeys{margin:10px 0 0;padding:0;list-style:none;font-size:14px;display:grid;gap:4px}
#ws .wsKeys a{color:inherit;text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px;cursor:pointer}
#ws .wsLbl{font-size:13px;color:var(--mute);margin-top:12px}#ws .wsLbl:first-child{margin-top:0}
#ws .wsRows{display:grid;gap:2px}
#ws .wsRow{display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;min-height:44px;padding:6px 4px;border:0;background:transparent;color:var(--ink);font:inherit;font-size:15px;text-align:left;border-radius:10px;cursor:pointer}
#ws .wsRow:disabled{cursor:default}
#ws .wsRow:not(:disabled):hover{background:var(--soft)}
#ws .wsRow i{width:18px;height:18px;border-radius:50%;border:1.6px solid var(--mute)}
#ws .wsRow i.y{background:var(--acc);border-color:var(--acc);box-shadow:inset 0 0 0 3px var(--panel)}
#ws .wsRow i.n{border-color:var(--bad);background:var(--bad);box-shadow:inset 0 0 0 3px var(--panel)}
#ws .wsRow small{display:block;color:var(--mute);font-size:13px}
#ws .wsRow em{font-style:normal;font-size:13px;color:var(--mute);white-space:nowrap}
#ws .wsRow em.act{display:inline-flex;align-items:center;min-height:34px;padding:0 13px;border:1px solid var(--line);border-radius:99px;background:var(--bg);color:var(--ink);font-size:14px;font-weight:500}
#ws .wsRow:hover em.act{border-color:var(--mute)}
#ws .wsKeys .wsHole{position:relative;display:inline-flex;align-items:center;justify-content:center;min-width:36px;min-height:32px;margin:0 2px;padding:0 9px;border:1px solid var(--line);border-radius:99px;background:var(--bg);color:var(--ink);font:inherit;font-weight:500;font-variant-numeric:tabular-nums;cursor:pointer;vertical-align:middle}
#ws .wsKeys .wsHole::after{content:"";position:absolute;inset:-6px -4px}
#ws .wsKeys .wsHole:hover{border-color:var(--mute)}
#ws .wsKeys li{line-height:2.4}
#ws .wsTodo{display:none}
#ws .wsH{font-size:22px;font-weight:500;line-height:1.2;letter-spacing:-.01em;margin:0 0 6px}
#ws .wsLead{font-size:15px;line-height:1.45;margin:0;max-width:60ch}
#ws .wsFirst{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
#ws .wsFirst .btn{min-height:48px;padding:0 20px;font-size:16px}
/* first run: nothing to plan yet, so the pre-round controls wait until there are shots */
#ws.wsEmpty .wsIn>.wsC:not(#wsPlan),#ws.wsEmpty .dkSide>*:not(.wsGo),#ws.wsEmpty #wsStart,#ws.wsEmpty #wsTodo{display:none!important}
#ws.wsEmpty #wsPlan{padding:22px 20px}
@media(max-width:900px){
 /* the tab bar's Play does what "Just look at the map" did */
 #ws .wsSkip{display:none}
 #ws .wsTodo:not([hidden]){display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;padding:0 6px;border:0;background:transparent;color:var(--ink);font:inherit;font-size:14px;cursor:pointer;text-align:left}
 #ws .wsTodo span{color:var(--acc);font-weight:600}
 #ws .wsGo{padding-bottom:12px;margin-bottom:-34px}
 #ws.wsEmpty .wsGo{display:none}
 #ws .pmSeg button{min-height:44px}
}
#ws .wsGo{margin-top:auto;display:grid;gap:4px;padding-top:10px;position:sticky;bottom:0;background:linear-gradient(transparent,var(--bg) 14px);margin-bottom:calc(-1 * max(34px,calc(16px + env(safe-area-inset-bottom,0px))));padding-bottom:max(20px,calc(8px + env(safe-area-inset-bottom,0px)))}
#ws .wsTrip{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}
#ws .wsStart{min-height:56px;border:0;border-radius:16px;background:var(--acc);color:var(--accInk);font:inherit;font-size:17px;font-weight:600;cursor:pointer}
#ws .wsSkip{min-height:44px;border:0;background:transparent;color:var(--mute);font:inherit;font-size:15px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
#ws button:focus-visible{outline:3px solid var(--flag);outline-offset:2px}
#ws .wsLast{font-size:14px;color:var(--mute);padding:0 4px}
#ws .wsLast b{color:var(--ink);font-weight:500}
@media(min-width:901px){#ws .wsIn{padding-top:40px}}
@media(min-width:901px){#ws.wsEmpty .wsIn{display:flex;align-items:stretch;max-width:720px}#ws.wsEmpty #wsPlan{padding:28px}#ws.wsEmpty .wsH{font-size:28px}#ws.wsEmpty .wsGo{margin-top:4px;justify-items:start}}
</style>`);
document.body.insertAdjacentHTML('beforeend',`<div id="ws" role="region" aria-label="Home" hidden><div class="wsIn">
<div class="wsTop"><b id="wsDate">Today</b></div>
<div class="wsC"><div class="wsCourse"><div><h2 id="wsName">Loading courses…</h2><div class="wsK" id="wsWhere"></div></div><button class="btn wsChg" id="wsChg" type="button">Change</button></div><div class="wsChips" id="wsTees" role="group" aria-label="Tee box"></div><p class="wsSub" id="wsTeeNote" hidden></p><div class="wsChips" id="wsNine" role="group" aria-label="Holes"></div><div class="wsTrip" id="wsTrip" hidden></div></div>
<div class="wsC" id="wsPlan"><p class="wsSub">Working out today's target…</p></div>
<div class="wsC" id="wsCk"></div>
<div class="wsC" id="wsReadyC"><div class="wsLbl">Before you tee off</div><div id="wsReady" class="wsRows"></div></div>
<div class="wsLast" id="wsLast" hidden></div>
<div class="wsGo"><button type="button" class="wsTodo" id="wsTodo" hidden></button><button class="wsStart" id="wsStart" type="button">Start round</button><button class="wsSkip" id="wsSkip" type="button">Just look at the map</button></div>
</div></div>`);
const el=Q('#ws');let here=null,planT=0,planKey='',readyUnsub=null,nine=null;/* null = all holes, 'front' or 'back' */

/* ---------- course + tee ---------- */
const teeMem=()=>LSg('wsTee',{});
function applyTeeMem(){const s=S(),c=s?.course;if(!c)return;const t=teeMem()[c.id];if(t&&t!==s.tee&&c.teeSets.some(x=>x.name===t)){const ts=Q('#teeSel');ts.value=t;ts.dispatchEvent(new Event('change',{bubbles:true}))}}
function km(a,b,c,d){const r=Math.PI/180,x=(d-b)*r*Math.cos((a+c)/2*r),y=(c-a)*r;return Math.hypot(x,y)*6371}
function farYds(c){/* yards from you to the nearest tee or green of this course, when it has GPS and we have a fix */
  if(!here||!c?.origin||!window.__ccGps)return null;const p=__ccGps.toLocal(c,here.lat,here.lon);let d=1e9;
  for(const h of c.holes)for(const q of [h.pin,...Object.values(h.tees||{})])if(q)d=Math.min(d,Math.hypot(p[0]-q[0],p[1]-q[1]));return d}
function where(c){const y=farYds(c);
  if(y!=null&&y<600)return'You’re here';
  if(y!=null&&y<5280*3)return(y<1760?Math.round(y/10)*10+' yds':(y/1760).toFixed(1)+' mi')+' away';
  return c.where||''}
function paintCourse(){const s=S(),c=s?.course;if(!c)return;
  Q('#wsName').textContent=c.name;const par=c.holes.reduce((a,h)=>a+h.par,0),t=c.teeSets.find(x=>x.name===s.tee);
  Q('#wsWhere').textContent=[where(c),`${c.holes.length} holes`,`par ${par}`,t?.total?t.total.toLocaleString()+' yds':'',t?.slope?`rating ${t.rating.toFixed(1)}, slope ${t.slope}`:t?.unrated?'no slope rating':''].filter(Boolean).join(' · ');
  const rec=recTee(c);
  Q('#wsTees').innerHTML=c.teeSets.map(x=>`<button type="button" data-tee="${esc(x.name)}" aria-pressed="${x.name===s.tee}">${esc(x.name)}${rec&&rec.t.name===x.name?' ·\u00a0suggested':''}</button>`).join('');
  Q('#wsTees').hidden=c.teeSets.length<2;
  if(c.holes.length!==18)nine=null;Q('#wsNine').hidden=c.holes.length!==18||liveNow()?.course===c.id;
  Q('#wsNine').innerHTML=[[null,'18 holes'],['front','Front 9'],['back','Back 9']].map(([v,l])=>`<button type="button" data-nine="${v||''}" aria-pressed="${nine===v}">${l}</button>`).join('');
  const n=Q('#wsTeeNote'),ch=courseHcp(t,par,c);
  n.hidden=!rec&&ch==null;
  n.innerHTML=[rec?`Suggested tee: <b>${esc(rec.t.name)}</b>. ${esc(rec.why)}`:'',ch!=null?`Course handicap from the ${esc(s.tee)} tees: <b>${ch}</b> (${esc(({official:'your index',trackman:'TrackMan handicap',estimate:'estimated index'})[window.__ccProfile?.source?.()]||'index')} ${hcpNow().toFixed(1)}).`:''].filter(Boolean).join(' ')}
/* tee suggestion: the set whose length is closest to 25 x your driver's total (a common rule for amateurs; Tee It Forward uses 28 for stronger players).
   Par-3 courses and courses whose tees have no lengths get none. */
function recTee(c){const s=S(),dr=(s?.clubs||[]).find(k=>k.id==='Driver');if(!dr||!(dr.total>150))return null;
  if(c.holes.every(h=>h.par===3))return null;const ts=c.teeSets.filter(x=>x.total>0&&!x.women);if(ts.length<2)return null;
  const ideal=Math.round(dr.total*25/50)*50,f=c.holes.length/18;let best=null;for(const x of ts){const d=Math.abs(x.total/f-ideal);if(!best||d<best.d)best={t:x,d}}
  return{t:best.t,ideal,why:`Your driver goes about ${Math.round(dr.total)} yds in total, and 25 times that is about ${ideal.toLocaleString()} yds${f<1?' for 18 holes':''}.`}}
function hcpNow(){const v=window.__ccProfile?.hcp?.();return v!=null&&isFinite(v)?+v:window.__ccPlan?.ix??null}
function courseHcp(t,par,c){const ix=hcpNow();if(ix==null||!t?.slope||!t.rating)return null;const f=c.holes.length/18;
  return Math.round(ix*f*t.slope/113+(t.rating-par))}
Q('#wsTees').addEventListener('click',e=>{const b=e.target.closest('[data-tee]');if(!b)return;const s=S();const m=teeMem();m[s.course.id]=b.dataset.tee;LSs('wsTee',m);
  const ts=Q('#teeSel');ts.value=b.dataset.tee;ts.dispatchEvent(new Event('change',{bubbles:true}));paint()});
function paintTrip(){const box=Q('#wsTrip'),T=window.__ccTrip?.current?.(),all=S()?.courses||[];
  const rs=(T?.rounds||[]).filter(r=>all.some(c=>c.id===r.courseId));if(!rs.length){box.hidden=true;return}box.hidden=false;
  const cur=S().course.id,dd=d=>{try{return new Date(d+'T12:00').toLocaleDateString(undefined,{weekday:'short'})}catch(e){return d}};
  box.innerHTML=`<div class="wsK">${esc(T.name||'This trip')}</div><div class="wsChips">${rs.map(r=>{const c=all.find(x=>x.id===r.courseId);return`<button type="button" data-trip="${esc(r.courseId)}" data-tt="${esc(r.tee||'')}" aria-pressed="${r.courseId===cur}">${esc(dd(r.date))} · ${esc(c.name.replace(/^.*?:\s*/,'').replace(/\s*\(.*\)$/,''))}${r.status==='done'&&r.score?` · ${esc(r.score)}`:''}</button>`}).join('')}</div>`}
Q('#wsTrip').addEventListener('click',e=>{const b=e.target.closest('[data-trip]');if(!b)return;if(b.dataset.tt){const m=teeMem();m[b.dataset.trip]=b.dataset.tt;LSs('wsTee',m)}
  const cs=Q('#courseSel');if(cs.value!==b.dataset.trip){cs.value=b.dataset.trip;cs.dispatchEvent(new Event('change',{bubbles:true}))}else{applyTeeMem();paint()}});
addEventListener('cc:trip',()=>{if(!el.hidden)paint()});
Q('#wsNine').addEventListener('click',e=>{const b=e.target.closest('[data-nine]');if(!b)return;nine=b.dataset.nine||null;paintCourse();paintPlan();paintGo()});
Q('#wsChg').onclick=()=>{const cp=C().coursePicker;if(cp)cp.open();else{close();document.querySelector('nav [data-tab=data]')?.click()}};
Q('#courseSel').addEventListener('change',()=>{applyTeeMem();if(!el.hidden)setTimeout(paint,30)});

/* ---------- today's target ---------- */
function liveNow(){const L=R()?.live;return L&&!L.done&&L.date===iso()?L:null}
/* everything the plan depends on, so the target is redone when late data (on-course carries, grass days, club check, 18Birdies) arrives after boot */
function planSig(){const s=S();return[s.course.id,s.tee,JSON.stringify(window.__ccDay||0),(s.clubs||[]).map(k=>k.id+':'+k.shots.length+':'+Math.round(k.carry*10)+':'+Math.round(k.total*10)+':'+Math.round((k.bias||0)*10)).join(','),window.__ccPlan?.A?.toPar??'',window.__ccRW?.mode||'',s.adj,s.range].join('|')}
function paintPlan(){const s=S(),box=Q('#wsPlan'),L=liveNow();
  if(!s?.course){box.innerHTML='<p class="wsSub">Loading…</p>';return}
  if(L&&L.course===s.course.id){const done=L.holes.filter(h=>L.scores[h.n]!=null),tot=done.reduce((a,h)=>a+L.scores[h.n],0),tg=done.reduce((a,h)=>a+h.t,0);
    box.innerHTML=`<div class="wsK">Round in progress</div><div class="wsTgt"><b>${done.length?tot:L.target}</b><span>${done.length?`thru ${done.length}, ${Math.round(tot-tg)===0?'on plan':Math.abs(Math.round(tot-tg))+(tot>tg?' behind plan':' ahead of plan')}`:'target'}</span></div><p class="wsSub">${done.length?`Target ${L.target} · `:''}${esc(L.tee)} tees</p>`;return}
  if(!s.clubs?.length){box.dataset.ok='';planKey='';box.innerHTML=`<h2 class="wsH">Start with your own shots</h2><p class="wsLead">Import your TrackMan shot exports (.csv) and the caddie works out your real distances, a target score and a plan for every hole. No files yet? The sample golfer shows how it all works.</p><div class="wsFirst"><button type="button" class="btn pri" data-act="import">Import your shots</button><button type="button" class="btn" data-act="sample">Try the sample golfer</button></div>`;return}
  const key=planSig()+'|'+nine;if(key===planKey&&box.dataset.ok)return;
  planKey=key;box.dataset.ok='';box.innerHTML='<p class="wsSub">Working out today’s target…</p>';clearTimeout(planT);
  planT=setTimeout(()=>(C().gpSoon||(f=>f()))(()=>{if(planKey!==key)return;/* a newer paint took over */let P=null;try{P=R()?.sheet?.({nine})}catch(e){console.warn('welcome plan',e)}
    if(!P){box.innerHTML='<p class="wsSub">No plan for this course yet.</p>';return}
    const d=P.keys.filter(k=>k.kind==='danger'),ch=P.keys.find(k=>k.kind==='chance'),gh=n=>`<button type="button" class="wsHole" data-ws-hole="${n}" aria-label="Hole ${n}">${n}</button>`;
    box.innerHTML=`<div class="wsK">Today's target</div><div class="wsTgt"><b>${P.target}</b><span>${sgn(P.target-P.par)} on par ${P.par}</span></div>`+
      `<p class="wsSub">${P.hist?`Real rounds ${Math.round(P.hist.v)} · plan ${Math.round(P.exp)}${P.hist.sim?` · TrackMan rounds here ${Math.round(P.hist.sim.v)}`:''}`:`The plan from your shots · load 18Birdies rounds to add how you really score`}</p>`+
      `<ul class="wsKeys">${d.length?`<li>Watch ${d.map(k=>gh(k.n)).join(' and ')}: ${tw(Math.max(...d.map(k=>k.t-k.par)))} there is fine.</li>`:''}${ch?`<li>Best chance on ${gh(ch.n)}.</li>`:''}</ul>`;
    box.dataset.ok='1';box._P=P}),40)}
Q('#wsPlan').addEventListener('click',e=>{const g=e.target.closest('[data-ws-go]');if(g){close();document.querySelector(`nav [data-tab=${g.dataset.wsGo}]`)?.click();return}
  const h=e.target.closest('[data-ws-hole]');if(h){close();C().goHole?.(S().course.id,+h.dataset.wsHole)}});

/* ---------- check-in ---------- */
function paintCk(){const r=R();if(!r?.FEEL){Q('#wsCk').hidden=true;return}const ck=r.checkin||{feel:'normal',miss:'none'};
  const chips=(L,cur,k)=>`<div class="wsChips" role="group">${L.map(x=>`<button type="button" data-ck="${k}" data-v="${x[0]}" aria-pressed="${x[0]===cur}">${esc(x[1])}</button>`).join('')}</div>`;
  Q('#wsCk').innerHTML=`<div class="wsLbl">How do you feel?</div>${chips(r.FEEL,ck.feel,'feel')}<div class="wsLbl">Warm-up miss</div>${chips(r.MISS,ck.miss,'miss')}${window.__ccDayTxt?`<p class="wsSub">Clubs and aims adjusted: ${esc(window.__ccDayTxt)}.</p>`:''}`}
Q('#wsCk').addEventListener('click',e=>{const b=e.target.closest('[data-ck]');if(!b)return;R().setCheckin(b.dataset.ck,b.dataset.v);paintCk();paintPlan()});

/* ---------- ready to play ---------- */
function fallbackItems(){const s=S(),off=window.__ccOff,w=off?.state?.warmed,today=w&&iso(new Date(w.at))===iso();
  const n=(s?.clubs||[]).reduce((a,k)=>a+k.shots.length,0),warm=window.__ccWarm;
  return[
    {id:'shots',ok:n>0,label:n?`${n.toLocaleString()} shots loaded`:'Load your TrackMan shots',fix:n?null:()=>{close();document.querySelector('nav [data-tab=data]')?.click()}},
    {id:'offline',ok:today?true:null,label:today?'Saved for no signal':'Save for no signal',detail:today?null:'Do it now, while you have signal',fix:today?null:async()=>{try{await off.warm(()=>{})}catch(e){}paintReady()}},
    {id:'gps',ok:null,label:'Check GPS',detail:S()?.course?.origin?'Best on the first tee':'This course has no GPS: tap the map to place your ball',fix:window.__ccGpsCheck?()=>window.__ccGpsCheck():null},
    {id:'warmup',ok:warm&&warm.date===iso()?true:null,label:'10-minute putting warm-up',fix:window.__ccWarmup?()=>window.__ccWarmup.open():null}].filter(x=>x.id!=='offline'||off)}
function paintReady(){const box=Q('#wsReady'),rd=window.__ccReady;
  if(rd&&!readyUnsub&&rd.onChange){readyUnsub=rd.onChange(()=>{if(!el.hidden)paintReady()})||true}
  const items=rd?.items?rd.items():fallbackItems();
  box.innerHTML=items.map((x,i)=>`<button type="button" class="wsRow" data-i="${i}"${x.fix?'':' disabled'}><i class="${x.ok===true&&x.level!=='warn'?'y':x.fail?'n':''}" aria-hidden="true"></i><span>${esc(x.label)}${x.detail?`<small>${esc(x.detail)}</small>`:''}</span>${x.fix&&!(x.ok===true&&x.level!=='warn')?`<em class="act">${esc(x.fixLabel||'Open')}</em>`:`<em>${x.ok===true&&x.level==='warn'?'Optional':x.ok===true?'Done':''}</em>`}</button>`).join('');
  box._items=items;Q('#wsReadyC').hidden=!items.length;
  /* phones: the list sits below the fold, so say how much is left right above Start */
  const n=items.filter(x=>x.ok===false).length,td=Q('#wsTodo');td.hidden=!n;td.innerHTML=n?`${n} to do before you tee off <span>Review</span>`:''}
Q('#wsTodo').onclick=()=>Q('#wsReadyC').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
Q('#wsReady').addEventListener('click',e=>{const b=e.target.closest('.wsRow');if(!b)return;const x=Q('#wsReady')._items?.[+b.dataset.i];if(x?.fix)x.fix()});

/* ---------- last round + start ---------- */
function paintLast(){const f=LSg('lastFinish',null),e=Q('#wsLast');if(!f||!f.score){e.hidden=true;return}
  const c=(S()?.courses||[]).find(x=>x.id===f.course);e.hidden=false;
  e.innerHTML=`Last round: <b>${esc(f.score)}</b> at ${esc(c?.name||f.courseName||f.course||'')}${f.target?`, target ${esc(f.target)}`:''}${f.date?` · ${esc(f.date)}`:''}`}
function paintGo(){const L=liveNow(),s=S(),b=Q('#wsStart');
  /* a round still open at another course with scores in it (Cypress this morning, Rocky Point now): start here; finish-round.js closes the other one */
  if(L&&L.course!==s?.course?.id&&s?.clubs?.length&&Object.keys(L.scores||{}).length){b.textContent=`Start round · finishes ${String(L.courseName||'the other round').replace(/\s*\(.*\)$/,'').replace(/\s+Golf (Course|Club)$/i,'')}`;b.dataset.mode='start';return}
  if(L){const nx=L.holes.find(h=>L.scores[h.n]==null);b.textContent=L.course===s?.course?.id?`Resume round${nx?' at hole '+nx.n:''}`:`Resume round at ${L.courseName||'your course'}`;b.dataset.mode='resume';return}
  if(!s?.clubs?.length){b.textContent='Open the map';b.dataset.mode='map';return}
  b.textContent=nine?`Start ${nine==='front'?'front':'back'} 9`:'Start round';b.dataset.mode='start'}
Q('#wsStart').onclick=()=>{const m=Q('#wsStart').dataset.mode,s=S();
  if(m==='resume'){const L=liveNow(),nx=L.holes.find(h=>L.scores[h.n]==null);close();C().goHole?.(L.course,nx?nx.n:s.hole);return}
  if(m==='start'){const Pc=Q('#wsPlan')._P,P=Pc&&Q('#wsPlan').dataset.ok&&Pc.course===s.course.id&&Pc.tee===s.tee&&Pc.nine===nine?Pc:R()?.sheet?.({nine});
    R()?.start?.(P||undefined);close();C().goHole?.(s.course.id,nine==='back'?10:1);return}
  close()};
Q('#wsSkip').onclick=close;
el.addEventListener('keydown',e=>{if(e.key==='Escape')close()});

/* ---------- open / close ---------- */
function paint(){hadClubs=!!S()?.clubs?.length;el.classList.toggle('wsEmpty',!hadClubs&&!liveNow());paintCourse();paintTrip();paintPlan();paintCk();paintReady();paintLast();paintGo()}
function locate(){if(here||!navigator.geolocation)return;
  const go=()=>navigator.geolocation.getCurrentPosition(p=>{here={lat:p.coords.latitude,lon:p.coords.longitude};if(!el.hidden)paintCourse()},()=>{},{timeout:10000,maximumAge:300000});
  try{navigator.permissions?.query({name:'geolocation'}).then(s=>{if(s.state!=='denied')go()},go)}catch(e){go()}}
let hadClubs=false;
setInterval(()=>{if(!el.hidden&&S()?.course&&!!S().clubs?.length!==hadClubs)paint()},400);/* shots arrived (import or sample) or left: redraw Home */
setInterval(()=>{if(el.hidden||!S()?.course||!S().clubs?.length||liveNow())return;if(planSig()+'|'+nine!==planKey){const s=S();if(C().GP)C().GP.cache={};paintPlan()}},2000);
function open(){Q('#wsDate').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  for(const d of document.querySelectorAll('dialog[open]'))try{d.close()}catch(e){}
  el.hidden=false;document.documentElement.style.overflow='hidden';
  const wait=()=>{if(S()?.course){applyTeeMem();paint()}else setTimeout(wait,200)};wait();locate();
  /* design audit 3: no auto-focus on Start: with no tap or key yet it drew a red ring round the button, which read as an error */}
function close(){el.hidden=true;document.documentElement.style.overflow='';const p=document.querySelector('nav [data-tab=play]');if(p&&p.getAttribute('aria-selected')!=='true')p.click();window.__ccRefresh?.()}
/* dialogs opened from here (course picker, warm-up, GPS check) must sit above #ws: hide it while one is open, then come back */
const dlgObs=new MutationObserver(()=>{const any=[...document.querySelectorAll('dialog[open]')].length>0;
  if(any&&!el.hidden){el.dataset.under='1';el.hidden=true}
  else if(!any&&el.dataset.under){delete el.dataset.under;el.hidden=false;paint()}});
dlgObs.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
const closeRaw=close;
addEventListener('cc:roundDone',()=>{if(!el.hidden)paint()});
addEventListener('cc:plan',()=>{if(!el.hidden)setTimeout(paintPlan,50)});
addEventListener('cc:profile',()=>{if(!el.hidden)paintCourse()});

/* ---------- entry points ---------- */
{const li=Q('#mcMenu ul li');if(li)li.insertAdjacentHTML('beforebegin','<li><button data-ws="1">Home: start or resume a round</button></li>')}
Q('#mcMenu')?.addEventListener('click',e=>{if(!e.target.closest('[data-ws]'))return;Q('#mcMenu').close();open()});
{const r=Q('nav.rail .brand');if(r)r.insertAdjacentHTML('afterend','<button type="button" id="wsRail" class="wsRail"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7M5 10v10h14V10"/></svg>Home</button>')}
Q('#wsRail')?.addEventListener('click',open);

window.__ccWelcome={open,close:closeRaw};
/* on launch: straight into today's round if one is going, else the welcome screen */
if(!liveNow()&&!window.__ccVisitor)open();
})();
