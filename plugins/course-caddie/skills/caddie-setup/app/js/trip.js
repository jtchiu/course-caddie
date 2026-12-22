/* Trip view (roadmap 2 item 8; Justin picked layout B "trip mode" on Dec 11, with all four extras).
   A trip groups several rounds: it is linked from Away Together (connector, via the page's mcp capability: list_trips,
   get_trip, update_activity) or made by hand, or made from past 18Birdies rounds. One full-screen view (#tv, above the
   welcome screen) changes with the trip's stage:
     before  - timeline, trip target (sum of each round's target), one plan for what the courses share, long days;
     between - the last trip round's result and what it cost, the next sim/range booking with drills, the next round;
     after   - one recap: scores vs targets, strokes gained by area across the trip, what followed you to every course,
               the costliest shots, group scores, copy-for-the-group, write scores back to Away Together.
   Storage: db data/users/<id>/lists/trips/<id> + LS cc_trips (phone copy). Targets seen by __ccRound.sheet() are kept in
   LS cc_tripTgt[courseId|tee]. Results come from lists/liverounds (round-plan.js), 18Birdies (LS cc_b18), else typed in.
   Trip mode: on launch, an active trip opens this view over the welcome screen (Justin chose full trip mode right away on Dec 11; switch in the view).
   API: window.__ccTrip = {current(), next(), list(), open(id?), close(), onChange(fn)}; event 'cc:trip'. */
(()=>{
const AT='Away Together',TAKEOVER_FROM='2026-12-11';
const Q=s=>document.querySelector(s),C=()=>window.__cc||{},S=()=>C().S;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const iso=d=>{const x=d||new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const addD=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
const dayN=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const wd=s=>{try{return new Date(s+'T12:00').toLocaleDateString(undefined,{weekday:'short'})}catch(e){return s}};
const md=s=>{try{return new Date(s+'T12:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})}catch(e){return s}};
const sgn=(x,d=1)=>{const v=+(+x).toFixed(d);return v>0?'+'+v.toFixed(d):v<0?'−'+(-v).toFixed(d):(0).toFixed(d)};
const over=d=>d===0?'even':d>0?'+'+d:'−'+(-d);
const clone=o=>JSON.parse(JSON.stringify(o));
const uid=()=>Math.random().toString(36).slice(2,10);
const short=n=>String(n||'').replace(/^.*?:\s*/,'').replace(/\s*\(.*\)$/,'').replace(/\s+Golf (Course|Club)$/i,'');

/* ---------- store ---------- */
let TRIPS=LSg('trips',[]),LIVE=[],subs=[],loaded=false,openId=null;
const col=()=>S()?.db&&S().uid?S().db.collection(`data/users/${S().uid}/lists/trips`):null;
async function load(){const c=col();if(!c)return;try{const q=await c.get(),m=new Map(TRIPS.map(t=>[t.id,t]));
    for(const d of q.docs){const t=d.data();if(!t?.id)continue;const o=m.get(t.id);if(!o||(t.ts||0)>=(o.ts||0))m.set(t.id,t)}
    TRIPS=[...m.values()].filter(t=>!t.deleted);LSs('trips',TRIPS)}catch(e){console.warn('trips load',e)}
  try{const q=await S().db.collection(`data/users/${S().uid}/lists/liverounds`).get();LIVE=q.docs.map(d=>d.data()).filter(Boolean)}catch(e){console.warn('trip rounds',e)}
  loaded=true;fire()}
async function save(t){t.ts=Date.now();const i=TRIPS.findIndex(x=>x.id===t.id);if(i<0)TRIPS.push(t);else TRIPS[i]=t;LSs('trips',TRIPS.filter(x=>!x.deleted));fire();
  const c=col();if(c)try{await c.doc(t.id).set(clone(t))}catch(e){console.warn('trip save',e)}}
async function remove(t){if(t.atId){const k=LSg('tripSkip',[]);if(!k.includes(t.atId)){k.push(t.atId);LSs('tripSkip',k)}}TRIPS=TRIPS.filter(x=>x.id!==t.id);LSs('trips',TRIPS);fire();const c=col();if(c)try{await c.doc(t.id).delete()}catch(e){}}
function fire(){for(const f of subs)try{f()}catch(e){}dispatchEvent(new CustomEvent('cc:trip'));if(!el.hidden)paint()}

/* targets: remember every plan the caddie works out, per course and tee */
const TG=()=>LSg('tripTgt',{});
function hookSheet(){const R=window.__ccRound;if(!R?.sheet||R.sheet.__trip)return;const orig=R.sheet;
  const w=function(o){const P=orig.apply(this,arguments);try{if(P&&!P.nine&&P.target){const m=TG();m[P.course+'|'+P.tee]={t:P.target,par:P.par,at:Date.now()};LSs('tripTgt',m)}}catch(e){}return P};w.__trip=1;R.sheet=w}
const teeMem=()=>LSg('wsTee',{});
function teeFor(r){const c=course(r.courseId),ok=n=>n&&c?.teeSets?.some(x=>x.name===n);if(ok(r.tee))return r.tee;const m=teeMem()[r.courseId];if(ok(m))return m;
  if(S()?.course?.id===r.courseId&&ok(S().tee))return S().tee;const ts=c?.teeSets||[];return ts[Math.min(1,ts.length-1)]?.name||''}/* same default as the app: the second tee set */
function course(id){return(S()?.courses||[]).find(c=>c.id===id)}
/* work out a missing round target off-screen: point the app at that course and tee for one synchronous sheet() call, then put everything back */
let tgBusy=false;const tgTried=new Set();
function fillTargets(t){if(tgBusy||!t)return;const s=S(),R=window.__ccRound,GP=C().GP;if(!R?.sheet||!GP||!s?.clubs?.length)return;
  const r=(t.rounds||[]).find(x=>course(x.courseId)&&!target(x)&&!tgTried.has(x.courseId+'|'+teeFor(x)));if(!r)return;tgTried.add(r.courseId+'|'+teeFor(r));tgBusy=true;
  setTimeout(()=>{const oc=s.course,ot=s.tee,oCache=GP.cache,keep={hole:s.hole,ball:s.ball,pin:s.pin,sel:s.sel};
    try{const c=course(r.courseId),tee=teeFor(r);if(c.teeSets.some(x=>x.name===tee)){s.course=c;s.tee=tee;R.sheet()}}catch(e){console.warn('trip target',e)}
    finally{s.course=oc;s.tee=ot;GP.cache=oCache;Object.assign(s,keep);s.cache=null;tgBusy=false}
    paint();fillTargets(t)},60)}
function target(r){const lv=resultOf(r);if(lv?.target)return lv.target;const m=TG()[r.courseId+'|'+teeFor(r)];return m?.t||null}

/* ---------- course matching (Away Together titles and places, 18Birdies names) ---------- */
const STOP=new Set(['golf','club','course','the','gc','cc','country','links','state','park','at','of','and','farms','resort','g','c','fl','confirmed','tee','time']);
const toks=x=>String(x||'').toLowerCase().replace(/\(.*?\)/g,' ').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w&&!STOP.has(w));
function matchCourse(key){const kt=new Set(toks(key));let best=null,bs=0;
  for(const c of S()?.courses||[]){if(c.demo)continue;const ct=toks(c.name);if(!ct.length||!ct.every(w=>kt.has(w)))continue;if(ct.length>bs){bs=ct.length;best=c}}return best}
const PRACTICE=/\b(sim|simulator|golfology|range|top ?golf|driving|practice|lesson|trackman|x-golf|five iron|drive shack)\b/i;

/* ---------- Away Together ---------- */
let MCP=null;const mcp=async()=>MCP||(MCP=await(window.claude?.use?.('mcp')??Promise.resolve(null)).catch(()=>null));
function atErr(e){const c=e?.code||'';return({needs_reauth:`Reconnect ${AT} in claude.ai Settings, Connectors.`,server_not_connected:`Add the ${AT} connector in claude.ai Settings, Connectors.`,
  selection_required:`Choose which ${AT} connector to use when claude.ai asks.`,not_in_manifest:`${AT} isn't allowed for this page. Allow it when claude.ai asks.`,approval_required:`This needs your OK. Tap again and allow ${AT}.`,
  blocked_by_policy:`${AT} isn't available here.`,server_unavailable:`${AT} didn't answer. Try again in a minute.`,not_granted:'Connectors only work when the app is open in Claude.',capability_disabled:'Connectors only work when the app is open in Claude.',
  held_export:e?.message||'Connectors are off for this page.'})[c]||(c==='tool_error'?`${AT} said: ${String(e?.message||'').slice(0,160)}`:`Couldn't reach ${AT}${c?` (${c})`:''}.`)}
async function atCall(tool,input){const m=await mcp();if(!m)throw{code:'not_granted'};const r=await m.callTool(AT,tool,input||{},{cache:false});return r?.payload??r}
async function atTrips(){const out=[];let cur=null;for(let i=0;i<5;i++){const p=await atCall('list_trips',cur?{cursor:cur}:{});out.push(...(p?.trips||[]));cur=p?.nextCursor;if(!cur)break}return out}
async function atTrip(id){let p=null,acts=[],cur=null;for(let i=0;i<8;i++){const r=await atCall('get_trip',cur?{tripId:id,cursor:cur}:{tripId:id});if(!p)p=r;acts.push(...(r?.activities||[]));cur=r?.nextCursor;if(!cur)break}return{...p,activities:acts}}
function tzDate(isoS,tz){const d=new Date(isoS);try{return new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}catch(e){return iso(d)}}
function tzTime(isoS,tz){const d=new Date(isoS);try{return d.toLocaleTimeString(undefined,{timeZone:tz,hour:'numeric',minute:'2-digit'})}catch(e){return d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}}
function fromAT(p,old){const T=p.trip||{},tz=T.timezone,rounds=[],practice=[],skipped=[];
  for(const a of (p.activities||[]).slice().sort((x,y)=>String(x.start).localeCompare(String(y.start)))){
    const title=String(a.title||''),key=title+' '+(a.location||'');if(a.kind==='transport'||a.kind==='food')continue;
    const date=tzDate(a.start,tz),time=tzTime(a.start,tz),cancelled=/^\s*cancel+ed\b/i.test(title);
    if(PRACTICE.test(key)&&!cancelled){practice.push({key:a.activityId,date,time,title,place:a.location||''});continue}
    const c=matchCourse(key);if(!c){if(/golf|links|course|\bcc\b|par 3/i.test(key)&&!cancelled)skipped.push({title,date});continue}
    if(cancelled)continue;
    const o=old?.rounds?.find(r=>r.key===a.activityId);
    rounds.push({key:a.activityId,courseId:c.id,date,time,start:a.start,title,rev:a.revision,tee:o?.tee||'',score:o?.score??null,posted:o?.posted||null})}
  /* tell what moved since the last read */
  const changes=[];if(old?.rounds)for(const r of rounds){const o=old.rounds.find(x=>x.key===r.key);const nm=short(course(r.courseId)?.name);
    if(!o)changes.push(`Added: ${nm} ${wd(r.date)} ${r.time}`);else if(o.start!==r.start)changes.push(`${nm} moved to ${wd(r.date)} ${r.time}`)}
  if(old?.rounds)for(const o of old.rounds)if(!rounds.some(r=>r.key===o.key))changes.push(`Off the trip: ${short(course(o.courseId)?.name)} ${wd(o.date)}`);
  return{...(old||{}),id:old?.id||'at-'+T.tripId,src:'at',atId:T.tripId,name:T.name||'Trip',start:T.startDate,end:T.endDate,tz,
    members:(T.members||[]).map(m=>m.name).filter(Boolean),rounds,practice,skipped,synced:Date.now(),changes:changes.length?changes:(old?.changes||[]),group:old?.group||{}}}
let syncing=null,syncMsg='';
async function sync(t,quiet){if(t.src!=='at'||syncing)return;syncing=t.id;syncMsg='';if(!quiet)paint();
  try{const p=await atTrip(t.atId);await save(fromAT(p,t))}catch(e){syncMsg=atErr(e);console.warn('away together',e)}syncing=null;paint()}

/* ---------- results ---------- */
function b18(){return LSg('b18',[])}
function resultOf(r){
  const L=LIVE.filter(x=>x&&x.course===r.courseId&&x.date===r.date).sort((a,b)=>(b.ts||0)-(a.ts||0))[0]||(window.__ccRound?.live?.course===r.courseId&&window.__ccRound.live.date===r.date?window.__ccRound.live:null);
  if(L){const done=(L.holes||[]).filter(h=>L.scores?.[h.n]!=null),sc=done.reduce((a,h)=>a+L.scores[h.n],0),tg=done.reduce((a,h)=>a+(h.t||h.par),0),par=(L.holes||[]).reduce((a,h)=>a+h.par,0);
    if(done.length)return{score:sc,thru:done.length,holes:(L.holes||[]).length,target:L.target,par,live:!L.done&&done.length<(L.holes||[]).length,vs:sc-tg,src:'app'}}
  const b=b18().find(x=>x.date===r.date&&matchCourse(x.course)?.id===r.courseId&&x.strokes>0);
  if(b)return{score:b.strokes,thru:b.n,holes:b.holes?.length||b.n,par:b.strokes-b.toPar,src:'18birdies'};
  const m=tripShots({rounds:[r]}).filter(x=>x.strokes>0).sort((a,b)=>b.nh-a.nh)[0];if(m)return{score:m.strokes,thru:m.nh,holes:m.nh,par:m.par,src:m.src};
  if(r.score>0)return{score:+r.score,src:'typed'};return null}
function stage(t){const today=iso(),rs=t.rounds||[];if(!rs.length)return'before';
  const res=rs.map(r=>({r,x:resultOf(r)})),done=res.filter(o=>o.x&&!o.x.live);
  if(today>t.end||done.length===rs.length)return'after';
  if(done.length||today>=rs[0].date)return'between';return'before'}
function nextRound(t){const today=iso();return(t.rounds||[]).find(r=>{const x=resultOf(r);return(!x||x.live)&&r.date>=today})||null}
function current(){const today=iso(),T=TRIPS.filter(t=>!t.deleted&&t.start&&t.end);
  return T.find(t=>today>=t.start&&today<=t.end)||T.find(t=>today>=addD(t.start,-3)&&today<=addD(t.end,2))||T.filter(t=>t.start>today&&dayN(today,t.start)<=45).sort((a,b)=>a.start.localeCompare(b.start))[0]
    ||T.filter(t=>t.end<today&&dayN(t.end,today)<=7).sort((a,b)=>b.end.localeCompare(a.end))[0]||null}

/* measured shot-by-shot rounds inside the trip (recap-progress.js), for strokes gained and costly shots */
function tripShots(t){const RP=window.__ccRecapProgress;if(!RP?.measured)return[];let M=[];try{M=RP.measured()}catch(e){return[]}
  return M.filter(m=>(t.rounds||[]).some(r=>r.date===m.date&&(m.course===r.courseId||matchCourse(m.name)?.id===r.courseId)))}
const AREA={tee:'Off the tee',app:'Approach',arg:'Short game',putt:'Putting'};
function sgBy(t){const ms=tripShots(t),tot={tee:0,app:0,arg:0,putt:0},per=[];
  for(const m of ms){const c={tee:0,app:0,arg:0,putt:0};for(const x of m.items)c[x.cat]=(c[x.cat]||0)+x.sg;for(const k in tot)tot[k]+=c[k];per.push({m,c})}
  return{ms,tot,per}}
function costly(t,n){const ms=tripShots(t),all=[];for(const m of ms)for(const x of m.items)if(x.sg<-0.2)all.push({...x,date:m.date,cname:short((course(m.course)||matchCourse(m.name))?.name||m.name)});
  all.sort((a,b)=>a.sg-b.sg);const RP=window.__ccRecapProgress;return all.slice(0,n).map(x=>{let e=null;try{e=RP.explain(x)}catch(_){}return{...x,e}})}

/* ---------- the plan for what the trip's courses share ---------- */
function sharedPlan(t,noSg){const out=[],P=noSg?null:window.__ccPlan,rs=t.rounds||[];
  const cs=[...new Set(rs.map(r=>r.courseId))].map(course).filter(Boolean);
  const p3=cs.map(c=>[short(c.name),c.holes.filter(h=>h.par===3).length]).filter(x=>x[1]),n3=p3.reduce((a,x)=>a+x[1],0),holes=cs.reduce((a,c)=>a+c.holes.length,0);
  if(n3)out.push(`${n3} par 3s in ${holes} holes (${p3.map(x=>x[1]+' at '+x[0]).join(', ')}). Pick the club for the middle of the green and take the fat side.`);
  if(P?.sg){const w=Object.entries(P.sg).filter(([k,v])=>AREA[k]&&typeof v==='number').sort((a,b)=>a[1]-b[1])[0];
    if(w&&w[1]<-0.5)out.push(`${AREA[w[0]]} is your biggest loss (${sgn(w[1])} a round against your benchmark). ${({putt:'Lag first putts to 3 feet.',tee:'Take the club that finds the short grass.',app:'Aim at the middle of greens.',arg:'Get it on the green first, then worry about close.'})[w[0]]}`)}
  const fw=P?.A?.fw;if(fw&&(fw.L||fw.R)){const L=+fw.L||0,R=+fw.R||0;if(Math.abs(L-R)>=Math.max(2,(L+R)*0.15)){const side=R>L?'right':'left',pc=Math.round(Math.max(L,R)/((L+R)||1)*100);
    out.push(`Tee shots: ${pc}% of your missed fairways go ${side}. Start them at the ${side==='right'?'left':'right'} half.`)}}
  const days={};for(const r of rs)(days[r.date]=days[r.date]||[]).push(r);
  for(const[d,L]of Object.entries(days))if(L.length>1){const h=L.reduce((a,r)=>a+(course(r.courseId)?.holes.length||18),0),a=L[0],b=L[1];
    let gap='';if(a.start&&b.start){const ca=course(a.courseId),play=ca?ca.holes.reduce((x,h)=>x+(h.par===3?10:14),0):250,m=Math.round(((new Date(b.start)-new Date(a.start))/6e4-play)/10)*10;
      if(m>=20)gap=` About ${m>=60?Math.floor(m/60)+' hour'+(m>=120?'s':'')+(m%60?' '+m%60+' minutes':''):m+' minutes'} between rounds: eat, then 10 lag putts.`;else if(a.start)gap=' Little time between rounds: go straight to the first tee.'}
    out.push(`${wd(d)} is ${h} holes. Putting warm-up before ${short(course(a.courseId)?.name)} only.${gap}`)}
  return out}

/* ---------- getting ready: facts about the trip's courses and what to practise before it ---------- */
const clubLbl=c=>{c=String(c||'');let m;if(/^dr/i.test(c))return'driver';if(m=c.match(/^(\d+)\s*(Iron|Wood|Hybrid)$/i))return m[1]+' '+m[2].toLowerCase();if(m=c.match(/^(\d{2})\s*(Wedge)?$/i))return m[1]+'°';if(m=c.match(/^(Pitching|Gap|Sand|Lob)\s*Wedge$/i))return m[1][0]+'W';return c};
function clubFor(y){const cs=(S()?.clubs||[]).filter(k=>k.carry>0&&!/putter/i.test(k.id));if(!cs.length)return null;let b=cs[0],d=1e9;for(const k of cs){const x=Math.abs(k.carry-y);if(x<d){d=x;b=k}}return clubLbl(b.id)}
function facts(t){const out=[],tl=C().teeLen;for(const id of [...new Set((t.rounds||[]).map(r=>r.courseId))]){const c=course(id);if(!c)continue;const r=t.rounds.find(x=>x.courseId===id),tee=teeFor(r);
    const len=h=>{try{return tl?tl(h,tee):(h.yds?.[tee]||0)}catch(e){return 0}},p3=c.holes.filter(h=>h.par===3).map(len).filter(y=>y>0),tot=c.holes.reduce((a,h)=>a+len(h),0);
    const tm=(window.__ccCourseRounds?.rounds?.()||[]).filter(R=>C().findCourse?.(R.course)?.id===id).map(R=>R.date),bb=b18().filter(x=>matchCourse(x.course)?.id===id&&x.strokes>0);
    out.push({c,tee,par:c.holes.reduce((a,h)=>a+h.par,0),tot:Math.round(tot),n:c.holes.length,p3,tm,bb,tg:target(r)})}return out}
function prepItems(t,F){const it=[],P=window.__ccPlan,days=dayN(iso(),t.start);
  const p3=F.flatMap(f=>f.p3).sort((x,y)=>x-y);if(p3.length>=4){const lo=Math.round(p3[Math.floor(p3.length*.1)]/5)*5,hi=Math.round(p3[Math.ceil(p3.length*.9)-1]/5)*5,a=clubFor(lo),b=clubFor(hi);
    it.push({k:'ladder',t:`Par-3 distances, ${lo} to ${hi} yds`,w:`Most of the trip's ${p3.length} par 3s fall in that range${a&&b&&a!==b?`: your ${a} to ${b}`:''}. Hit 5 balls to each 10-yard step and note the carry.`})}
  if(P?.sg){const L=Object.entries(P.sg).filter(([k,v])=>AREA[k]&&typeof v==='number').sort((x,y)=>x[1]-y[1]);
    L.slice(0,2).forEach(([k,v],i)=>{if(v<-0.5)it.push({k,t:({putt:'Lag ladder and 3 to 6 ft circle',tee:'Fairway gate with driver',app:'Pin-high ladder, 110 to 160 yds',arg:'Up and down from 20 yds'})[k],w:`${AREA[k]} ${i?'is your next biggest loss':'costs you the most'} (${sgn(v)} a round). ${k==='putt'?'Ten minutes on a carpet most days is enough.':'Two short sessions a week.'}`})})}
  const long=F.filter(f=>f.n===18&&f.tot>6600);if(long.length&&!it.some(x=>x.k==='tee'))it.push({k:'tee',t:'Tee shots that find the short grass',w:`${long.map(f=>short(f.c.name)).join(' and ')} play over 6,600 yds from your tees: a fairway is worth more than 10 extra yards.`});
  const sim=F.filter(f=>!f.tm.length&&f.n>=9);if(sim.length)it.push({k:'sim',t:`Play ${short(sim[0].c.name)} on a TrackMan sim if it's there`,w:`You haven't played it on TrackMan yet. A sim round lets the caddie set your target from how you really score there.`});
  if(days>7)it.push({k:'wk',t:'Last week before the trip',w:'Keep it short: wedges and putting, no swing changes. The caddie learns from whatever you import.'});
  return it}
function prepHtml(t){const days=dayN(iso(),t.start);if(days<1)return'';const F=facts(t),it=prepItems(t,F);
  let h=`<div class="tvC hi"><div class="tvH">Getting ready · ${days===1?'tomorrow':days+' days to go'}</div>${it.length?`<ul class="tvL">${it.map(x=>`<li><b>${esc(x.t)}.</b> ${esc(x.w)}</li>`).join('')}</ul>`:'<p class="tvSub">Load your TrackMan shots and 18Birdies rounds for practice ideas.</p>'}<div class="btns"><button class="tb" data-a="practice" type="button">Practice plan</button></div></div>`;
  if(F.length)h+=`<div class="tvC"><div class="tvH">The courses</div>${F.map(f=>`<div class="row"><span><b style="font-weight:500">${esc(short(f.c.name))}</b> <span class="tvK">${esc(f.tee)} · par ${f.par}${f.tot?` · ${f.tot.toLocaleString()} yds`:''}${f.p3.length?` · ${f.p3.length} par 3s, ${Math.min(...f.p3)} to ${Math.max(...f.p3)} yds`:''}</span><span class="tvK" style="display:block">${esc(f.tm.length||f.bb.length?[f.tm.length?`TrackMan rounds here: ${f.tm.length}`:'',f.bb.length?`18Birdies: ${f.bb.map(x=>x.strokes).join(', ')}`:''].filter(Boolean).join(' · '):'First time here')}</span></span><span>${f.tg?`<span class="tvK">target</span> ${f.tg}`:''}</span></div>`).join('')}</div>`;
  return h}

/* ---------- styles + shell ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
#tv{position:fixed;inset:0;z-index:61;background:var(--bg);color:var(--ink);overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
#tv[hidden]{display:none}
#tv .tvIn{max-width:520px;margin:0 auto;padding:max(18px,env(safe-area-inset-top,0px)) 20px max(30px,calc(16px + env(safe-area-inset-bottom,0px)));display:flex;flex-direction:column;gap:12px;min-height:100%}
#tv .tvTop{display:flex;justify-content:space-between;align-items:center;gap:10px}
#tv .tvTop h2{font-size:26px;font-weight:400;margin:0;letter-spacing:-.01em;line-height:1.15}
#tv .tvK{font-size:13px;color:var(--mute)}
#tv .tvC{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:14px 16px}
#tv .tvC.hi{border-color:var(--acc)}
#tv .tvH{font-size:13px;color:var(--mute);margin:0 0 6px}
#tv .tvBig{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
#tv .tvBig b{font-size:48px;font-weight:300;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
#tv .tvBig span{font-size:15px}
#tv .tvSub{font-size:14px;color:var(--mute);margin:4px 0 0}
#tv .tl{display:grid;grid-template-columns:46px minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}
#tv .tl:first-child{border-top:0;padding-top:2px}
#tv .tl .d{font-size:12px;color:var(--mute);line-height:1.15}#tv .tl .d b{display:block;font-size:20px;font-weight:400;color:var(--ink)}
#tv .tl .n{font-size:16px;font-weight:500}#tv .tl .m{font-size:13px;color:var(--mute)}
#tv .tl .r{text-align:right;font-variant-numeric:tabular-nums}
#tv .pill{display:inline-block;font-size:12px;padding:1px 8px;border-radius:99px;background:var(--soft);color:var(--ink);margin-left:6px;vertical-align:2px;font-weight:500}
#tv .pill.a{background:var(--acc);color:var(--accInk)}
#tv ul.tvL{margin:0;padding:0 0 0 18px;display:grid;gap:6px;font-size:15px}
#tv .row{display:flex;flex-wrap:nowrap;align-items:baseline;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid var(--line);font-size:15px}
#tv .row:first-child{border-top:0}#tv .row>:last-child{flex:none;text-align:right}
#tv .neg{color:var(--bad)}
#tv .sg{display:grid;grid-template-columns:92px minmax(0,1fr) 46px;gap:10px;align-items:center;font-size:14px;padding:4px 0}
#tv .sg .t{height:8px;border-radius:4px;background:var(--soft);position:relative}
#tv .sg .t i{position:absolute;top:0;bottom:0;border-radius:4px}
#tv .sg .t i.n{right:50%;background:var(--bad)}#tv .sg .t i.p{left:50%;background:var(--acc)}
#tv .sg .v{text-align:right;font-variant-numeric:tabular-nums}
#tv .btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
#tv .tb{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-size:15px;cursor:pointer}
#tv .tb.p{background:var(--acc);border-color:var(--acc);color:var(--accInk);font-weight:600}
#tv .tb:disabled{opacity:.55;cursor:default}
#tv .lnk{border:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:0;min-height:32px}
#tv button:focus-visible,#tv input:focus-visible,#tv select:focus-visible{outline:3px solid var(--flag);outline-offset:2px}
#tv .grp{display:grid;grid-template-columns:minmax(0,1fr) repeat(var(--n),64px);gap:6px;align-items:center;font-size:14px}
#tv .grp input{width:100%;min-height:40px;font:inherit;font-size:16px;text-align:center;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);padding:0 4px}
#tv .grp .h{font-size:12px;color:var(--mute);text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tv .grp .tot{text-align:center;font-weight:600}
#tv .fm{display:grid;gap:8px}#tv .fm label{display:grid;gap:4px;font-size:14px;color:var(--mute)}
#tv .fm input,#tv .fm select{min-height:44px;font:inherit;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);padding:0 10px}
#tv .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#tv .note{font-size:14px;color:var(--mute)}
#tv .go{margin-top:auto;position:sticky;bottom:0;padding-top:10px;padding-bottom:max(12px,env(safe-area-inset-bottom,0px));background:linear-gradient(transparent,var(--bg) 14px);display:grid;gap:4px}
#tv .go .tb.p{min-height:56px;border-radius:16px;font-size:17px}
#tvRail{display:flex}
#ws .wsTop:has(#wsTv:not([hidden])){justify-content:flex-start;align-items:center}#ws .wsTop .pmSeg{margin-left:auto}#wsTv{margin-left:0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:900px){#tvRail{display:none}}
@media(min-width:901px){#tv .tvIn{padding-top:40px}}
</style>`);
document.body.insertAdjacentHTML('beforeend',`<div id="tv" role="dialog" aria-modal="true" aria-label="Trip" hidden><div class="tvIn" id="tvIn"></div></div>`);
const el=Q('#tv'),box=Q('#tvIn');let view='trip';/* trip | pick | manual */let flash='';

/* ---------- painting ---------- */
function paint(){if(el.hidden)return;try{box.innerHTML=view==='pick'?pickHtml():view==='manual'?manualHtml():tripHtml()}catch(e){console.warn('trip view',e);box.innerHTML=`<div class="tvTop"><h2>Trip</h2><button class="tb" data-a="close" type="button">Close</button></div><p class="note">Something went wrong drawing the trip.</p>`}}
const top=(h,sub)=>`<div class="tvTop"><div><h2>${esc(h)}</h2>${sub?`<div class="tvK">${sub}</div>`:''}</div><button class="tb" data-a="close" type="button">Close</button></div>`;
function tripOf(){return TRIPS.find(t=>t.id===openId)||current()}
function rowHtml(t,r,nx){const c=course(r.courseId),x=resultOf(r),tg=target(r),tee=teeFor(r);
  const right=x?`<b>${x.score}</b>${x.live?`<div class="m">thru ${x.thru}</div>`:tg?`<div class="m">${over(x.score-tg)} vs ${tg}</div>`:''}`:tg?`<span class="m">target</span> <b>${tg}</b>`:`<button class="lnk" data-a="plan" data-k="${esc(r.key)}" type="button">Plan</button>`;
  return`<div class="tl"><div class="d"><b>${esc(r.date.slice(8).replace(/^0/,''))}</b>${esc(wd(r.date))}</div><div><div class="n">${esc(short(c?.name||r.title))}${nx===r?'<span class="pill a">Next</span>':x&&!x.live?'<span class="pill">Done</span>':''}</div><div class="m">${esc([r.time,tee,c?`par ${c.holes.reduce((a,h)=>a+h.par,0)}`:''].filter(Boolean).join(' · '))}</div></div><div class="r">${right}</div></div>`}
function pracRow(p){return`<div class="tl"><div class="d"><b>${esc(p.date.slice(8).replace(/^0/,''))}</b>${esc(wd(p.date))}</div><div><div>${esc(p.title.replace(/\s*·.*$/,''))}</div><div class="m">${esc(p.time||'')} · practice</div></div><div></div></div>`}
function timeline(t,nx){const items=[...(t.rounds||[]).map(r=>({d:r.date+(r.start||r.time||''),h:rowHtml(t,r,nx)})),...(t.practice||[]).map(p=>({d:p.date+(p.time||''),h:pracRow(p)}))];
  items.sort((a,b)=>a.d.localeCompare(b.d));return`<div class="tvC">${items.map(i=>i.h).join('')||'<p class="note">No rounds on this trip yet.</p>'}</div>`}
function totals(t){let sc=0,tg=0,n=0,all=0,tgAll=0,missing=0;for(const r of t.rounds||[]){const x=resultOf(r),g=target(r);if(g)tgAll+=g;else missing++;if(x&&!x.live){sc+=x.score;if(g)tg+=g;n++}}return{sc,tg,n,tgAll,missing,holes:(t.rounds||[]).reduce((a,r)=>a+(course(r.courseId)?.holes.length||18),0)}}
function drillsFor(t,afterDate){const R=window.__ccRecap;if(!R?.items?.length)return null;return R}
function pracCard(t,p){const R=drillsFor(t);const DR={gate:'Fairway gate',ladder:'Pin-high ladder',wedge:'Wedge distances',updn:'Up and down',lag:'Lag ladder',circ:'Circle drill, 3 to 6 ft',bogey:'Bogey rule',po18:'Putt-out 18'};
  const sim=/sim|golfology|trackman|x-golf/i.test(p.title+' '+p.place),items=(R?.items||[]).filter(i=>!(sim&&/lag|circ|po18|updn/.test(i.drill)));
  return`<div class="tvC hi"><div class="tvH">${esc(p.title.replace(/\s*·.*$/,''))}, ${esc(wd(p.date))} ${esc(p.time||'')}</div>${items.length?`<ul class="tvL">${items.slice(0,3).map((i,k)=>`<li><b>${esc(DR[i.drill]||i.drill)}</b>, ${k===0?'15':'10'} min. ${esc(i.why||'')}</li>`).join('')}</ul><p class="tvSub">From your last logged round (${esc(R.label||'')})${sim?'. Putting drills left out: no green at a sim.':''}</p>`:`<p class="tvSub" style="color:var(--ink)">Log your next round (or import its TrackMan file) and this fills with drills for the shots it cost you.</p>`}
  <div class="btns"><button class="tb" data-a="practice" type="button">Practice plan</button></div></div>`}
function recapHtml(t){const T=totals(t),G=sgBy(t),cs=costly(t,3),done=(t.rounds||[]).map(r=>({r,x:resultOf(r)})).filter(o=>o.x&&!o.x.live);
  let h=`<div class="tvC"><div class="tvH">Trip recap</div><div class="tvBig"><b>${T.sc}</b><span>${T.tg&&done.every(o=>target(o.r))?`target ${T.tg}, ${over(T.sc-T.tg)}`:`${done.length} round${done.length===1?'':'s'}`}</span></div>
    ${done.map(o=>`<div class="row"><span>${esc(short(course(o.r.courseId)?.name))} <span class="tvK">${esc(wd(o.r.date))}</span></span><span>${o.x.score}${target(o.r)?` <span class="tvK">/ ${target(o.r)}</span>`:''}${o.x.src==='typed'?' <span class="tvK">typed</span>':''}</span></div>`).join('')}</div>`;
  if(G.ms.length){const mx=Math.max(1,...Object.values(G.tot).map(Math.abs));
    h+=`<div class="tvC"><div class="tvH">Strokes gained, whole trip (${G.ms.length} round${G.ms.length===1?'':'s'} logged shot by shot, vs the average amateur)</div>${Object.entries(AREA).map(([k,l])=>{const v=G.tot[k],w=Math.min(50,Math.abs(v)/mx*50);
      return`<div class="sg"><span>${l}</span><span class="t"><i class="${v<0?'n':'p'}" style="width:${w.toFixed(1)}%"></i></span><span class="v${v<-0.05?' neg':''}">${sgn(v)}</span></div>`}).join('')}`;
    if(G.per.length>1){const fol=Object.keys(AREA).filter(k=>G.per.every(p=>p.c[k]<-0.3));if(fol.length)h+=`<p class="tvSub" style="color:var(--ink)">Followed you to every course: ${fol.map(k=>AREA[k].toLowerCase()).join(' and ')}. ${fol.length>1?'Both go':'It goes'} to the top of next week's practice.</p>`}
    h+=`</div>`}
  if(cs.length)h+=`<div class="tvC"><div class="tvH">Costliest shots of the trip</div>${cs.map(x=>`<div class="row"><span>${esc(x.cname)} ${x.hole}: ${esc(x.e?.what||x.club||'')}${x.e?.why?`<span class="tvK" style="display:block">${esc(x.e.why)}</span>`:''}</span><span class="neg">${sgn(x.sg)}</span></div>`).join('')}</div>`;
  else if(done.length)h+=`<p class="note">Strokes gained and costly shots need rounds logged shot by shot in the app or imported from TrackMan. Scores alone still add up above.</p>`;
  return h}
function groupHtml(t){const mem=(t.members||[]).filter(Boolean),me=myName(t),others=mem.filter(m=>m!==me);if(!others.length&&!t.addPeople)return t.rounds?.length?`<div class="tvC"><div class="tvH">Group scores</div><p class="tvSub">Add the people you're playing with to keep a trip leaderboard.</p><div class="btns"><button class="tb" data-a="people" type="button">Add people</button></div></div>`:'';
  const ppl=[me,...others],rs=(t.rounds||[]),G=t.group||{};
  const val=(r,p)=>p===me?(resultOf(r)?.live?'':resultOf(r)?.score??''):(G[r.key]?.[p]??'');
  const tot=p=>{let s=0,n=0;for(const r of rs){const v=+val(r,p);if(v>0){s+=v;n++}}return n?s:''};
  const board=ppl.map(p=>({p,t:tot(p),n:rs.filter(r=>+val(r,p)>0).length})).filter(x=>x.t!=='').sort((a,b)=>b.n-a.n||a.t-b.t);
  return`<div class="tvC"><div class="tvH">Group scores</div><div class="grp" style="--n:${ppl.length}"><span></span>${ppl.map(p=>`<span class="h">${esc(p===me?'You':p)}</span>`).join('')}
    ${rs.map(r=>`<span>${esc(short(course(r.courseId)?.name))} <span class="tvK">${esc(wd(r.date))}</span></span>${ppl.map(p=>p===me?`<span class="tot">${esc(val(r,p))}</span>`:`<input inputmode="numeric" aria-label="${esc(p)} at ${esc(short(course(r.courseId)?.name))}" data-g="${esc(r.key)}" data-p="${esc(p)}" value="${esc(val(r,p))}">`).join('')}`).join('')}
    <span><b>Total</b></span>${ppl.map(p=>`<span class="tot">${tot(p)}</span>`).join('')}</div>
    ${board.length>1&&board.every(b=>b.n===rs.length)?`<p class="tvSub" style="color:var(--ink)">Low for the trip: <b>${esc(board[0].p===me?'you':board[0].p)}</b>, ${board[0].t}.</p>`:''}
    <div class="btns"><button class="tb" data-a="people" type="button">People</button><button class="tb" data-a="copy" type="button">Copy recap for the group</button></div></div>`}
function myName(t){const n=(S()?.profile?.name||S()?.prefs?.name||Q('#pname')?.value||'').trim();const mem=t.members||[];
  if(n){const f=mem.find(m=>m.toLowerCase()===n.toLowerCase()||m.toLowerCase().split(' ')[0]===n.toLowerCase().split(' ')[0]);return f||n}return t.me||mem[0]||'You'}
function writeHtml(t){if(t.src!=='at')return'';const done=(t.rounds||[]).filter(r=>{const x=resultOf(r);return x&&!x.live});if(!done.length)return'';
  return`<div class="tvC"><div class="tvH">Scores in ${AT}</div>${done.map(r=>`<div class="row"><span>${esc(short(course(r.courseId)?.name))} <span class="tvK">${esc(wd(r.date))}</span></span>${r.posted?`<span class="tvK">Added ${esc(md(iso(new Date(r.posted))))}</span>`:`<button class="lnk" data-a="post" data-k="${esc(r.key)}" type="button">Add to the trip</button>`}</div>`).join('')}
    <p class="tvSub">Adds a line with your score${Object.keys(t.group||{}).length?' and the group\'s':''} to that round's notes in ${AT}, where everyone on the trip can see it.</p>${t.postMsg?`<p class="tvSub">${esc(t.postMsg)}</p>`:''}</div>`}
function tripHtml(){const t=tripOf();if(!t)return pickHtml();openId=t.id;fillTargets(t);
  const st=stage(t),nx=nextRound(t),T=totals(t),src=t.src==='at'?`From ${AT}${syncing===t.id?' · checking…':t.synced?` · checked ${new Date(t.synced).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}`:''}`:t.src==='b18'?'From your 18Birdies rounds':'Made by hand';
  let h=top(t.name,`${esc(md(t.start))} to ${esc(md(t.end))} · ${esc(src)}`);
  if(syncMsg)h+=`<p class="note">${esc(syncMsg)}</p>`;
  if(t.changes?.length&&t.synced&&Date.now()-t.synced<36e5*12)h+=`<div class="tvC hi"><div class="tvH">Changed in ${AT}</div><ul class="tvL">${t.changes.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>`;
  if(flash){h+=`<p class="note" role="status">${esc(flash)}</p>`;flash=''}
  h+=timeline(t,nx);
  if(t.skipped?.length)h+=`<p class="note">Not in the app yet: ${t.skipped.map(s=>esc(s.title.replace(/\s*·.*$/,''))).join(', ')}. Add the course on the Data tab and it joins the trip.</p>`;
  if(st==='before'){const L=sharedPlan(t,dayN(iso(),t.start)>=1);
    h+=`<div class="tvC"><div class="tvH">Trip target</div><div class="tvBig"><b>${T.missing?'…':T.tgAll}</b><span>for ${T.holes} holes</span></div><p class="tvSub">${T.missing?`Working out ${T.missing} more round${T.missing>1?'s':''}… (or tap Plan)`:(t.rounds||[]).map(r=>`${target(r)} ${esc(short(course(r.courseId)?.name))}`).join(' · ')}</p></div>`;
    h+=prepHtml(t);
    if(L.length)h+=`<div class="tvC"><div class="tvH">One plan for the whole trip</div><ul class="tvL">${L.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`}
  if(st==='between'){const last=[...(t.rounds||[])].reverse().find(r=>{const x=resultOf(r);return x&&!x.live});
    if(last){const x=resultOf(last),g=target(last),cs=costly({rounds:[last]},3);
      h+=`<div class="tvC"><div class="tvH">After ${esc(short(course(last.courseId)?.name))}</div><div class="tvBig"><b>${x.score}</b><span>${g?`target ${g}, ${over(x.score-g)}`:''}</span></div>${T.tgAll&&!T.missing?`<p class="tvSub">Trip so far: ${T.sc} against ${T.tg}, ${over(T.sc-T.tg)}. ${T.tgAll-T.tg} to go for ${T.tgAll}.</p>`:''}
        ${cs.length?`<div class="tvH" style="margin-top:10px">What it cost</div>${cs.map(c=>`<div class="row"><span>${c.hole}: ${esc(c.e?.what||c.club||'')}</span><span class="neg">${sgn(c.sg)}</span></div>`).join('')}`:''}</div>`}
    const pr=(t.practice||[]).find(p=>p.date>=iso());if(pr)h+=pracCard(t,pr);
    const L=sharedPlan(t);if(L.length)h+=`<div class="tvC"><div class="tvH">Still the plan</div><ul class="tvL">${L.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`}
  if(st==='after')h+=recapHtml(t);
  if(st!=='after'){const pr=(t.practice||[]).filter(p=>p.date>=iso());if(st==='before'&&pr.length)h+=pracCard(t,pr[0])}
  h+=groupHtml(t)+writeHtml(t);
  const tk=LSg('tripMode','on');
  h+=`<div class="tvC"><div class="tvH">This trip</div><div class="btns">${t.src==='at'?`<button class="tb" data-a="sync" type="button"${syncing?' disabled':''}>Check ${AT} again</button>`:''}<button class="tb" data-a="manual" type="button">Edit</button><button class="tb" data-a="pick" type="button">Other trips</button></div>
    <label class="note" style="display:flex;gap:10px;align-items:center;margin-top:10px;min-height:44px"><input type="checkbox" data-a="mode" ${tk!=='off'?'checked':''} style="width:20px;height:20px;accent-color:var(--acc)"> Trip mode: on a trip day, open the app to the trip (and look for trips in ${AT})</label></div>`;
  h+=`<div class="go">${nx?`<button class="tb p" data-a="play" data-k="${esc(nx.key)}" type="button">${resultOf(nx)?.live?'Resume':'Plan'} ${esc(short(course(nx.courseId)?.name))}${nx.date===iso()?' · today':nx.date===addD(iso(),1)?' · tomorrow':' · '+esc(wd(nx.date))}</button>`:''}<button class="lnk" data-a="close" type="button" style="justify-self:center;min-height:44px;color:var(--mute)">${nx?'Not now':'Back to the app'}</button></div>`;
  return h}

/* trip picker: Away Together trips, past trips from 18Birdies, make one by hand */
let atList=null,atMsg='',atBusy=false;
function pastTrips(){const R=b18().filter(r=>r.date&&r.strokes>0).sort((a,b)=>a.date.localeCompare(b.date));if(R.length<2)return[];
  const cnt={};for(const r of R)cnt[r.course]=(cnt[r.course]||0)+1;const home=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const out=[];let cur=[];const flush=()=>{const away=cur.filter(r=>r.course!==home);if(cur.length>=2&&away.length>=2&&new Set(away.map(r=>r.course)).size>=1)out.push(away);cur=[]};
  for(const r of R){if(cur.length&&dayN(cur[cur.length-1].date,r.date)>3)flush();cur.push(r)}flush();
  const have=new Set(TRIPS.map(t=>t.b18key));return out.map(rs=>({key:rs.map(r=>r.id).join(','),rs})).filter(x=>!have.has(x.key)).reverse().slice(0,6)}
function pickHtml(){let h=top('Trips',`Group a trip's rounds, plan them together, one recap at the end`);
  const td=iso(),mine=TRIPS.filter(t=>!t.deleted).sort((a,b)=>(a.end<td)-(b.end<td)||(a.end<td?b.start.localeCompare(a.start):a.start.localeCompare(b.start)));
  if(mine.length)h+=`<div class="tvC"><div class="tvH">Your trips · upcoming first</div>${mine.map(t=>`<div class="row"><span>${esc(t.name)} <span class="tvK">${esc(md(t.start))} to ${esc(md(t.end))} · ${(t.rounds||[]).length} rounds</span></span><button class="lnk" data-a="openT" data-k="${esc(t.id)}" type="button">Open</button></div>`).join('')}</div>`;
  h+=`<div class="tvC"><div class="tvH">From ${AT}</div>${atList?atList.length?atList.map(x=>`<div class="row"><span>${esc(x.name)} <span class="tvK">${esc(md(x.startDate))} to ${esc(md(x.endDate))}${x.destination?' · '+esc(x.destination):''}</span></span>${TRIPS.some(t=>t.atId===x.tripId)?'<span class="tvK">Linked</span>':`<button class="lnk" data-a="link" data-k="${esc(x.tripId)}" type="button"${atBusy?' disabled':''}>Link</button>`}</div>`).join(''):'<p class="tvSub">No trips there yet.</p>':`<p class="tvSub">Reads your trips' dates, tee times and who's going. Rounds are found by course name; cancelled ones are left out. Nothing is written back unless you tap Add to the trip after a round.</p><div class="btns"><button class="tb p" data-a="atlist" type="button"${atBusy?' disabled':''}>${atBusy?'Asking…':`Show my ${AT} trips`}</button></div>`}${atMsg?`<p class="tvSub">${esc(atMsg)}</p>`:''}</div>`;
  const P=pastTrips();if(P.length)h+=`<div class="tvC"><div class="tvH">Past trips in your rounds</div>${P.map(p=>`<div class="row"><span>${esc(md(p.rs[0].date))}${p.rs.length>1?' to '+esc(md(p.rs[p.rs.length-1].date)):''} <span class="tvK">${esc([...new Set(p.rs.map(r=>r.course))].map(short).join(', '))} · ${p.rs.length} rounds</span></span><button class="lnk" data-a="past" data-k="${esc(p.key)}" type="button">Add</button></div>`).join('')}<p class="tvSub">Rounds away from your most-played course within 3 days of each other, from 18Birdies.</p></div>`;
  h+=`<div class="tvC"><div class="tvH">No trip planner?</div><div class="btns"><button class="tb" data-a="manual-new" type="button">Make a trip by hand</button></div></div>`;
  return h}
let draft=null;
function manualHtml(){const d=draft;const cs=(S()?.courses||[]).filter(c=>!c.demo);
  return top(d._new?'New trip':'Edit trip','')+`<div class="tvC fm"><label>Name<input data-f="name" value="${esc(d.name)}" maxlength="60"></label><div class="two"><label>First day<input type="date" data-f="start" value="${esc(d.start)}"></label><label>Last day<input type="date" data-f="end" value="${esc(d.end)}"></label></div></div>
  <div class="tvC fm"><div class="tvH">Rounds</div>${d.rounds.map((r,i)=>`<div class="fm" style="border-top:1px solid var(--line);padding-top:8px"><label>Course<select data-r="${i}" data-f="courseId">${cs.map(c=>`<option value="${esc(c.id)}"${c.id===r.courseId?' selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
    <div class="two"><label>Day<input type="date" data-r="${i}" data-f="date" value="${esc(r.date)}"></label><label>Tee time<input data-r="${i}" data-f="time" value="${esc(r.time||'')}" placeholder="8:12 AM"></label></div>
    <div class="two"><label>Tees<select data-r="${i}" data-f="tee">${(course(r.courseId)?.teeSets||[]).map(x=>`<option${x.name===teeFor(r)?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label><label>Score (if not logged)<input inputmode="numeric" data-r="${i}" data-f="score" value="${esc(r.score??'')}"></label></div>
    <button class="lnk" data-a="rm-round" data-k="${i}" type="button" style="justify-self:start">Remove this round</button></div>`).join('')}
    <div class="btns"><button class="tb" data-a="add-round" type="button">Add a round</button></div>${d.src==='at'?`<p class="tvSub">Rounds come from ${AT}: change times there. Tees and typed scores are kept here.</p>`:''}</div>
  <div class="tvC fm"><label>People on the trip (comma between names, you first)<input data-f="members" value="${esc((d.members||[]).join(', '))}"></label></div>
  <div class="btns"><button class="tb p" data-a="save" type="button">Save trip</button><button class="tb" data-a="cancel" type="button">Cancel</button>${d._new?'':`<button class="tb" data-a="del" type="button" style="margin-left:auto">Remove trip</button>`}</div>`}

/* ---------- actions ---------- */
box.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||b.tagName==='INPUT')return;const a=b.dataset.a,t=tripOf();
  if(a==='close')return close();
  if(a==='pick'){view='pick';return paint()}
  if(a==='openT'){openId=b.dataset.k;view='trip';paint();const x=TRIPS.find(z=>z.id===openId);if(x?.src==='at')sync(x,true);return}
  if(a==='sync')return sync(t);
  if(a==='atlist'){atBusy=true;atMsg='';paint();try{atList=await atTrips()}catch(err){atMsg=atErr(err)}atBusy=false;return paint()}
  if(a==='link'){atBusy=true;atMsg='Reading the trip…';paint();try{const p=await atTrip(b.dataset.k);const nt=fromAT(p,null);nt.changes=[];await save(nt);openId=nt.id;view='trip';
      flash=nt.rounds.length?`Linked. Found ${nt.rounds.length} round${nt.rounds.length>1?'s':''}${nt.practice.length?` and ${nt.practice.length} practice booking${nt.practice.length>1?'s':''}`:''}.`:`Linked, but no rounds matched a course in the app.`;atMsg=''}catch(err){atMsg=atErr(err)}atBusy=false;return paint()}
  if(a==='past'){const p=pastTrips().find(x=>x.key===b.dataset.k);if(!p)return;const rs=p.rs,cs=[...new Set(rs.map(r=>short(r.course)))];
    const nt={id:'b18-'+uid(),src:'b18',b18key:p.key,name:`${cs.slice(0,2).join(' and ')}${cs.length>2?' +'+(cs.length-2):''}, ${new Date(rs[0].date+'T12:00').toLocaleDateString(undefined,{month:'short',year:'numeric'})}`,
      start:rs[0].date,end:rs[rs.length-1].date,members:[],group:{},practice:[],
      rounds:rs.map(r=>({key:'b18-'+r.id,courseId:matchCourse(r.course)?.id||'',title:r.course,date:r.date,time:'',score:r.strokes}))};
    nt.rounds=nt.rounds.filter(r=>r.courseId||(r.courseId='',true));await save(nt);openId=nt.id;view='trip';return paint()}
  if(a==='manual-new'){const d=iso();draft={_new:true,id:'m-'+uid(),src:'manual',name:'My trip',start:d,end:addD(d,3),rounds:[],practice:[],members:[],group:{}};view='manual';return paint()}
  if(a==='manual'){draft={...clone(t),_new:false};view='manual';return paint()}
  if(a==='add-round'){const cs=(S()?.courses||[]).filter(c=>!c.demo);draft.rounds.push({key:'r-'+uid(),courseId:S()?.course?.id||cs[0]?.id,date:draft.start,time:''});return paint()}
  if(a==='rm-round'){draft.rounds.splice(+b.dataset.k,1);return paint()}
  if(a==='cancel'){view=draft?._new?'pick':'trip';draft=null;return paint()}
  if(a==='del'){if(b.dataset.sure){await remove(TRIPS.find(x=>x.id===draft.id)||draft);draft=null;openId=null;view='pick';return paint()}b.dataset.sure='1';b.textContent='Tap again to remove';return}
  if(a==='save'){const d=draft;delete d._new;d.rounds.sort((x,y)=>(x.date+(x.start||x.time||'')).localeCompare(y.date+(y.start||y.time||'')));
    if(d.end<d.start)d.end=d.start;d.members=(d.members||[]).filter(Boolean);await save(d);openId=d.id;draft=null;view='trip';return paint()}
  if(a==='people'){if(!t)return;draft={...clone(t),_new:false};view='manual';paint();setTimeout(()=>Q('#tv [data-f=members]')?.focus(),30);return}
  if(a==='plan'||a==='play'){const r=(t?.rounds||[]).find(x=>x.key===b.dataset.k);if(!r||!course(r.courseId))return;
    const m=teeMem();if(teeFor(r))m[r.courseId]=teeFor(r);LSs('wsTee',m);
    const cs=Q('#courseSel');if(cs&&cs.value!==r.courseId){cs.value=r.courseId;cs.dispatchEvent(new Event('change',{bubbles:true}))}
    close(true);if(window.__ccWelcome?.open)window.__ccWelcome.open();return}
  if(a==='practice'){close();document.querySelector('nav [data-tab=game]')?.click();setTimeout(()=>document.querySelector('[data-gsec=practice],#ppCard')?.scrollIntoView?.({block:'start'}),200);return}
  if(a==='copy'){const txt=recapText(t);try{await navigator.clipboard.writeText(txt);b.textContent='Copied'}catch(err){b.textContent='Copy blocked';box.insertAdjacentHTML('beforeend',`<div class="tvC"><textarea readonly style="width:100%;min-height:140px;font:inherit;font-size:15px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:8px">${esc(txt)}</textarea></div>`)}setTimeout(()=>{b.textContent='Copy recap for the group'},2500);return}
  if(a==='post')return post(t,b);
});
box.addEventListener('change',e=>{const i=e.target;
  if(i.dataset.a==='mode'){LSs('tripMode',i.checked?'on':'off');return}
  if(i.dataset.g){const t=tripOf();if(!t)return;t.group=t.group||{};const g=t.group[i.dataset.g]=t.group[i.dataset.g]||{};const v=parseInt(i.value,10);if(v>0)g[i.dataset.p]=v;else delete g[i.dataset.p];save(t);return}
  if(!draft||!i.dataset.f)return;const f=i.dataset.f;
  if(i.dataset.r!=null){const r=draft.rounds[+i.dataset.r];if(f==='score'){const v=parseInt(i.value,10);r.score=v>0?v:null}else r[f]=i.value;if(f==='courseId'){r.tee='';paint()}return}
  if(f==='members')draft.members=i.value.split(',').map(s=>s.trim()).filter(Boolean).slice(0,8);else draft[f]=i.value});

function recapText(t){const ls=[`${t.name} (${md(t.start)} to ${md(t.end)})`],me=myName(t),G=t.group||{},T=totals(t);
  for(const r of t.rounds||[]){const x=resultOf(r),g=target(r),o=Object.entries(G[r.key]||{});if(!x&&!o.length)continue;
    ls.push(`${short(course(r.courseId)?.name||r.title)}, ${wd(r.date)}: ${[x&&!x.live?`${me} ${x.score}${g?` (target ${g})`:''}`:'',...o.map(([p,v])=>`${p} ${v}`)].filter(Boolean).join(', ')}`)}
  if(T.n)ls.push(`Total: ${me} ${T.sc}${T.tg?` against ${T.tg}`:''}`);
  const S2=sgBy(t);if(S2.ms.length){const w=Object.entries(S2.tot).sort((a,b)=>a[1]-b[1])[0];if(w&&w[1]<0)ls.push(`Cost the most: ${AREA[w[0]].toLowerCase()} (${sgn(w[1])} strokes)`)}
  return ls.join('\n')}

async function post(t,b){const r=t.rounds.find(x=>x.key===b.dataset.k);if(!r)return;b.disabled=true;b.textContent='Adding…';t.postMsg='';
  try{const p=await atTrip(t.atId),a=(p.activities||[]).find(x=>x.activityId===r.key);if(!a)throw{code:'tool_error',message:'that round is no longer on the trip'};
    const x=resultOf(r),g=target(r),me=myName(t),o=Object.entries(t.group?.[r.key]||{});
    const line=`Course Caddie scores: ${[`${me} ${x.score}${g?` (target ${g})`:''}`,...o.map(([q,v])=>`${q} ${v}`)].join(', ')}`;
    const desc=String(a.description||'').split('\n').filter(l=>!/^Course Caddie scores:/.test(l)).join('\n').replace(/\s+$/,'');
    await atCall('update_activity',{tripId:t.atId,activityId:a.activityId,expectedRevision:a.revision,description:(desc?desc+'\n\n':'')+line});
    r.posted=Date.now();r.rev=(a.revision||0)+1;t.postMsg=`Added to ${short(course(r.courseId)?.name)} in ${AT}.`}
  catch(e){t.postMsg=/conflict|revision/i.test(e?.message||'')?`Someone changed that round in ${AT} just now. Tap Add to the trip again.`:atErr(e)}
  await save(t)}

/* ---------- open / close / trip mode ---------- */
function open(id){if(id)openId=id;view=tripOf()?'trip':'pick';el.hidden=false;document.documentElement.style.overflow='hidden';paint();
  const t=tripOf();if(t?.src==='at'&&(!t.synced||Date.now()-t.synced>10*6e4))sync(t,true);
  setTimeout(()=>box.querySelector('.go .tb.p,[data-a=close]')?.focus({preventScroll:true}),60)}
function close(keepWelcome){el.hidden=true;if(Q('#ws')?.hidden!==false)document.documentElement.style.overflow='';view='trip';draft=null}
el.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
/* dialogs opened from here (none today) or over us: hide while one is open */
new MutationObserver(()=>{const any=document.querySelectorAll('dialog[open]').length>0;if(any&&!el.hidden){el.dataset.under='1';el.hidden=true}else if(!any&&el.dataset.under){delete el.dataset.under;el.hidden=false;paint()}})
  .observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});

/* entry points: phone menu, desktop rail, welcome screen header */
{const li=Q('#mcMenu ul li');if(li)li.insertAdjacentHTML('beforebegin','<li><button data-tv="1">Trips</button></li>')}
Q('#mcMenu')?.addEventListener('click',e=>{if(!e.target.closest('[data-tv]'))return;Q('#mcMenu').close();open()});
{const r=Q('#wsRail')||Q('nav.rail .brand');if(r)r.insertAdjacentHTML('afterend','<button type="button" id="tvRail" class="wsRail"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-14 4 9 3-5 5 10z"/></svg>Trips</button>')}
Q('#tvRail')?.addEventListener('click',()=>open());
{const w=Q('#ws .wsTop');if(w){w.insertAdjacentHTML('beforeend','<button type="button" id="wsTv" class="btn" hidden style="min-height:40px">Trip</button>');Q('#wsTv').onclick=()=>open()}}
function paintWs(){const b=Q('#wsTv');if(!b)return;const t=current();b.hidden=!t;if(t){const n=t.name.replace(/\s*20\d\d$/,'');b.textContent=n.length>14?'Trip':n}
  /* phones have no Trips tab, so Home always offers it */
  if(!t&&matchMedia('(max-width:900px)').matches){b.hidden=false;b.textContent='Trips'}}
subs.push(paintWs);

/* ---------- boot ---------- */
window.__ccTrip={current:()=>{const t=current();if(!t)return null;const nx=nextRound(t);
    return{id:t.id,name:t.name,start:t.start,end:t.end,source:t.src==='at'?'awaytogether':t.src,
      rounds:(t.rounds||[]).filter(r=>r.courseId).map(r=>{const x=resultOf(r);return{courseId:r.courseId,date:r.date,time:r.time||'',tee:teeFor(r)||undefined,status:x&&!x.live?'done':r===nx?'next':'upcoming',score:x&&!x.live?x.score:undefined}})}},
  next:()=>{const t=current();const r=t&&nextRound(t);return r?{courseId:r.courseId,date:r.date,time:r.time||'',tee:teeFor(r)}:null},
  list:()=>TRIPS.slice(),open,close:()=>close(),onChange:fn=>{subs.push(fn);return()=>{subs=subs.filter(f=>f!==fn)}}};
const boot=()=>{if(!S()?.courses?.length){setTimeout(boot,300);return}hookSheet();paintWs();dispatchEvent(new CustomEvent('cc:trip'));
  const waitDb=()=>{if(S()?.db&&S().uid)load().then(maybeTakeover);else if(++tries<40)setTimeout(waitDb,500);else maybeTakeover()};let tries=0;waitDb()};
/* trip detection: on launch, if no linked trip covers today, look in Away Together (once a day) for one that does, link it and
   switch to trip mode. A trip day = any day from the trip's first to last day. */
async function detect(){const today=iso();if(window.__ccVisitor||LSg('tripMode','on')==='off')return null;
  if(TRIPS.some(t=>today>=t.start&&today<=t.end))return null;if(LSg('tripScan','')===today)return null;
  const m=await mcp();if(!m)return null;LSs('tripScan',today);
  try{const L=await atTrips(),cand=L.filter(x=>x.endDate>=today&&dayN(today,x.startDate)<=45&&!TRIPS.some(t=>t.atId===x.tripId&&!t.deleted)&&!(LSg('tripSkip',[])).includes(x.tripId));let now=null;
    for(const x of cand){const nt=fromAT(await atTrip(x.tripId),null);if(!nt.rounds.length)continue;nt.changes=[];nt.auto=1;await save(nt);
      if(x.startDate<=today){now=nt;flash=`Found ${nt.name} in ${AT}: ${nt.rounds.length} round${nt.rounds.length===1?'':'s'}. Trip mode is on while the trip lasts.`}}
    return now}
  catch(e){console.warn('trip detect',e);return null}}
let tookOver=false;
async function maybeTakeover(){if(tookOver)return;tookOver=true;const today=iso();
  if(window.__ccVisitor||LSg('tripMode','on')==='off')return;
  let t=TRIPS.find(x=>today>=x.start&&today<=x.end);if(!t)t=await detect();if(!t||today<TAKEOVER_FROM)return;
  if(t.src==='at'&&(!t.synced||Date.now()-t.synced>10*6e4))sync(t,true);
  const L=window.__ccRound?.live;if(L&&!L.done&&L.date===today)return;
  if(!Q('#ws')||!Q('#ws').hidden)open(t.id)}
addEventListener('cc:roundDone',()=>{load()});
addEventListener('cc:recap',()=>{if(!el.hidden)paint()});
setTimeout(boot,50);
})();
