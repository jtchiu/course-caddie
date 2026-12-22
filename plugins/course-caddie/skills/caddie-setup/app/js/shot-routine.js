/* Shot routine: one 20-second routine, the same before every full shot, and a yes or no on three holes a round.
   Stores: lists/routine/current {id,steps[],ts}; lists/routine/<round id> {id,date,course,ticks{hole:1|0},ts}, LS cc_routine.
   Card #srCard (My game > Practice); the question #srAsk sits under the round strip on Play after the score of a checked hole.
   API: window.__ccRoutine {brief(), holes(L)}. */
(()=>{
const DEF=['Stand behind the ball. Pick the club and the exact target.','One rehearsal swing that feels like the shot you want.','Step in, aim the face, then your feet.','One look at the target, then go.'];
/* three holes spread over the round, away from the first tee: 4, 9 and 14 of 18, or 2, 5 and 8 of nine */
const pick=ns=>ns.length>=15?[ns[3],ns[8],ns[13]]:ns.length>=6?[ns[1],ns[4],ns[7]??ns[ns.length-1]]:ns.slice(1,2);
function summary(docs){const D=docs.filter(d=>d.ticks&&Object.keys(d.ticks).length).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,5),v=D.flatMap(d=>Object.values(d.ticks));return{rounds:D.length,n:v.length,yes:v.filter(x=>x===1).length}}
if(typeof document==='undefined'){globalThis.__ccRoutineCalc={pick,summary,DEF};return}
const K=window.__ccKit,{esc,btn}=K,DB=K.store('routine');let tm=0;
const cur=()=>DB.list.find(x=>x.id==='current'&&x.steps?.length)||null,holes=L=>pick((L?.holes||[]).map(h=>h.n));
const D=K.dialog('srDlg',(k)=>{clearTimeout(tm);
  if(k==='edit')return edit();if(k==='time')return time();if(k==='view')return view();
  if(k==='save'){const steps=[...D.body.querySelectorAll('textarea')].map(i=>i.value.trim().slice(0,90)).filter(Boolean);if(!steps.length)return;DB.put({id:'current',steps});return view()}});
function edit(){const s=cur()?.steps||DEF;D.show(`<h2 id="srDlgT">Your routine</h2><p>Three or four steps, about 20 seconds from picking the target to hitting. Change the words to what you already do.</p><div class="dcF">${[0,1,2,3].map(i=>`<label>Step ${i+1}<textarea maxlength="90" style="min-height:62px">${esc(s[i]||'')}</textarea></label>`).join('')}</div>`,btn('close','Cancel')+btn('save','Save',1))}
function view(){const s=cur().steps;D.show(`<h2 id="srDlgT">Your routine</h2><ol class="dcO">${s.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><p class="muted">Use it on every ball in Play a course too. On the course, the app asks about it on three holes a round.</p>`,btn('edit','Change')+btn('time','Time it')+btn('close','Done',1))}
function time(){const s=cur().steps,t0=Date.now(),tick=()=>{if(!D.el.open)return;const x=(Date.now()-t0)/1000,i=Math.min(s.length-1,Math.floor(x/20*s.length)),b=D.body.querySelector('.dcBig');if(!b)return;b.innerHTML=`${Math.floor(x)}<small> seconds</small>`;D.body.querySelector('#srNow').textContent=x<20?s[i]:'Time to have hit it.';if(x<30)tm=setTimeout(tick,200)};
  D.show('<h2 id="srDlgT">Time it</h2><p>Go through the steps with a club in your hand. The words change every few seconds.</p><div class="dcBig">0<small> seconds</small></div><p id="srNow" style="font-size:20px" role="status"></p>',btn('view','Back')+btn('time','Again',1));tick()}
function card(){const c=K.card('srCard','#cgCard,#gBody','after');if(!c)return;const r=cur(),S=summary(DB.list);
  c.innerHTML=`<h3 style="margin:0">Shot routine</h3>${r?`<ol class="plan" style="margin:8px 0 0;padding-left:20px">${r.steps.map(x=>`<li style="margin:4px 0">${esc(x)}</li>`).join('')}</ol>`:'<p class="muted" style="margin:6px 0 0">The same 20 seconds before every full shot. Set it once, use it in practice, and the app asks on three holes a round if you kept to it.</p>'}${S.n?`<p style="margin:10px 0 0">Kept on <b>${S.yes} of ${S.n}</b> checked holes over your last ${S.rounds===1?'round':S.rounds+' rounds'}.</p>`:''}<div class="dcBtns">${r?'<button type="button" class="btn" data-sr="time">Time it</button><button type="button" class="btn" data-sr="edit">Change</button>':'<button type="button" class="btn" data-sr="edit">Set my routine</button>'}</div>`}
document.head.insertAdjacentHTML('beforeend',`<style>#srAsk{display:flex;align-items:center;gap:8px;margin:8px 0;padding:8px 8px 8px 14px;border-radius:14px;background:var(--soft);font-size:15px}#srAsk[hidden]{display:none}#srAsk span{flex:1;line-height:1.3}#srAsk button{min-width:52px;min-height:44px;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:var(--ink);font:inherit;font-weight:500;cursor:pointer}</style>`);
/* after the score on a checked hole: one question, gone with one tap */
function ask(){const st=document.querySelector('#rpStrip');if(!st||!cur())return;let a=document.querySelector('#srAsk');if(!a){a=document.createElement('div');a.id='srAsk';a.setAttribute('role','group');st.after(a)}
  const L=window.__ccRound?.live,T=L&&DB.list.find(x=>x.id===L.id)?.ticks||{},h=L&&!L.done?holes(L).filter(n=>L.scores?.[n]!=null&&T[n]==null).slice(-1)[0]:null;a.hidden=h==null;if(h!=null)a.innerHTML=`<span>Hole ${h}: your routine before every full shot?</span><button type="button" data-srt="1" data-h="${h}">Yes</button><button type="button" data-srt="0" data-h="${h}">No</button>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-srt]');if(t){const L=window.__ccRound?.live;if(L){const o=DB.list.find(x=>x.id===L.id);DB.put({id:L.id,date:L.date,course:L.course,ticks:{...(o?.ticks||{}),[t.dataset.h]:+t.dataset.srt}})}ask();return}
  if(e.target.closest('[data-sc]'))setTimeout(ask,60);const b=e.target.closest('[data-sr]');if(b)b.dataset.sr==='edit'?edit():time()});
const st=document.querySelector('#rpStrip');if(st)new MutationObserver(ask).observe(st,{childList:true,attributes:true,attributeFilter:['hidden']});
DB.on(()=>{card();ask()});card();addEventListener('load',card);setTimeout(card,1500);
window.__ccRoutine={brief:()=>{const r=cur(),S=summary(DB.list);return r?{steps:r.steps,kept:S.n?`${S.yes} of ${S.n} checked holes`:null}:null},holes};
})();
