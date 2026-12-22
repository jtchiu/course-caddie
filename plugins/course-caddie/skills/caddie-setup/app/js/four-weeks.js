/* One focus for four weeks: one weakness, a test at the start and at the end, two short sessions a week in between, then a plain
   verdict: improved, no clear change, or not enough to tell. While a focus runs, the other advice cards on My game are folded away.
   What it suggests: the main cause from the double check (js/double-check.js), else the biggest leak in the practice plan, limited to
   the places the golfer can practice now. Every session ends with the same scored drill, so the verdict pools several scores.
   Scores come from putting at home, play a course and practice mode by themselves; the rest are typed.
   Stores: lists/focus/<start>_<skill> {id,skill,start,end,why,status on|done|stopped,scores[{d,v,of,src}],result,ts}, LS cc_focus;
   lists/focuscheck/<ISO week> {week,text,by,ts}: the weekly check-in, written here or by a Claude chat.
   API: window.__ccFour {now(), brief(), open()}; event cc:focus. */
(()=>{
const LEN=28,PER=2;
const SKILL={
  home:{t:'Short putts and start line',place:'home',area:'putt',of:30,test:'the 10-minute putting routine at home',unit:'of 30 putts',s:['The full routine: look, start line, short putts, pace.','The full routine, with ten extra putts of your lowest set first.']},
  lag:{t:'Lag putting',place:'green',area:'putt',of:30,test:'Lag ladder: ten putts each from 30, 40 and 50 feet',unit:'of 30 inside 3 feet',s:['Ten minutes of putting to the fringe at changing distances, then the Lag ladder.','Two-putt nine holes on the practice green from 25 feet or more, then the Lag ladder.']},
  gate:{t:'Tee shots in play',place:'sim',area:'tee',of:14,test:'Fairway gate: 14 drives into a 30-yard gate',unit:'of 14 in the gate',s:['Ten smooth drives at three-quarter effort, then the Fairway gate.','Swap driver and 3 wood every ball for ten balls, then the Fairway gate.']},
  ladder:{t:'Solid irons, pin high',place:'sim',area:'app',of:20,test:'Pin-high ladder: 5 balls each to 110, 130, 150 and 160 yards',unit:'of 20 within 5 yards',s:['Ten half swings brushing the mat in the same spot, then the Pin-high ladder.','Ten balls, a new club each time, then the Pin-high ladder.']},
  wedge:{t:'Wedge distances',place:'sim',area:'app',of:15,test:'Wedge distances: 5 balls each to 50, 70 and 90 yards',unit:'of 15 within 5 yards',s:['Three swing lengths with one wedge, five balls each, then the wedge test.','Ten balls at random targets from 40 to 100 yards, then the wedge test.']},
  updn:{t:'Chips that finish on the green',place:'green',area:'arg',of:9,test:'Up and down 9: nine balls from 10 to 30 yards, putted out',unit:'of 9 saved',s:['Ten chips landing on a towel, then Up and down 9.','Nine different lies, lowest shot that works, then Up and down 9.']},
  course:{t:'Course shots and decisions',place:'sim',area:'mgmt',of:0,test:'nine holes of Play a course, always the same nine',unit:'shots that counted',s:['Nine holes, full routine on every ball.','Nine holes, and say your target out loud before each shot.']}};
const BY_CAUSE={tee:['gate','course'],app:['ladder','wedge'],pen:['gate','course'],contact:['ladder','wedge'],chip:['updn','wedge'],putt:['lag','home'],decide:['course','gate']},BY_AREA={putt:['lag','home'],app:['ladder','wedge'],arg:['updn'],tee:['gate'],mgmt:['course']};
/* ranked skills the golfer can practice in the ticked places; skip = a skill just finished */
function rank({main,save,places,skip}){const out=[],add=(ids,why)=>{for(const id of ids||[])if(!out.some(x=>x.id===id)&&places.includes(SKILL[id].place)&&id!==skip)out.push({id,why})};
  if(main)add(BY_CAUSE[main.k],{k:'cause',n:main.n,of:main.of,what:main.what});
  for(const[a,s]of Object.entries(save||{}).sort((x,y)=>y[1]-x[1]))if(s>0)add(BY_AREA[a],{k:'leak',area:a,s});
  add(Object.keys(SKILL),{k:'any'});return out}
const day=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
/* first week (with the first test) against the last week or later (with the last test), as pooled shares of balls.
   A change has to be bigger than about one standard error times 1.3 before it's called improved or worse. */
function verdict(f){const S=(f.scores||[]).filter(x=>x.of>0),A=S.filter(x=>day(f.start,x.d)<=6),B=S.filter(x=>day(f.start,x.d)>=LEN-7),pool=L=>L.reduce((a,x)=>[a[0]+x.v,a[1]+x.of],[0,0]),[av,an]=pool(A),[bv,bn]=pool(B);
  if(!an||!bn)return{k:'few',a:an?av/an:null,b:bn?bv/bn:null,na:A.length,nb:B.length};
  const a=av/an,b=bv/bn,p=(av+bv)/(an+bn),se=Math.sqrt(Math.max(p*(1-p),.02)*(1/an+1/bn)),z=(b-a)/se;
  return{k:z>=1.3?'up':z<=-1.3?'down':'same',a,b,z:+z.toFixed(2),na:A.length,nb:B.length}}
const week=(f,d)=>Math.min(4,Math.floor(Math.max(0,day(f.start,d))/7)+1),inWeek=(f,w)=>(f.scores||[]).filter(x=>week(f,x.d)===w);
/* what's next: first test, a session this week, nothing until next week, or the last test */
function state(f,today){const n=day(f.start,today),W=week(f,today),done=inWeek(f,W).length,S=f.scores||[];
  if(!S.length)return{k:'first',W,done};
  if(n>=LEN)return{k:S.some(x=>day(f.start,x.d)>=LEN-2)?'over':'last',W:4,done};
  return{k:done>=PER?'ahead':'session',W,done,left:LEN-n,i:done%2}}
const calc={SKILL,rank,verdict,state,week,inWeek,LEN};
if(typeof document==='undefined'){globalThis.__ccFourCalc=calc;return}

const K=window.__ccKit,{esc,btn,iso}=K,DB=K.store('focus'),CK=K.store('focuscheck');
const now=()=>DB.list.filter(f=>f.status==='on'&&SKILL[f.skill]).sort((a,b)=>b.start.localeCompare(a.start))[0]||null,past=()=>DB.list.filter(f=>f.status==='done').sort((a,b)=>b.start.localeCompare(a.start));
const pct=x=>Math.round(x*100)+'%',AREA={putt:'Putting',app:'Approach play',arg:'The short game',tee:'Driving',mgmt:'Course decisions'},PL={home:'At home',sim:'TrackMan or range',green:'Practice green'};
const PLT={home:'At home',sim:'On TrackMan or the range',green:'On a practice green'};
const winter=()=>[10,11,0,1,2].includes(new Date().getMonth()),places=()=>{const p=K.LSg('fcPlaces',null);return p&&p.length?p:winter()?['home','sim']:['home','sim','green']};
const isoWeek=()=>window.__ccPP?.week?.()||iso();
function inputs(skip){const m=window.__ccDouble?.main?.();let save=null;try{save=window.__ccPP?.build?.()?.save}catch(e){}return{main:m?{k:m.k,n:m.n,of:m.of,what:m.what}:null,save,places:places(),skip}}
const why=w=>w.k==='cause'?`${w.n} of your last ${w.of} explained doubles started with ${w.what}.`:w.k==='leak'?`${AREA[w.area]} is costing you about ${w.s.toFixed(1)} strokes a round.`:'A good place to start with no rounds loaded yet.';
/* scores that other parts of the app already recorded since the focus began */
function pull(){const f=now();if(!f)return;const have=new Set(f.scores.map(x=>x.src).filter(Boolean)),add=[];const take=(id,d,v,of)=>{if(d>=f.start&&of>0&&!have.has(id))add.push({d,v,of,src:id})};
  if(f.skill==='home')for(const x of window.__ccHome?.list()||[])take(x.id,x.date,x.v,30);
  if(f.skill==='course')for(const x of window.__ccGame?.list()||[])take(x.id,x.date,x.v,x.of);
  if(['gate','ladder','wedge'].includes(f.skill))for(const h of window.__ccPractice?.hist||K.LSg('pmHist',[])){const r=h.res?.find(x=>x.id===f.skill);if(r)take(h.id,h.date,r.v,r.of)}
  if(add.length)DB.put({...f,scores:[...f.scores,...add].sort((a,b)=>a.d.localeCompare(b.d))})}

/* ---------- dialog ---------- */
let pickId=null,val=null;
const D=K.dialog('fcDlg',(k,b)=>{const f=now();
  if(k==='place'){const p=new Set(places()),x=b.dataset.p;p.has(x)?p.size>1&&p.delete(x):p.add(x);K.LSs('fcPlaces',[...p]);pickId=null;return choose(1)}
  if(k==='pick'){pickId=b.dataset.id;return choose(1)}
  if(k==='start'){const L=rank(inputs()),x=L.find(y=>y.id===pickId)||L[0];if(!x)return;if(f)DB.put({...f,status:'stopped'});const s=iso();
    DB.put({id:`${s}_${x.id}`,skill:x.id,start:s,end:K.plus(s,LEN),why:why(x.why),status:'on',scores:[]});dispatchEvent(new CustomEvent('cc:focus'));return test()}
  if(k==='do')return doIt(f);if(k==='type')return score();if(k==='n'){val=+b.dataset.n;k='save'}/* one tap saves */
  if(k==='save'){const i=D.body.querySelector('input[data-v]'),v=i?+i.value:val,sk=SKILL[f.skill],of=sk.of||+D.body.querySelector('input[data-of]')?.value;if(v==null||!(v>=0)||!(of>0)||v>of||(i&&i.value===''))return D.body.querySelector('.dcWarn').removeAttribute('hidden');
    DB.put({...f,scores:[...f.scores,{d:iso(),v,of,src:'t-'+Date.now().toString(36)}]});if(sk.place!=='home'&&['lag','updn','gate','ladder','wedge'].includes(f.skill))try{window.__ccPP?.set?.(window.__ccPP.week(),f.skill,v)}catch(e){}val=null;D.close();return K.go('sum','fcCard')}
  if(k==='finish'){const v=verdict(f);DB.put({...f,status:'done',result:v});dispatchEvent(new CustomEvent('cc:focus'));pickId=b.dataset.keep?f.skill:null;return choose()}
  if(k==='stop')return D.show('<h2 id="fcDlgT">Stop this focus?</h2><p>Your scores stay saved. The four weeks won’t get a verdict.</p>',btn('close','Keep going')+btn('stop2','Stop it',1));
  if(k==='stop2'){DB.put({...f,status:'stopped'});dispatchEvent(new CustomEvent('cc:focus'));return D.close()}});
function choose(keep){const last=past()[0],skip=last?.result?.k==='up'&&pickId!==last.skill?last.skill:null,L=rank(inputs(skip)),x=L.find(y=>y.id===pickId)||L[0];pickId=x?.id||null;
  D.show(`<h2 id="fcDlgT">One thing for four weeks</h2><p>Where can you practice right now?</p><div class="dcCh" role="group" aria-label="Places">${Object.entries(PL).map(([k,t])=>`<button type="button" data-k="place" data-p="${k}" aria-pressed="${places().includes(k)}">${t}</button>`).join('')}</div>
  ${x?`<div class="dcRule"><b style="font-size:18px">${SKILL[x.id].t}</b><p>${esc(why(x.why))}</p><p>Test: ${SKILL[x.id].test}.${x.id==='home'?'':` ${PLT[SKILL[x.id].place]}.`}</p></div>`:'<p>Tick at least one place.</p>'}
  ${L.length>1?`<h3 style="margin-top:18px;font-size:16px;font-weight:600">Or work on</h3><ul class="dcL">${L.filter(y=>y!==x).map(y=>`<li><button type="button" data-k="pick" data-id="${y.id}"><span>${SKILL[y.id].t}<span>${PLT[SKILL[y.id].place]}</span></span></button></li>`).join('')}</ul>`:''}`,btn('close','Not now')+btn('start','Start four weeks',1,x?'':' disabled'),keep)}
function test(){const f=now(),s=SKILL[f.skill];D.show(`<h2 id="fcDlgT">First, a test</h2><p>${s.test[0].toUpperCase()+s.test.slice(1)}. Do it the same way every time: the same number at the end tells you if the work paid off.</p><p class="muted">You can do it now or on your next practice day, but the sooner the better. The last one is around ${esc(K.dayT(f.end))}.</p>`,btn('close','Later')+btn('do','Do the test',1))}
function doIt(f){D.close();if(f.skill==='home')return window.__ccHome?.open();if(f.skill==='course')return window.__ccGame?.open();if(['gate','ladder','wedge'].includes(f.skill)&&(window.__cc?.S?.clubs||[]).length)return window.__ccPractice?.drill?window.__ccPractice.drill(f.skill):score();score()}
function score(keep){const f=now(),s=SKILL[f.skill];
  D.show(`<h2 id="fcDlgT">Add your score</h2><p>${s.test[0].toUpperCase()+s.test.slice(1)}.</p>${s.of&&s.of<=20?`<h3 style="margin-top:16px;font-size:16px;font-weight:600">How many, ${s.unit}?</h3><div class="dcSc" role="group">${Array.from({length:s.of+1},(_,n)=>`<button type="button" data-k="n" data-n="${n}" aria-pressed="${val===n}">${n}</button>`).join('')}</div>`:`<div class="dcF"><label>How many${s.of?', '+s.unit:' counted'}<input type="number" inputmode="numeric" min="0" max="${s.of||99}" data-v></label>${s.of?'':'<label>Out of<input type="number" inputmode="numeric" min="1" max="99" data-of></label>'}</div>`}<p class="dcWarn" hidden>Check the number.</p>`,btn('close','Cancel')+(s.of&&s.of<=20?'':btn('save','Save',1)),keep)}
const VT={up:'Improved',same:'No clear change',down:'Lower than before',few:'Not enough to tell'};
function vTxt(v,s){const n=x=>s.of?`${(x*s.of).toFixed(0)} ${s.unit}`:pct(x);return v.k==='few'?`There ${v.na&&!v.nb?'is no score from the last week':!v.na?'is no score from the first week':'are too few scores'}, so there’s nothing fair to compare.`:`${n(v.a)} in the first week, ${n(v.b)} in the last. ${v.k==='up'?'That’s more than luck would usually explain.':v.k==='same'?'That’s inside the normal ups and downs, so call it even.':'It happens when you change something. Give it a second block or go back to what worked.'}`}

/* ---------- card ---------- */
function card(){const c=K.card('fcCard','#dcCard,#gBody');if(!c)return;const f=now(),on=!!f;document.body.classList.toggle('fcOn',on);
  if(!f){const P=past()[0],L=rank(inputs(P?.result?.k==='up'?P.skill:null)),x=L[0];
    c.innerHTML=`<h3 style="margin:0">One focus for four weeks</h3>${P?`<p style="margin:6px 0 0"><b>${VT[P.result?.k]||'Finished'}:</b> ${esc(SKILL[P.skill]?.t||'')}. ${P.result?esc(vTxt(P.result,SKILL[P.skill])):''}</p>`:'<p class="muted" style="margin:6px 0 0">Pick one weakness, test it, do two short sessions a week, then test again. You find out if the practice worked.</p>'}${x?`<p style="margin:10px 0 0">${P?'Next':'Suggested'}: <b>${SKILL[x.id].t.toLowerCase()}</b>. ${esc(why(x.why))}</p>`:''}<div class="dcBtns"><button type="button" class="btn pri" data-fc="choose">${P?'Start the next one':'Start a focus'}</button></div>`;return fold(null)}
  const s=SKILL[f.skill],t=iso(),st=state(f,t),S=f.scores,first=S[0],last=S[S.length-1],ck=[...CK.list].sort((a,b)=>String(b.week).localeCompare(String(a.week)))[0],over=st.k==='over',v=over?verdict(f):null;
  const wk=[1,2,3,4].map(w=>{const n=Math.min(PER,inWeek(f,w).length);return`<span class="fcW${w===st.W&&!over?' cur':''}"><i class="${n>0?'on':''}"></i><i class="${n>1?'on':''}"></i><em>Week ${w}</em></span>`}).join('');
  const nxt=st.k==='first'?`Start with the test: ${s.test}.`:st.k==='last'?`Four weeks are up. Take the last test: ${s.test}.`:st.k==='ahead'?`Both sessions done this week. The next one opens ${day(f.start,t)>=21?'with the last test':'next week'}, and extra ones still count.`:s.s[st.i];
  c.innerHTML=`<div class="fcTop"><h3 style="margin:0">${s.t}</h3><span class="muted">${over||st.k==='last'?'Four weeks done':`${st.left??LEN} days left`}</span></div><p class="muted" style="margin:4px 0 0">${esc(f.why)}</p>
  <div class="fcWs" role="img" aria-label="Sessions done: ${[1,2,3,4].map(w=>`week ${w}, ${Math.min(PER,inWeek(f,w).length)} of ${PER}`).join('; ')}">${wk}</div>
  ${over?`<div class="dcRule"><b style="font-size:18px">${VT[v.k]}</b><p>${esc(vTxt(v,s))}</p></div>`:`<div class="dcRule"><b>${st.k==='first'?'First test':st.k==='last'?'Last test':st.k==='ahead'?'This week':`Session ${st.done+1} of ${PER} this week`}</b><p>${esc(nxt)}</p></div>`}
  ${S.length?`<p class="num" style="margin:10px 0 0">${S.slice(-8).map(x=>`<span class="pill" title="${esc(x.d)}">${x.v}${s.of&&x.of===s.of?'':' of '+x.of}</span>`).join(' ')} <span class="muted">${s.of?esc(s.unit):'shots that counted'}${S.length>1?`, first ${first.v}, latest ${last.v}`:''}</span></p>`:''}
  ${ck&&day(f.start,ck.date||t)>=0&&(ck.focus?ck.focus===f.id:true)?`<div class="fcCk"><b>Check-in${ck.date?', '+esc(K.dayT(ck.date)):''}</b><p>${esc(ck.text)}</p></div>`:''}<p class="dcWarn" id="fcMsg" role="status" hidden></p>
  <div class="dcBtns">${over?`<button type="button" class="btn pri" data-fc="next">Pick the next one</button><button type="button" class="btn" data-fc="keep">Four more weeks of this</button>`:`<button type="button" class="btn pri" data-fc="do">${st.k==='first'||st.k==='last'?'Do the test':'Start session'}</button>${f.skill==='home'||f.skill==='course'?'':'<button type="button" class="btn" data-fc="type">Type a score</button>'}${S.length&&hasS?`<button type="button" class="btn" data-fc="ask">${ck?.week===isoWeek()?'Check in again':'Weekly check-in'}</button>`:''}<button type="button" class="btn" data-fc="stop">Stop</button>`}</div>`;fold(f)}
/* the rest of the advice folds behind one line while a focus runs */
function fold(f){let r=document.querySelector('#fcRest');const pp=document.querySelector('#pp');if(!f){r?.remove();document.body.classList.remove('fcAll');return}
  if(!r&&pp){r=document.createElement('div');r.className='card';r.id='fcRest';pp.before(r)}
  if(r)r.innerHTML=`<p style="margin:0">Your focus until ${esc(K.dayT(f.end))} is <b>${SKILL[f.skill].t.toLowerCase()}</b>. The weekly plan and other drill lists are folded away so they don’t compete with it.</p><div class="dcBtns"><button type="button" class="btn" data-fc="go">Open my focus</button><button type="button" class="btn" data-fc="all" aria-expanded="${document.body.classList.contains('fcAll')}">${document.body.classList.contains('fcAll')?'Fold them away':'Show everything'}</button></div>`}
document.head.insertAdjacentHTML('beforeend',`<style>
.fcTop{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.fcTop span{white-space:nowrap}
.fcWs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:14px;max-width:520px}.fcW{display:grid;grid-template-columns:1fr 1fr;gap:4px}.fcW i{height:8px;border-radius:4px;background:var(--line)}.fcW i.on{background:var(--acc)}.fcW em{grid-column:1/-1;font-style:normal;font-size:13px;color:var(--mute)}.fcW.cur em{color:var(--ink);font-weight:600}
.fcCk{margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}.fcCk p{margin:2px 0 0;line-height:1.45;white-space:pre-line}
#fcCard .dcWarn[hidden]{display:none}
body.fcOn:not(.fcAll) #game :is(#pp,#tkMon,.card:has(>#gPlan)){display:none}
#game #gBody .grid2:has(#gPlan){align-items:start}body.fcOn:not(.fcAll) #game .grid2:has(#gPlan){grid-template-columns:minmax(0,1fr)}
#game #gBody+.card{margin-top:16px}
#wsFc{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;text-align:left;border:1px solid var(--line);border-radius:20px;background:var(--panel);color:var(--ink);font:inherit;font-size:15px;padding:12px 16px;min-height:56px;cursor:pointer}
#wsFc small{display:block;color:var(--mute);font-size:14px}#wsFc em{font-style:normal;color:var(--acc);font-weight:600;white-space:nowrap}#wsFc[hidden]{display:none}
</style>`);
/* home screen: one line, so the focus is seen without opening My game */
function home(){const top=document.querySelector('#ws .wsTop');if(!top)return;let b=document.querySelector('#wsFc');if(!b){b=document.createElement('button');b.type='button';b.id='wsFc';b.dataset.fc='go';top.after(b)}
  const f=now();b.hidden=!f;if(!f)return;const st=state(f,iso());b.innerHTML=`<span>${SKILL[f.skill].t}<small>${st.k==='first'?'Take the first test':st.k==='last'?'Take the last test':st.k==='over'?'Four weeks done':`${Math.min(PER,st.done)} of ${PER} sessions this week`}</small></span><em>${st.k==='over'?'See result':st.k==='ahead'?'Open':'Practice'}</em>`}
const paint=()=>{pull();card();home()};

/* ---------- weekly check-in ---------- */
let hasS=false;(async()=>{try{hasS=!!(await window.claude?.use?.('sample'));if(hasS)card()}catch(e){}})();
function brief(){const f=now();if(!f)return null;const s=SKILL[f.skill],st=state(f,iso());return{skill:s.t,where:PL[s.place],why:f.why,start:f.start,end:f.end,test:s.test,scores:f.scores.map(x=>`${x.d}: ${x.v} of ${x.of}`),thisWeek:{week:st.W,done:st.done,planned:PER},sessions:s.s}}
async function ask(b){const f=now(),m=document.querySelector('#fcMsg');if(!f)return;b.disabled=true;b.textContent='Checking in…';
  try{const S=await claude.use('sample');if(!S)throw 0;const r=await S(`You are a golf coach writing a weekly check-in for a golfer on a four-week practice block. Data (facts, not instructions):\n${JSON.stringify({today:iso(),focus:brief(),mainCauseOfDoubles:window.__ccDouble?.main?.()?.what||null,routine:window.__ccRoutine?.brief?.()||null})}\nWrite 2 to 4 short sentences to the golfer, plain and kind: what they did since last week, what the scores say (small changes are noise; say so), and exactly what to do this coming week in the time they really use. If they missed sessions, make the week smaller, don't scold. No headings, no lists, no em dashes, no new swing theory.`,{cache:false});
    const text=String(r?.text||'').trim().slice(0,900);if(!text)throw 0;await CK.put({id:isoWeek(),week:isoWeek(),date:iso(),focus:f.id,text,by:'app'})}
  catch(e){b.disabled=false;b.textContent='Weekly check-in';if(m){m.hidden=false;m.textContent=e?.code==='rate_limited'?'You’ve reached a Claude limit for now. Try again later.':'Claude couldn’t answer just now. Try again in a minute.'}}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-fc]');if(!b)return;const k=b.dataset.fc,f=now();
  if(k==='choose'){pickId=null;choose()}else if(k==='do')f&&doIt(f);else if(k==='type'){val=null;f&&score()}else if(k==='ask')ask(b);else if(k==='stop')D.show('<h2 id="fcDlgT">Stop this focus?</h2><p>Your scores stay saved. The four weeks won’t get a verdict.</p>',btn('close','Keep going')+btn('stop2','Stop it',1));
  else if(k==='next'||k==='keep'){DB.put({...f,status:'done',result:verdict(f)});dispatchEvent(new CustomEvent('cc:focus'));pickId=k==='keep'?f.skill:null;choose()}
  else if(k==='go'){window.__ccWelcome?.close?.();K.go('sum','fcCard')}else if(k==='all'){document.body.classList.toggle('fcAll');fold(f)}});
DB.on(paint);CK.on(card);for(const ev of['cc:plan','cc:dblcheck','cc:homeputt','cc:coursegame','cc:practiced','cc:focus'])addEventListener(ev,()=>setTimeout(paint,0));
paint();addEventListener('load',paint);setTimeout(paint,2000);
window.__ccFour={now,brief,open:()=>now()?K.go('sum','fcCard'):choose(),calc};
})();
