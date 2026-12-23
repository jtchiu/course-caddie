/* Plan for middle-length par 4s (340 to 400 yds, the "mid" group in js/hole-types.js).
   One hole: which club off the tee, what it leaves, the next club from the fairway and from the rough, and what to do on a day the swing is wide.
   All holes: the same line for every hole of that length the golfer has played, most-played first, with their real average.
   Everything comes from the caddie's own optimize() on the real map, so the plan and the Play card never disagree.
   Shown on Play from the tee (#mcP4 on phones, #p4Side on desktop), from the Hole types card and from All tools.
   API: window.__ccPar4 = {open(), openHole(), plan(courseId, tee, n), holes(), fits(par, yds)}. Load after js/kit.js and js/hole-types.js. */
(()=>{
const K=window.__ccKit,HT=window.__ccHoleTypes,C=()=>window.__cc||{},S=()=>C().S,Q=s=>document.querySelector(s);if(!K||!HT)return;
const esc=K.esc,[LO,HI]=HT.LEN[4],WIDE=1.5;/* WIDE: a spread that brings the model's fairway rate (about 45%) down to an ordinary amateur's on the course */
const fits=(par,y)=>par===4&&Math.round(y)>=LO&&Math.round(y)<=HI;
const pct=x=>Math.round(x*100)+'%',yd=x=>Math.round(x)+' yds',one=x=>x.toFixed(1),low=s=>s.replace(/^[A-Z](?=[a-z])/,c=>c.toLowerCase());
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]};
const holeOf=(c,n)=>c&&c.holes.find(h=>h.n===n);

/* ---------- one hole ---------- */
function on(course,tee,n,f){const s=S(),keep={course:s.course,tee:s.tee,hole:s.hole,ball:s.ball,pin:s.pin,aimAt:s.aimAt,sel:s.sel,typed:s.typed,lastRes:s.lastRes};
  const h=holeOf(course,n);Object.assign(s,{course,tee,hole:n,ball:[...(h.tees[tee]||Object.values(h.tees)[0])],pin:[...h.pin],aimAt:null,sel:null,typed:null,cache:null});
  try{return f(s,h)}finally{Object.assign(s,keep);s.cache=null}}
const clubTxt=r=>{const c=r.club,n=low(c.name.replace(/ partial$/,'')),f=c.fly||(c.swing&&c.swing!=='full'?c.carry:0);return f?`${n}, flown ${Math.round(f)}`:n};
function next(s,ends,lie){/* the caddie's club from the middle one of the finishes on that lie, or null when it rarely happens */
  const cc=C(),H=cc.holeData(),L=ends.filter(p=>cc.lieAt(p,H)===lie);if(L.length<ends.length*.08)return null;
  const P=s.pin,m=med(L.map(p=>cc.dist(p,P))),p=L.reduce((a,b)=>Math.abs(cc.dist(b,P)-m)<Math.abs(cc.dist(a,P)-m)?b:a);
  const b0=s.ball;s.ball=[...p];try{const r=cc.optimize().find(x=>x.club.id!=='Driver');return r&&!r.putt?{d:cc.dist(p,P),club:clubTxt(r),reach:r.club.total>=cc.dist(p,P)-15}:null}finally{s.ball=b0}}
function widePick(){const d0=window.__ccDay;window.__ccDay={...(d0||{}),ds:(d0?.ds||1)*WIDE};try{return C().optimize()}finally{if(d0===undefined)delete window.__ccDay;else window.__ccDay=d0}}
const memo=new Map();
function keyFor(course,tee,n){const s=S(),F=C().condF();return[course.id,window.__ccGround?.sig(course.id)||'',tee,n,JSON.stringify(holeOf(course,n).tees),JSON.stringify(window.__ccDay||0),F.mph,F.head.toFixed(1),F.cross.toFixed(1),F.T,F.firm,s.clubs.map(c=>c.id+Math.round(c.carry*10)+':'+c.shots.length).join()].join('|')}
function plan(cid,tee,n){const s=S(),course=s?.courses.find(c=>c.id===cid);if(!course||!s.clubs?.length||!holeOf(course,n))return null;
  return on(course,tee,n,(s,h)=>{const k=keyFor(course,tee,n);if(memo.has(k))return memo.get(k);
    const R=C().optimize(),t=R[0];if(!t||!t.leave)return null;
    const WR=widePick(),W=WR[0],same=WR.find(r=>r.club.id===t.club.id),drv=R.find(r=>r.club.id==='Driver'),other=R.find(r=>r.club.id!==t.club.id&&!r.club.partial);
    const o={cid,n,tee,yds:Math.round(C().teeLen(h,tee)),tid:t.club.id,club:low(t.club.name),aim:C().aimText0(t).replace(/, about \d+ yds out$/,''),leave:t.leave,fw:t.fw,trouble:t.trouble,e:t.e,
      fair:next(s,t.ends,'fairway'),rough:next(s,t.ends,'rough'),
      wide:W.club.id!==t.club.id&&(!same||same.e-W.e>=.05)?{club:low(W.club.name),leave:W.leave.mid}:null,
      other:other?{club:low(other.club.name),leave:other.leave.mid,cost:other.e-t.e}:null,
      drv:drv&&drv!==t?{cost:drv.e-t.e,trouble:drv.trouble}:null};
    if(memo.size>200)memo.clear();memo.set(k,o);return o})}
const short=p=>`${p.club[0].toUpperCase()+p.club.slice(1)}, then ${p.fair||p.rough?(p.fair||p.rough).club.replace(/, flown \d+$/,''):'the club for the yardage'} from about ${Math.round((p.fair||p.rough||{d:p.leave.mid}).d)}`;

/* ---------- the golfer's holes of this length ---------- */
function holes(){const s=S(),A=HT.last;if(!s||!A)return[];const pos=K.LSg('pos',null);
  const R=K.LSg('b18',[]).filter(r=>r.n>=9),by={};
  for(const r of R){const m=window.__ccRoundMatch?.match(r,s.courses),c=m&&m.course;if(!c)continue;const t=HT.pickTee(r,c,pos&&pos.c===c.id?pos.t:null).tee,nine=c.holes.length===9;
    (r.holes||[]).forEach((x,i)=>{if(!(x>0))return;const n=(nine?i%9:i+(m.off||0))+1,h=holeOf(c,n);if(!h||!fits(h.par,C().teeLen(h,t)))return;
      const k=c.id+'|'+t+'|'+n,o=by[k]||(by[k]={cid:c.id,course:c.name,tee:t,n,yds:Math.round(C().teeLen(h,t)),plays:0,sum:0});o.plays++;o.sum+=x})}
  return Object.values(by).map(o=>({...o,avg:o.sum/o.plays})).sort((a,b)=>b.plays-a.plays||b.avg-a.avg)}

/* ---------- screens ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
.p4St{list-style:none;margin:14px 0 0;padding:0}.p4St li{padding:14px 0;border-top:1px solid var(--line)}.p4St li:first-child{border-top:0;padding-top:4px}
.p4St .k{display:block;font-size:14px;color:var(--mute)}.p4St b{display:block;font-size:20px;font-weight:600;line-height:1.25;margin-top:2px}.p4St p{font-size:15px;margin-top:4px}
.p4L{list-style:none;margin:10px 0 0;padding:0}.p4L li{border-top:1px solid var(--line)}.p4L li:first-child{border-top:0}
.p4L button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;width:100%;min-height:64px;padding:12px 0;border:0;background:transparent;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.p4L .h{font-weight:600;font-size:16px}.p4L .a{font-size:15px;text-align:right;font-variant-numeric:tabular-nums}.p4L .t{grid-column:1/-1;font-size:15px;line-height:1.35;color:var(--mute)}
.mcP4{display:flex;width:100%;min-height:44px;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding:8px 14px;border:0;border-radius:14px;background:var(--soft);color:var(--ink);font:inherit;font-size:15px;line-height:1.25;text-align:left;cursor:pointer}
.mcP4 i{flex:none;font-style:normal;font-weight:600;color:var(--acc)}
#p4Side[hidden]{display:none}#p4Side{margin-top:12px}
</style>`);
let view='all',cur=null,run=0;
const D=K.dialog('p4Dlg',(k,b)=>{
  if(k==='all')return openAll();
  if(k==='hole'){const x=list[+b.dataset.i];cur=x;return hole(x,true)}
  if(k==='play'){D.close();C().goHole(cur.cid,cur.n)}});
D.el.addEventListener('close',()=>{run++});
let list=[];
function hole(x,back){const p=plan(x.cid,x.tee,x.n),c=S().courses.find(q=>q.id===x.cid);if(!p)return;view='hole';cur=x;run++;
  const L=[Math.min(p.leave.lo,p.leave.hi),Math.max(p.leave.lo,p.leave.hi)],mine=x.plays?x:holes().find(q=>q.cid===x.cid&&q.n===x.n&&q.tee===x.tee);
  const second=[p.fair&&`From the fairway, about ${yd(p.fair.d)}: <strong>${esc(p.fair.club)}</strong>.`,p.rough&&`From the rough, about ${yd(p.rough.d)}: <strong>${esc(p.rough.club)}</strong>.`].filter(Boolean).join(' ');
  let why=`${pct(p.fw)} of these finish on the fairway, ${pct(p.trouble)} in trees, sand or water.`;
  if(p.drv)why+=` Driver costs about ${p.drv.cost.toFixed(2)} strokes more here: ${pct(p.drv.trouble)} of them finish in trouble.`;
  else if(p.other)why+=` The next best is ${esc(p.other.club)}, which leaves ${yd(p.other.leave)} and costs about ${p.other.cost.toFixed(2)} strokes.`;
  const safe=p.wide?`If your swing is wide that day, hit ${esc(p.wide.club)} instead. It leaves about ${yd(p.wide.leave)}.`:`Still ${esc(p.club)}, even on a day your shots spread half as wide again.`;
  D.show(`<h2 id="p4DlgT">Hole ${x.n}, ${p.yds} yds</h2><p class="muted">${esc(c.name)}, ${esc(x.tee)} tees.${mine?` You average ${one(mine.avg)} here over ${mine.plays} round${mine.plays===1?'':'s'}.`:''}</p>
  <ol class="p4St"><li><span class="k">Tee shot</span><b>${esc(p.club[0].toUpperCase()+p.club.slice(1))}</b><p>${esc(p.aim)}. Leaves about ${yd(p.leave.mid)}, usually ${Math.round(L[0])} to ${Math.round(L[1])}.</p><p class="muted">${why}</p></li>
  <li><span class="k">Second shot</span><b>${p.fair&&p.fair.reach||!p.fair&&p.rough&&p.rough.reach?'Hit the green':'Set up a short third'}</b><p>${second||'Take the club the caddie gives you from where it finishes.'}</p><p class="muted">Check the club again on Play once you know the real yardage.</p></li>
  <li><span class="k">Swing feels off</span><b>${p.wide?esc(p.wide.club[0].toUpperCase()+p.wide.club.slice(1)):'Same club'}</b><p>${safe}</p></li></ol>`,
  back?K.btn('all','All holes')+K.btn('play','Open on Play',true)+K.btn('close','Done'):K.btn('all','My other holes')+K.btn('close','Done',true))}
function openAll(){view='all';const id=++run,H=holes();list=H.slice(0,12);const s=S();
  if(!s?.clubs?.length||!H.length){D.show(`<h2 id="p4DlgT">Par 4s, ${LO} to ${HI} yards</h2><p>${!s?.clubs?.length?'Import your TrackMan sessions first. The plan comes from your own shots.':'No rounds yet on a mapped course with par 4s of this length. Import your 18Birdies rounds, or open one of these holes on Play to see its plan.'}</p>`,K.btn('close','Done',true));return}
  const n=H.reduce((a,x)=>a+x.plays,0),row=HT.last?.dims.len.find(r=>r.par===4&&r.k==='4mid'||r.k==='4mid'),av=HT.last?.avg,allOver=H.reduce((a,x)=>a+x.sum,0)/n-4;
  D.show(`<h2 id="p4DlgT">Par 4s, ${LO} to ${HI} yards</h2><p class="muted">You average ${one(4+allOver)} on them over ${n} holes played${row&&av!=null&&row.plays<n?`, and ${one(4+row.avg)} over the ${row.plays} in the rounds now counted on My game`:''}.</p><p id="p4Sum" aria-live="polite">Working out the plan for each hole…</p>
  <ul class="p4L">${list.map((x,i)=>`<li><button type="button" data-k="hole" data-i="${i}"><span class="h">${esc(x.course.replace(/ (Golf|Country) (Course|Club).*$/,''))} ${x.n}, ${x.yds} yds</span><span class="a">avg ${one(x.avg)}</span><span class="t" id="p4r${i}">…</span></button></li>`).join('')}</ul>${H.length>list.length?`<p class="muted">Your ${list.length} most played, of ${H.length}. The plan shows on Play for any other hole of this length.</p>`:''}`,K.btn('close','Done',true));
  let i=0;const P=[];const step=()=>{if(id!==run)return;if(i<list.length){const x=list[i],p=plan(x.cid,x.tee,x.n);P.push(p);const el=Q('#p4r'+i);if(el)el.textContent=p?short(p)+(p.wide?`. Swing wide? ${p.wide.club}`:''):'No plan for this hole';i++;return setTimeout(step,0)}
    const ok=P.filter(Boolean),d=ok.filter(p=>p.tid==='Driver').length,el=Q('#p4Sum');
    if(el)el.textContent=d===ok.length?'Driver is the best tee club on all of them.':d===0?'Driver is not the best tee club on any of them.':`Driver is the best tee club on ${d} of ${ok.length}. On the others the trees or the bend take it away.`};setTimeout(step,30)}
/* the hole being played, when it is this length and the ball is on the tee */
function here(){const s=S();if(!s?.course||s.typed||!s.clubs?.length||!s.lastRes?.length||s.lastRes[0].putt)return null;const h=holeOf(s.course,s.hole);if(!h||!s.ball||!fits(h.par,C().teeLen(h,s.tee))||!C().atTee(s.ball,h))return null;return{cid:s.course.id,tee:s.tee,n:h.n}}
const openHole=()=>{const x=here();if(x)hole(x)};
/* Play: one button. It is added at once and filled in after the card is on screen. */
const side=document.createElement('div');side.id='p4Side';side.hidden=true;Q('#rec')?.after(side);
let q=0;function place(){q=0;const x=here(),phone=matchMedia('(max-width:900px)').matches,body=Q('#mcBody'),old=body?.querySelector('.mcP4');
  if(!x){old?.remove();side.hidden=true;return}
  const s=S(),p0=s.lastRes[0].manual?null:s.lastRes[0],txt=()=>{const p=plan(x.cid,x.tee,x.n);if(!p)return null;const f=p.fair||p.rough;return f?`Then ${f.club.replace(/, flown \d+$/,'')} from about ${Math.round(f.d)}`:'Plan for this hole'};
  const btn=`<span>Plan for this hole</span><i>Open</i>`;
  if(phone){if(!body?.querySelector('.mcCarry')||old)return;const b=document.createElement('button');b.type='button';b.className='mcP4';b.dataset.p4='1';b.innerHTML=btn;body.append(b);side.hidden=true;
    setTimeout(()=>{if(b.isConnected){const t=txt();if(t)b.firstElementChild.textContent=t}},60)}
  else{side.hidden=false;const k=x.cid+x.tee+x.n+(p0?.e||'');if(side.dataset.k!==k){side.dataset.k=k;side.innerHTML=`<button type="button" class="mcP4" data-p4="1">${btn}</button>`;const b=side.firstElementChild;setTimeout(()=>{if(b.isConnected){const t=txt();if(t)b.firstElementChild.textContent=t}},60)}}}
const later=()=>{if(!q)q=requestAnimationFrame(place)};
for(const el of[Q('#rec'),Q('#mcBody')])if(el)new MutationObserver(later).observe(el,{childList:true});
document.addEventListener('click',e=>{if(e.target.closest('[data-p4]'))openHole();else if(e.target.closest('[data-p4all]'))openAll()});
window.__ccPar4={open:openAll,openHole,plan,holes,fits};later();
})();
