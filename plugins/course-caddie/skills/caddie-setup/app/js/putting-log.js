/* Putting log: two-tap putt entry per hole on the Play tab, stats on My game. Saved privately to each viewer's Claude account. */
(()=>{
{const st=document.createElement('style');st.textContent='.plog{border-top:1px solid var(--line);margin-top:14px;padding-top:12px;order:3}.plh{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.plog .pl{font-size:13px;color:var(--mute);margin-top:10px}.plr{display:grid;grid-template-columns:repeat(auto-fill,minmax(56px,1fr));gap:6px;margin-top:4px}.plr.pp{grid-template-columns:repeat(4,minmax(0,1fr))}.pla{display:flex;gap:8px;margin-top:12px}.pk{min-height:46px;padding:6px 4px;border:1px solid var(--line);border-radius:12px;background:transparent;cursor:pointer;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}.pk:hover{border-color:var(--mute)}.pk[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}';document.head.appendChild(st)}
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DIST=[3,5,8,12,20,30,45,60],PUTTS=[[1,'Holed'],[2,'2 putts'],[3,'3 putts'],[4,'4+']],LEAVE=[[2,'Tap-in'],[4,'3–5 ft'],[7,'6–8 ft'],[12,'9+ ft']];
const BANDS=[[0,4,'Inside 4 ft'],[4,8,'5 to 8 ft'],[8,15,'9 to 15 ft'],[15,25,'16 to 25 ft'],[25,40,'26 to 40 ft'],[40,1e9,'Over 40 ft']];
/* same putting table the caddie uses for expected strokes (feet, putts to hole out) */
const BASE=[[0,1],[2,1.01],[3,1.05],[5,1.25],[8,1.5],[10,1.6],[15,1.75],[20,1.85],[30,1.98],[40,2.06],[60,2.2],[90,2.35]];
const xp=ft=>{for(let i=1;i<BASE.length;i++)if(ft<=BASE[i][0]){const a=BASE[i-1],b=BASE[i];return a[1]+(b[1]-a[1])*(ft-a[0])/(b[0]-a[0])}return BASE[BASE.length-1][1]};
const f1=x=>(Math.round(x*10)/10).toFixed(1),sgn=x=>(x>0.05?'+':x<-0.05?'−':'')+f1(Math.abs(x)),pct=(a,b)=>b?Math.round(a/b*100)+'%':'–';
const P={list:[],db:null,uid:null,draft:null,win:'all'};
try{P.list=JSON.parse(localStorage.getItem('cc_putts')||'[]')}catch(e){}
const saveLocal=()=>{try{localStorage.setItem('cc_putts',JSON.stringify(P.list))}catch(e){}};
const col=()=>P.db.collection(`data/users/${P.uid}/lists/putts`);
const pad=x=>String(x).padStart(2,'0'),day=()=>{const d=new Date();return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
function here(){const cs=$('#courseSel'),o=cs&&cs.selectedOptions&&cs.selectedOptions[0],hole=parseInt($('#hNum')?.textContent)||1,course=cs?.value||'',date=day();
  return{id:(date+'_'+course+'_'+hole).replace(/[^\w-]/g,'_'),date,course,courseName:o?o.textContent:course,hole,par:parseInt(($('#hPar')?.textContent||'').replace(/\D/g,''))||null}}
async function save(d){const doc={id:d.id,date:d.date,course:d.course,courseName:d.courseName,hole:d.hole,par:d.par,first:d.first,putts:d.putts,leave:d.putts>1?d.leave:null,ts:Date.now()};
  P.list=P.list.filter(x=>x.id!==doc.id);P.list.push(doc);saveLocal();
  if(P.db)try{await col().doc(doc.id).set(doc)}catch(e){console.warn('save putt',e)}}
async function remove(id){P.list=P.list.filter(x=>x.id!==id);saveLocal();if(P.db)try{await col().doc(id).delete()}catch(e){}}

/* ---------- entry card on the Play tab ---------- */
function entry(){const box=$('#plog');if(!box)return;const h=here(),saved=P.list.find(x=>x.id===h.id);
  if(!P.draft||P.draft.id!==h.id)P.draft=saved?{...saved}:{...h,first:null,putts:null,leave:null};
  const d=P.draft,chip=(v,l,k)=>`<button class="pk" data-k="${k}" data-v="${v}" aria-pressed="${d[k]===v}">${l}</button>`;
  box.innerHTML=`<div class="plh"><b>Putts, hole ${h.hole}</b><span class="muted" id="plMsg">${saved?'Saved':'Two taps: distance, then putts'}</span></div>
<div class="pl">First putt, feet</div><div class="plr pd" role="group" aria-label="First putt distance in feet">${DIST.map(v=>chip(v,v===60?'60+':v,'first')).join('')}</div>
<div class="pl">Putts</div><div class="plr pp" role="group" aria-label="Number of putts">${PUTTS.map(([v,l])=>chip(v,l,'putts')).join('')}</div>
${d.putts>1?`<div class="pl">First putt left it (optional)</div><div class="plr pp" role="group" aria-label="Second putt distance">${LEAVE.map(([v,l])=>chip(v,l,'leave')).join('')}</div>`:''}
${saved?`<div class="pla"><button class="btn" data-k="next">Next hole</button><button class="btn" data-k="clear">Clear</button></div>`:''}`}
document.addEventListener('click',async e=>{const b=e.target.closest('#plog [data-k]');if(!b)return;const k=b.dataset.k,d=P.draft;if(!d)return;
  if(k==='next'){$('#nextH')?.click();return}
  if(k==='clear'){await remove(d.id);P.draft=null;entry();stats();return}
  const v=+b.dataset.v;d[k]=(k==='leave'&&d.leave===v)?null:v;if(k==='putts'&&v===1)d.leave=null;
  const ready=d.first!=null&&d.putts!=null;if(ready)save(d);
  entry();if(!ready)$('#plMsg').textContent=d.first==null?'Now tap the first-putt distance':'Now tap how many putts';stats()});
new MutationObserver(()=>entry()).observe($('#hNum'),{childList:true,characterData:true,subtree:true});
$('#courseSel').addEventListener('change',()=>setTimeout(entry));

/* ---------- stats on My game ---------- */
function rounds(L){const m=new Map();for(const x of L){const k=x.date+'|'+x.course;if(!m.has(k))m.set(k,{date:x.date,name:x.courseName,list:[]});m.get(k).list.push(x)}
  return[...m.values()].sort((a,b)=>b.date.localeCompare(a.date))}
function stats(){const box=$('#pBody');if(!box)return;
  const R=rounds(P.list),L=P.win==='all'?P.list:R.slice(0,+P.win).flatMap(r=>r.list);
  box.closest('.card')?.classList.toggle('is-empty',!P.list.length);if(!L.length){box.innerHTML='<p class="empty-note">No putts logged yet. Two taps per green on the Play tab (first-putt distance, then putts) shows your three-putts by distance, how often you hole short putts and where your lag putts finish.</p>';return}
  const n=L.length,putts=L.reduce((s,x)=>s+x.putts,0),base=L.reduce((s,x)=>s+xp(x.first),0),three=L.filter(x=>x.putts>=3).length;
  const sh=L.filter(x=>x.first<=8),shMade=sh.filter(x=>x.putts===1).length,shBase=sh.reduce((s,x)=>s+Math.max(0,Math.min(1,2-xp(x.first))),0);
  const rows=BANDS.map(([lo,hi,l])=>{const B=L.filter(x=>x.first>lo&&x.first<=hi);if(!B.length)return null;const lv=B.filter(x=>x.putts>1&&x.leave!=null);
    return{lo,l,n:B.length,one:B.filter(x=>x.putts===1).length,three:B.filter(x=>x.putts>=3).length,avg:B.reduce((s,x)=>s+x.putts,0)/B.length,base:B.reduce((s,x)=>s+xp(x.first),0)/B.length,
      lost:B.reduce((s,x)=>s+x.putts-xp(x.first),0),leave:lv.length?lv.reduce((s,x)=>s+x.leave,0)/lv.length:null}}).filter(Boolean);
  const tile=(l,v,b)=>`<div class="kpi"><div class="kl">${l}</div><div class="kv num">${v}</div><div class="kb">${b}</div></div>`;
  let o=`<div class="kpis">${tile('Holes logged',n,`${R.length} round${R.length===1?'':'s'} in all`)}${tile('Putts /18',f1(putts/n*18),'baseline '+f1(base/n*18))}${tile('3-putts /18',f1(three/n*18),pct(three,n)+' of holes')}${tile('Holed inside 8 ft',pct(shMade,sh.length),sh.length?`${shMade} of ${sh.length}, baseline ${pct(shBase,sh.length)}`:'none logged yet')}${tile('vs baseline /18',sgn((base-putts)/n*18),'minus means strokes lost')}</div>`;
  const worst=[...rows].sort((a,b)=>b.lost-a.lost)[0];
  if(worst&&worst.lost>0.3){const per=f1(worst.lost/n*18),few=n<18?' Early read: log a few more rounds to confirm.':'';let t;
    if(worst.lo>=15)t=`Your biggest leak is ${worst.l.toLowerCase()}: you three-putt ${pct(worst.three,worst.n)} of them${worst.leave!=null?` and the first putt finishes about ${Math.round(worst.leave)} ft away on average`:''}. That costs about ${per} strokes per 18. Work on lag speed: from 30 to 50 ft, aim to finish every putt inside a 3 ft circle.`;
    else if(worst.lo>=8)t=`Your biggest leak is ${worst.l.toLowerCase()}: you hole ${pct(worst.one,worst.n)} and three-putt ${pct(worst.three,worst.n)}. That costs about ${per} strokes per 18. Hit these firm enough to finish 1 to 2 ft past the hole so the second putt is a tap-in.`;
    else t=`Your biggest leak is inside 8 ft: you hole ${pct(shMade,sh.length)} against about ${pct(shBase,sh.length)} for the baseline. That costs about ${per} strokes per 18. A 3 to 6 ft circle drill (make 10 in a row around the hole) is the fix.`;
    o+=`<div class="msg">${esc(t+few)}</div>`}
  o+=`<div class="scroll"><table class="t"><thead><tr><th>First putt</th><th>Holes</th><th>Holed</th><th>3-putts</th><th>Putts</th><th>Baseline</th><th>Left it</th><th>vs baseline</th></tr></thead><tbody>${rows.map(r=>`<tr${r===worst&&r.lost>0.3?' class="sel"':''}><td><b>${r.l}</b></td><td>${r.n}</td><td>${pct(r.one,r.n)}</td><td>${pct(r.three,r.n)}</td><td>${r.avg.toFixed(2)}</td><td>${r.base.toFixed(2)}</td><td>${r.leave==null?'–':Math.round(r.leave)+' ft'}</td><td>${sgn(-r.lost)}</td></tr>`).join('')}</tbody></table></div>`;
  o+=`<h3 style="margin-top:18px">Rounds</h3><div class="scroll"><table class="t"><thead><tr><th>Round</th><th>Holes</th><th>Putts</th><th>3-putts</th><th>Holed inside 8 ft</th></tr></thead><tbody>${R.map(r=>{const s=r.list.filter(x=>x.first<=8);return`<tr><td><b>${esc(r.date)}</b> ${esc(r.name)}</td><td>${r.list.length}</td><td>${r.list.reduce((a,x)=>a+x.putts,0)}</td><td>${r.list.filter(x=>x.putts>=3).length}</td><td>${s.length?s.filter(x=>x.putts===1).length+' of '+s.length:'–'}</td></tr>`}).join('')}</tbody></table></div>`;
  o+=`<p class="muted">Baseline is the putting table the caddie already uses for expected strokes (1.5 putts from 8 ft, 1.85 from 20 ft, 2.06 from 40 ft). It is close to a single-digit golfer, so most rows show a loss: the row that loses the most is where to practice. Left it is the optional third tap, how far the first putt finished from the hole. <button class="btn" id="pClear" style="margin-left:6px">Remove my putting log</button></p>`;
  box.innerHTML=o}
document.addEventListener('change',e=>{if(e.target.id==='pWin'){P.win=e.target.value;stats()}});
document.addEventListener('click',async e=>{if(e.target.id!=='pClear')return;const ids=P.list.map(x=>x.id);P.list=[];P.draft=null;saveLocal();entry();stats();if(P.db)for(const id of ids){try{await col().doc(id).delete()}catch(err){}}});
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='game')stats()}));

/* ---------- private storage in the viewer's Claude account ---------- */
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  P.db=db;P.uid=uid;const ss=await col().get(),remote=ss.docs.map(d=>d.data()),ids=new Set(remote.map(x=>x.id));
  for(const x of P.list)if(!ids.has(x.id)){remote.push(x);try{await col().doc(x.id).set(x)}catch(e){}}/* push browser-only putts up */
  P.list=remote;saveLocal();P.draft=null;entry();stats()}catch(e){console.warn('putts db unavailable',e)}})();
entry();stats();
})();
