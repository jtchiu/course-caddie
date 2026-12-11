/* Golfer profile: handicap (official, 18Birdies estimate, TrackMan), goal, home course, tee ratings.
   Saved privately in the viewer's Claude account at data/users/<id>/profile (LS cc_profile in this browser).
   Loaded in <head> so index.html's render() can ask window.__ccProfile.hcp(estimate) for the index in use.
   API: window.__ccProfile = {get(), hcp(est?), source(est?), set(patch), courseHcp(tee,par,nHoles), open()}; fires 'cc:profile' on window.
   Real rounds drive predictions: TrackMan handicap is ball-striking potential and is used only when chosen. */
(()=>{
const LSK='cc_profile',DEF={handicap:{official:null,officialDate:null,trackman:null,trackmanDate:null,use:'auto'},goal:{target:null,by:null},homeCourse:null,gender:'m'};
const clone=o=>JSON.parse(JSON.stringify(o));
const num=v=>{const x=typeof v==='string'?parseFloat(v.replace('+','-')):v;return typeof x==='number'&&isFinite(x)&&x>=-10&&x<=54?Math.round(x*10)/10:null};/* a plus handicap is stored negative */
const day=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
function merge(a,b){const o=clone(a);for(const k in b||{}){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&o[k]&&typeof o[k]==='object')o[k]={...o[k],...b[k]};else o[k]=b[k]}return o}
let P=merge(DEF,null);try{P=merge(DEF,JSON.parse(localStorage.getItem(LSK)||'null'))}catch(e){}
/* the goal also lives in round-review's LS cc_goal {target,set}: start from it */
try{const g=JSON.parse(localStorage.getItem('cc_goal')||'null');if(g&&g.target!=null&&P.goal.target==null)P.goal.target=g.target;if(g?.by&&!P.goal.by)P.goal.by=g.by}catch(e){}
const DB={db:null,uid:null};
const est=()=>window.__ccPlan?.ixEst??null;
const fmt=x=>x==null?'–':(x<0?'+'+(-x).toFixed(1):x.toFixed(1));
const SRC={official:'official index',estimate:'18Birdies estimate',trackman:'TrackMan handicap'};
function pick(e){const h=P.handicap,E=e!==undefined?e:est(),v={official:h.official,estimate:E,trackman:h.trackman};
  if(h.use!=='auto'&&v[h.use]!=null)return{v:v[h.use],src:h.use};
  for(const k of['official','estimate','trackman'])if(v[k]!=null)return{v:v[k],src:k};return{v:null,src:null}}
const api={
  get:()=>clone(P),
  hcp:e=>pick(e).v,
  source:e=>pick(e).src,
  /* course handicap: WHS formula with the tee's slope and rating, else slope ~125 and rating from length (as round-plan does) */
  courseHcp(t,par,n){const ix=pick().v;if(ix==null)return null;const f=(n||18)/18;
    if(t?.slope&&t.rating)return Math.round(ix*f*t.slope/113+(t.rating-par));
    const yd=t?.total||0;return Math.round(ix*1.1*f+(yd?(yd-6500*f)/220:0))},
  set,open:()=>{const b=document.querySelector('nav [data-tab=data]');b?.click();setTimeout(()=>document.getElementById('profCard')?.scrollIntoView({block:'start',behavior:'smooth'}),60)}};
window.__ccProfile=api;

async function set(patch){const before=JSON.stringify(P.handicap)+P.goal.target+P.goal.by;P=merge(P,patch);P.updated=Date.now();
  try{localStorage.setItem(LSK,JSON.stringify(P))}catch(e){}
  const goalChanged='goal'in(patch||{});
  if(goalChanged)await syncGoal();
  if(DB.db)try{await DB.db.collection(`data/users/${DB.uid}`).doc('profile').set(clone(P))}catch(e){console.warn('save profile',e)}
  changed(before!==JSON.stringify(P.handicap)+P.goal.target+P.goal.by)}
/* keep round-review's goal (LS cc_goal, db .../goal {target,set}) in step, adding `by` */
async function syncGoal(){const g={target:P.goal.target,set:day(),by:P.goal.by||null};
  const RR=window.__ccRR?.R;if(RR)RR.goal=g.target==null?null:g;
  try{localStorage.setItem('cc_goal',JSON.stringify(g.target==null?null:g))}catch(e){}
  if(DB.db&&g.target!=null)try{await DB.db.collection(`data/users/${DB.uid}`).doc('goal').set(g)}catch(e){}}
/* tell the app: the index in use feeds __ccPlan.ix (welcome course handicap, round pace, practice plan) */
function changed(replan){const p=window.__ccPlan;if(p){const e=p.ixEst!==undefined?p.ixEst:p.ix;if(p.ixEst===undefined)p.ixEst=e;p.ix=pick(e).v;p.ixSrc=pick(e).src}
  dispatchEvent(new CustomEvent('cc:profile',{detail:api.get()}));
  if(replan&&p)dispatchEvent(new CustomEvent('cc:plan',{detail:p}));
  paint()}

/* ---------- card on the Data tab, under Name ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mount(){if(document.getElementById('profCard'))return;const nm=document.getElementById('pname');const row=nm?.closest('.row');if(!row)return;
  const st=document.createElement('style');st.textContent=`#profCard{margin:12px 0 16px}#profCard h3{margin:0 0 4px}#profCard .pfG{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px 14px;margin-top:12px}
#profCard .pfG label{display:flex;flex-direction:column;gap:4px;font-size:13px}#profCard .pfG input,#profCard .pfG select{width:100%;box-sizing:border-box}
#profCard .pfW{grid-column:1/-1}#profCard .pfS{margin:12px 0 0}#profCard .pfS b{font-variant-numeric:tabular-nums}#profCard small{color:var(--muted,inherit);opacity:.8}`;document.head.appendChild(st);
  row.insertAdjacentHTML('afterend',`<div class="card" id="profCard"><h3>Handicap and goal</h3><p class="muted" style="margin:0">Your handicap sets the benchmark the caddie compares you with, your course handicap and net score, and how far you are from your goal.</p>
  <div class="pfG">
   <label>Official index <input type="text" id="pfOff" inputmode="decimal" placeholder="e.g. 16.8" autocomplete="off"><small id="pfOffD">From GHIN or your club</small></label>
   <label>18Birdies estimate <input type="text" id="pfEst" disabled><small>Best 8 of your last 20 rounds</small></label>
   <label>TrackMan handicap <input type="text" id="pfTm" inputmode="decimal" placeholder="e.g. 12.4" autocomplete="off"><small id="pfTmD">From the TrackMan app</small></label>
   <label>Use for predictions <select id="pfUse"><option value="auto">Automatic</option><option value="official">Official index</option><option value="estimate">18Birdies estimate</option><option value="trackman">TrackMan handicap</option></select><small>Automatic: official, else 18Birdies</small></label>
   <label>Goal handicap <input type="text" id="pfGoal" inputmode="decimal" placeholder="e.g. 14" autocomplete="off"></label>
   <label>Goal by <input type="date" id="pfBy"></label>
   <label>Home course <select id="pfHome"><option value="">None</option></select></label>
   <label>Tee ratings <select id="pfSex"><option value="m">Men's</option><option value="f">Women's</option></select><small>For course handicap</small></label>
  </div><p class="pfS muted" id="pfSum"></p></div>`);
  const on=(id,ev,fn)=>document.getElementById(id).addEventListener(ev,fn);
  on('pfOff','change',e=>{const v=e.target.value.trim()?num(e.target.value):null;if(e.target.value.trim()&&v==null){paint();return}set({handicap:{official:v,officialDate:v==null?null:day()}})});
  on('pfTm','change',e=>{const v=e.target.value.trim()?num(e.target.value):null;if(e.target.value.trim()&&v==null){paint();return}set({handicap:{trackman:v,trackmanDate:v==null?null:day()}})});
  on('pfUse','change',e=>set({handicap:{use:e.target.value}}));
  on('pfGoal','change',e=>{const v=e.target.value.trim()?num(e.target.value):null;if(e.target.value.trim()&&v==null){paint();return}set({goal:{target:v}})});
  on('pfBy','change',e=>set({goal:{by:e.target.value||null}}));
  on('pfHome','change',e=>set({homeCourse:e.target.value||null}));
  on('pfSex','change',e=>set({gender:e.target.value}));
  paint()}
function paint(){const c=document.getElementById('profCard');if(!c)return;const h=P.handicap,E=est(),a=document.activeElement,put=(id,v)=>{const el=document.getElementById(id);if(el&&a!==el)el.value=v};
  put('pfOff',h.official==null?'':fmt(h.official));put('pfTm',h.trackman==null?'':fmt(h.trackman));put('pfEst',E==null?'Import 18Birdies':fmt(E));
  put('pfUse',h.use);put('pfGoal',P.goal.target==null?'':fmt(P.goal.target));put('pfBy',P.goal.by||'');put('pfSex',P.gender||'m');
  document.getElementById('pfOffD').textContent=h.officialDate?`Entered ${h.officialDate}`:'From GHIN or your club';
  document.getElementById('pfTmD').textContent=h.trackmanDate?`Entered ${h.trackmanDate}`:'From the TrackMan app';
  const sel=document.getElementById('pfHome'),cs=window.__cc?.S?.courses||[];if(a!==sel){const opts=['<option value="">None</option>',...cs.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`)];if(P.homeCourse&&!cs.some(x=>x.id===P.homeCourse))opts.push(`<option value="${esc(P.homeCourse)}">${esc(P.homeCourse)}</option>`);sel.innerHTML=opts.join('');sel.value=P.homeCourse||''}
  const p=pick(E),out=[];
  if(p.v!=null)out.push(`Predictions use <b>${fmt(p.v)}</b> (your ${SRC[p.src]}).`);else out.push('Type your official index, or import 18Birdies rounds, so the caddie knows your handicap.');
  if(p.src==='trackman')out.push('TrackMan rounds are on the simulator, so this shows your potential more than how you score on a course.');
  const real=h.official!=null?h.official:E;
  if(h.trackman!=null&&real!=null){const g=real-h.trackman;if(g>=0.5)out.push(`TrackMan says you could play to ${fmt(h.trackman)}: ${g.toFixed(1)} strokes between how you strike it and how you score. Course management and putting are usually where those strokes hide.`)}
  const now=real!=null?real:p.v;if(P.goal.target!=null&&now!=null){const g=now-P.goal.target;if(g>0){let t=`Goal ${fmt(P.goal.target)}: ${g.toFixed(1)} to go`;
    if(P.goal.by){const wk=Math.max(1,Math.round((new Date(P.goal.by+'T12:00')-Date.now())/6048e5));t+=` by ${P.goal.by}, about ${(g/wk*4.35).toFixed(1)} a month`}out.push(t+'.')}else out.push(`You're at or below your goal of ${fmt(P.goal.target)}. Time to set a new one.`)}
  if(h.official!=null&&E!=null&&Math.abs(h.official-E)>=1.5)out.push(`Your 18Birdies estimate is ${Math.abs(h.official-E).toFixed(1)} ${E>h.official?'higher':'lower'} than your official index: some rounds may be missing on one side.`);
  document.getElementById('pfSum').innerHTML=out.join(' ')}

/* ---------- private storage ---------- */
async function load(){try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  DB.db=db;DB.uid=uid;const before=JSON.stringify(P);
  const d=await db.collection(`data/users/${uid}`).doc('profile').get();
  if(d.exists){const r=d.data();if(!P.updated||(r.updated||0)>=P.updated)P=merge(DEF,r)}
  else if(P.updated)try{await db.collection(`data/users/${uid}`).doc('profile').set(clone(P))}catch(e){}
  try{const g=await db.collection(`data/users/${uid}`).doc('goal').get();const x=g.exists?g.data():null;if(x&&x.target!=null&&P.goal.target==null)P.goal.target=x.target;if(x?.by&&!P.goal.by)P.goal.by=x.by}catch(e){}
  try{localStorage.setItem(LSK,JSON.stringify(P))}catch(e){}
  if(JSON.stringify(P)!==before)changed(true);else paint()}catch(e){console.warn('profile db unavailable',e)}}
const boot=()=>{mount();load()};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
addEventListener('cc:plan',()=>{const p=window.__ccPlan;if(p&&p.ixEst===undefined){p.ixEst=p.ix;p.ix=pick(p.ix).v;p.ixSrc=pick(p.ix).src}paint()});
document.addEventListener('click',e=>{if(e.target.closest('nav [data-tab=data]'))setTimeout(paint,0)});
/* the goal card on My game (round-review #glT) edits the same target: round-review saves cc_goal and .../goal, we keep the profile in step */
document.addEventListener('change',async e=>{if(e.target.id!=='glT')return;const v=num(e.target.value);if(v==null||v<0)return;
  P.goal.target=v;P.updated=Date.now();try{localStorage.setItem(LSK,JSON.stringify(P))}catch(x){}
  if(DB.db)try{await DB.db.collection(`data/users/${DB.uid}`).doc('profile').set(clone(P))}catch(x){}
  dispatchEvent(new CustomEvent('cc:profile',{detail:api.get()}));paint()});
})();
