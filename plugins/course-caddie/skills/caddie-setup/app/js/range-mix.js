/* Mixed range session: 15, 24 or 30 balls in sets of three (tee shot, approach, wedge) built from real holes. A new club and target
   every ball, one tap per set. The short version of play a course (js/course-game.js), whose club picks and windows it reuses.
   Scoring: tap how many of the three did their job, or score the whole session from a TrackMan import afterwards. TrackMan's CSV
   lists shots club by club, not in the order they were hit, so balls are matched within each club: the k-th 7 iron planned is the
   k-th 7 iron in the file, counted from the end when there are extra (warm-up) balls.
   Store: lists/rangemix/<id> {id,date,course,courseName,n,sets[{h,par,yds,b[{k,club,name,y,side,lo,hi,r}],v}],v,of,src tap|tm,tm,ts},
   LS cc_rangemix; the session in progress in LS cc_rmLive. API: window.__ccMix {open, list, calc}; event cc:rangemix. */
(()=>{
const GC=()=>globalThis.__ccGameCalc||window.__ccGame.calc;
/* small seeded generator, so the same seed always gives the same session */
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const shuf=(a,R)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
/* wedge shots of 40 to 100 yards that one of your swings covers; W = [{id,name,carry}] with part swings included */
function wedges(W){const out=[];for(let y=40;y<=100;y+=5){const c=W.reduce((a,c)=>!a||Math.abs(c.carry-y)<Math.abs(a.carry-y)?c:a,null);if(c&&Math.abs(c.carry-y)<=8)out.push({k:'wedge',club:c.id,name:c.name,y,side:10})}
  if(!out.length&&W.length){const c=[...W].sort((a,b)=>a.carry-b.carry)[0];out.push({k:'wedge',club:c.id,name:c.name,y:Math.round(c.carry),side:12})}return out}
/* B = full swings {id,name,carry,total}, W = wedge swings, H = holes {n,par,y}; count sets of three, never the same club twice running */
function build(B,W,H,count,seed){const{next,win}=GC(),R=rng(seed),P=H.filter(h=>h.par>3&&h.y>0),wd=wedges(W),out=[];if(!P.length||!wd.length)return out;let pool=[],pw=[];
  const wrap=s=>{const[lo,hi]=win(s);return{k:s.k,club:s.club,name:s.name,y:s.y,side:s.side,lo,hi}};
  for(let i=0;i<count;i++){const last=out[i-1]?.b,apps=out.slice(-2).map(s=>s.b[1].club);let best=null;if(!pool.length)pool=shuf(P,R);
    for(const h of[...pool,...shuf(P,R)]){const t=next(B,h,h.y,0,null);if(!t)return out;const a=next(B,h,t.left,1,null);if(a.club===t.club)continue;const c={h,t,a,s:(apps.includes(a.club)?2:0)+(pool.includes(h)?0:1)};if(!best||c.s<best.s)best=c;if(!c.s)break}
    if(!best)return out;pool=pool.filter(h=>h!==best.h);
    if(!pw.length)pw=shuf(wd,R);const ok=x=>x.club!==best.a.club,lw=last?.[2],w=pw.find(x=>ok(x)&&x.club!==lw?.club)||pw.find(x=>ok(x)&&x.y!==lw?.y)||wd.find(ok)||pw[0];pw=pw.filter(x=>x!==w);
    out.push({h:best.h.n,par:best.h.par,yds:best.h.y,b:[best.t,best.a,w].map(wrap),v:null})}
  return out}
/* one ball against its window: carry first, then the line */
const rate=(b,carry,side)=>carry<b.lo?'S':b.hi&&carry>b.hi?'G':Math.abs(side||0)>b.side?(side<0?'L':'R'):'ok';
/* shots = [[club,carry,total,side,totalSide],...]; returns the sets with r on every ball (null = not in the file) */
function fromTM(sets,shots){const want={},Q={},at={};for(const s of sets)for(const b of s.b)want[b.club]=(want[b.club]||0)+1;
  for(const r of shots)if(r[1]>0)(Q[r[0]]=Q[r[0]]||[]).push(r);for(const c in want)at[c]=Math.max(0,(Q[c]?.length||0)-want[c]);
  let found=0,of=0;const S=sets.map(s=>{const b=s.b.map(x=>{of++;const r=Q[x.club]?.[at[x.club]++];if(!r)return{...x,r:null};found++;return{...x,r:rate(x,r[1],r[4]??r[3]??0)}});return{...s,b,v:b.filter(x=>x.r==='ok').length}});
  return{sets:S,found,of}}
const NEED=.6;/* share of the balls that has to be in the file before it counts */
function total(d){let v=0,of=0;const K={},miss={};for(const s of d.sets){if(d.src==='tm'){for(const b of s.b)if(b.r){of++;const g=b.k==='tee'?'tee':b.k==='wedge'?'wedge':'app',x=K[g]=K[g]||[0,0];x[1]++;if(b.r==='ok'){v++;x[0]++}else if(g!=='tee')miss[b.r]=(miss[b.r]||0)+1}}else if(s.v!=null){v+=s.v;of+=s.b.length}}
  const m=Object.entries(miss).sort((a,b)=>b[1]-a[1])[0],bad=Object.values(miss).reduce((a,x)=>a+x,0);return{v,of,K,lean:m&&m[1]>=3&&m[1]>=bad*.55?{r:m[0],n:m[1],of:bad}:null}}
const calc={build,wedges,rate,fromTM,total,NEED};
if(typeof document==='undefined'){globalThis.__ccMixCalc=calc;return}

const K=window.__ccKit,{esc,btn}=K,DB=K.store('rangemix'),S=()=>window.__cc?.S,GM=()=>window.__ccGame;let L=K.LSg('rmLive',null),pick=null,rec=null;
const keep=()=>K.LSs('rmLive',L),list=()=>[...DB.list].sort((a,b)=>b.date.localeCompare(a.date)||(b.ts||0)-(a.ts||0));
const wbag=()=>[...(S()?.clubs||[]).filter(c=>/wedge$/i.test(c.id)&&c.mat>0).map(c=>({id:c.id,name:c.name+', full swing',carry:c.mat})),...(S()?.wclubs||[]).filter(c=>c.mat>0).map(c=>({id:c.base,name:c.name,carry:c.mat}))];
const LEN=[[5,'15 balls','About 10 minutes'],[8,'24 balls','About 15 minutes'],[10,'30 balls','About 20 minutes']],RT={S:'short',G:'long',L:'left',R:'right'},KT={tee:'Tee shots',app:'Approaches',wedge:'Wedges'};
const sc=d=>d.of?`${d.v} of ${d.of}`:'not scored';
document.head.insertAdjacentHTML('beforeend',`<style>
.rmB{list-style:none;margin:14px 0 0;padding:0}.rmB li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:baseline;padding:13px 0;border-bottom:1px solid var(--line)}.rmB li:last-child{border-bottom:0}
.rmB b{font-size:25px;font-weight:600;line-height:1.15}.rmB strong{font-size:25px;font-weight:300;font-variant-numeric:tabular-nums;white-space:nowrap}.rmB span{grid-column:1/-1;color:var(--mute);font-size:15px}
.rmN{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:8px}.rmN button{min-height:58px;border:1px solid var(--line);border-radius:14px;background:transparent;color:var(--ink);font:inherit;font-size:21px;font-weight:600;cursor:pointer}
</style>`);
const D=K.dialog('rmDlg',(k,b)=>{
  if(k==='go')return start(+b.dataset.n);if(k==='resume')return play();if(k==='new'){L=null;keep();return intro()}
  if(k==='n'){L.sets[L.i].v=b.dataset.v===''?null:+b.dataset.v;L.i++;keep();return L.i>=L.sets.length?done():play()}
  if(k==='undo'){L.i--;L.sets[L.i].v=null;keep();return play()}
  if(k==='end'){if(!L.i){L=null;keep();return D.close()}L.sets=L.sets.slice(0,L.i);return done()}
  if(k==='tm')return tmPick(b.dataset.id||rec?.id);if(k==='tmgo')return tmScore();if(k==='data'){D.close();document.querySelector('nav [data-tab=data]')?.click()}});
D.el.addEventListener('change',e=>{if(e.target.dataset.f==='c')pick=e.target.value;if(e.target.dataset.f==='s')tmPick(rec.id,e.target.value)});
D.el.addEventListener('close',()=>card());
function course(){const C=GM().courses(),id=pick||list()[0]?.course||S()?.course?.id;return C.find(c=>c.id===id)||C[0]}
function start(n){const c=course();if(!c)return;const tee=GM().teeFor(c),H=[...GM().holes(c,tee,false),...(c.holes.length>=18?GM().holes(c,tee,true):[])],sets=build(GM().bag(),wbag(),H,n,Date.now()%1e9);
  if(sets.length<n)return D.show('<h2 id="rmDlgT">Mixed range session</h2><p>There aren’t enough different clubs in your bag here to mix this course. Try another course.</p>',btn('new','Back',1));
  L={id:'rm-'+Date.now().toString(36),date:K.iso(),course:c.id,courseName:c.name,i:0,sets};keep();play()}
function intro(){const T='<h2 id="rmDlgT">Mixed range session</h2>';
  if(GM().bag().length<4||!wbag().length)return D.show(T+'<p>This picks a club for every ball from your TrackMan distances. Import your TrackMan sessions first, with at least one wedge.</p>',btn('close','Close')+btn('data','Load my data',1));
  if(L?.i<L?.sets?.length)return D.show(T+`<p>You’re on set ${L.i+1} of ${L.sets.length} from ${esc(L.courseName)}.</p>`,btn('new','Start over')+btn('resume','Carry on',1));
  const c=course();if(!c)return D.show(T+'<p>Add a course with yardages first.</p>',btn('close','Close',1));
  D.show(T+`<p>Real holes in sets of three: tee shot, approach, wedge. You change club and target on every ball, then tap once per set.</p><ul class="dcL">${LEN.map(([n,t,s])=>`<li><button type="button" data-k="go" data-n="${n}"><span>${t}<span>${s}</span></span><em>Start</em></button></li>`).join('')}</ul>
  <div class="dcF"><label>Holes from<select data-f="c">${GM().courses().sort((a,b)=>a.name.localeCompare(b.name)).map(x=>`<option value="${esc(x.id)}"${x.id===c.id?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label></div><p class="muted" style="margin-top:14px">Warm up first. To have TrackMan score it, start a new TrackMan session after your warm-up and change the club on its screen too.</p>`,btn('close','Not now'))}
const LAB={tee:'Tee shot',lay:'Second shot',app:'Approach',wedge:'Wedge'};
function play(){const s=L.sets[L.i];if(!s)return intro();
  D.show(`<h2 id="rmDlgT">Set ${L.i+1} of ${L.sets.length}</h2><p class="muted">Hole ${s.h} at ${esc(L.courseName)}, par ${s.par}, ${s.yds} yards</p><ol class="rmB">${s.b.map(b=>`<li><b>${esc(b.name.replace(/, full swing$/,''))}</b><strong>${b.y} yds</strong><span>${LAB[b.k]}. Carry ${b.hi?`${b.lo} to ${b.hi}`:`${b.lo} or more`}, within ${b.side} yards of your line</span></li>`).join('')}</ol>
  <p style="margin-top:12px;font-weight:600" id="rmQ">How many did their job?</p><div class="rmN" role="group" aria-labelledby="rmQ">${[0,1,2,3].map(v=>`<button type="button" data-k="n" data-v="${v}">${v}</button>`).join('')}</div>`,btn('end','Stop')+(L.i?btn('undo','Undo'):'')+btn('n','Skip, TrackMan scores it',0,' data-v=""'))}
function finish(d){const t=total(d);d.v=t.v;d.of=t.of;DB.put(d);dispatchEvent(new CustomEvent('cc:rangemix',{detail:d}));return d}
function done(){const src=L.sets.some(s=>s.v!=null)?'tap':null,d=finish({id:L.id,date:L.date,course:L.course,courseName:L.courseName,n:L.sets.length*3,sets:L.sets,src});L=null;keep();result(d)}
function result(d){rec=d;const t=total(d),was=list().find(x=>x.id!==d.id&&x.of&&(x.date<d.date||(x.date===d.date&&(x.ts||0)<(d.ts||0)))),pc=x=>Math.round(x.v/x.of*100)+'%';
  D.show(`<h2 id="rmDlgT">${d.of?'Session done':'Ready for TrackMan'}</h2>${d.of?`<div class="dcBig">${d.v}<small> of ${d.of} did their job</small></div><p>${pc(d)}${was?`, against ${pc(was)} last time (${esc(K.dayT(was.date))})`:'. Next time you’ll see it against this one'}.</p>`:`<p>${d.n} balls saved. Import today’s TrackMan session and the app scores every ball.</p>`}
  ${d.src==='tm'?`<div class="dcB">${Object.entries(KT).filter(([k])=>t.K[k]).map(([k,n])=>`<div style="grid-template-columns:104px minmax(0,1fr) 44px"><span>${n}</span><i style="width:${Math.max(4,t.K[k][0]/t.K[k][1]*100)}%"></i><b>${t.K[k].join('/')}</b></div>`).join('')}</div>${t.lean?`<p>${t.lean.n} of ${t.lean.of} missed approaches and wedges were <b>${RT[t.lean.r]}</b>.</p>`:''}`:d.of?'<p class="muted">Expect a lower share than when you hit one club over and over. That’s normal, and closer to the course.</p>':''}`,(d.src==='tm'?'':btn('tm','Score from TrackMan'))+btn('close','Done',1))}
/* sessions from that day on, best match first */
function cands(d){return(S()?.imported||[]).filter(s=>s.date>=d.date&&K.days(d.date,s.date)<=1).map(s=>({s,m:fromTM(d.sets,s.shots||[])})).sort((a,b)=>b.m.found-a.m.found||Math.abs(a.s.shots.length-d.n)-Math.abs(b.s.shots.length-d.n))}
let sel=null;
function tmPick(id,sid){const d=DB.list.find(x=>x.id===id);if(!d)return;rec=d;const C=cands(d),c=C.find(x=>x.s.id===sid)||C[0];sel=c||null;const T='<h2 id="rmDlgT">Score from TrackMan</h2>';
  if(!c)return D.show(T+`<p>No TrackMan session from ${esc(K.dayT(d.date))} is loaded yet. Import it on the Data page, then come back to this session on My game, Practice.</p>`,btn('close','Later')+btn('data','Go to Data',1));
  const ok=c.m.found>=c.m.of*NEED;D.show(T+`<div class="dcF"><label>TrackMan session<select data-f="s">${C.map(x=>`<option value="${esc(x.s.id)}"${x===c?' selected':''}>${esc(x.s.date)}, ${x.s.shots.length} shots</option>`).join('')}</select></label></div><p style="margin-top:14px">It has <b>${c.m.found} of your ${c.m.of} balls</b> with the right club.</p>${ok?`<p class="muted">Extra balls with the same club count as warm-up.</p>`:'<p class="dcWarn">That’s too few to score fairly. Pick another session, or keep the score you tapped. TrackMan needs the club changed on its screen before each ball.</p>'}`,btn('close','Cancel')+btn('tmgo','Score it',1,ok?'':' disabled'))}
function tmScore(){if(!sel||!rec)return;result(finish({...rec,sets:sel.m.sets,src:'tm',tm:sel.s.id}))}
/* the shared card on My game, Practice: js/course-game.js draws it and leaves #rmSlot for this session */
function card(){const c=document.querySelector('#rmSlot');if(!c)return;const A=list(),w=A.find(d=>!d.of&&K.days(d.date,K.iso())<=14);
  c.innerHTML=`<p style="margin:12px 0 0"><b style="font-weight:600">Mixed range session.</b> <span class="muted">15 to 30 balls in sets of three from real holes. One tap per set.</span></p>${A.some(d=>d.of)?`<p style="margin:8px 0 0">${A.filter(d=>d.of).slice(0,3).map(d=>`<span class="pill num">${esc(K.dayT(d.date))}: ${sc(d)}</span>`).join(' ')}</p>`:''}<div class="dcBtns"><button type="button" class="btn pri" data-rm="open">${L?.i<L?.sets?.length?'Carry on':'Start a mixed session'}</button>${w?`<button type="button" class="btn" data-rm="tm" data-id="${esc(w.id)}">Score ${esc(K.dayT(w.date))} from TrackMan</button>`:''}</div>`}
function open(){const m=document.querySelector('#mcMenu');if(m?.open)m.close();const p=document.querySelector('#pm');if(p&&!p.hidden)window.__ccPractice?.close?.();intro()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(!b)return;b.dataset.rm==='tm'?tmPick(b.dataset.id):open()});
/* practice mode's first screen offers it too */
const pm=document.querySelector('#pmIn');if(pm)new MutationObserver(()=>{const g=pm.querySelector('.pmGo');if(!g||!pm.querySelector('[data-pm-score]')||pm.querySelector('[data-rm]'))return;g.insertAdjacentHTML('beforebegin','<button class="pmSec" type="button" data-rm="open">Mixed session: new club every ball</button>')}).observe(pm,{childList:true});
DB.on(card);addEventListener('cc:gamecard',card);card();
window.__ccMix={open,list,calc};
})();
