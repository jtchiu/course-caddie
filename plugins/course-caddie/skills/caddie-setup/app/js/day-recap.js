/* Day recap: every round played on one day, together (Justin, Dec 12: "we could have multiple in a day").
   Tuesday Dec 15 is Cypress Links (9 par 3s) then Rocky Point: each round stays its own liverounds doc (date_course id,
   finish-round.js closes an open round before another course starts), and this sums them up as one day:
   total vs the day's targets, each round's card, the holes that cost the most across all of them, patterns that showed up
   at both (par 3s, putts, missed greens), strokes gained by area, the costliest shots of the day and the practice items.
   Rounds: db lists/liverounds (+ __ccRound.live, LS cc_lastRound); rounds with no app scorecard come from measured shot-by-shot
   rounds (recap-progress.js: TrackMan course rounds, the shot log) and 18Birdies (LS cc_b18) for that date.
   Shows: after Finish round when the day has 2+ rounds (finish-round.js), a "Day recap" card on My game (Last round section)
   for any day with 2+ rounds, and a link on the welcome screen's Last round line.
   Practice: window.__ccDayRecap.practice(date) gives the day's drills in the __ccRecap shape; recap-progress.js publishes it instead
   of one round's when the round it shows is on a multi-round day, so the weekly plan leads with the whole day.
   API: window.__ccDayRecap = {rounds(date), days(), open(date?, {home}), close(), practice(date), text(date)}. */
(()=>{
const Q=s=>document.querySelector(s),C=()=>window.__cc||{},S=()=>C().S;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}};
const iso=d=>{const x=d||new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const sgn=(x,d=1)=>{const v=+(+x).toFixed(d);return v>0?'+'+v.toFixed(d):v<0?'−'+(-v).toFixed(d):(0).toFixed(d)};
const pm=d=>d>0?'+'+d:d<0?'−'+(-d):'±0';
const toPar=d=>d===0?'even':(d>0?'+':'−')+Math.abs(d);
const and=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
const short=n=>String(n||'').replace(/^.*?:\s*/,'').replace(/\s*\(.*\)$/,'').replace(/\s+Golf (Course|Club)$/i,'');
const wday=s=>{try{return new Date(s+'T12:00').toLocaleDateString(undefined,{weekday:'long'})}catch(e){return s}};
const mday=s=>{try{return new Date(s+'T12:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})}catch(e){return s}};
const DRILL={gate:'Fairway gate',ladder:'Pin-high ladder, 110 to 160 yds',wedge:'Wedge distances, 50 to 90 yds',updn:'Up and down 9',lag:'Lag ladder',circ:'Circle drill, 3 to 6 feet',bogey:'Bogey rule round',po18:'Putt-out 18'};
const course=id=>(S()?.courses||[]).find(c=>c.id===id);
const cname=r=>short(course(r.course)?.name||r.courseName||r.name||r.course);

document.head.insertAdjacentHTML('beforeend',`<style>
#dyDlg{padding:0;border:0;outline:none;border-radius:22px;width:min(560px,100vw);max-width:100vw;max-height:min(100dvh,920px);background:var(--panel);color:var(--ink);overflow:hidden;flex-direction:column}
#dyDlg[open]{display:flex}
#dyDlg::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:600px){#dyDlg{border-radius:0;width:100vw;height:100dvh;max-height:100dvh}}
.dy .dyR{padding:10px 0 4px;border-bottom:1px solid var(--line)}.dy .dyR:last-child{border-bottom:0}
.dy .dyRh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:16px}
.dy .dyRh b{font-weight:600}.dy .dyRh .r{white-space:nowrap;font-variant-numeric:tabular-nums}
.dy .dyRh .k{font-size:13px;color:var(--mute);font-weight:400}
.dy .frCard{margin-top:6px}
.dy .dyPat{display:grid;gap:0}
.dy .dyBar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:baseline;padding:7px 0;border-bottom:1px solid var(--line);font-size:15px}
.dy .dyBar:last-child{border-bottom:0}.dy .dyBar .v{font-variant-numeric:tabular-nums;white-space:nowrap}
.dy .dyBar .s{display:block;font-size:13px;color:var(--mute)}
.dy .sgR{display:grid;grid-template-columns:7.5em minmax(0,1fr) 3.4em;gap:10px;align-items:center;font-size:15px;padding:4px 0}
.dy .sgR .t{height:8px;border-radius:4px;background:var(--soft);position:relative}
.dy .sgR .t i{position:absolute;top:0;bottom:0;border-radius:4px}.dy .sgR .t i.p{left:50%;background:var(--acc)}.dy .sgR .t i.n{right:50%;background:var(--bad)}
.dy .sgR .v{text-align:right;font-variant-numeric:tabular-nums}
.dy .dyPr li{padding:8px 0}
.dy .dyPill{display:inline-block;font-size:12px;padding:1px 8px;border-radius:99px;background:var(--soft);color:var(--mute);margin-left:6px;vertical-align:1px}
#dayCard .fr{padding:0;overflow:visible}
#dayCard .fr .frBig{font-size:44px}
#dayCard .fr .frSec:first-child{margin-top:0;border-top:0;padding-top:0}
.wsDayL{margin-left:6px}
</style>`);
document.body.insertAdjacentHTML('beforeend','<dialog id="dyDlg" aria-labelledby="dyTitle"><div class="fr dy" id="dyBody"></div><div class="frBar"><button class="btn" id="dyCopy" type="button">Copy</button><button class="btn" id="dyGame" type="button">My game</button><button class="btn pri" id="dyDone" type="button">Done</button></div></dialog>');
const dlg=Q('#dyDlg');

/* ---------- data ---------- */
const CACHE=new Map(),PUTTS=new Map();let loaded=false;
const scored=L=>L&&L.holes&&L.scores&&Object.keys(L.scores).some(k=>L.scores[k]!=null);
function keep(L){if(!scored(L)||!L.date)return;const id=L.id||L.date+'_'+L.course,o=CACHE.get(id);if(!o||(L.ts||0)>=(o.ts||0))CACHE.set(id,{...L,id})}
async function load(){const s=S();if(!s?.db||!s.uid)return;
  try{const q=await s.db.collection(`data/users/${s.uid}/lists/liverounds`).get();for(const d of q.docs)keep(d.data())}catch(e){console.warn('day rounds',e)}
  try{const q=await s.db.collection(`data/users/${s.uid}/lists/putts`).get();for(const d of q.docs){const p=d.data();if(p?.id)PUTTS.set(p.id,p)}}catch(e){}
  loaded=true;refresh()}
function puttsLog(){const m=new Map(PUTTS);for(const p of LSg('putts',[])||[])if(p?.id&&!m.has(p.id))m.set(p.id,p);return m}
function measured(){const RP=window.__ccRecapProgress;if(!RP?.measured)return[];try{return RP.measured()}catch(e){return[]}}
const sameC=(a,b)=>{const RP=window.__ccRecapProgress;if(a.course&&a.course===b.course)return true;return RP?.sameCourse?RP.sameCourse(a,b):false};

/* every round of one day, oldest first, each in one shape */
function rounds(date){date=date||iso();keep(window.__ccRound?.live);keep(LSg('lastRound',null));
  const app=[...CACHE.values()].filter(L=>L.date===date).sort((a,b)=>(a.ts||0)-(b.ts||0));
  /* one per course: the same date and course is one round (its id is date_course), keep the newest copy */
  const byC=new Map();for(const L of app){const k=L.course;const o=byC.get(k);if(!o||(L.ts||0)>=(o.ts||0))byC.set(k,L)}
  const out=[...byC.values()].map(L=>{const done=L.holes.filter(h=>L.scores[h.n]!=null);
    return{id:L.id,src:'app',date,course:L.course,courseName:L.courseName,name:L.courseName||L.course,tee:L.tee,L,holes:L.holes,scores:L.scores,
      score:done.reduce((a,h)=>a+L.scores[h.n],0),par:done.reduce((a,h)=>a+h.par,0),tgt:done.reduce((a,h)=>a+(h.t||h.par),0),target:L.target,
      nh:done.length,of:L.holes.length,partial:done.length<L.holes.length,live:!L.done&&window.__ccRound?.live?.id===L.id,ts:L.ts||0}});
  const M=measured().filter(m=>m.date===date);
  for(const r of out)r.m=M.find(m=>sameC(m,{course:r.course,name:r.name}))||null;
  for(const m of M)if(!out.some(r=>r.m===m||sameC(m,{course:r.course,name:r.name}))&&m.strokes>0)
    out.push({id:'m|'+m.k,src:m.src,date,course:window.__ccRecapProgress?.courseId?.(m)||m.course,courseName:m.name,name:m.name,m,score:m.strokes,par:m.par||0,tgt:null,target:null,nh:m.nh,of:m.nh,ts:0});
  for(const b of LSg('b18',[])||[]){if(b?.date!==date||!(b.strokes>0))continue;const x={course:null,name:b.course};
    if(out.some(r=>sameC(x,{course:r.course,name:r.name})))continue;out.push({id:'b|'+(b.id||b.course),src:'18birdies',date,course:window.__ccRecapProgress?.courseId?.(x)||b.course,courseName:b.course,name:b.course,score:b.strokes,par:b.strokes-(b.toPar||0),tgt:null,target:null,nh:b.n||18,of:b.n||18,ts:0})}
  return out}
/* every day with more than one round, newest first */
function days(){const ds=new Set();keep(window.__ccRound?.live);keep(LSg('lastRound',null));for(const L of CACHE.values())ds.add(L.date);for(const m of measured())ds.add(m.date);
  return[...ds].filter(Boolean).sort().reverse().filter(d=>rounds(d).length>1)}

/* ---------- what the day says ---------- */
function analyse(date){const RS=rounds(date),PL=puttsLog();
  const tot={score:0,par:0,tgt:0,holes:0,allT:RS.every(r=>r.tgt!=null)};for(const r of RS){tot.score+=r.score;tot.par+=r.par;tot.holes+=r.nh;if(r.tgt!=null)tot.tgt+=r.tgt}
  /* holes against their per-hole targets, across every app round */
  const H=[];for(const r of RS)if(r.src==='app')for(const h of r.holes){const v=r.scores[h.n];if(v==null)continue;
    const fid=(r.date+'_'+r.course+'_'+h.n).replace(/[^\w-]/g,'_'),lp=PL.get(fid);
    H.push({r,h,s:v,t:h.t||h.par,x:v-(h.t||h.par),putts:r.L.putts?.[h.n]??(lp?+lp.putts:null),green:r.L.green?.[h.n]??null})}
  const bad=H.filter(o=>o.s>Math.round(o.t)).sort((a,b)=>b.x-a.x||(b.s-b.h.par)-(a.s-a.h.par)).slice(0,3);
  /* by par: where the day's strokes went against the plan */
  const par={};for(const o of H){const k=o.h.par>=5?5:o.h.par<=3?3:4;(par[k]=par[k]||{n:0,s:0,t:0,courses:new Set()});par[k].n++;par[k].s+=o.s;par[k].t+=o.t;par[k].courses.add(cname(o.r))}
  /* putts and missed greens (par-3 card, putting log) */
  const P=H.filter(o=>o.putts!=null),putts={n:P.length,tot:P.reduce((a,o)=>a+(+o.putts||0),0),three:P.filter(o=>o.putts>=3).length,courses:new Set(P.map(o=>cname(o.r)))};
  const G=H.filter(o=>o.green),miss={hit:0,short:0,long:0,left:0,right:0,on:0};for(const o of G)miss[o.green]=(miss[o.green]||0)+1;
  /* shots: strokes gained by area and the costliest across every measured round */
  const ms=RS.filter(r=>r.m),sg={tee:0,app:0,arg:0,putt:0},shots=[];
  for(const r of ms)for(const x of r.m.items){sg[x.cat]=(sg[x.cat]||0)+x.sg;if(x.sg<-0.2)shots.push({...x,rn:cname(r)})}
  shots.sort((a,b)=>a.sg-b.sg);const RP=window.__ccRecapProgress,big=shots.slice(0,3).map(x=>{let e={};try{e=RP?.explain?.(x)||{}}catch(_){}return{...x,e}});
  return{date,RS,tot,H,bad,par,putts,miss,G,ms,sg,big}}

/* practice from the whole day: the costly shots' drills plus what the scorecards say, merged by drill, top 3 */
function practiceItems(A){const m=new Map(),add=(drill,s,why)=>{const o=m.get(drill);if(o){o.s+=s;if(o.why.length<3&&!o.why.includes(why))o.why.push(why)}else m.set(drill,{drill,s,why:[why]})};
  for(const x of A.big)add(x.e?.drill||'ladder',-x.sg,`${x.rn} ${x.hole}: ${x.e?.why||'cost '+sgn(x.sg)}`);
  if(A.putts.three>=2)add('lag',0.5*A.putts.three,`${A.putts.three} three-putts ${A.putts.courses.size>1?'across':'at'} ${and([...A.putts.courses])}`);
  else if(A.putts.n>=9&&A.putts.tot/A.putts.n>1.9)add('circ',0.3*A.putts.n/9,`${(A.putts.tot/A.putts.n).toFixed(1)} putts a hole`);
  const missed=A.G.length-A.miss.hit-A.miss.on,dir=['short','long','left','right'].sort((a,b)=>A.miss[b]-A.miss[a])[0];
  if(missed>=3&&A.miss[dir]>=Math.max(2,missed*0.5))add(dir==='short'||dir==='long'?'ladder':'gate',0.25*A.miss[dir],`${A.miss[dir]} of ${missed} missed greens were ${dir}${dir==='short'?': take one more club':''}`);
  const p3=A.par[3];if(p3&&p3.n>=4&&(p3.s-p3.t)/p3.n>=0.3)add('ladder',(p3.s-p3.t)*0.5,`par 3s ${sgn((p3.s-p3.t)/p3.n)} a hole over target at ${and([...p3.courses])}`);
  return[...m.values()].sort((a,b)=>b.s-a.s).slice(0,3).map(o=>({...o,why:o.why.join('; ')}))}
function practice(date){if(!date)return null;const RS=rounds(date);if(RS.length<2)return null;const A=analyse(date),it=practiceItems(A);if(!it.length)return null;
  return{k:'day|'+date,label:`${mday(date)}, ${A.RS.map(cname).join(' + ')}`,items:it.map(o=>({drill:o.drill,s:+o.s.toFixed(2),why:o.why}))}}

/* ---------- render ---------- */
function card(r){const H=r.holes,rows=[];for(let i=0;i<H.length;i+=9)rows.push(H.slice(i,i+9));
  return rows.map(row=>`<div class="frCard">${row.map(h=>{const v=r.scores[h.n],t=Math.round(h.t||h.par),cl=v==null?'no':v>t?'up':v<t?'dn':'';return`<div class="${cl}">${h.n}<b>${v??'·'}</b></div>`}).join('')}${row.length<9?Array(9-row.length).fill('<div style="visibility:hidden"></div>').join(''):''}</div>`).join('')}
function html(date,inCard){const A=analyse(date),{RS,tot}=A;
  if(!RS.length)return`<p class="frNote">No rounds on ${esc(mday(date))}.</p>`;
  const d=Math.round(tot.score-tot.tgt);
  let o=inCard?'':`<div class="frK" id="dyTitle">${esc(wday(date))}, ${esc(mday(date))} · ${RS.length} round${RS.length>1?'s':''} · ${tot.holes} holes</div>`;
  o+=`<div class="frTop"${inCard?' style="margin-top:4px"':''}><div><div class="frBig">${tot.score}</div>${inCard?`<div class="frK">${RS.length} rounds · ${tot.holes} holes</div>`:''}</div><div class="frTopR">${tot.allT?`<div class="frK">vs targets ${Math.round(tot.tgt)}</div><div class="d ${d>0?'frBad':'frGood'}">${pm(d)}</div>`:`<div class="frK">to par</div><div class="d">${toPar(tot.score-tot.par)}</div>`}</div></div>`;
  /* each round */
  o+=`<div class="frSec" style="margin-top:10px;padding-top:2px">${RS.map(r=>{const dd=r.tgt!=null?Math.round(r.score-r.tgt):null;
    return`<div class="dyR"><div class="dyRh"><span><b>${esc(cname(r))}</b> <span class="k">${r.tee?esc(r.tee)+' tees · ':''}${r.partial?`thru ${r.nh} of ${r.of}`:r.nh+' holes'}${r.live?' · still on':''}${r.src!=='app'?' · '+(r.src==='tm'?'TrackMan':r.src==='18birdies'?'18Birdies':'shot log'):''}</span></span><span class="r">${r.score}${dd!=null?` <span class="k">vs ${Math.round(r.tgt)}</span> <span class="${dd>0?'frBad':'frGood'}">${pm(dd)}</span>`:` <span class="k">${toPar(r.score-r.par)}</span>`}</span></div>${r.src==='app'?card(r):''}</div>`}).join('')}</div>`;
  const per=RS.filter(r=>r.tgt!=null).map(r=>`${cname(r)} ${pm(Math.round(r.score-r.tgt))}`);
  if(tot.allT)o+=`<p class="frVs"><b class="${d>0?'frBad':'frGood'}">${d===0?'Right on':Math.abs(d)+(d>0?' over':' under')} your targets for the day</b>${per.length>1?`: ${esc(and(per))}`:''} · ${toPar(tot.score-tot.par)} to par</p>`;
  /* holes */
  if(A.bad.length){const lost=A.bad.reduce((a,x)=>a+x.s-Math.round(x.t),0);
    o+=`<div class="frSec"><h3>Where the day went</h3>${A.bad.map(x=>`<div class="frHl"><span><b>${esc(cname(x.r))} ${x.h.n}</b> · par ${x.h.par}${x.h.yds?`, ${Math.round(x.h.yds)} yds`:''}</span><span class="r frBad">${x.s} vs ${Math.round(x.t)}</span></div>`).join('')}<p class="frNote">${A.bad.length===1?'That hole':'Those '+A.bad.length+' holes'} cost ${lost} shot${lost===1?'':'s'} against the plan${new Set(A.bad.map(x=>x.r.id)).size>1?', spread over both rounds':''}.</p></div>`}
  else if(A.H.length)o+=`<div class="frSec"><h3>Where the day went</h3><p class="frNote" style="margin:0">No hole went over its target all day.</p></div>`;
  /* patterns across the rounds */
  const pat=[];const PN={3:'Par 3s',4:'Par 4s',5:'Par 5s'};
  for(const k of[3,4,5]){const p=A.par[k];if(!p||p.n<2)continue;const x=(p.s-p.t)/p.n;pat.push(`<div class="dyBar"><span>${PN[k]} <span class="s">${p.n} holes at ${esc(and([...p.courses]))}</span></span><span class="v">${(p.s/p.n).toFixed(1)} avg · <span class="${x>0.25?'frBad':x<-0.1?'frGood':''}">${sgn(x)} a hole vs plan</span></span></div>`)}
  if(A.putts.n)pat.push(`<div class="dyBar"><span>Putts <span class="s">${A.putts.n} holes recorded</span></span><span class="v">${A.putts.tot} · ${(A.putts.tot/A.putts.n).toFixed(1)} a hole${A.putts.three?` · <span class="frBad">${A.putts.three} three-putt${A.putts.three>1?'s':''}</span>`:''}</span></div>`);
  const missed=A.G.length-A.miss.hit-A.miss.on;if(A.G.length){const dirs=['short','long','left','right'].filter(k=>A.miss[k]).map(k=>`${A.miss[k]} ${k}`);
    pat.push(`<div class="dyBar"><span>Greens from the tee <span class="s">par-3 card, ${A.G.length} holes</span></span><span class="v">${A.miss.hit+A.miss.on} hit${missed?` · missed ${esc(dirs.join(', '))}`:''}</span></div>`)}
  if(pat.length)o+=`<div class="frSec"><h3>Across the rounds</h3><div class="dyPat">${pat.join('')}</div></div>`;
  /* strokes gained */
  if(A.ms.length){const AR={tee:'Off the tee',app:'Approach',arg:'Short game',putt:'Putting'},mx=Math.max(1,...Object.values(A.sg).map(Math.abs));
    o+=`<div class="frSec"><h3>Strokes gained, the whole day</h3>${Object.entries(AR).map(([k,l])=>{const v=A.sg[k]||0,w=Math.min(50,Math.abs(v)/mx*50);return`<div class="sgR"><span>${l}</span><span class="t"><i class="${v<0?'n':'p'}" style="width:${w.toFixed(1)}%"></i></span><span class="v${v<-0.05?' frBad':''}">${sgn(v)}</span></div>`}).join('')}<p class="frNote">${A.ms.length===RS.length?'Every round':A.ms.length+' of '+RS.length+' rounds'} measured shot by shot, against an average amateur from the same spots.</p></div>`}
  /* costliest shots */
  o+=`<div class="frSec"><h3>Costliest shots of the day</h3>`;
  if(A.big.length)o+=`<ol class="frShots">${A.big.map((x,i)=>`<li><b>${i+1}.</b> ${esc(x.rn)} ${x.hole}: ${x.e.what||esc(x.club||'')} <span class="frBad">${sgn(x.sg)}</span><div class="m">${x.e.why?'Why: '+x.e.why+'. ':''}Practice: ${esc(DRILL[x.e.drill]||x.e.drill||'')}</div></li>`).join('')}</ol>`;
  else o+=`<p class="frNote" style="margin:0">${A.ms.length?'No shot cost more than a fifth of a stroke.':'No shots logged in these rounds, so the day is read from the scorecards above. Log shots on the Play tab (or import the TrackMan round) to see the costly ones.'}</p>`;
  o+=`</div>`;
  /* practice */
  const it=practiceItems(A);
  o+=`<div class="frSec"><h3>Practice from today</h3>`;
  if(it.length)o+=`<ol class="frShots dyPr">${it.map((x,i)=>`<li><b>${i+1}. ${esc(DRILL[x.drill]||x.drill)}</b>, ${i===0?15:10} min<div class="m">${esc(x.why)}</div></li>`).join('')}</ol><p class="frNote">${Q('#pp')&&!Q('#pp').hidden?'These lead your weekly practice plan.':'These go to the top of your weekly practice plan once your 18Birdies rounds are in.'}</p>`;
  else o+=`<p class="frNote" style="margin:0">Nothing stood out across the rounds. Keep the plan you have.</p>`;
  return o+`</div>`}

/* plain text, for a message to the group */
function text(date){const A=analyse(date),{RS,tot}=A;if(!RS.length)return'';
  const l=[`${wday(date)} ${mday(date)}: ${tot.score} for ${tot.holes} holes${tot.allT?` (targets ${Math.round(tot.tgt)}, ${pm(Math.round(tot.score-tot.tgt))})`:''}`];
  for(const r of RS)l.push(`${cname(r)}: ${r.score}${r.partial?` thru ${r.nh}`:''} (${toPar(r.score-r.par)})`);
  const it=practiceItems(A);if(it.length)l.push('Work on: '+it.map(x=>DRILL[x.drill]||x.drill).join(', '));return l.join('\n')}

/* ---------- dialog ---------- */
let cur=null,opts={};
function open(date,o){date=date||iso();if(rounds(date).length<1)return false;cur=date;opts=o||{};
  Q('#dyBody').innerHTML=html(date);Q('#dyCopy').textContent='Copy';
  if(!dlg.open)dlg.showModal?dlg.showModal():dlg.setAttribute('open','');Q('#dyBody').scrollTop=0;pub(date);return true}
function close(){if(dlg.open)dlg.close?dlg.close():dlg.removeAttribute('open')}
function pub(date){const p=practice(date),RP=window.__ccRecapProgress;if(p){window.__ccRecap=p;dispatchEvent(new CustomEvent('cc:recap',{detail:p}))}try{RP?.draw?.()}catch(e){}}
Q('#dyDone').addEventListener('click',()=>{const home=opts.home;close();if(home)window.__ccWelcome?.open?.()});
Q('#dyGame').addEventListener('click',()=>{close();Q('nav [data-tab=game]')?.click();window.__ccSec?.('last',true);setTimeout(()=>{sel=cur;mount();paintCard();Q('#dayCard')?.scrollIntoView({block:'start'})},80)});
Q('#dyCopy').addEventListener('click',async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(text(cur));b.textContent='Copied'}catch(err){b.textContent='Copy blocked'}});
dlg.addEventListener('cancel',()=>{if(opts.home)setTimeout(()=>window.__ccWelcome?.open?.(),0)});

/* ---------- My game card (Last round section), only when some day had 2+ rounds ---------- */
let sel=null;
function mount(){if(Q('#dayCard'))return true;const a=Q('#rcCard');if(!a)return false;
  a.insertAdjacentHTML('beforebegin',`<div class="card" id="dayCard" data-g="last" style="margin-top:16px" hidden><div class="row" style="justify-content:space-between;align-items:baseline;margin-top:0;flex-wrap:wrap;gap:10px"><h3 style="margin:0">Day recap</h3><label class="flt" id="dySelL">Day <select id="dySel"></select></label></div><div class="fr dy" id="dyCardBody"></div></div>`);return true}
function paintCard(){if(!mount())return;const el=Q('#dayCard'),D=days();el.hidden=!D.length;if(!D.length)return;
  if(!sel||!D.includes(sel))sel=D[0];Q('#dySelL').style.display=D.length<2?'none':'';
  Q('#dySel').innerHTML=D.map(d=>`<option value="${d}"${d===sel?' selected':''}>${esc(mday(d))}, ${esc(rounds(d).map(cname).join(' + '))}</option>`).join('');
  Q('#dyCardBody').innerHTML=html(sel,true)}
document.addEventListener('change',e=>{if(e.target.id==='dySel'){sel=e.target.value;paintCard();pub(sel)}});
document.addEventListener('click',e=>{if(e.target.closest('nav [data-tab=game]'))setTimeout(paintCard,30);const w=e.target.closest('[data-day]');if(w){e.preventDefault();window.__ccWelcome?.close?.();open(w.dataset.day,{home:true})}});

/* welcome screen: "Day recap" beside Last round when that day had more than one round */
function paintWelcome(){const e=Q('#wsLast');if(!e||e.hidden||e.querySelector('[data-day]'))return;const f=LSg('lastFinish',null);if(!f?.date||rounds(f.date).length<2)return;
  e.insertAdjacentHTML('beforeend',` · <button type="button" class="lnk wsDayL" data-day="${esc(f.date)}">Day recap (${rounds(f.date).length} rounds)</button>`)}
{const e=Q('#wsLast');if(e)new MutationObserver(()=>paintWelcome()).observe(e,{childList:true,attributes:true,attributeFilter:['hidden']})}

function refresh(){try{paintCard()}catch(e){console.warn('day card',e)}try{paintWelcome()}catch(e){}if(dlg.open&&cur)Q('#dyBody').innerHTML=html(cur)}
addEventListener('cc:roundDone',()=>{keep(LSg('lastRound',null));refresh();setTimeout(load,800)});
addEventListener('cc:shots',()=>setTimeout(refresh,50));
(async()=>{for(let i=0;i<40&&!S()?.db;i++)await new Promise(r=>setTimeout(r,250));load()})();

window.__ccDayRecap={rounds,days,open,close,practice,text,analyse,get loaded(){return loaded}};
})();
