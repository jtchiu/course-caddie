/* Shot tracking on the course: tap where each shot finished, one-tap miss tags, true strokes gained per shot, and miss tips.
   Builds on the shot log in js/round-review.js (window.__ccRR). Shots stay in data/users/<id>/lists/shots; this adds
   s.at (start [x,y]), s.end.at (finish [x,y]) and s.tags (see TAGS). Others read them through window.__ccShots. */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=x=>(Math.round(x*10)/10).toFixed(1),sgn=(x,d=1)=>(x>0.005?'+':x<-0.005?'−':'')+Math.abs(x).toFixed(d);
const lerp=(t,x)=>{if(x<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(x<=t[i][0]){const a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}const a=t[t.length-2],b=t[t.length-1];return b[1]+(b[1]-a[1])*(x-b[0])/(b[0]-a[0])};
const LSg=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const yd=d=>d<20?Math.round(d*3)+' ft':Math.round(d)+' yds';
const LIE={tee:'on the tee',fairway:'in the fairway',rough:'in the rough',sand:'in a bunker',trees:'in the trees',green:'on the green',water:'in the water'};

/* ---------- miss tags ---------- */
const TAGS=[['good','Good'],['fat','Fat'],['thin','Thin'],['top','Topped'],['pull','Pull'],['push','Push'],['hook','Hook'],['slice','Slice'],['shank','Shank'],['short','Short'],['long','Long'],['penalty','Penalty']];
const TL=Object.fromEntries(TAGS);
const TIP={
  fat:['ball-first contact','Feel 60% of your weight on the lead foot and the low point in front of the ball. Drill: a towel two inches behind the ball.','When a fat one would find trouble short, take the club that still carries it.'],
  thin:['staying in posture','Keep your chest over the ball through impact instead of standing up. Drill: brush the grass after the ball on every practice swing.','Thin shots run through greens: avoid pins that need a high, soft landing.'],
  top:['staying down','Keep your head level and finish the swing; tops come from lifting early. Drill: hold your finish for three seconds.','Off the tee, a 3 wood or hybrid you trust beats a topped driver.'],
  pull:['alignment and ball position','Check your feet and shoulders, which drift left, and the ball creeping forward. Drill: alignment stick at your toes every range session.','Aim the caddie line, never left of it, and favour the right side of greens with trouble left.'],
  push:['alignment and release','Check that your shoulders aren\'t open to the right, and let the club release. Drill: alignment stick, plus half swings with a full release.','Favour the left side of greens with trouble right.'],
  hook:['face control','A face closed to the path. Try a slightly weaker grip and keep the body turning through. Drill: tee in the ground 1 ft ahead and just right, swing over it.','Start it at the right edge of the target and let it come back.'],
  slice:['squaring the face','An open face on an out-to-in path. Try a slightly stronger grip and feel the club swing out to right field. Drill: headcover just outside the ball, miss it.','Start it at the left edge of the target, and give trouble on the right a wide berth.'],
  shank:['hosel contact','Usually from standing too close or the hands moving out. Stand a fraction farther away, weight in the heels. Drill: two tees, a ball-width apart, hit only the inner one.','For the rest of the round, make smooth three-quarter swings.'],
  short:['distance control','Your misses finish short. On course your irons roll less than on the mat.','Take one more club on approaches and aim at the back half of the green.'],
  long:['distance control','Your misses finish long.','Take one less club or a smoother swing, especially downwind or on firm ground.'],
  penalty:['avoiding penalties','Penalty strokes cost more than any swing fault.','With this club, aim to the safe side of water and out of bounds and accept a longer next shot.']};

/* ---------- strokes gained baselines (expected strokes to hole out; yards, green in feet) ---------- */
/* PGA Tour after Mark Broadie's published tables (same as js/course-rounds.js); average amateur = the caddie's own table */
const TOUR={
  tee:[[100,2.92],[120,2.99],[140,2.97],[160,2.99],[180,3.05],[200,3.12],[220,3.17],[240,3.25],[260,3.45],[280,3.65],[300,3.71],[320,3.79],[340,3.86],[360,3.92],[380,3.96],[400,3.99],[420,4.02],[440,4.08],[460,4.17],[480,4.28],[500,4.41],[520,4.54],[540,4.65],[560,4.74],[580,4.79],[600,4.82],[650,5.0]],
  fairway:[[0,2.0],[5,2.1],[10,2.18],[20,2.4],[30,2.52],[40,2.6],[60,2.7],[80,2.75],[100,2.8],[120,2.85],[140,2.91],[160,2.98],[180,3.08],[200,3.19],[220,3.32],[240,3.45],[260,3.58],[280,3.69],[300,3.78],[320,3.84],[340,3.88],[360,3.95],[380,4.03],[400,4.11],[450,4.25],[500,4.53],[550,4.8],[600,5.0]],
  rough:[[0,2.15],[5,2.25],[10,2.34],[20,2.59],[30,2.7],[40,2.78],[60,2.91],[80,2.96],[100,3.02],[120,3.08],[140,3.15],[160,3.23],[180,3.31],[200,3.42],[220,3.53],[240,3.64],[260,3.74],[280,3.83],[300,3.9],[350,4.05],[400,4.3],[500,4.7],[600,5.1]],
  sand:[[0,2.3],[5,2.35],[10,2.43],[20,2.53],[30,2.66],[40,2.82],[60,3.15],[80,3.24],[100,3.23],[120,3.21],[140,3.22],[160,3.28],[180,3.4],[200,3.55],[220,3.7],[240,3.84],[260,3.93],[300,4.04],[400,4.5],[600,5.3]],
  recovery:[[0,2.9],[50,3.3],[100,3.8],[120,3.78],[140,3.8],[160,3.81],[180,3.82],[200,3.87],[220,3.92],[240,3.97],[260,4.03],[280,4.1],[300,4.2],[400,4.6],[600,5.4]],
  green:[[0,1],[1,1.0],[2,1.01],[3,1.04],[4,1.13],[5,1.23],[6,1.34],[7,1.42],[8,1.5],[9,1.56],[10,1.61],[15,1.78],[20,1.87],[30,1.98],[40,2.06],[50,2.14],[60,2.21],[90,2.4],[150,2.6]]};
const AFW=[[0,2.3],[10,2.4],[20,2.55],[40,2.75],[60,2.85],[80,2.95],[100,3.05],[125,3.15],[150,3.3],[175,3.45],[200,3.6],[225,3.75],[250,3.9],[300,4.15],[400,4.6],[500,5.1],[650,5.8]];
const APUTT=[[0,1],[2,1.01],[3,1.05],[5,1.25],[8,1.5],[10,1.6],[15,1.75],[20,1.85],[30,1.98],[40,2.06],[60,2.2],[90,2.35]];
const BASE={
  tour:{name:'PGA Tour',E(lie,d){if(lie==='green')return d<=0?0:lerp(TOUR.green,d*3);if(d<=0)return 0;if(lie==='water')return 1+lerp(TOUR.rough,d);if(lie==='tee')return lerp(d>=100?TOUR.tee:TOUR.fairway,d);return lerp(TOUR[lie==='trees'?'recovery':lie]||TOUR.rough,d)}},
  amateur:{name:'average amateur',E(lie,d){if(lie==='green')return d<=0?0:lerp(APUTT,d*3);if(d<=0)return 0;const f=lerp(AFW,d);
    switch(lie){case'tee':case'fairway':return f;case'sand':return f+(d<60?0.45:0.35);case'trees':return f+0.75;case'water':return 1+f+(d<30?0.15:0.25);default:return f+(d<30?0.15:0.25)}}}};
let baseK=LSg('cc_stBase','tour');if(!BASE[baseK])baseK='tour';

/* ---------- reading the log ---------- */
const RR=()=>window.__ccRR;
const all=()=>(RR()?.R.shots||[]).slice().sort((a,b)=>(a.date+a.course).localeCompare(b.date+b.course)||a.hole-b.hole||a.n-b.n);
const putts=()=>LSg('cc_putts',[]);
const holeKey=s=>(s.date+'_'+s.course+'_'+s.hole).replace(/[^\w-]/g,'_');
/* where a shot finished: its own tapped/closed finish, else where the next shot started, else the putting log's first putt */
function finish(s,next,PL){if(s.end?.holed)return{lie:'green',d:0,holed:true};if(s.end&&s.end.lie)return{lie:s.end.lie,d:s.end.d};
  if(next)return{lie:next.lie,d:next.d};const p=(PL||putts()).find(q=>q.id===holeKey(s));return p?{lie:'green',d:p.first/3}:null}
function sgOf(s,next,base=baseK,PL){const B=BASE[base]||BASE.tour,f=finish(s,next,PL);if(!f)return null;
  const pen=f.lie==='water'?0:(s.pen||0);return B.E(s.lie,s.d)-1-pen-(f.holed?0:B.E(f.lie,f.d))}
const area=s=>s.n===1&&s.lie==='tee'&&(s.par||4)>=4?'tee':s.d<=30?'short':'app';
function rounds(){const m=new Map(),PL=putts();for(const s of all()){const k=s.date+'|'+s.course;if(!m.has(k))m.set(k,{k,date:s.date,course:s.course,name:s.courseName||s.course,holes:new Map()});const r=m.get(k);if(!r.holes.has(s.hole))r.holes.set(s.hole,[]);r.holes.get(s.hole).push(s)}
  return[...m.values()].map(r=>{const holes=[...r.holes.entries()].sort((a,b)=>a[0]-b[0]).map(([n,L])=>{L.sort((a,b)=>a.n-b.n);const p=PL.find(q=>q.id===holeKey(L[0]));
    return{n,par:L[0].par,course:r.course,shots:L.map((s,i)=>({s,sg:sgOf(s,L[i+1],baseK,PL),cat:area(s)})),putt:p?{n:p.putts,first:p.first,sg:BASE[baseK].E('green',p.first/3)-p.putts}:null}});return{...r,holes}}).sort((a,b)=>b.date.localeCompare(a.date))}
const grp=s=>{const n=(s.club||s.clubId||'')+'';return/driver/i.test(n)?'Driver':/wood|hybrid|rescue|\dh\b/i.test(n)?'Woods and hybrids':/wedge|^[psgal]w\b/i.test(n)?'Wedges':/putt/i.test(n)?'Putter':'Irons'};
const cid=s=>String(s.clubId||s.club||'').split('|')[0];
/* the most common miss in a set of shots, once there is enough of it to mean something */
function missOf(L,minN=3){const T=L.filter(s=>s.tags?.length);if(T.length<minN)return null;const c={};for(const s of T)for(const t of s.tags)if(t!=='good')c[t]=(c[t]||0)+1;
  const top=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];if(!top||top[1]<2||top[1]/T.length<0.3)return{n:T.length,counts:c,top:null};return{n:T.length,counts:c,top:top[0],k:top[1]}}
function tipFor(clubId,club){const L=all(),same=L.filter(s=>cid(s)===String(clubId).split('|')[0]);let m=missOf(same),who=club;
  if(!m?.top){const g=grp({club,clubId});m=missOf(L.filter(s=>grp(s)===g),4);who=g==='Driver'?'Driver':'your '+g.toLowerCase();if(!m?.top)return null}
  return{who,...m,tip:TIP[m.top]}}

/* ---------- styles ---------- */
{const st=document.createElement('style');st.textContent=`
.stS{border-top:1px solid var(--line);margin-top:14px;padding-top:12px;order:3}.stS:empty{display:none}body.mc-side #stD{order:8}
.stS .sth{font-size:15px;line-height:1.35}.stS .stsg{font-weight:600}.stS .stsg.neg{color:light-dark(#9E3B2E,#F08C7A)}
.stTags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.stTags button,.stAct button{min-height:40px;padding:4px 12px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);cursor:pointer;font:inherit;font-size:14px;font-weight:500}
.stTags button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}.stTags button[data-v=good][aria-pressed=true]{background:var(--fw,var(--acc))}
.stAct{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.stAct button.pri{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
.stTip{margin-top:10px;font-size:14px;line-height:1.4;color:var(--mute)}.stTip b{color:var(--ink)}
#stM{padding:0 2px}#stM:empty{display:none}#stM .stS{border:0;margin:0 0 8px;padding:0}#stM .stTags{gap:5px;margin-top:6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-inline:-2px;padding:0 2px 2px}#stM .stTags::-webkit-scrollbar{display:none}#stM .stTags button{flex:none}#stM .stAct{margin-top:6px;gap:6px}#stM .stAct button{min-height:34px;padding:2px 10px;font-size:13px}#stM .sth{font-size:14px}#stM .stTags button{min-height:36px;padding:2px 10px;font-size:13px}
.stx .kv.neg{color:light-dark(#9E3B2E,#F08C7A)}.stMiss{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:10px}
.stMiss .gm{border:1px solid var(--line);border-radius:16px;padding:12px 14px}.stBar{display:flex;align-items:center;gap:8px;font-size:14px;margin-top:4px}.stBar i{display:block;height:8px;border-radius:99px;background:var(--acc)}
.stTr{pointer-events:none}`;document.head.appendChild(st)}

/* ---------- the strip under the shot log (desktop panel) and in the phone card ---------- */
function curr(){const x=RR()?.ctx?.();if(!x)return null;const L=RR().holeShots(x.hk);return{x,L,last:L[L.length-1]}}
function selClub(x){const res=(x.S.lastRes||[]).filter(r=>!r.putt);const r=res.find(q=>q.club.id===x.S.sel)||res[0];return r?r.club:null}
function stripHtml(phone){const c=curr();if(!c)return'';const{x,L,last}=c;
  const tipH=()=>{const cl=selClub(x);if(!cl)return'';const t=tipFor(cl.id,cl.name);return t?`<div class="stTip">Your miss with ${esc(t.who)} lately: <b>${esc(TL[t.top].toLowerCase())}</b> on ${t.k} of ${t.n} tagged shots. ${esc(t.tip[2])}</div>`:''};
  if(!last||last.end?.holed){if(last?.end?.holed)return`<div class="stS"><div class="sth">Hole ${x.hole} logged: holed with shot ${last.n}${L.some(s=>s.pen)?' (with penalties)':''}.</div></div>`;return phone?(tipH()?`<div class="stS">${tipH()}</div>`:''):''}
  const f=last.end,next=null,sg=f?sgOf(last,next):null,tags=last.tags||[],locked=f&&(f.lie==='water'||tags.includes('penalty'));
  let h=`<div class="stS"><div class="sth">`;
  if(!f)h+=`Shot ${last.n} (${esc(last.club)}) logged. <b>${x.H.typed?'Type the yards where it finished, then log the next shot.':'Tap the map where it finished.'}</b>`;
  else h+=`Shot ${last.n} (${esc(last.club)}) finished ${f.d<0.5?'in the hole':yd(f.d)+' from the pin'+(LIE[f.lie]?', '+LIE[f.lie]:'')}.${sg!=null?` <span class="stsg${sg<-0.005?' neg':''}">${sgn(sg,2)}</span> <span class="muted">vs ${esc(BASE[baseK].name)}.</span>`:''}${locked&&!x.H.typed?' <span class="muted">Now tap where you play the next one from.</span>':(f.lie==='green'?' <span class="muted">Log your putts next.</span>':'')}`;
  h+=`</div><div class="stTags" role="group" aria-label="How was shot ${last.n}?">${TAGS.map(([v,l])=>`<button type="button" data-st="tag" data-v="${v}" aria-pressed="${tags.includes(v)}">${l}</button>`).join('')}</div>`;
  h+=`<div class="stAct"><button type="button" data-st="holed">Holed it</button><button type="button" data-st="undo">Undo</button>${phone?'<button type="button" data-st="edit">Change club or aim</button>':''}</div></div>`;
  return h}
function strip(){RR()?.entry?.();const sl=$('#slog');let d=$('#stD');if(sl&&!d){sl.insertAdjacentHTML('afterend','<div id="stD"></div>');d=$('#stD')}else if(sl&&d&&d.previousElementSibling!==sl)sl.after(d);
  if(d)d.innerHTML=stripHtml(false);const mc=$('#mc'),foot=mc?.querySelector('.mcFoot');let m=$('#stM');if(foot&&!m){foot.insertAdjacentHTML('beforebegin','<div id="stM"></div>');m=$('#stM')}if(m)m.innerHTML=stripHtml(true)}

document.addEventListener('click',async e=>{const b=e.target.closest('[data-st]');if(!b||!b.closest('#stD,#stM'))return;const c=curr();if(!c||!c.last)return;const{x,last}=c,k=b.dataset.st,R=RR();
  if(k==='tag'){const v=b.dataset.v;let t=new Set(last.tags||[]);if(t.has(v))t.delete(v);else{if(v==='good')t=new Set(['good']);else t.delete('good');t.add(v)}
    last.tags=[...t];if(v==='penalty'&&last.end?.lie!=='water')last.pen=t.has('penalty')?1:0;await R.put(last)}
  else if(k==='holed'){last.end={holed:true,d:0,v:0,at:x.H.typed?null:[...x.S.pin]};await R.put(last);R.rv()}
  else if(k==='undo'){$('#slog [data-k=undo]')?.click();return}
  else if(k==='edit'){$('#mcMore')?.click();requestAnimationFrame(()=>$('#slog')?.scrollIntoView({block:'start'}));return}
  strip()});

/* tapping the map in Ball mode, after logging a shot, marks where that shot finished (runs after the app has moved the ball) */
$('#map')?.addEventListener('click',async()=>{const C=window.__cc;if(!C||C.S.mode!=='ball')return;const c=curr();if(!c||!c.last||c.x.H.typed)return;const{x,last}=c;
  if(last.end?.holed)return;if(last.end&&(last.end.lie==='water'||last.tags?.includes('penalty'))){strip();return}
  if(last.at&&C.dist(last.at,x.S.ball)<0.5)return;
  last.end={lie:x.lie,d:Math.round(x.D*10)/10,v:RR().E(C,x.lie,x.D),at:[...x.S.ball]};if(x.lie==='water'&&!last.tags?.includes('penalty'))last.tags=[...(last.tags||[]).filter(t=>t!=='good'),'penalty'];
  await RR().put(last);RR().rv();strip()});

/* phone: "Log this shot" logs in one tap with the club on the card and the caddie's aim, then asks where it finished */
{const b=$('#mcLog');if(b){const orig=b.onclick;b.onclick=e=>{const C=window.__cc,s=C?.S;if(!s||s.lastRes?.[0]?.putt||!RR())return orig?.call(b,e);
  RR().entry();const lb=$('#slog [data-k=log]');if(!lb)return orig?.call(b,e);lb.click();
  if($('#modeBall')?.getAttribute('aria-pressed')!=='true')$('#modeBall')?.click();strip();$('#stM')?.scrollIntoView({block:'nearest'})}}}

/* ---------- this hole's logged shots drawn on the map ---------- */
function trail(){const svg=$('#map'),C=window.__cc;if(!svg||!C?.S?.course||C.S.typed)return;svg.querySelector('.stTr')?.remove();const c=curr();if(!c||!c.L.length)return;
  const h=C.holeData().h,tee=h.tees[C.S.tee]||Object.values(h.tees)[0],g=h.pin,u0=[g[0]-tee[0],g[1]-tee[1]],L0=Math.hypot(...u0);if(!L0)return;const u=[u0[0]/L0,u0[1]/L0],r=[u[1],-u[0]];
  const V=p=>{const d=[p[0]-tee[0],p[1]-tee[1]];return[d[0]*r[0]+d[1]*r[1],-(d[0]*u[0]+d[1]*u[1])]},sc=C.S.scale||1;let o='';
  c.L.forEach((s,i)=>{if(!s.at)return;const n=c.L[i+1],e=s.end?.at||n?.at;const a=V(s.at);
    if(e){const b=V(e);o+=`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="var(--ink)" stroke-opacity=".55" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/><circle cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="${(3.5*sc).toFixed(2)}" fill="var(--ink)" fill-opacity=".7"/>`}
    o+=`<circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="${(8*sc).toFixed(2)}" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5" vector-effect="non-scaling-stroke"/><text x="${a[0].toFixed(1)}" y="${(a[1]+3.6*sc).toFixed(1)}" text-anchor="middle" font-size="${(10*sc).toFixed(2)}" font-weight="600" fill="var(--ink)">${s.n}</text>`});
  if(o)svg.insertAdjacentHTML('beforeend',`<g class="stTr" aria-hidden="true">${o}</g>`)}
{const svg=$('#map');if(svg)new MutationObserver(()=>{if(!svg.querySelector('.stTr'))trail()}).observe(svg,{childList:true})}

/* ---------- miss tip under the caddie's call (desktop) ---------- */
function recTip(){const rec=$('#rec'),C=window.__cc;if(!rec||!C?.S)return;rec.querySelector('.stTip')?.remove();const x=RR()?.ctx?.();if(!x)return;const cl=selClub(x);if(!cl)return;const t=tipFor(cl.id,cl.name);if(!t)return;
  rec.insertAdjacentHTML('beforeend',`<div class="stTip">Your miss with ${esc(t.who)} lately: <b>${esc(TL[t.top].toLowerCase())}</b> on ${t.k} of ${t.n} tagged shots. ${esc(t.tip[2])}</div>`)}
{const rec=$('#rec');if(rec)new MutationObserver(()=>{if(!rec.querySelector('.stTip')){recTip();strip()}}).observe(rec,{childList:true})}

/* ---------- My game: strokes gained shot by shot, and your misses ---------- */
let rsel=null;
function card(){let box=$('#stBody');if(!box){const a=$('#rvCard')||$('#pCard');if(!a)return;a.insertAdjacentHTML(a.id==='rvCard'?'afterend':'beforebegin',`<div class="card" id="stCard" style="margin-top:16px"><h3 style="margin-top:0">Logged shots</h3><div id="stBody"></div></div>`);box=$('#stBody')}
  const RS=rounds();box.closest('.card').classList.toggle('is-empty',!RS.length);
  if(!RS.length){box.innerHTML='<p class="empty-note">No logged shots yet. On the Play tab, tap <b>Log this shot</b> before each shot, then tap the map where it finished and tag the miss (fat, thin, pull, slice...). This shows true strokes gained for every shot, split into tee, approach, short game and putting, and which miss costs you most with each club.</p>';return}
  if(!rsel||(rsel!=='all'&&!RS.find(r=>r.k===rsel)))rsel=RS[0].k;
  const sel=rsel==='all'?RS:[RS.find(r=>r.k===rsel)],H=sel.flatMap(r=>r.holes.map(h=>({...h,date:r.date})));
  const T={tee:0,app:0,short:0,putt:0},N={tee:0,app:0,short:0,putt:0},X=[];let open=0;
  for(const h of H){h.shots.forEach((q,i)=>{if(q.sg==null){open++;return}T[q.cat]+=q.sg;N[q.cat]++;X.push({...q,hole:h.n,date:h.date,next:h.shots[i+1]?.s||null})});if(h.putt){T.putt+=h.putt.sg;N.putt++}}
  const nh=H.length,per=rsel==='all'&&nh?18/nh:1,tot=T.tee+T.app+T.short+T.putt;
  const tile=(l,v,b)=>`<div class="kpi stx"><div class="kl">${l}</div><div class="kv num${v<-0.05?' neg':''}">${sgn(v*per,1)}</div><div class="kb">${b}</div></div>`;
  let o=`<div class="row" style="margin-top:0;flex-wrap:wrap;gap:10px"><label>Round <select id="stSel">${RS.map(r=>`<option value="${esc(r.k)}"${r.k===rsel?' selected':''}>${esc(r.date)} ${esc(r.name)}</option>`).join('')}${RS.length>1?`<option value="all"${rsel==='all'?' selected':''}>All logged rounds, per 18</option>`:''}</select></label><label>Compare with <select id="stBase">${Object.entries(BASE).map(([k,b])=>`<option value="${k}"${k===baseK?' selected':''}>${esc(b.name)}</option>`).join('')}</select></label></div>`;
  o+=`<p class="muted" style="margin:8px 0 0">${nh} hole${nh===1?'':'s'}, ${N.tee+N.app+N.short} shot${N.tee+N.app+N.short===1?'':'s'}${N.putt?` and ${N.putt} putted hole${N.putt===1?'':'s'}`:''}${open?`, ${open} without a finish`:''}: <b class="num">${sgn(tot*per,1)}</b>${rsel==='all'?' per 18':''} against the ${esc(BASE[baseK].name)}. The split by part of the game, with your other rounds, is in <button type="button" class="lnk" data-sggo="sgCard">Strokes gained per 18</button> on Summary.</p>`;
  const worst=X.filter(q=>q.sg<-0.15).sort((a,b)=>a.sg-b.sg).slice(0,6);
  if(worst.length)o+=`<h3 style="margin-top:16px">Shots that cost the most</h3><div class="scroll"><table class="t"><thead><tr><th>Shot</th><th>Club</th><th>From</th><th>Finished</th><th>Miss</th><th>Strokes</th></tr></thead><tbody>${worst.map(q=>{const s=q.s,f=finish(s,q.next),ga=window.__cc?.goAttr?.(s.course,s.hole);
    return`<tr><td><b>${rsel==='all'?esc(q.date.slice(5))+' ':''}${ga?`<button type="button" class="lnk"${ga}>Hole ${s.hole}</button>`:'Hole '+s.hole}, shot ${s.n}</b></td><td>${esc(s.club)}</td><td>${yd(s.d)}, ${esc(s.lie)}</td><td>${f?(f.holed?'holed':yd(f.d)+', '+esc(f.lie)):'–'}</td><td>${(s.tags||[]).map(t=>esc(TL[t]||t)).join(', ')||'<span class="muted">untagged</span>'}</td><td><b class="num">${sgn(q.sg,2)}</b></td></tr>`}).join('')}</tbody></table></div>`;
  /* misses: every logged round, by club group */
  const A=all(),G=['Driver','Woods and hybrids','Irons','Wedges'].map(g=>[g,missOf(A.filter(s=>grp(s)===g),1)]).filter(([,m])=>m&&m.n);
  if(G.length){o+=`<h3 style="margin-top:16px">Your misses, all logged rounds</h3><div class="stMiss">${G.map(([g,m])=>{const E=Object.entries(m.counts).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...E.map(e=>e[1])),good=A.filter(s=>grp(s)===g&&s.tags?.includes('good')).length;
      return`<div class="gm"><div class="gh" style="display:flex;justify-content:space-between"><b>${esc(g)}</b><span class="muted" style="font-size:13px">${m.n} tagged, ${good} good</span></div>${E.slice(0,4).map(([t,k])=>`<div class="stBar"><span style="width:64px">${esc(TL[t]||t)}</span><i style="width:${Math.round(k/mx*100)}%;max-width:60%"></i><span class="num">${k}</span></div>`).join('')||'<p class="muted" style="margin:6px 0 0">No misses tagged.</p>'}${m.top?`<p style="margin:8px 0 0;font-size:14px"><b>Work on ${esc(TIP[m.top][0])}.</b> ${esc(TIP[m.top][1])}</p><p class="muted" style="margin:4px 0 0;font-size:14px">On the course: ${esc(TIP[m.top][2])}</p>`:''}</div>`}).join('')}</div>`}
  o+=`<p class="muted">Strokes gained for a shot = expected strokes from where it started − 1 − penalties − expected strokes from where it finished, against the ${esc(BASE[baseK].name)}${baseK==='tour'?' (Mark Broadie\'s tables, the same as the TrackMan course rounds card)':' table the caddie uses'}. Plus is better than that golfer. Off the tee is the first shot on par 4s and 5s; short game is anything from 30 yds in. The caddie card on Play shows your usual miss with the club you're about to hit once you have tagged three or more.</p>`;
  box.innerHTML=o}
document.addEventListener('change',e=>{if(e.target.id==='stSel'){rsel=e.target.value;card()}else if(e.target.id==='stBase'){baseK=e.target.value;LSs('cc_stBase',baseK);card();strip()}});
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='game')card()}));

/* ---------- for other scripts (recap, live tracker) and Claude ---------- */
const subs=[];
window.__ccShots={list:all,sg:(s,base)=>{const L=all(),i=L.findIndex(q=>q.id===s.id),n=L[i+1];return sgOf(s,n&&n.hk===s.hk?n:null,base||baseK)},TAGS:TL,tips:TIP,rounds,missFor:tipFor,onChange:fn=>subs.push(fn)};
addEventListener('cc:shots',()=>{strip();trail();card();for(const f of subs)try{f()}catch(e){console.warn(e)}});
strip();card();recTip();trail();
})();
