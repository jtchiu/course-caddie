/* Today's round: pre-round check-in, morning strategy sheet, live tracker vs the plan.
   Check-in: how you feel + warm-up miss set window.__ccDay {dk distance, ds spread, dx yds right per 100 yds carry},
   which index.html's condF()/condClub() apply to every club (Play picks and the game plan). It only counts on the day it was made.
   Sheet: the game plan (window.__cc.gpPlan) gives expected strokes per hole; target = plan blended with your 18Birdies scoring.
   Tracker: one tap per hole for your score; strokes vs the per-hole target, with a nudge when you're chasing or protecting.
   Pace: after each hole, projected finish = strokes so far + your usual score on the holes left (18Birdies per-hole average here,
   else the plan's hole-by-hole shape scaled to your average), with today's form counted a little more each hole. Shown vs target, average and handicap.
   Storage: db data/users/<id>/lists/liverounds/<date_course> and LS cc_live / cc_checkin. */
(()=>{
const Q=s=>document.querySelector(s),mq=matchMedia('(max-width:900px)');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{v==null?localStorage.removeItem('cc_'+k):localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const C=()=>window.__cc||{},S=()=>C().S;
const iso=d=>{const x=d||new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const sg=x=>{const r=Math.round(x);return r>0?'+'+r:r<0?'−'+(-r):'0'};

/* ---------- check-in ---------- */
const FEEL=[['sharp','Locked-in',{ds:.95},'tighter pattern'],['normal','Normal',{},''],['off','A bit off',{ds:1.12},'pattern 12% wider'],['stiff','Stiff or tired',{dk:.97,ds:1.06},'3% shorter, a little wider']];
const MISS=[['none','Solid',{},''],['right','Right',{dx:2},'misses drift right, so aims sit left'],['left','Left',{dx:-2},'misses drift left, so aims sit right'],['both','Both ways',{ds:1.15},'misses go both ways, so the pattern is 15% wider and aims favour the middle'],['contact','Fat or thin',{dk:.985,ds:1.06},'a bit shorter and less even']];
let CK=LSg('checkin',null);
function applyDay(){const on=CK&&CK.date===iso()&&(CK.feel!=='normal'||CK.miss!=='none');
  if(!on){window.__ccDay=null;window.__ccDayTxt='';return}
  const f=FEEL.find(x=>x[0]===CK.feel)||FEEL[1],m=MISS.find(x=>x[0]===CK.miss)||MISS[0],d={dk:(f[2].dk||1)*(m[2].dk||1),ds:(f[2].ds||1)*(m[2].ds||1),dx:(f[2].dx||0)+(m[2].dx||0)};
  window.__ccDay=d;window.__ccDayTxt=[f[0]!=='normal'?'feeling '+f[1].toLowerCase()+' ('+f[3]+')':'',m[0]!=='none'?'warm-up miss '+m[1].toLowerCase()+' ('+m[3]+')':''].filter(Boolean).join(', ')}
applyDay();

/* ---------- live round ---------- */
let LIVE=LSg('live',null);if(LIVE&&LIVE.date!==iso()&&!LIVE.done){/* yesterday's round stays in the db; start fresh */LIVE=null;LSs('live',null)}
let saveT=0;
function save(){LSs('live',LIVE);if(!LIVE)return;const snap=JSON.parse(JSON.stringify(LIVE));/* snapshot: endRound() clears LIVE right after, and done:true must still reach the db */
  if(saveT&&save.id!==snap.id)flushSave();clearTimeout(saveT);save.id=snap.id;save.snap=snap;saveT=setTimeout(flushSave,snap.done?0:400)}
async function flushSave(){const snap=save.snap;saveT=0;save.snap=null;const s=S();if(!s?.db||!snap)return;try{await s.db.collection(`data/users/${s.uid}/lists/liverounds`).doc(snap.id).set(snap)}catch(e){console.warn('live round',e)}}
async function pull(){/* another device may have started today's round */for(let i=0;i<20&&!S()?.db;i++)await new Promise(r=>setTimeout(r,500));const s=S();if(!s?.db)return;
  try{const q=await s.db.collection(`data/users/${s.uid}/lists/liverounds`).get(),docs=q.docs.map(d=>d.data()).filter(r=>r.date===iso()&&!r.done).sort((a,b)=>(b.ts||0)-(a.ts||0));
    const r=docs[0];if(r&&(!LIVE||LIVE.id!==r.id||(r.ts||0)>(LIVE.ts||0))){LIVE=r;LSs('live',LIVE);strip()}}catch(e){console.warn('live rounds',e)}}

/* ---------- the plan ---------- */
/* Tampa run: your TrackMan course rounds at this course come first (Karoo) */
function trHist(c){const L=window.__ccCourseRounds?.rounds?.()||[],fc=C()?.findCourse;if(!L.length||!fc)return null;const tot=[],ws=[];
  for(const R of L){const m=fc(R.course);if(!m||(m.id!==c.id&&m.id!==c.from&&c.from!==m.id))continue;const ix=k=>R.columns.indexOf(k),hs=new Set();let n=0;
    for(const row of R.rows){hs.add(row[ix('hole')]);const cl=(row[ix('club')]||'').toLowerCase(),a=parseFloat(row[ix('auto_finish')]);n+=cl==='auto'?(a||0):cl==='penalty'?(a||1):1}
    if(hs.size===c.holes.length){tot.push(n);ws.push(window.__ccRW?window.__ccRW.w(R.date,'round'):1)}}
  const W=ws.reduce((a,b)=>a+b,0);/* recent rounds count more */
  return tot.length?{v:W>0?tot.reduce((a,b,i)=>a+b*ws[i],0)/W:tot.reduce((a,b)=>a+b,0)/tot.length,src:`your TrackMan round${tot.length>1?'s':''} here (${tot.join(', ')}${tot.length>1&&window.__ccRW?.mode!=='off'?', newest counts most':''})`}:null}
function hist(c,ns){/* how you score in real rounds: 18Birdies on this course, else your recent 18Birdies average over par.
   TrackMan rounds are simulator rounds: they show ball-striking potential, not on-course scoring (Justin, Dec 11), so they never set the target. */
  const HS=ns?c.holes.filter(h=>ns.includes(h.n)):c.holes;/* ns: only these holes (a 9-hole round) */
  const f=window.__ccB18Hole;if(f){const hs=HS.map(h=>f(c.id,h.n));if(hs.every(h=>h&&h.avg>0))return{v:hs.reduce((s,h)=>s+h.avg,0),src:'your 18Birdies average on this course',real:true}}
  const A=window.__ccPlan?.A;if(A&&A.toPar!=null){const par=HS.reduce((s,h)=>s+h.par,0);const yd=HS.reduce((s,h)=>s+(h.yds?.[S().tee]||Object.values(h.yds||{})[0]||0),0),k=Math.min(HS.length/18,yd?yd/6300:1);/* a par-3 course is scaled by its length, not its hole count */
    return{v:par+A.toPar*k,src:'your real rounds (+'+(Math.round(A.toPar*10)/10)+' per 18 in 18Birdies'+(k<HS.length/18-.05?', scaled to this short course':'')+')',real:true}}
  return null}
const W_REAL=.75;/* target = 75% how you really score + 25% the caddie's plan from your shots */
function sheet(o){const s=S(),c=s.course;let plan=C().gpPlan();if(!plan?.length)return null;
  const nine=o?.nine&&c.holes.length===18?o.nine:null;if(nine)plan=plan.filter(p=>nine==='front'?p.n<=9:p.n>9);/* 9-hole round: front or back */
  const par=plan.reduce((a,p)=>a+p.par,0),exp=plan.reduce((a,p)=>a+(p.exp||p.par),0),H=hist(c,nine?plan.map(p=>p.n):null),T=nine?null:trHist(c);
  if(H&&T)H.sim={v:+T.v.toFixed(1),src:T.src};
  const target=Math.round(H?W_REAL*H.v+(1-W_REAL)*exp:exp),T1=window.__ccGoals.split(plan,target);/* whole strokes per hole that add up to the target */
  const holes=plan.map((p,i)=>({n:p.n,par:p.par,yds:p.yds,t:T1[i],exp:p.exp||p.par,a:p.shots[0]?{club:p.shots[0].club,aim:p.shots[0].aim}:null}));
  const by=[...holes].sort((x,y)=>(y.exp-y.par)-(x.exp-x.par)),danger=by.slice(0,2),chance=[...holes].filter(h=>!danger.includes(h)).sort((x,y)=>(x.exp-x.par)-(y.exp-y.par))[0];
  return{course:c.id,courseName:c.name,tee:s.tee,nine,par,exp:+exp.toFixed(1),hist:H,target,holes,keys:[...danger.map(h=>({...h,kind:'danger'})),...(chance?[{...chance,kind:'chance'}]:[])]}}
const shotTxt=a=>a?`<b>${esc(a.club)}</b> ${esc(a.aim)}`:'';
const tgtWord=(t,par)=>{const o=t-par;return o<=-.65?'birdie':o<.35?'par':o<1.35?'bogey':o<2.35?'double':'triple'};

/* ---------- styles + elements ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
#rpDlg{padding:0;border:0;outline:none;border-radius:22px;width:min(460px,100vw);max-width:100vw;max-height:100dvh;background:var(--bg);color:var(--ink);overflow:auto}
#rpDlg::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:520px){#rpDlg{border-radius:0;width:100vw;height:100dvh}}
.rp{padding:18px 18px 8px}.rp h4{font-size:13px;font-weight:600;margin:14px 0 6px;color:var(--mute)}
.rpChips{display:flex;flex-wrap:wrap;gap:6px}.rpChips button{min-height:40px;padding:0 14px;border:1px solid var(--line);border-radius:99px;background:transparent;font-size:15px;font-weight:500;cursor:pointer;color:var(--ink)}
.rpChips button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
.rpEff{font-size:13px;color:var(--mute);margin:8px 0 0;line-height:1.4}
.rpT{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}
.rpT b{font-size:48px;font-weight:300;line-height:.9;font-variant-numeric:tabular-nums;letter-spacing:-.03em}.rpT .muted{font-size:13px;text-align:right;line-height:1.35}
.rpK{list-style:none;margin:8px 0 0;padding:0}.rpK li{display:grid;grid-template-columns:40px minmax(0,1fr);gap:10px;padding:9px 0;border-bottom:1px solid var(--line)}
.rpK .n{display:flex;flex-direction:column;align-items:center;font-size:11px;color:var(--mute);line-height:1.25}.rpK .n b{font-size:20px;font-weight:500;color:var(--ink)}
.rpK .w{font-size:12px;letter-spacing:.06em;text-transform:uppercase;font-weight:600;color:var(--bad)}.rpK .w.ok{color:var(--acc)}
.rpK .s{font-size:15px;line-height:1.3}.rpK .s b{color:var(--acc);font-weight:600}.rpK .m{font-size:13px;color:var(--mute);line-height:1.35}
.rpBar{position:sticky;bottom:0;display:flex;gap:8px;justify-content:flex-end;padding:12px 18px calc(12px + env(safe-area-inset-bottom,0px));background:var(--bg);border-top:1px solid var(--line)}.rpBar .btn{padding:8px 14px}
.rpBar .sp{margin-right:auto}
#rpStrip{border:1px solid var(--line);border-radius:14px;padding:8px 10px 8px 12px;margin-top:10px;font-size:14px;line-height:1.35}
.rpPace{margin-top:4px;font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums}.rpPace b{color:var(--ink);font-size:15px;font-weight:600}.rpPace em{font-style:normal;font-weight:600;color:var(--ink)}.rpPace em.up{color:var(--bad)}.rpPace em.dn{color:var(--acc)}
#rpStrip[hidden],#rpChipsRow[hidden]{display:none}
/* scorecard: one button per hole, front and back nine, usual card marks (circle under par, square over) */
#scDlg{padding:0;border:0;outline:none;border-radius:22px;width:min(560px,100vw);max-width:100vw;max-height:100dvh;background:var(--bg);color:var(--ink);overflow:auto}
#scDlg::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:900px){#scDlg{border-radius:0;width:100vw;height:100dvh}#scDlg[open]{display:flex;flex-direction:column}#scBody{flex:1 0 auto}}
.scSum{display:flex;align-items:flex-end;gap:14px;margin:14px 0 4px}.scSum b{font-size:56px;font-weight:300;line-height:.9;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.scSum span{font-size:15px;line-height:1.4}
.scN{margin-top:16px}.scN h4{display:flex;justify-content:space-between;margin:0 0 6px;font-size:14px}.scN h4 b{color:var(--ink);font-variant-numeric:tabular-nums}
.scG{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--panel)}
.scG button{display:flex;flex-direction:column;align-items:center;gap:3px;min-height:92px;padding:8px 0;border:0;border-left:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-size:14px;font-variant-numeric:tabular-nums;cursor:pointer}
.scG button:first-child{border-left:0}.scG button[aria-pressed=true]{background:var(--soft);box-shadow:inset 0 -3px 0 var(--acc)}.scG button:focus-visible{outline:2px solid var(--acc);outline-offset:-3px}
.scG .h{font-weight:600}.scG .p{font-size:12px;color:var(--mute)}
.scG .v{display:grid;place-items:center;width:28px;height:28px;margin-top:3px;font-size:17px;font-weight:500;border:1.5px solid transparent}
.scG .v.e{color:var(--mute)}.scG .v.u1,.scG .v.u2{border-color:var(--acc);border-radius:50%}.scG .v.o1,.scG .v.o2{border-color:var(--mute)}.scG .v.u2,.scG .v.o2{outline:1.5px solid currentColor;outline-offset:2px;width:22px;height:22px;margin:6px 0 3px}.scG .v.o2{color:var(--bad);border-color:currentColor}
.scE{margin-top:16px;padding:14px;border-radius:16px;background:var(--soft)}.scE p{margin:0 0 10px;font-size:15px}.scE p b{font-size:17px}
.scE .rpChips button{min-width:46px;min-height:46px;padding:0;font-size:17px;background:var(--panel)}.scE .rpChips button.par{border-color:var(--acc)}.scE .rpChips button[aria-pressed=true]{background:var(--acc)}
.scE .scA{display:flex;gap:8px;margin-top:12px}.scE .scA .btn{min-height:44px}
.rpRow{display:flex;align-items:center;gap:8px}.rpRow .st{flex:1;min-width:0}.rpRow .st b{display:block;font-size:17px;line-height:1.25;font-variant-numeric:tabular-nums}.rpRow .st small{display:block;font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums}.rpRow .st small::first-letter{text-transform:uppercase}
.rpRow button{min-height:38px;padding:0 14px;border:0;border-radius:99px;background:var(--acc);color:var(--accInk);font-weight:500;font-size:14px;cursor:pointer;white-space:nowrap}
.rpRow button.q{background:transparent;color:var(--ink);border:1px solid var(--line)}
.rpNudge{margin-top:6px;padding-left:8px;border-left:2px solid var(--flag);font-size:13px}.rpNudge.ok{border-left-color:var(--acc)}.rpNudge b{color:var(--acc)}
#rpChipsRow{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin-top:8px}#rpChipsRow button{min-height:48px;padding:0;border:1px solid var(--line);border-radius:12px;background:transparent;font-size:17px;font-weight:500;cursor:pointer;color:var(--ink);font-variant-numeric:tabular-nums}
#rpChipsRow button.par{border-color:var(--acc)}#rpChipsRow button.sug{background:var(--soft);border:2px solid var(--acc);font-weight:700}.rpLg{grid-column:1/-1;margin:3px 0 0;font-size:14px;line-height:1.35}
.rpTk{display:flex;align-items:flex-end;gap:3px;height:10px;margin-top:8px}.rpTk i{flex:1;height:3px;border-radius:2px;background:var(--line)}.rpTk .t{height:5px;background:var(--acc);opacity:.55}.rpTk .u{height:5px;background:var(--acc)}.rpTk .o{height:10px;background:var(--bad)}.rpTk .c{box-shadow:0 0 0 1.5px var(--ink)}
#rpChipsRow button[aria-pressed=true]{background:var(--acc);color:var(--accInk);border-color:var(--acc)}
@media(max-width:900px){.mc #rpStrip{margin:0 0 10px;border-radius:12px}}
@media(max-width:900px){#rpBtn{display:none}.mc .rpX{display:none}}
</style>`);
Q('#planBtn2')?.insertAdjacentHTML('afterend','<button class="btn" id="rpBtn" title="Check in, see today\'s target and key holes, then track your score">Today</button>');
document.body.insertAdjacentHTML('beforeend','<dialog id="rpDlg" aria-labelledby="rpTitle"><div class="rp" id="rpBody"></div><div class="rpBar" id="rpBar"></div></dialog>');
document.body.insertAdjacentHTML('beforeend','<dialog id="scDlg" aria-labelledby="scT"><div class="rp" id="scBody"></div><div class="rpBar" id="scBar"></div></dialog>');
const strEl=document.createElement('div');strEl.id='rpStrip';strEl.hidden=true;strEl.setAttribute('aria-live','polite');
function place(){if(mq.matches&&Q('#mc')){const b=Q('#mcBody');if(strEl.parentNode!==Q('#mc'))Q('#mc').insertBefore(strEl,b)}else{const p=Q('.side .picks');if(p&&strEl.previousSibling!==p)p.after(strEl)}}
place();mq.addEventListener('change',place);
{const li=Q('#mcMenu [data-go="plan"]')?.closest('li');if(li)li.insertAdjacentHTML('beforebegin','<li id="scMenuLi" hidden><button data-sc-open="1">Scorecard</button></li><li><button data-rp="1">Today: check-in and target <span id="rpMenuNm"></span></button></li>')}
Q('#mcMenu')?.addEventListener('click',e=>{if(e.target.closest('[data-sc-open]')){Q('#mcMenu').close();cardOpen();return}if(!e.target.closest('[data-rp]'))return;Q('#mcMenu').close();open()});

/* ---------- dialog ---------- */
const dlg=Q('#rpDlg');
function chips(list,cur,attr){return`<div class="rpChips" role="group">${list.map(x=>`<button type="button" data-${attr}="${x[0]}" aria-pressed="${x[0]===cur}">${x[1]}</button>`).join('')}</div>`}
let ckOpen=false;
const ckTxt=ck=>{const f=FEEL.find(x=>x[0]===ck.feel)||FEEL[1],m=MISS.find(x=>x[0]===ck.miss)||MISS[0];return`${esc(f[1])}, ${m[0]==='none'?'solid contact':'missing '+esc(m[1].toLowerCase())}`};
function renderDlg(){const s=S();if(!s?.course){Q('#rpBody').innerHTML='<p>Loading…</p>';return}
  const ck=CK&&CK.date===iso()?CK:{feel:'normal',miss:'none'},liveHere=LIVE&&!LIVE.done&&LIVE.course===s.course.id;
  let h=`<div class="gph"><div><div class="gpk">Today · ${new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</div><h3 id="rpTitle">${esc(s.course.name)}</h3><div class="muted">${esc(s.tee)} tees</div></div></div>`;
  /* Home asks this before the round; here it is one line to change it */
  h+=`<details class="how rpCk"${ckOpen?' open':''}><summary>Check-in: ${ckTxt(ck)}</summary><h4>How do you feel?</h4>${chips(FEEL,ck.feel,'feel')}<h4>Warm-up miss</h4>${chips(MISS,ck.miss,'miss')}<p class="rpEff">${window.__ccDayTxt?'Every pick today allows for it: '+esc(window.__ccDayTxt)+'.':'No change to your numbers. Tap what you saw on the range and every club and aim adjusts for today.'}</p></details>`;
  if(!s.clubs?.length){h+='<p class="rpEff">Import your TrackMan CSVs first (Data tab): the target and key holes come from your own shots.</p>';Q('#rpBody').innerHTML=h;bar(liveHere);return}
  const P=liveHere?LIVE:sheet();if(!P){Q('#rpBody').innerHTML=h;bar(liveHere);return}
  const H=P.hist;
  h+=`<div class="rpT"><div><div class="gpk">${liveHere?'Your target':'Realistic target'}</div><b>${P.target}</b></div><div class="muted">${P.target-P.par>=0?'+':''}${P.target-P.par} on par ${P.par}<br>plan ${P.exp}${H?` · history ${Math.round(H.v)}`:''}</div></div>`;
  h+=`<details class="how"><summary>How the target is set</summary><p class="howB">${H?`Three parts ${esc(H.src)} (${Math.round(H.v)}), one part the plan from your shots (${P.exp}, every club and aim as the caddie picks them). The plan is your ball-striking potential; real rounds add the strokes course management and putting cost${H.sim?`. Your TrackMan rounds here (${Math.round(H.sim.v)}) show potential too, so they don't set the target`:''}.`:'The plan from your own shots, every club and aim as the caddie picks them: your potential. Import 18Birdies rounds so the target reflects how you really score.'} Beat it by playing the plan, not by chasing.</p></details>`;
  if(liveHere)h+=paceBlock();
  h+=`<h4>Three holes that decide it</h4><ul class="rpK">${P.keys.map(k=>`<li><div class="n"><b>${k.n}</b>Par ${k.par}<br>${k.yds}</div><div><div class="w${k.kind==='chance'?' ok':''}">${k.kind==='chance'?'Best chance':'Danger'} · ${tgtWord(k.t,k.par)} is on target</div><div class="s">${shotTxt(k.a)}</div><div class="m">${k.kind==='chance'?`Your best scoring hole on the plan (${k.exp.toFixed(1)}). Commit to the club; this is where you get one back.`:`Hardest on your numbers (${k.exp.toFixed(1)}). Take the plan's club, play to the fat side, and a ${tgtWord(k.t,k.par)} is a good score.`}</div></div></li>`).join('')}</ul>`;
  if(liveHere)h+=`<button type="button" class="btn" id="rpToCard" style="margin:14px 0 8px">Open the scorecard</button>`;
  Q('#rpBody').innerHTML=h;bar(liveHere)}
function bar(liveHere){Q('#rpBar').innerHTML=`<button class="btn sp" id="rpGp">Full game plan</button>${liveHere?'<button class="btn" id="rpEnd">End round</button>':S()?.clubs?.length?'<button class="btn pri" id="rpStart">Start round</button>':''}<button class="btn${liveHere?' pri':''}" id="rpClose">Close</button>`}
/* ---------- scorecard ---------- */
const sc=Q('#scDlg');let scH=null;
const mark=(v,p)=>v==null?'e':v<=p-2?'u2':v===p-1?'u1':v===p+1?'o1':v>=p+2?'o2':'';
const NM=(v,p)=>{const d=v-p;return v===1?'hole in one':d<=-3?'albatross':d===-2?'eagle':d===-1?'birdie':d===0?'par':d===1?'bogey':d===2?'double bogey':'+'+d};
function cardDraw(){const L=LIVE;if(!L)return;const st=status(),n=L.holes.length,all=st.done.length===n,d=Math.round(st.diff);
  if(scH==null)scH=(S()?.course?.id===L.course&&L.holes.find(h=>h.n===S().hole)||L.holes.find(h=>L.scores[h.n]==null)||L.holes[0]).n;
  const parts=n>9?[[L.holes.slice(0,9),'Out'],[L.holes.slice(9),'In']]:[[L.holes,'Holes']],sum=(H,f)=>H.reduce((a,h)=>a+(f(h)||0),0);
  const cell=h=>{const v=L.scores[h.n];return`<button type="button" data-sch="${h.n}" aria-pressed="${h.n===scH}" aria-label="Hole ${h.n}, par ${h.par}, ${v==null?'no score yet':v+', '+NM(v,h.par)}"><span class="h">${h.n}</span><span class="p">par ${h.par}</span><span class="v ${mark(v,h.par)}">${v??'–'}</span></button>`};
  const h=L.holes.find(x=>x.n===scH),v=L.scores[scH];
  Q('#scBody').innerHTML=`<div class="gph"><div><div class="gpk">Scorecard</div><h3 id="scT">${esc(L.courseName)}</h3><div class="muted">${esc(L.tee)} tees · par ${L.par}</div></div></div>
   <div class="scSum"><b>${st.done.length?st.tot:'–'}</b><span>${st.done.length?`${st.tot===st.par?'Even':sg(st.tot-st.par)} ${all?'for the round':'through '+st.done.length}<br>${d===0?'On plan':Math.abs(d)+(d>0?' behind plan':' ahead of plan')} · target ${L.target}`:`No scores yet<br>Target ${L.target}`}</span></div>${st.done.length&&!all?paceLine(pace(),false):''}
   ${parts.map(([H,l])=>`<div class="scN"><h4><span>${l} · par ${sum(H,x=>x.par)}</span><b>${H.some(x=>L.scores[x.n]!=null)?sum(H,x=>L.scores[x.n]):''}</b></h4><div class="scG">${H.map(cell).join('')}</div></div>`).join('')}
   ${window.__ccLoop?.goalsHtml?.(L)||''}<div class="scE"><p><b>Hole ${h.n}</b> · par ${h.par}, ${h.yds} yds · ${tgtWord(h.t,h.par)} is on target</p><div class="rpChips" role="group" aria-label="Strokes on hole ${h.n}">${Array.from({length:10},(_,i)=>i+1).map(x=>`<button type="button" data-scv="${x}" class="${x===h.par?'par':''}" aria-pressed="${v===x}">${x}</button>`).join('')}</div><div class="scA"><button type="button" class="btn" id="scGo">Go to hole ${h.n}</button>${v!=null?'<button type="button" class="btn" id="scClr">Clear score</button>':''}</div></div>`;
  Q('#scBar').innerHTML=`<button class="btn sp" id="scPlan">Today's plan</button>${window.__ccFinish?'<button class="btn" id="scEnd">Finish round</button>':''}<button class="btn pri" id="scX">Done</button>`}
function cardOpen(){if(!LIVE||LIVE.done)return open();scH=null;cardDraw();if(!sc.open)sc.showModal?sc.showModal():sc.setAttribute('open','');sc.scrollTop=0}
const cardClose=()=>{sc.close?sc.close():sc.removeAttribute('open');strip()};
sc.addEventListener('click',e=>{const t=e.target,L=LIVE;if(t===sc||t.closest('#scX')||!L)return cardClose();
  const keep=()=>{const y=sc.scrollTop,f=document.activeElement?.dataset||{},q=f.scv?`[data-scv="${f.scv}"]`:f.sch?`[data-sch="${f.sch}"]`:'';cardDraw();sc.scrollTop=y;if(q)sc.querySelector(q)?.focus({preventScroll:true})};
  const c=t.closest('[data-sch]'),v=t.closest('[data-scv]');
  if(c){scH=+c.dataset.sch;return keep()}
  if(v){L.scores[scH]=+v.dataset.scv;L.ts=Date.now();save();strip();return keep()}
  if(t.closest('#scClr')){delete L.scores[scH];L.ts=Date.now();save();strip();return keep()}
  if(t.closest('#scGo')){const n=scH;cardClose();C().goHole?.(L.course,n);return}
  if(t.closest('#scPlan')){cardClose();open();return}
  if(t.closest('#scEnd')){cardClose();window.__ccFinish.open()}});
/* shared by the dialog and js/welcome.js */
function setCheckin(k,v){const cur=CK&&CK.date===iso()?CK:{feel:'normal',miss:'none'};CK={...cur,date:iso(),[k]:v};LSs('checkin',CK);applyDay();
  if(LIVE&&!LIVE.done&&LIVE.date===iso()){LIVE.checkin={feel:CK.feel,miss:CK.miss};save()}
  const s=S();if(s)s.cache=null;window.__ccRefresh?.()}
function startRound(P){P=P||sheet();if(!P)return null;
  LIVE={id:iso()+'_'+P.course,date:iso(),course:P.course,courseName:P.courseName,tee:P.tee,nine:P.nine||null,par:P.par,exp:P.exp,target:P.target,hist:P.hist,keys:P.keys,holes:P.holes.map(({n,par,yds,t,exp,a})=>({n,par,yds,t,exp,a})),scores:{},checkin:CK&&CK.date===iso()?{feel:CK.feel,miss:CK.miss}:null,hcp:window.__ccProfile?.hcp()??window.__ccPlan?.ix??null,ts:Date.now()};
  save();strip();return P}
function endRound(){if(!LIVE)return null;LIVE.done=true;LIVE.ts=Date.now();save();const d=LIVE;LIVE=null;LSs('live',null);strip();return d}
async function open(){const s=S();if(!s)return;ckOpen=false;Q('#rpBody').innerHTML='<p class="gp">Working out today…</p>';Q('#rpBar').innerHTML='';if(!dlg.open)dlg.showModal?dlg.showModal():dlg.setAttribute('open','');
  try{await C().gpLoadNotes?.(s.course.id)}catch(e){}setTimeout(()=>{renderDlg();dlg.scrollTop=0},20)}
const close=()=>{dlg.close?dlg.close():dlg.removeAttribute('open');strip()};
dlg.addEventListener('click',e=>{const t=e.target;if(t===dlg)return close();
  const f=t.closest('[data-feel]'),m=t.closest('[data-miss]');
  if(f||m){ckOpen=true;setCheckin(f?'feel':'miss',(f||m).dataset[f?'feel':'miss']);Q('#rpBody').innerHTML='<p class="gp">Updating your plan…</p>';setTimeout(renderDlg,20);return}
  if(t.closest('#rpClose'))return close();
  if(t.closest('#rpToCard')){close();cardOpen();return}
  if(t.closest('#rpGp')){close();C().gpOpen?.();return}
  if(t.closest('#rpStart')){const P=startRound();if(!P)return;close();if(S().hole!==1)C().goHole?.(P.course,1);return}
  if(t.closest('#rpEnd')){LIVE.done=true;LIVE.ts=Date.now();save();const d=LIVE;LIVE=null;LSs('live',null);close();
    const tot=Object.values(d.scores).reduce((a,b)=>a+b,0);if(tot)toast(`Round saved: ${tot} through ${Object.keys(d.scores).length} (target ${d.target}).`);return}
});
dlg.addEventListener('close',strip);

/* ---------- strip + nudge on Play ---------- */
function status(){const L=LIVE,done=L.holes.filter(h=>L.scores[h.n]!=null),tot=done.reduce((a,h)=>a+L.scores[h.n],0),tg=done.reduce((a,h)=>a+h.t,0);return{done,tot,diff:tot-tg,par:done.reduce((a,h)=>a+h.par,0)}}
function pace(){const L=LIVE,st=status(),n=L.holes.length,rem=L.holes.filter(h=>L.scores[h.n]==null);
  const f=window.__ccB18Hole,B={};let useB=!!f;if(f)for(const h of L.holes){const x=f(L.course,h.n);if(x&&x.avg>0)B[h.n]=x.avg;else useB=false}
  const Hv=L.hist?.v??null,gap=Hv!=null?(Hv-L.exp)/n:0,base=h=>useB?B[h.n]:h.exp+gap,avg=L.holes.reduce((a,h)=>a+base(h),0);
  const k=st.done.length,form=k?(st.tot-st.done.reduce((a,h)=>a+base(h),0))/k:0,w=k/(k+12);
  const proj=st.tot+rem.reduce((a,h)=>a+base(h),0)+w*form*rem.length,sd=.95*Math.sqrt(rem.length);
  const ix=L.hcp??window.__ccProfile?.hcp()??window.__ccPlan?.ix??null,yd=L.holes.reduce((a,h)=>a+(+h.yds||0),0),hf=n/18,ch=ix!=null?Math.max(0,Math.round(ix*1.1*hf+(yd?(yd-6500*hf)/220:0))):null;/* course handicap without a rating: slope ~125, rating moves ~1 a stroke per 220 yds from 6500 */
  return{proj,P:Math.round(proj),lo:Math.round(proj-1.28*sd),hi:Math.round(proj+1.28*sd),avg:Hv!=null||useB?avg:null,ch,ix,form,k,rem:rem.length,useB}}
const vs=(a,b)=>{const d=Math.round(a)-Math.round(b);return`<em class="${d>0?'up':d<0?'dn':''}">${sg(d)}</em>`};
function paceLine(p,fin){if(!p||(fin&&p.avg==null))return'';const L=LIVE;
  return`<div class="rpPace">${fin?'':`On pace for <b>${p.P}</b> · target ${L.target} ${vs(p.P,L.target)}`}${p.avg!=null?`${fin?'Your':' ·'} avg ${Math.round(p.avg)} ${vs(p.P,p.avg)}`:''}</div>`}
function paceBlock(){const L=LIVE,st=status();if(!st.done.length)return'';const p=pace(),fin=!p.rem,net=p.ch!=null?p.P-p.ch-L.par:null;
  const why=p.useB?'your 18Birdies average on each hole left':L.hist?`the plan's hole-by-hole shape, scaled to ${esc(L.hist.src)}`:'the plan for each hole left';
  return`<div class="rpT"><div><div class="gpk">${fin?'You shot':'On pace for'}</div><b>${p.P}</b></div><div class="muted">${fin?'':`likely ${p.lo}–${p.hi}<br>`}target ${L.target} (${sg(p.P-L.target)})${p.avg!=null?`<br>your average ${Math.round(p.avg)} (${sg(p.P-p.avg)})`:''}${net!=null?`<br>net ${sg(net)} on a ${(Math.round(p.ix*10)/10).toFixed(1)} index`:''}</div></div>`+
    (fin?'':`<p class="rpEff">${st.tot} through ${st.done.length}, plus ${why}. ${p.k>=3&&Math.abs(p.form)>=.3?`You're ${Math.abs(p.form).toFixed(1)} a hole ${p.form>0?'over':'under'} your usual today, so ${Math.round(p.k/(p.k+12)*100)}% of that is carried forward.`:'Today\'s form counts a little more with every hole.'}${net!=null?` Net takes about ${p.ch} strokes off for your handicap here (estimated from the length, since there is no slope or rating). A handicap counts your best rounds, so net par is a good day.`:''}</p>`)}
function nudge(st,h){if(!h)return'';const last=LIVE.holes.filter(x=>LIVE.scores[x.n]!=null).slice(-1)[0],blow=last&&LIVE.scores[last.n]>=last.par+2&&LIVE.scores[last.n]>Math.round(last.t),d=Math.round(st.diff),w=tgtWord(h.t,h.par),a=h.a&&h.n===S()?.hole&&S()?.ball&&isTee()?` Plan: ${shotTxt(h.a)}.`:'';
  if(d>=2||blow)return`<div class="rpNudge"><b>Don't chase.</b> ${d>=2?`${d} behind, but`:`Shake off ${last.n}:`} ${w} is the target here.<span class="rpX">${a} Strokes come back over the next few holes, not on one swing.</span></div>`;
  if(d<=-2)return`<div class="rpNudge ok"><b>${-d} ahead.</b> Same clubs, same aims: ${w} here keeps you there.<span class="rpX">${a}</span></div>`;
  return''}
function isTee(){const s=S(),h=s?.course?.holes?.[s.hole-1];if(!h||!s.ball)return false;if(window.__cc?.atTee)return window.__cc.atTee(s.ball,h);return Object.values(h.tees).some(t=>Math.hypot(t[0]-s.ball[0],t[1]-s.ball[1])<12)}
let chipsOpen=false;
function strip(){place();const s=S(),nm=Q('#rpMenuNm');
  {const li=Q('#scMenuLi');if(li)li.hidden=!(LIVE&&!LIVE.done)}
  if(nm)nm.textContent=LIVE&&!LIVE.done?'round on':window.__ccDayTxt?'checked in':'';
  if(!LIVE||LIVE.done||!s?.course||LIVE.course!==s.course.id){strEl.hidden=true;return}
  const st=status(),h=LIVE.holes.find(x=>x.n===s.hole),cur=h?LIVE.scores[h.n]:null,all=st.done.length===LIVE.holes.length;
  const d=Math.round(st.diff),lead=st.done.length?`<b>${d===0?'On plan':Math.abs(d)+(d>0?' behind':' ahead')}</b><small>thru ${st.done.length}, ${st.tot} (${sg(st.tot-st.par)})</small>`:`<b>Target ${LIVE.target}</b><small>${h?tgtWord(h.t,h.par)+' is on target here':''}</small>`;
  const lg=cur==null&&h?window.__ccLoop?.logged?.(h.n):null;/* the shot and putting logs already know the score */
  strEl.innerHTML=`<div class="rpRow"><div class="st">${all?`<b>Final ${st.tot}</b><small>target ${LIVE.target} (${sg(st.tot-LIVE.target)})</small>`:lead}</div>${h?`<button type="button" id="rpScore" class="${cur!=null?'q':''}" aria-expanded="${chipsOpen}">${cur!=null?`${h.n}: ${cur}`:`Score hole ${h.n}`}</button>`:''}<button type="button" id="rpMore" class="q" aria-label="Scorecard">Card</button></div>${ticks()}`+
    `<div id="rpChipsRow" role="group" aria-label="Strokes on hole ${h?.n}" ${chipsOpen&&h?'':'hidden'}>${h?Array.from({length:7},(_,i)=>Math.max(1,h.par-2)+i).map(v=>`<button type="button" data-sc="${v}" class="${v===h.par?'par':''}${lg?.score===v?' sug':''}" aria-pressed="${cur===v}">${v}${v===Math.max(1,h.par-2)+6?'+':''}</button>`).join('')+(lg?`<p class="rpLg">Your log adds up to <b>${lg.score}</b>: ${lg.shots} shot${lg.shots===1?'':'s'}${lg.pen?`, ${lg.pen} penalty`:''}${lg.putts?`, ${lg.putts} putt${lg.putts===1?'':'s'}`:''}.</p>`:''):''}</div>`+(st.done.length?paceLine(pace(),all):'')+(all?'':nudge(st,h));
  strEl.hidden=false}
/* one tick per hole: how the round is going at a glance. Taller = over target, so it doesn't lean on colour */
function ticks(){const cur=S()?.hole;return`<div class="rpTk" aria-hidden="true">${LIVE.holes.map(h=>{const v=LIVE.scores[h.n],d=v==null?null:v-Math.round(h.t);return`<i class="${d==null?'':d>0?'o':d<0?'u':'t'}${h.n===cur?' c':''}"></i>`}).join('')}</div>`}
function scored(n){const L=LIVE,h=L?.holes.find(x=>x.n===n);if(h)dispatchEvent(new CustomEvent('cc:holeScored',{detail:{n,v:L.scores[n],h}}))}
function unscore(n){if(!LIVE||LIVE.scores[n]==null)return;delete LIVE.scores[n];LIVE.ts=Date.now();save();strip()}
strEl.addEventListener('click',e=>{const t=e.target,s=S();
  if(t.closest('#rpMore'))return cardOpen();
  if(t.closest('#rpScore')){chipsOpen=!chipsOpen;strip();return}
  const b=t.closest('[data-sc]');if(b&&LIVE)score(s.hole,+b.dataset.sc)});
/* a hole's score from a tap: save it, move to the next hole, and say how it went (js/round-loop.js) */
function score(n,v){if(!LIVE)return;LIVE.scores[n]=v;LIVE.ts=Date.now();save();chipsOpen=false;
  const nx=LIVE.holes.find(x=>x.n>n&&LIVE.scores[x.n]==null)||LIVE.holes.find(x=>LIVE.scores[x.n]==null);
  if(nx&&nx.n===n+1)C().goHole?.(LIVE.course,nx.n);strip();scored(n)}
function toast(t){const m=Q('#mapNote');if(m)m.textContent=t}
let lastH=null;new MutationObserver(()=>{const n=S()?.hole;if(n!==lastH){lastH=n;chipsOpen=false}strip()}).observe(Q('#hNum'),{childList:true,characterData:true,subtree:true});
new MutationObserver(()=>strip()).observe(Q('#rec'),{childList:true});
Q('#courseSel')?.addEventListener('change',()=>setTimeout(strip,50));
Q('#rpBtn')?.addEventListener('click',open);
strip();pull();
window.__ccRound={open,card:cardOpen,status:()=>LIVE&&!LIVE.done?status():null,sheet,ckTxt:()=>ckTxt(CK&&CK.date===iso()?CK:{feel:'normal',miss:'none'}),start:startRound,end:endRound,setCheckin,FEEL,MISS,get live(){return LIVE},get checkin(){return CK&&CK.date===iso()?CK:null},/* js/caddie-talk.js: a score said to the caddie fills an empty hole */setScore(n,v,force){if(!LIVE||!(v>0)||(LIVE.scores[n]!=null&&!force)||!LIVE.holes.some(h=>h.n===n))return false;LIVE.scores[n]=v;LIVE.ts=Date.now();save();strip();return true},score,unscore,chips(on){if(chipsOpen!==on){chipsOpen=on;strip()}},nm:NM,tgtWord};
})();
