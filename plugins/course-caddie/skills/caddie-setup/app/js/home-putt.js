/* Winter putting at home: ten minutes on a mat or carpet, three sets of ten putts, one number per set.
   Look (a steady gaze on the ball), start line through a gate, short putts, pace. Score out of 30, used as the test of a
   four-week focus (js/four-weeks.js). Store: lists/homeputt/<id> {id,date,line,short,pace,v,of:30,ts}, LS cc_homeputt.
   Card #hmCard (My game > Putting). API: window.__ccHome {open(), list(), test()} ; event cc:homeputt. */
(()=>{
const STEPS=[
  {k:'line',t:'Start line',set:'Stand two coins or tees one foot in front of the ball, a finger wider than the ball on each side.',how:'Ten putts through the gate from about 6 feet. Count the ones that touch neither side.',ask:'Clean through the gate'},
  {k:'short',t:'Short putts',set:'Putt to a cup, a glass on its side or a coin, from 4 feet. Use a tape measure once, then mark the spot.',how:'Ten putts, with your full routine each time. Count the ones that go in or roll over the coin.',ask:'Holed'},
  {k:'pace',t:'Pace',set:'Lay a towel or a book 6 inches behind the target, as far back as your mat allows.',how:'Ten putts. The ball has to reach the target and stop before the towel. Short counts as a miss.',ask:'Reached it and stopped in time'}];
const sum=d=>STEPS.reduce((a,s)=>a+(d[s.k]||0),0);
/* what to say after a session: against the average of the earlier ones, and the set that needs the most work */
function read(d,past){const w=STEPS.reduce((a,s)=>d[s.k]<d[a.k]?s:a,STEPS[0]),p=past.slice(0,5),avg=p.length?p.reduce((a,x)=>a+x.v,0)/p.length:null;return{weak:d[w.k]<=8?w:null,avg,best:past.length>0&&d.v>Math.max(...past.map(x=>x.v))}}
if(typeof document==='undefined'){globalThis.__ccHomeCalc={STEPS,sum,read};return}
const K=window.__ccKit,{esc,btn}=K,DB=K.store('homeputt');let R=null,tm=0;
const list=()=>[...DB.list].filter(x=>x.v!=null).sort((a,b)=>b.date.localeCompare(a.date)||(b.ts||0)-(a.ts||0));
const D=K.dialog('hmDlg',(k,b)=>{clearInterval(tm);
  if(k==='go'){R={i:-1,v:{}};return look()}if(k==='sets'){R=R||{i:0,v:{}};if(R.id)R={i:0,v:{}};R.i=0;return set()}if(k==='n'){R.v[STEPS[R.i].k]=+b.dataset.n;if(R.i<2){R.i++;return set()}return done()}/* the number is the last tap of a set */
  if(k==='fix'){R.i=2;return set()}
  if(k==='back'){if(R.i<=0){R.i=-1;return look()}R.i--;return set()}if(k==='next'){if(R.i<2){R.i++;return set()}return done()}if(k==='pace')return pace()});
const dots=i=>`<div class="dcSteps" aria-hidden="true">${[0,1,2,3].map(x=>`<i class="${x<=i?'on':''}"></i>`).join('')}</div>`;
function intro(){D.show(`<h2 id="hmDlgT">Putting at home</h2><p>Ten minutes on a mat or a flat bit of carpet, 30 putts. You need a putter, a few balls, two coins and a towel.</p><ol class="dcO"><li><b>Look.</b> A steady gaze on the ball, one minute.</li>${STEPS.map(s=>`<li><b>${s.t}.</b> Ten putts.</li>`).join('')}</ol><p class="muted">Always use the same spot and distances, so one score can be compared with the next.</p>`,btn('close','Not now')+(list().length?btn('sets','Skip to the putts'):'')+btn('go','Start',1))}
function look(){D.show(`<h2 id="hmDlgT">Look first</h2>${dots(0)}<ol class="dcO"><li>Look at the target once or twice, about a second each.</li><li>Settle your eyes on the back of the ball for two to three seconds. Pick one dimple.</li><li>Putt without moving your eyes. Keep them on that spot for a beat after the ball has left.</li></ol><p class="muted">Golfers trained this way held their putting better under pressure than golfers given only stroke tips. Use it for all 30 putts.</p><div class="dcRule" id="hmPace" role="status"><b>Try the timing</b><p>Tap Pace me and follow the words for three putts.</p></div>`,btn('close','Close')+btn('pace','Pace me')+btn('sets','Go to the putts',1))}
function pace(){const P=[['Target',1200],['Target',1200],['Eyes on the ball',2600],['Putt',1100],['Eyes stay down',1100],['Reset',2200]];let n=0,i=0;const box=()=>document.querySelector('#hmPace');
  const tick=()=>{if(!D.el.open||!box())return;if(n>=3){box().innerHTML='<b>That’s the rhythm</b><p>Use it on every putt from here.</p>';return}const[t,ms]=P[i];box().innerHTML=`<b>Putt ${n+1} of 3</b><p style="font-size:24px">${t}</p>`;tm=setTimeout(()=>{if(++i>=P.length){i=0;n++}tick()},ms)};clearTimeout(tm);tick()}
function set(keep){const s=STEPS[R.i],v=R.v[s.k];D.show(`<h2 id="hmDlgT">${s.t}</h2>${dots(R.i+1)}<p>${s.set}</p><p>${s.how}</p><h3 style="margin-top:18px;font-size:16px;font-weight:600">${s.ask}, of 10</h3><p class="muted" style="margin:0">Tap the number and it goes on.</p><div class="dcSc" role="group" aria-label="${s.ask}, of 10">${Array.from({length:11},(_,n)=>`<button type="button" data-k="n" data-n="${n}" aria-pressed="${v===n}">${n}</button>`).join('')}</div>`,btn('back','Back')+(v==null?'':btn('next',R.i<2?'Next':'Finish',1)),keep)}
function done(){const past=list().filter(x=>x.id!==R.id),d={id:R.id||(R.id='hp-'+Date.now().toString(36)),date:K.iso(),...R.v,of:30};d.v=sum(d);DB.put(d);dispatchEvent(new CustomEvent('cc:homeputt',{detail:d}));const r=read(d,past);
  D.show(`<h2 id="hmDlgT">${r.best?'Your best yet':'Done'}</h2><div class="dcBig">${d.v}<small> of 30</small></div><p>${r.avg!=null?`Your last ${Math.min(5,past.length)===1?'session was':`${Math.min(5,past.length)} averaged`} ${Math.round(r.avg*10)/10}.`:'That’s your starting point.'}</p><div class="dcB">${STEPS.map(s=>`<div class="${r.weak===s?'m':''}"><span>${s.t}</span><i style="width:${Math.max(4,d[s.k]*10)}%"></i><b>${d[s.k]}</b></div>`).join('')}</div>${r.weak?`<p>Next time, hit ten extra putts of <b>${r.weak.t.toLowerCase()}</b> before you start counting.</p>`:'<p>All three sets are strong. Move everything back a foot for a new challenge once your focus is finished.</p>'}`,btn('fix','Change a number')+btn('close','Done',1))}
function open(){R=null;intro()}
function card(){const c=K.card('hmCard','#pwCard,#pCard');if(!c)return;const L=list();
  c.innerHTML=`<h3 style="margin:0">Putting at home</h3><p class="muted" style="margin:6px 0 0">Ten minutes on a mat when the greens are closed: a steady gaze, start line, short putts and pace. One score out of 30.</p>${L.length?`<p class="num" style="margin:10px 0 0">${L.slice(0,6).reverse().map(x=>`<span class="pill" title="${esc(x.date)}">${x.v}</span>`).join(' ')} <span class="muted">Best ${Math.max(...L.map(x=>x.v))}, last ${esc(K.dayT(L[0].date))}</span></p>`:''}<div class="dcBtns"><button type="button" class="btn pri" data-hm-open>Start, 10 minutes</button></div>`}
document.addEventListener('click',e=>{if(!e.target.closest('[data-hm-open]'))return;const m=document.querySelector('#mcMenu');if(m?.open)m.close();open()});
DB.on(card);card();addEventListener('load',card);setTimeout(card,1500);
window.__ccHome={open,list};
})();
