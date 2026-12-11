/* Pre-round putting warm-up: a 10-minute lag-first routine on the practice green, one tap per ball.
   Tailored from the putting log (lag distances where the golfer loses most). Reads today's green speed vs the stroke
   and passes a one-line reminder to the putting entry on Play (window.__ccWarm, shown by putting-log.js).
   Saved privately: db data/users/<id>/lists/puttwarm/<date>, LS cc_pwarm. Card #pwCard on My game > Putting. */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=x=>String(x).padStart(2,'0'),day=()=>{const d=new Date();return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const W={list:[],db:null,uid:null,run:null};
try{W.list=JSON.parse(localStorage.getItem('cc_pwarm')||'[]')}catch(e){}
const saveLocal=()=>{try{localStorage.setItem('cc_pwarm',JSON.stringify(W.list))}catch(e){}};
const col=()=>W.db.collection(`data/users/${W.uid}/lists/puttwarm`);

document.head.insertAdjacentHTML('beforeend',`<style>
#pwDlg{padding:0;border:0;outline:none;border-radius:22px;width:min(460px,100vw);max-width:100vw;max-height:100dvh;background:var(--bg);color:var(--ink);overflow:auto}
#pwDlg::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:520px){#pwDlg{border-radius:0;width:100vw;height:100dvh}}
.pw{padding:18px 18px 8px}.pw h2{font-size:22px;font-weight:600;margin:0}.pw .sub{color:var(--mute);font-size:14px;margin:4px 0 0;line-height:1.4}
.pwSteps{display:flex;gap:4px;margin:14px 0 0}.pwSteps i{flex:1;height:4px;border-radius:2px;background:var(--line)}.pwSteps i.on{background:var(--acc)}
.pwH{font-size:13px;color:var(--mute);margin:16px 0 2px}.pwT{font-size:19px;font-weight:600;margin:0}.pwHow{font-size:14px;line-height:1.45;margin:6px 0 0}
.pwBall{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}
.pwBall b{font-size:44px;font-weight:300;line-height:.9;font-variant-numeric:tabular-nums;letter-spacing:-.03em}.pwBall span{font-size:14px;color:var(--mute)}
.pwChips{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:8px;margin-top:12px}
.pwChips button{min-height:58px;border:1px solid var(--line);border-radius:14px;background:transparent;color:var(--ink);font-size:16px;font-weight:500;cursor:pointer;line-height:1.15;padding:4px}
.pwChips button.g{border-color:var(--acc);background:var(--soft)}.pwChips button small{display:block;font-size:12px;color:var(--mute);font-weight:400}
.pwDots{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}.pwDots span{min-width:34px;height:28px;border-radius:8px;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--mute);font-variant-numeric:tabular-nums}
.pwDots span.ok{background:var(--acc);border-color:var(--acc);color:var(--accInk)}.pwDots span.bad{border-color:var(--flag);color:var(--flag)}.pwDots span.cur{border:2px solid var(--ink);color:var(--ink)}
.pwRes{margin-top:14px}.pwRes .big{font-size:20px;font-weight:600;line-height:1.3}.pwRes ul{margin:10px 0 0;padding-left:18px;line-height:1.5;font-size:15px}
.pwBar{position:sticky;bottom:0;display:flex;gap:8px;justify-content:flex-end;padding:12px 18px calc(12px + env(safe-area-inset-bottom,0px));background:var(--bg);border-top:1px solid var(--line)}.pwBar .btn{padding:8px 14px}.pwBar .sp{margin-right:auto}
#pwCard .pwStart{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:8px}
</style>`);

/* ---------- the routine, tailored from the putting log ---------- */
function lagDist(){const PL=window.__ccPutts,L=PL?PL.P.list:[];const xp=PL?PL.xp:(()=>2);
  const B=[[15,25,20],[25,40,35],[40,1e9,50]].map(([lo,hi,ft])=>{const X=L.filter(x=>x.first>lo&&x.first<=hi);return{ft,n:X.length,lost:X.reduce((s,x)=>s+x.putts-xp(x.first),0)/(X.length||1)}});
  const ok=B.filter(b=>b.n>=3).sort((a,b)=>b.lost-a.lost);
  if(!ok.length)return{a:30,b:45,why:'No lag putts in your putting log yet, so this uses 30 and 45 ft, where most three-putts start.'};
  const w=ok[0],o=w.ft===50?35:w.ft===20?35:50;
  return{a:Math.min(w.ft,o),b:Math.max(w.ft,o),why:`Your putting log loses the most from about ${w.ft} ft (${w.lost.toFixed(2)} putts over the baseline each time), so that distance gets the reps.`}}
function routine(){const L=lagDist();return{lag:L,steps:[
  {k:'ladder',t:'Speed ladder, no hole',min:3,how:'Putt to the fringe or a tee in the ground, not a cup. Change distance every ball. Tap where each one stopped against a 3 ft circle (about a putter length) around the target.',
    balls:[20,30,40,20,30,40],ch:[['short','Short','outside 3 ft'],['good','Good','inside 3 ft'],['long','Long','outside 3 ft']]},
  {k:'lag',t:'Lag to a hole',min:4,how:`Now to a real hole, ${L.a} and ${L.b} ft. Look at the hole, not the ball, on the last practice stroke. You are trying to two-putt, so a 3 ft circle is the target.`,
    balls:[L.a,L.b,L.a,L.b,L.a,L.b],ch:[['short','Short','outside 3 ft'],['in3','Inside 3 ft','or holed'],['long','Long','outside 3 ft']]},
  {k:'short',t:'3 ft circle',min:2,how:'Six balls around the hole from 3 ft, one at each spot so you see every break. Hole the last one before you walk to the tee.',
    balls:[3,3,3,3,3,3],ch:[['miss','Missed',''],['made','Holed','']]}]}}
const GOOD={ladder:'good',lag:'in3',short:'made'};
function score(r){const g=k=>r.res[k]||[];const sp=[...g('ladder'),...g('lag')],sh=sp.filter(x=>x==='short').length,lg=sp.filter(x=>x==='long').length;
  return{short:sh,long:lg,n:sp.length,lagIn:g('lag').filter(x=>x==='in3').length,lagN:g('lag').length,ladIn:g('ladder').filter(x=>x==='good').length,ladN:g('ladder').length,made:g('short').filter(x=>x==='made').length,madeN:g('short').length,speed:sh-lg>=3?-1:lg-sh>=3?1:0}}
function verdict(s){if(s.speed<0)return{big:'Greens are slower than your stroke today.',line:`Warm-up: ${s.short} of ${s.n} lag putts finished short. Add pace, roll it 2 ft past.`,tip:'Add pace on every putt over 15 ft: pick a spot 2 ft past the hole and roll it there.'};
  if(s.speed>0)return{big:'Greens are quicker than your stroke today.',line:`Warm-up: ${s.long} of ${s.n} lag putts ran long. Die them at the hole.`,tip:'On anything downhill, the hole is the far edge of your target: let it die in the front of the cup.'};
  return{big:'Your speed matches the greens today.',line:`Warm-up speed was matched (${s.short} short, ${s.long} long). Trust your stroke.`,tip:'Keep the same stroke length you used in the warm-up: it matched the greens.'}}
function setToday(){const t=W.list.find(x=>x.date===day()&&x.done);window.__ccWarm=t?{date:t.date,speed:t.speed,short:t.line}:null;window.__ccPutts?.entry()}

/* ---------- dialog ---------- */
document.body.insertAdjacentHTML('beforeend','<dialog id="pwDlg" aria-labelledby="pwTitle"><div class="pw" id="pwBody"></div><div class="pwBar" id="pwBar"></div></dialog>');
const dlg=$('#pwDlg');
function open(){const t=W.list.find(x=>x.date===day()&&x.done);
  if(t&&!W.run)W.run={...t,res:{...t.res},view:'done'};else if(!W.run||W.run.date!==day()){const R=routine();W.run={date:day(),R,res:{},i:0,view:'intro'}}
  draw();if(!dlg.open)dlg.showModal?dlg.showModal():dlg.setAttribute('open','')}
function draw(){const r=W.run,R=r.R||routine(),body=$('#pwBody'),bar=$('#pwBar');r.R=R;
  const steps=`<div class="pwSteps">${R.steps.map((s,i)=>`<i class="${r.view==='done'||i<r.i||(i===r.i&&r.view==='step')?'on':''}"></i>`).join('')}</div>`;
  if(r.view==='intro'){body.innerHTML=`<h2 id="pwTitle">Putting warm-up</h2><p class="sub">10 minutes on the practice green, lag putting first. One tap per ball; at the end you get today's green speed, and the caddie reminds you of it on every green.</p>${steps}
<ol class="pwHow" style="padding-left:18px;margin-top:14px">${R.steps.map(s=>`<li><b>${esc(s.t)}</b>, ${s.min} min, ${s.balls.length} balls</li>`).join('')}</ol><p class="sub" style="margin-top:10px">${esc(R.lag.why)}</p>`;
    bar.innerHTML='<button class="btn sp" data-pw="close">Not now</button><button class="btn pri" data-pw="go">Start</button>';return}
  if(r.view==='step'){const s=R.steps[r.i],res=r.res[s.k]||(r.res[s.k]=[]),b=res.length;
    body.innerHTML=`<h2 id="pwTitle">Putting warm-up</h2>${steps}<div class="pwH">Step ${r.i+1} of ${R.steps.length}, about ${s.min} min</div><p class="pwT">${esc(s.t)}</p><p class="pwHow">${esc(s.how)}</p>
<div class="pwBall"><b>${s.balls[b]} ft</b><span>Ball ${b+1} of ${s.balls.length}</span></div>
<div class="pwChips" role="group" aria-label="Where it finished">${s.ch.map(([v,l,sm])=>`<button data-pw="ball" data-v="${v}" class="${v===GOOD[s.k]?'g':''}">${l}${sm?`<small>${sm}</small>`:''}</button>`).join('')}</div>
<div class="pwDots" aria-label="Balls so far">${s.balls.map((ft,i)=>{const v=res[i];return`<span class="${v==null?(i===b?'cur':''):v===GOOD[s.k]?'ok':'bad'}" title="${ft} ft">${v==null?ft:v==='short'?'S':v==='long'?'L':v===GOOD[s.k]?'✓':'✗'}</span>`}).join('')}</div>`;
    bar.innerHTML=`<button class="btn sp" data-pw="close">Close</button>${b||r.i?'<button class="btn" data-pw="undo">Undo</button>':''}<button class="btn" data-pw="skip">Skip step</button>`;return}
  const s=score(r),v=verdict(s),prev=W.list.filter(x=>x.done&&x.date!==r.date),pl=prev.length?prev.reduce((a,x)=>a+(x.lagN?x.lagIn/x.lagN:0),0)/prev.length:null;
  body.innerHTML=`<h2 id="pwTitle">Putting warm-up</h2>${steps}<div class="pwRes"><div class="big">${esc(v.big)}</div><ul>
${s.n?`<li>Speed: ${s.short} short, ${s.long} long, ${s.n-s.short-s.long} good of ${s.n}.</li>`:''}
${s.lagN?`<li>Lag putts inside 3 ft: <b>${s.lagIn} of ${s.lagN}</b>${pl!=null?` (your other warm-ups average ${Math.round(pl*s.lagN*10)/10})`:''}.</li>`:''}
${s.madeN?`<li>3 footers holed: ${s.made} of ${s.madeN}.</li>`:''}</ul>
<div class="msg">${esc(v.tip)}</div><p class="sub">Each green on the Play tab shows this reminder above the putt entry for the rest of today. Log putts one by one there to see whether it holds on the course.</p></div>`;
  bar.innerHTML='<button class="btn sp" data-pw="again">Do it again</button><button class="btn pri" data-pw="close">Done</button>'}
async function store(r){const s=score(r),v=verdict(s);const doc={id:r.date,date:r.date,done:true,res:r.res,lagFt:[r.R.lag.a,r.R.lag.b],...s,line:v.line,ts:Date.now()};
  W.list=W.list.filter(x=>x.id!==doc.id);W.list.push(doc);saveLocal();setToday();card();
  if(W.db)try{await col().doc(doc.id).set(doc)}catch(e){console.warn('save warm-up',e)}}
dlg.addEventListener('click',e=>{if(e.target===dlg){dlg.close();return}const b=e.target.closest('[data-pw]');if(!b)return;const k=b.dataset.pw,r=W.run;
  if(k==='close'){dlg.close();return}
  if(k==='go'){r.view='step';r.i=0;draw();return}
  if(k==='again'){W.run={date:day(),R:routine(),res:{},i:0,view:'step'};draw();return}
  const R=r.R,s=R.steps[r.i],res=r.res[s.k]||(r.res[s.k]=[]);
  if(k==='undo'){if(res.length)res.pop();else if(r.i>0){r.i--;r.res[R.steps[r.i].k].pop()}draw();return}
  const next=()=>{if(r.i<R.steps.length-1){r.i++;draw()}else{r.view='done';draw();store(r)}};
  if(k==='skip'){next();return}
  if(k==='ball'){res.push(b.dataset.v);if(res.length>=s.balls.length)next();else draw()}});

/* ---------- entry points: phone menu, My game card, and a link in the putt entry (putting-log.js) until today's warm-up is done ---------- */
function mount(){
  if(!$('#mcMenu [data-pw-open]')){const li=$('#mcMenu [data-rp]')?.closest('li')||$('#mcMenu [data-go="plan"]')?.closest('li');li?.insertAdjacentHTML('afterend','<li><button data-pw-open="1">Putting warm-up <span>10 min</span></button></li>')}
  if(!$('#pwCard')){const pc=$('#pCard');pc?.insertAdjacentHTML('beforebegin','<div class="card" id="pwCard" style="margin-top:16px"><h3 style="margin:0">Pre-round putting warm-up</h3><div id="pwCBody"></div></div>')}
  card()}
function card(){const box=$('#pwCBody');if(!box)return;const L=W.list.filter(x=>x.done).sort((a,b)=>b.date.localeCompare(a.date)),R=routine();
  let o=`<p class="muted" style="margin:6px 0 0">Ten minutes before you tee off: a speed ladder, lag putts from ${R.lag.a} and ${R.lag.b} ft, then a 3 ft circle. It tells you whether today's greens are faster or slower than your stroke and keeps that reminder on every green.</p><div class="pwStart"><button class="btn pri" data-pw-open="1">Start warm-up</button><span class="muted">${esc(R.lag.why)}</span></div>`;
  if(L.length)o+=`<div class="scroll" style="margin-top:12px"><table class="t"><thead><tr><th>Day</th><th>Speed read</th><th>Lag inside 3 ft</th><th>Ladder good</th><th>3 footers</th></tr></thead><tbody>${L.slice(0,10).map(x=>`<tr><td><b>${esc(x.date)}</b></td><td>${x.speed<0?'Slow, add pace':x.speed>0?'Quick, die it':'Matched'}</td><td>${x.lagN?x.lagIn+' of '+x.lagN:'–'}</td><td>${x.ladN?x.ladIn+' of '+x.ladN:'–'}</td><td>${x.madeN?x.made+' of '+x.madeN:'–'}</td></tr>`).join('')}</tbody></table></div>`;
  box.innerHTML=o}
document.addEventListener('click',e=>{if(!e.target.closest('[data-pw-open]'))return;$('#mcMenu')?.open&&$('#mcMenu').close();W.run=null;open()});
mount();setTimeout(mount,0);window.addEventListener('load',mount);
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='game')card()}));
setToday();
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  W.db=db;W.uid=uid;const ss=await col().get(),remote=ss.docs.map(d=>d.data()),ids=new Set(remote.map(x=>x.id));
  for(const x of W.list)if(!ids.has(x.id)){remote.push(x);try{await col().doc(x.id).set(x)}catch(e){}}
  W.list=remote;saveLocal();setToday();card()}catch(e){console.warn('warm-up db unavailable',e)}})();
window.__ccWarmup={open,W,routine,score};
})();
