/* Finish round screen (roadmap 2, item 3).
   Opens when the last hole of today's live round gets its score (round-plan.js score chips), or when End round is tapped in the
   Today card. One page: score vs target, the three holes that cost the most against their per-hole target, whether the phone copy
   has synced (offline.js), the recap of today's costliest shots (recap-progress.js), then Done goes back to the welcome screen.
   Doesn't change round-plan.js: hooks End round with a capture-phase click listener (reads window.__ccRound.live first).
   Done ends a still-live round with window.__ccRound.end() when that exists, else opens the Card and clicks End round.
   Fires 'cc:roundDone' {course,courseName,date,score,target,thru,holes,par} and keeps the same in LS cc_lastFinish.
   API: window.__ccFinish.open(round?) (default: today's live round, else the last finished one). */
(()=>{
const Q=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const clone=o=>JSON.parse(JSON.stringify(o));
const sgn=(x,d=1)=>{const v=+x.toFixed(d);return v>0?'+'+v.toFixed(d):v<0?'−'+(-v).toFixed(d):(0).toFixed(d)};
const over=d=>d===0?'right on':Math.abs(d)+(d>0?' over':' under');
const DRILL={gate:'Fairway gate',ladder:'Pin-high ladder',wedge:'Wedge distances',updn:'Up and down 9',lag:'Lag ladder',circ:'Circle drill',bogey:'Bogey rule round',po18:'Putt-out 18'};

document.head.insertAdjacentHTML('beforeend',`<style>
#frDlg{padding:0;border:0;outline:none;border-radius:22px;width:min(460px,100vw);max-width:100vw;max-height:100dvh;background:var(--panel);color:var(--ink);overflow:hidden;flex-direction:column}
#frDlg[open]{display:flex}
#frDlg::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:520px){#frDlg{border-radius:0;width:100vw;height:100dvh}}
.fr{flex:1;overflow:auto;padding:22px 18px 14px;padding-top:max(22px,env(safe-area-inset-top))}
.fr .frK{font-size:13px;color:var(--mute)}
.fr .frBig{font-size:56px;font-weight:700;line-height:1.05;font-variant-numeric:tabular-nums;margin-top:2px}
.fr .frTop{display:flex;justify-content:space-between;align-items:flex-end;gap:12px}
.fr .frTopR{text-align:right}.fr .frTopR .d{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums}
.fr .frCard{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:3px;margin-top:10px;font-size:12px;text-align:center;color:var(--mute)}
.fr .frCard div{border:1px solid var(--line);border-radius:7px;padding:3px 0 4px;line-height:1.2}
.fr .frCard b{display:block;font-size:16px;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}
.fr .frCard .up{border-color:var(--bad)}.fr .frCard .up b{color:var(--bad)}
.fr .frCard .dn{border-color:var(--acc);background:var(--soft)}.fr .frCard .dn b{color:var(--acc)}
.fr .frCard .hot{outline:2px solid var(--bad);outline-offset:1px}
.fr .frCard .no b{color:var(--mute);font-weight:400}
.fr .frCardK{font-size:13px;color:var(--mute);margin-top:6px}
.fr .frVs{font-size:16px;margin-top:4px}.fr .frVs b{font-weight:600}
.fr .frBad{color:var(--bad)}.fr .frGood{color:var(--acc)}
.fr .frSec{margin-top:18px;padding-top:12px;border-top:1px solid var(--line)}
.fr h3{margin:0 0 6px;font-size:17px;font-weight:600}
.fr .frHl{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:15px}
.fr .frHl:last-of-type{border-bottom:0}.fr .frHl b{font-weight:600}.fr .frHl .r{white-space:nowrap;font-variant-numeric:tabular-nums}
.fr .frNote{font-size:14px;color:var(--mute);margin:6px 0 0}
.fr .frSync{display:flex;gap:10px;align-items:flex-start;background:var(--soft);border-radius:12px;padding:10px 12px;font-size:14px}
.fr .frSync i{width:10px;height:10px;border-radius:50%;flex:none;margin-top:5px;background:var(--mute)}
.fr .frSync[data-k=ok] i{background:#4F8A5B}.fr .frSync[data-k=wait] i{background:#D49A2A}.fr .frSync[data-k=bad] i{background:#C0533A}
.fr .frSync b{font-weight:600}
.fr ol.frShots{margin:4px 0 0;padding:0;list-style:none}
.fr .frShots li{padding:7px 0;border-bottom:1px solid var(--line);font-size:15px}.fr .frShots li:last-child{border-bottom:0}
.fr .frShots .m{font-size:14px;color:var(--mute)}
.frBar{display:flex;gap:8px;padding:12px 18px;padding-bottom:max(16px,env(safe-area-inset-bottom));border-top:1px solid var(--line);background:var(--panel)}
.frBar .btn{flex:0 0 auto;min-height:44px;white-space:nowrap;padding-inline:14px}.frBar .btn.pri{flex:1}
.frBar [hidden]{display:none}
</style>`);
document.body.insertAdjacentHTML('beforeend','<dialog id="frDlg" aria-labelledby="frTitle"><div class="fr" id="frBody"></div><div class="frBar"><button class="btn" id="frRecap">Full recap</button><button class="btn" id="frBack" hidden>Back</button><button class="btn pri" id="frDone">Done</button></div></dialog>');
const dlg=Q('#frDlg');
let R=null,offSub=null;

/* ---------- what the round says ---------- */
function sum(L){const done=L.holes.filter(h=>L.scores[h.n]!=null),score=done.reduce((a,h)=>a+L.scores[h.n],0),tgt=done.reduce((a,h)=>a+h.t,0),par=done.reduce((a,h)=>a+h.par,0);
  return{done,score,tgt,par,all:done.length===L.holes.length}}
function costly(L,done){const d=done.map(h=>({h,s:L.scores[h.n],t:Math.round(h.t),x:L.scores[h.n]-h.t}));
  return{bad:d.filter(o=>o.s>o.t).sort((a,b)=>b.x-a.x||(b.s-b.h.par)-(a.s-a.h.par)).slice(0,3),good:d.filter(o=>o.s<o.t)}}
function shotsToday(L){const api=window.__ccShots;let n=0;try{n=(api?.list?.()||[]).filter(s=>s&&s.date===L.date&&s.course===L.course).length}catch(e){}return n}
function recapRound(L){const RP=window.__ccRecapProgress;if(!RP?.measured)return null;let rs=[];try{rs=RP.measured()}catch(e){return null}
  /* match this round's course exactly, so a second round that day (another course) never borrows this one's shots */
  const me={course:L.course,name:L.courseName||L.course},same=r=>RP.sameCourse?RP.sameCourse(r,me):r.course===L.course;
  return rs.find(r=>r.date===L.date&&(r.course===L.course||same(r)))||null}

/* ---------- sync state from offline.js ---------- */
function sync(){const O=window.__ccOff;if(!O)return{k:'',t:'Saved on this device.',s:'Your scores are in your account when you have signal.'};
  const n=O.pending(),on=navigator.onLine!==false&&O.state?.netOk!==false,f=(O.state?.failed||[]).length;
  if(f)return{k:'bad',t:`${f} change${f>1?'s':''} couldn't be saved to your account.`,s:'Open Play without signal from the menu to see them.'};
  if(!n)return{k:'ok',t:'Saved and synced.',s:'Your scores and shots are in your account, so the recap and My game have them.'};
  if(!on)return{k:'wait',t:`${n} change${n>1?'s':''} waiting for signal.`,s:'They are safe on this phone and go up by themselves when you get signal. Keep Claude open, or open the app again once you have signal.'};
  return{k:'wait',t:`Syncing ${n} change${n>1?'s':''}…`,s:'Saved on this phone, sending to your account now.'}}
function drawSync(){const el=Q('#frSync');if(!el)return;const s=sync();el.dataset.k=s.k;el.innerHTML=`<i></i><span><b>${esc(s.t)}</b> ${esc(s.s)}</span>`}

/* fairways, greens and putts from the hole sheet (js/hole-log.js); nothing when none were logged */
function cardSum(L){const A=window.__ccHole?.calc.sum(L);if(!A||!(A.f[1]||A.pn||Object.keys(A.gm).length))return'';
  const top=o=>{const e=Object.entries(o).sort((a,b)=>b[1]-a[1]),n=e.reduce((a,x)=>a+x[1],0);return n>2&&e[0][1]>n/2?`${e[0][1]} of ${n} misses went ${e[0][0]}`:''};
  const r=(a,b,c)=>`<div class="frHl"><span><b>${a}</b>${c?` · ${c}`:''}</span><span class="r">${b}</span></div>`,g=top(A.gm);
  return`<div class="frSec"><h3>Fairways, greens and putts</h3>${A.f[1]?r('Fairways',`${A.f[0]} of ${A.f[1]}`,top(A.fm)):''}${A.pn?r('Greens in regulation',`${A.g[0]} of ${A.g[1]}`,g):g?r('Missed greens','',g):''}${A.pn?r('Putts',A.putts,`${A.pn} hole${A.pn===1?'':'s'}${A.three?`, ${A.three} three-putt${A.three>1?'s':''}`:''}`):''}${A.pen?r('Penalties',A.pen,''):''}</div>`}

/* ---------- render ---------- */
function render(){const L=R,st=sum(L),day=new Date(L.date+'T12:00').toLocaleDateString(undefined,{weekday:'long'});
  const d=st.score-Math.round(st.tgt),tp=st.score-st.par,thru=st.all?'':` through ${st.done.length}`;
  let o=`<div class="frK" id="frTitle">${esc(day)} · ${esc(L.courseName||L.course)}${L.tee?`, ${esc(L.tee)} tees`:''}${L.holes.length===9?(L.holes[0].n===1?' · front 9':L.holes[0].n===10?' · back 9':' · 9 holes'):''}</div>`;
  if(!st.done.length){o+=`<div class="frBig">–</div><p class="frVs">No scores yet, so there is nothing to sum up. Tap a score on the Play tab after each hole.</p>`;Q('#frBody').innerHTML=o;return}
  const c=costly(L,st.done),hot=new Set(c.bad.map(x=>x.h.n));
  o+=`<div class="frTop"><div class="frBig">${st.score}</div><div class="frTopR"><div class="frK">vs target ${st.all?L.target:Math.round(st.tgt)}</div><div class="d ${d>0?'frBad':'frGood'}">${d>0?'+'+d:d<0?'−'+(-d):'±0'}</div></div></div>`;
  const rows=[];for(let i=0;i<L.holes.length;i+=9)rows.push(L.holes.slice(i,i+9));
  o+=rows.map(r=>`<div class="frCard">${r.map(h=>{const v=L.scores[h.n],t=Math.round(h.t),cl=v==null?'no':v>t?'up':v<t?'dn':'';return`<div class="${cl}${hot.has(h.n)?' hot':''}">${h.n}<b>${v??'·'}</b></div>`}).join('')}</div>`).join('');
  const half=a=>a.filter(h=>L.scores[h.n]!=null).reduce((x,h)=>x+L.scores[h.n],0),F=L.holes.filter(h=>h.n<=9),B=L.holes.filter(h=>h.n>9);
  o+=`<div class="frCardK">${F.length&&B.length?`Front ${half(F)||'–'} · back ${half(B)||'–'} · `:''}red over target, shaded under, ringed cost the most</div>`;
  o+=`<div class="frVs" style="margin-top:12px"><b class="${d>0?'frBad':'frGood'}">${over(d)} your target${st.all?` of ${L.target}`:` for those holes (${Math.round(st.tgt)})`}</b> · ${tp>0?'+':tp<0?'−':''}${tp?Math.abs(tp):'even'}${tp?' to par':' par'}${thru}</div>`;
  if(!st.all&&isLive())o+=`<p class="frNote">${L.holes.length-st.done.length} hole${L.holes.length-st.done.length>1?'s':''} still to play. Finish round saves it as a ${st.done.length}-hole round, so My game won't count it as a full ${L.holes.length}.</p>`;
  o+=window.__ccLoop?.goalsHtml?.(L,{fin:1})||'';
  o+=`<div class="frSec"><h3>Where it went</h3>`;
  if(!c.bad.length)o+=`<p class="frNote" style="margin:0">No hole went over its target. That's the plan working.</p>`;
  else{o+=c.bad.map(x=>`<div class="frHl"><span><b>Hole ${x.h.n}</b> · par ${x.h.par}${x.h.yds?`, ${Math.round(x.h.yds)} yds`:''}</span><span class="r frBad">${x.s} vs ${x.t} target</span></div>`).join('');
    const lost=c.bad.reduce((a,x)=>a+x.s-x.t,0);
    o+=`<p class="frNote">${c.bad.length===1?'That hole':'Those '+c.bad.length+' holes'} cost ${lost} shot${lost>1?'s':''} against the plan.${c.good.length?` Under target on ${c.good.map(x=>x.h.n).join(', ').replace(/, (\d+)$/,' and $1')} (−${c.good.reduce((a,x)=>a+x.t-x.s,0)} together).`:''}</p>`}
  o+='</div>'+cardSum(L);
  o+=`<div class="frSec"><div class="frSync" id="frSync" role="status"></div></div>`;
  const rr=recapRound(L),n=shotsToday(L),RP=window.__ccRecapProgress;
  o+=`<div class="frSec"><h3>Recap: shots that cost the most</h3>`;
  const big=rr?[...rr.items].filter(x=>x.sg<-0.2).sort((a,b)=>a.sg-b.sg).slice(0,3):[];
  if(big.length){o+=`<ol class="frShots">${big.map((x,i)=>{let e={};try{e=RP.explain(x)||{}}catch(err){}
      return`<li><b>${i+1}.</b> Hole ${x.hole}: ${e.what||''} <span class="frBad">${sgn(x.sg)}</span><div class="m">${e.why?'Why: '+e.why+'. ':''}Practice: ${esc(DRILL[e.drill]||e.drill||'')}</div></li>`}).join('')}</ol>
      <p class="frNote">Strokes against an average amateur from the same spot. These drills now lead your weekly practice plan.</p>`}
  else if(rr)o+=`<p class="frNote" style="margin:0">No logged shot cost more than a fifth of a stroke. Nothing new for the practice plan.</p>`;
  else o+=`<p class="frNote" style="margin:0">${n?'Your logged shots are still being read. Full recap on My game has them.':'You didn\'t log shots today, so there\'s no shot-by-shot recap. The holes above come from your scores.'} Next round, tap Log this shot on the Play tab and mark where each one finished.</p>`;
  o+=`</div>`;
  const DY=window.__ccDayRecap,others=DY?.rounds?DY.rounds(L.date).filter(x=>x.id!==L.id&&x.course!==L.course):[];
  if(others.length){const all=[...others,L],tot=others.reduce((a,x)=>a+x.score,0)+st.score;
    o+=`<div class="frSec"><h3>Today: ${all.length} rounds</h3><p class="frNote" style="margin:0">${others.map(x=>`${esc(x.courseName||x.name||x.course)} ${x.score}`).join(', ')}, and ${st.score} here: <b style="color:var(--ink)">${tot}</b> for the day.${isLive()?' Finish round shows the day recap.':''}</p><button type="button" class="btn" id="frDay" style="margin-top:10px">Day recap</button></div>`}
  Q('#frBody').innerHTML=o;drawSync();
  Q('#frBack').hidden=!isLive();Q('#frDone').textContent=isLive()?'Finish round':'Done'}
const isLive=()=>{const L=window.__ccRound?.live;return!!(L&&!L.done&&R&&L.id===R.id)};

/* ---------- open / close ---------- */
function open(round){const L=round||window.__ccRound?.live||LSg('lastRound',null);if(!L?.holes)return false;R=clone(L);
  try{RecapDraw()}catch(e){}
  render();if(!dlg.open)dlg.showModal?dlg.showModal():dlg.setAttribute('open','');Q('#frBody').scrollTop=0;
  const O=window.__ccOff;if(O){offSub?.();offSub=O.onChange?.(drawSync);try{O.flush?.()}catch(e){}}
  setTimeout(drawSync,600);setTimeout(drawSync,2500);return true}
function RecapDraw(){window.__ccRecapProgress?.draw?.()}
function close(){offSub?.();offSub=null;if(dlg.open)dlg.close?dlg.close():dlg.removeAttribute('open')}
/* round-plan's save() is debounced and skips once LIVE is null, so an ended round never reached the db as done
   (a reload or another phone would bring it back). Write the finished doc here. */
async function saveDone(L){const s=window.__cc?.S;if(!L?.id)return;for(let i=0;i<20&&!s?.db;i++)await new Promise(r=>setTimeout(r,300));if(!s?.db||!s.uid)return;
  try{await s.db.collection(`data/users/${s.uid}/lists/liverounds`).doc(L.id).set(clone({...L,done:true,ts:L.ts||Date.now()}))}catch(e){console.warn('finish round save',e)}}
function record(L){const st=sum(L),p={course:L.course,courseName:L.courseName||L.course,date:L.date,score:st.score,target:L.target,thru:st.done.length,holes:L.holes.length,par:st.par,partial:!st.all,nine:L.nine||null,tgtPlayed:Math.round(st.tgt)};
  {const g=window.__ccLoop?.goals?.(L);if(g?.length)p.goals=[g.filter(x=>x.state==='done').length,g.length]}
  if(!st.done.length)return;LSs('lastFinish',p);LSs('lastRound',{...clone(L),done:true});dispatchEvent(new CustomEvent('cc:roundDone',{detail:p}))}
function markPartial(L){const n=L.holes.filter(h=>L.scores[h.n]!=null).length;if(n<L.holes.length){L.partial=true;L.thru=n}else{delete L.partial;L.thru=n}}
async function endLive(){const RD=window.__ccRound;if(!isLive())return;markPartial(RD.live);
  if(RD.end){const d=RD.end();if(d)saveDone(d);return}
  /* fallback: the Today card's End round button */
  await RD.open?.();for(let i=0;i<40&&!Q('#rpEnd');i++)await new Promise(r=>setTimeout(r,100));Q('#rpEnd')?.click();saveDone(R)}
async function done(){const live=isLive();if(R)record(R);close();if(live){window.__ccFinishSkip=true;try{await endLive()}finally{window.__ccFinishSkip=false}}
  /* second (or later) round of the day: show the whole day before going home */
  const DY=window.__ccDayRecap;if(R&&DY?.rounds&&DY.rounds(R.date).length>1&&DY.open(R.date,{home:true}))return;
  window.__ccWelcome?.open?.()}
Q('#frBody').addEventListener('click',e=>{if(!e.target.closest('#frDay'))return;const live=isLive();if(R&&!live)record(R);close();window.__ccDayRecap?.open(R?.date,{home:!live})});
Q('#frDone').addEventListener('click',done);
Q('#frBack').addEventListener('click',close);
Q('#frRecap').addEventListener('click',()=>{const live=isLive();if(R&&!live)record(R);close();Q('nav [data-tab=game]')?.click();window.__ccSec?.('last',true);setTimeout(()=>Q('#rcCard')?.scrollIntoView({block:'start'}),60)});
dlg.addEventListener('cancel',()=>{if(R&&!isLive())record(R);offSub?.();offSub=null});

/* ---------- triggers ---------- */
document.addEventListener('click',e=>{
  /* End round in the Today card: snapshot the round before round-plan.js clears it */
  if(e.target.closest('#rpEnd')&&!window.__ccFinishSkip){const L=window.__ccRound?.live;if(L&&!L.done&&Object.keys(L.scores||{}).length){markPartial(L);const snap={...clone(L),done:true};setTimeout(()=>{saveDone(snap);open(snap)},80)}return}},true);

/* phone menu: finish now, for a round you stop partway */
{const ul=Q('#mcMenu ul');if(ul){const wl=Q('#mcMenu [data-ws]')?.closest('li');(wl||ul.firstElementChild||ul).insertAdjacentHTML(wl?'afterend':ul.firstElementChild?'beforebegin':'beforeend','<li id="frMenuLi" hidden><button type="button" data-fr="1">Finish round now</button></li>');
  const m=Q('#mcMenu'),li=Q('#frMenuLi'),sync=()=>{const L=window.__ccRound?.live;li.hidden=!(L&&!L.done&&Object.keys(L.scores||{}).length)};
  new MutationObserver(sync).observe(m,{attributes:true,attributeFilter:['open']});sync();
  m.addEventListener('click',e=>{if(!e.target.closest('[data-fr]'))return;m.close?.();open()})}}
/* starting a round at another course while this morning's round is still open: finish that one first, so the two stay
   separate rounds (its own liverounds doc, marked done, in cc:roundDone) instead of the new round replacing it */
function closeOther(courseId){const RD=window.__ccRound,L=RD?.live;if(!L||L.done||!courseId||L.course===courseId||!Object.keys(L.scores||{}).length)return;
  markPartial(L);const snap={...clone(L),done:true};record(snap);const d=RD.end?.();saveDone(d||snap)}
{const RD=window.__ccRound;if(RD?.start&&!RD.start.__fr){const orig=RD.start,w=function(P){try{closeOther((P&&P.course)||window.__cc?.S?.course?.id)}catch(e){console.warn('finish other round',e)}return orig.apply(this,arguments)};w.__fr=1;RD.start=w}}
document.addEventListener('click',e=>{if(e.target.closest('#rpStart'))try{closeOther(window.__cc?.S?.course?.id)}catch(err){}},true);
window.__ccFinish={open,close,closeOther,get round(){return R}};
})();
