/* Round review (shot log on Play, review on My game) and handicap goal with strokes gained over time. Saved privately to each viewer's Claude account. */
(()=>{
{const st=document.createElement('style');st.textContent=`.slog{border-top:1px solid var(--line);margin-top:14px;padding-top:12px;order:3}.slh{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.slog .pl{font-size:13px;color:var(--mute);margin-top:10px}.slr{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}.slog select{min-height:44px;width:100%;margin-top:4px}
.slog .pk{min-height:44px;padding:6px 12px;border:1px solid var(--line);border-radius:12px;background:transparent;cursor:pointer;font-weight:500;white-space:nowrap}
.slog .pk[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}.sla{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.slog .last{font-size:14px;margin-top:8px}
.rvk .kv.neg{color:light-dark(#9E3B2E,#F08C7A)}.rvbar{display:flex;height:10px;border-radius:99px;overflow:hidden;background:var(--line);margin:6px 0 2px}.rvbar span{display:block;height:100%}
.gl{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:12px}.gm{border:1px solid var(--line);border-radius:16px;padding:12px 14px}.gm svg{width:100%;height:80px;display:block}
.gm .gh{display:flex;justify-content:space-between;align-items:baseline;gap:6px;font-size:14px}.gx svg{width:100%;height:200px;display:block}`;document.head.appendChild(st)}
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=x=>(Math.round(x*10)/10).toFixed(1),f2=x=>(Math.round(x*100)/100).toFixed(2),sgn=(x,d=1)=>(x>0.005?'+':x<-0.005?'−':'')+(d===2?f2(Math.abs(x)):f1(Math.abs(x)));
const pad=x=>String(x).padStart(2,'0'),day=()=>{const d=new Date();return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const PUTT=[[0,1],[2,1.01],[3,1.05],[5,1.25],[8,1.5],[10,1.6],[15,1.75],[20,1.85],[30,1.98],[40,2.06],[60,2.2],[90,2.35]];
const xp=ft=>{for(let i=1;i<PUTT.length;i++)if(ft<=PUTT[i][0]){const a=PUTT[i-1],b=PUTT[i];return a[1]+(b[1]-a[1])*(ft-a[0])/(b[0]-a[0])}return PUTT[PUTT.length-1][1]};
const R={shots:[],db:null,uid:null,goal:null,pick:null,rsel:null};
try{R.shots=JSON.parse(localStorage.getItem('cc_shots')||'[]')}catch(e){}
try{R.goal=JSON.parse(localStorage.getItem('cc_goal')||'null')}catch(e){}
const saveLocal=()=>{try{localStorage.setItem('cc_shots',JSON.stringify(R.shots));localStorage.setItem('cc_goal',JSON.stringify(R.goal))}catch(e){}};
const col=()=>R.db.collection(`data/users/${R.uid}/lists/shots`);
const putts=()=>{try{return JSON.parse(localStorage.getItem('cc_putts')||'[]')}catch(e){return[]}};
const LIE={tee:'the tee',fairway:'the fairway',rough:'the rough',sand:'a bunker',trees:'the trees',green:'the green',water:'water'};
const yd=d=>d<20?Math.round(d*3)+' ft':Math.round(d)+' yds';

/* ---------- where we are, and what the caddie would do ---------- */
function ctx(){const C=window.__cc;if(!C||!C.S.course||!C.S.ball||!C.S.pin)return null;const S=C.S,H=C.holeData(),h=H.h,D=C.dist(S.ball,S.pin);
  let lie=H.typed?S.typed.lie:C.lieAt(S.ball,H);if(lie!=='tee'&&!H.typed&&(C.atTee?C.atTee(S.ball,h):Object.values(h.tees).some(t=>C.dist(t,S.ball)<12)))lie='tee';
  const date=day(),course=S.course.id,hole=H.typed?S.hole:h.n,hk=(date+'_'+course+'_'+hole).replace(/[^\w-]/g,'_');
  return{C,S,H,h,D,lie,date,course,courseName:S.course.name||course,hole,par:H.typed?null:h.par,hk}}
const E=(C,lie,d)=>lie==='water'?2+C.E('rough',d+5):C.E(lie==='tee'?'fairway':lie,d);
function options(x){const res=(x.S.lastRes||[]).filter(r=>!r.putt);if(!res.length)return null;
  const cand=res.map(r=>r.manual?{...r,e:r.bestE,manual:false,aimLost:true}:r).sort((a,b)=>a.e-b.e);return{res,best:cand[0]}}
const AIMS=[['caddie','Caddie\'s line'],['pin','At the flag'],['left','10 yds left of it'],['right','10 yds right of it']];
function playedE(x,o,club,aim){const C=x.C,r=o.res.find(q=>q.club.id===club&&!q.manual)||o.res.find(q=>q.club.id===club);if(!r)return null;
  if(aim==='mine'&&r.manual)return{e:r.e,a:r.a};if(aim==='caddie'&&r.manual)return{e:r.bestE,a:null};
  let a=r.a;if(aim==='pin')a=0;else if(aim==='left'||aim==='right'){const t=Math.min(r.club.total,x.D);a=r.a+(aim==='right'?1:-1)*Math.atan(10/Math.max(30,t))*180/Math.PI}
  if(Math.abs(a-r.a)<0.01&&!r.manual)return{e:r.e,a};
  const B=x.S.ball,P=x.S.pin,u=[(P[0]-B[0])/x.D,(P[1]-B[1])/x.D],f=x.C.rot(u,-a*Math.PI/180),c=r.club;
  return{e:x.C.play(c,B,f,x.H,P,c.sample).e,a}}

/* ---------- shot log entry on the Play tab ---------- */
function holeShots(hk){return R.shots.filter(s=>s.hk===hk).sort((a,b)=>a.n-b.n)}
async function put(s){R.shots=R.shots.filter(q=>q.id!==s.id);R.shots.push(s);saveLocal();dispatchEvent(new Event('cc:shots'));if(R.db)try{await col().doc(s.id).set(JSON.parse(JSON.stringify(s)))}catch(e){console.warn('save shot',e)}}
async function del(id){R.shots=R.shots.filter(q=>q.id!==id);saveLocal();dispatchEvent(new Event('cc:shots'));if(R.db)try{await col().doc(id).delete()}catch(e){}}
function closePrev(x,end){const L=holeShots(x.hk),p=L[L.length-1];if(!p||p.end?.holed||p.end?.at)return null;p.end=end;return p}/* end.at: finish tapped on the map (js/shot-track.js); keep it */
function entry(){let box=$('#slog');const pl=$('#plog');if(!box&&pl){pl.insertAdjacentHTML('beforebegin','<div class="slog" id="slog"></div>');box=$('#slog')}if(!box)return;
  const x=ctx();if(!x){box.innerHTML='';return}const L=holeShots(x.hk),last=L[L.length-1],o=options(x);
  const lastTxt=last?`<div class="last muted">Shot ${last.n}: ${esc(last.club)}${last.aim!=='caddie'?', '+esc((AIMS.find(a=>a[0]===last.aim)||['','own aim'])[1].toLowerCase()):''}${last.pen?', +1 penalty':''}${last.end?.holed?', holed':last.end?', finished '+yd(last.end.d)+' from the pin':''}. <button class="pk" data-k="undo" style="min-height:32px;padding:2px 10px">Undo</button></div>`:'';
  if(x.lie==='green'||!o){box.innerHTML=`<div class="slh"><b>Shot log, hole ${x.hole}</b><span class="muted">${L.length} logged</span></div>${lastTxt}${last&&!last.end&&x.lie==='green'?`<div class="sla"><button class="btn pri" data-k="ongreen">It finished here, ${Math.round(x.D*3)} ft</button></div>`:''}<div class="pl">${x.lie==='green'?'On the green: log your putts below.':'Waiting for the caddie.'}</div>`;return}
  if(!R.pick||R.pick.hk!==x.hk||R.pick.n!==L.length+1||R.pick.at!==x.S.ball.join())R.pick={hk:x.hk,n:L.length+1,at:x.S.ball.join(),club:x.S.sel||o.best.club.id,aim:o.res[0].manual?'mine':'caddie',pen:false};
  const p=R.pick;if(!p.touched&&x.S.sel&&o.res.some(r=>r.club.id===x.S.sel))p.club=x.S.sel;const clubs=o.res.filter(r=>!r.manual).map(r=>r.club),aims=o.res[0].manual?[['mine','My aim on the map'],...AIMS]:AIMS;
  box.innerHTML=`<div class="slh"><b>Shot log, hole ${x.hole}</b><span class="muted">for the round review</span></div>${lastTxt}
<div class="pl">Shot ${p.n} from ${esc(LIE[x.lie]||x.lie)}, ${yd(x.D)}. Caddie: ${esc(o.best.club.name)}.${L.length?' Logging it also marks where the last shot finished.':''}</div>
<label class="pl" style="display:block">Club you hit<select id="slClub">${clubs.map(c=>`<option value="${esc(c.id)}"${c.id===p.club?' selected':''}>${esc(c.name)}${c.id===o.best.club.id?' (caddie)':''}</option>`).join('')}</select></label>
<div class="pl">Where you aimed</div><div class="slr" role="group" aria-label="Aim">${aims.map(([v,l])=>`<button class="pk" data-k="aim" data-v="${v}" aria-pressed="${p.aim===v}">${l}</button>`).join('')}</div>
<div class="sla"><button class="btn pri" data-k="log">Log shot ${p.n}</button>${last&&!last.end?`<button class="btn" data-k="pen" aria-pressed="${!!last.pen}">Last shot +1 penalty</button>`:''}${last&&!last.end?`<button class="btn" data-k="holed">Last shot holed</button>`:''}</div>`}
document.addEventListener('change',e=>{if(e.target.id==='slClub'&&R.pick){R.pick.club=e.target.value;R.pick.touched=true}});
document.addEventListener('click',async e=>{const b=e.target.closest('#slog [data-k]');if(!b)return;const k=b.dataset.k,x=ctx();if(!x)return;const L=holeShots(x.hk),last=L[L.length-1];
  if(k==='aim'){R.pick.aim=b.dataset.v;entry();return}
  if(k==='undo'){if(last){if(last.end){last.end=null;await put(last)}else await del(last.id)}entry();rv();return}
  if(k==='pen'){last.pen=last.pen?0:1;await put(last);entry();return}
  if(k==='holed'){last.end={holed:true,d:0,v:0};await put(last);entry();rv();return}
  if(k==='ongreen'){last.end={lie:'green',d:x.D,v:x.C.E('green',x.D),at:x.H.typed?null:[...x.S.ball]};await put(last);entry();rv();return}
  if(k==='log'){const o=options(x);if(!o)return;const p=R.pick,r=o.res.find(q=>q.club.id===p.club)||o.best,pe=playedE(x,o,p.club,p.aim)||{e:r.e,a:r.a},v0=E(x.C,x.lie,x.D);
    const prev=closePrev(x,{lie:x.lie,d:x.D,v:v0,at:x.H.typed?null:[...x.S.ball]});if(prev)await put(prev);
    const s={id:x.hk+'_'+p.n,hk:x.hk,date:x.date,course:x.course,courseName:x.courseName,hole:x.hole,par:x.par,n:p.n,lie:x.lie,d:Math.round(x.D*10)/10,v0,at:x.H.typed?null:[...x.S.ball],tags:[],
      cad:{club:o.best.club.name,id:o.best.club.id,e:o.best.e,a:o.best.a??0},club:r.club.name,clubId:r.club.id,aim:p.aim,a:pe.a,ep:pe.e,pen:0,end:null,ts:Date.now()};
    await put(s);R.pick=null;entry();rv()}});
function hook(){const r=$('#rec');if(!r)return;new MutationObserver(()=>entry()).observe(r,{childList:true});entry()}

/* ---------- review: decisions vs execution ---------- */
function score(list){/* list = one hole's shots, sorted */
  const PL=putts();return list.map((s,i)=>{let end=s.end;
    if(!end&&list[i+1])end={lie:list[i+1].lie,d:list[i+1].d,v:list[i+1].v0};
    if(!end&&i===list.length-1){const p=PL.find(q=>q.id===(s.date+'_'+s.course+'_'+s.hole).replace(/[^\w-]/g,'_'));if(p)end={lie:'green',d:p.first/3,v:xp(p.first)}}
    if(!end)return{...s,open:true};
    const act=1+(s.pen||0)+end.v,dec=Math.max(0,s.ep-s.cad.e),exe=act-s.ep;
    const cat=s.n===1&&s.par>=4?'tee':s.d<=30?'short':'app';return{...s,act,dec,exe,cat}})}
function rounds(){const m=new Map();for(const s of R.shots){const k=s.date+'|'+s.course;if(!m.has(k))m.set(k,{k,date:s.date,name:s.courseName,holes:new Map()});const r=m.get(k);if(!r.holes.has(s.hole))r.holes.set(s.hole,[]);r.holes.get(s.hole).push(s)}
  const PL=putts();return[...m.values()].map(r=>{const holes=[...r.holes.entries()].sort((a,b)=>a[0]-b[0]).map(([n,L])=>{L.sort((a,b)=>a.n-b.n);const sc=score(L),p=PL.find(q=>q.id===(L[0].date+'_'+L[0].course+'_'+n).replace(/[^\w-]/g,'_'));
      return{n,par:L[0].par,sc,putt:p?{n:p.putts,lost:p.putts-xp(p.first)}:null}});return{...r,holes}}).sort((a,b)=>b.date.localeCompare(a.date))}
function sum(H){const S={dec:0,exe:0,putt:0,n:0,open:0,cat:{tee:0,app:0,short:0},shots:[]};for(const h of H){for(const s of h.sc){if(s.open){S.open++;continue}S.n++;S.dec+=s.dec;S.exe+=s.exe;S.cat[s.cat]+=s.exe;S.shots.push({...s,hole:h.n})}if(h.putt)S.putt+=h.putt.lost}return S}
function rv(){const box=$('#rvBody');if(!box)return;const RS=rounds();
  box.closest('.card')?.classList.toggle('is-empty',!RS.length);if(!RS.length){box.innerHTML='<p class="empty-note">No logged shots yet. On the Play tab, log each shot as you play (one tap when you follow the caddie) and put your ball where it finished before the next one. After the round this splits the strokes you lost into <b>decisions</b> (a club or aim the caddie rates worse) and <b>execution</b> (the shot finishing worse than that choice usually does).</p>';return}
  if(!R.rsel||(R.rsel!=='all'&&!RS.find(r=>r.k===R.rsel)))R.rsel=RS[0].k;
  const sel=R.rsel==='all'?RS:[RS.find(r=>r.k===R.rsel)],H=sel.flatMap(r=>r.holes),T=sum(H),nh=H.length;
  const tile=(l,v,b,neg)=>`<div class="kpi rvk"><div class="kl">${l}</div><div class="kv num${neg?' neg':''}">${v}</div><div class="kb">${b}</div></div>`;
  const lost=x=>-x,tot=T.dec+T.exe+T.putt;
  let o=`<div class="row" style="margin-top:0"><label>Round <select id="rvSel">${RS.map(r=>`<option value="${esc(r.k)}"${r.k===R.rsel?' selected':''}>${esc(r.date)} ${esc(r.name)}</option>`).join('')}${RS.length>1?`<option value="all"${R.rsel==='all'?' selected':''}>All logged rounds</option>`:''}</select></label></div>`;
  o+=`<div class="kpis">${tile('Decisions',sgn(lost(T.dec),2),'strokes vs the caddie\'s pick',T.dec>0.05)}${tile('Execution',sgn(lost(T.exe),2),'vs what that choice usually gives',T.exe>0.05)}${tile('Putting',sgn(lost(T.putt),2),'from the putting log',T.putt>0.05)}${tile('Total',sgn(lost(tot),2),`${T.n} shots on ${nh} hole${nh===1?'':'s'}`+(T.open?`, ${T.open} without a finish`:''),tot>0.05)}</div>`;
  const cats=[['Tee shots','tee'],['Approaches','app'],['Short game, 30 yds in','short']];
  o+=`<p class="muted" style="margin-bottom:4px">Execution by part of the game: ${cats.map(([l,k])=>`${l} <b class="num">${sgn(-T.cat[k],2)}</b>`).join(' · ')}</p>`;
  const lead=[['decisions',T.dec],['execution',T.exe],['putting',T.putt]].sort((a,b)=>b[1]-a[1])[0];
  if(lead[1]>0.3){const D=T.shots.filter(s=>s.dec>0.02).sort((a,b)=>b.dec-a.dec);let t;
    if(lead[0]==='decisions')t=`Most strokes went on decisions: ${f1(T.dec)} in all, and ${D.length} shot${D.length===1?'':'s'} where you played something the caddie rated worse. The biggest is below. Following the card on those alone would have saved them.`;
    else if(lead[0]==='execution'){const w=cats.map(([l,k])=>[l,T.cat[k]]).sort((a,b)=>b[1]-a[1])[0];t=`Most strokes went on execution (${f1(T.exe)}), mainly ${w[0].toLowerCase()}. The plan was fine; that is a practice job, not a course-management one.`}
    else t=`Most strokes went on the greens (${f1(T.putt)} against the putting baseline). See the putting log below for which distances.`;
    o+=`<div class="msg">${esc(t)}</div>`}
  const D=T.shots.filter(s=>s.dec>0.02).sort((a,b)=>b.dec-a.dec).slice(0,5);
  if(D.length)o+=`<h3 style="margin-top:16px">Decisions that cost strokes</h3><div class="scroll"><table class="t"><thead><tr><th>Shot</th><th>From</th><th>You hit</th><th>Caddie</th><th>Cost</th></tr></thead><tbody>${D.map(s=>`<tr><td><b>${R.rsel==='all'?esc(s.date.slice(5))+' ':''}${window.__cc?.goAttr?.(s.course,s.hole)?`<button type="button" class="lnk"${window.__cc.goAttr(s.course,s.hole)}>Hole ${s.hole}</button>`:'Hole '+s.hole}, shot ${s.n}</b></td><td>${yd(s.d)}, ${esc(s.lie)}</td><td>${esc(s.club)}${s.aim!=='caddie'?' ('+esc((AIMS.find(a=>a[0]===s.aim)||['','own aim'])[1].toLowerCase())+')':''}</td><td>${esc(s.cad.club)}</td><td>${sgn(-s.dec,2)}</td></tr>`).join('')}</tbody></table></div>`;
  if(R.rsel!=='all')o+=`<h3 style="margin-top:16px">Hole by hole</h3><div class="scroll"><table class="t"><thead><tr><th>Hole</th><th>Shots</th><th>Putts</th><th>Decisions</th><th>Execution</th><th>Putting</th><th>Total</th></tr></thead><tbody>${H.map(h=>{const t=sum([h]),all=t.dec+t.exe+t.putt;return`<tr><td><b>${(()=>{const ck=h.sc[0]?.course||sel[0]?.k?.split('|')[1];return window.__cc?.goAttr?.(ck,h.n)?`<button type="button" class="lnk"${window.__cc.goAttr(ck,h.n)}>${h.n}</button>`:h.n})()}</b>${h.par?` <span class="muted">par ${h.par}</span>`:''}</td><td>${h.sc.length}</td><td>${h.putt?h.putt.n:'–'}</td><td>${sgn(-t.dec,2)}</td><td>${sgn(-t.exe,2)}</td><td>${h.putt?sgn(-t.putt,2):'–'}</td><td><b>${sgn(-all,2)}</b></td></tr>`}).join('')}</tbody></table></div>`;
  o+=`<p class="muted">Minus is strokes lost. For each logged shot the caddie scores every option from that spot with your real shots: <b>decisions</b> is how much worse your club and aim rated than its best pick, <b>execution</b> is where the ball actually finished against what your choice usually gives. Both use the strokes model picked in My bag${window.__cc?.S&&localStorage.getItem('cc_curve')==='"avg"'?' (average amateur now, so execution compares you with an average golfer)':' (your own curve, so execution near zero means a normal shot for you)'}. Putting is the putting log against its baseline. A shot whose finish was not logged is left out. <button class="btn" id="rvClear" style="margin-left:6px">Remove my shot log</button></p>`;
  box.innerHTML=o}
document.addEventListener('change',e=>{if(e.target.id==='rvSel'){R.rsel=e.target.value;rv()}});
document.addEventListener('click',async e=>{if(e.target.id!=='rvClear')return;const ids=R.shots.map(s=>s.id);R.shots=[];saveLocal();dispatchEvent(new Event('cc:shots'));entry();rv();if(R.db)for(const id of ids){try{await col().doc(id).delete()}catch(err){}}});

/* ---------- handicap goal and strokes gained over time ---------- */
function b18(){try{return JSON.parse(localStorage.getItem('cc_b18')||'[]')}catch(e){return[]}}
function idx(rs){const d=rs.filter(r=>r.hcp!=null&&r.n>=9).slice(-20).map(r=>r.hcp).sort((a,b)=>a-b);if(d.length<3)return null;const k=Math.max(1,Math.round(d.length*8/20));return d.slice(0,k).reduce((s,x)=>s+x,0)/k}
function spark(pts,{w=260,h=80,zero=0,lo,hi,fmt=f1,goalLab='goal'}={}){if(!pts.length)return'';const L=4,Rr=4,T=8,B=8,vs=pts.map(p=>p.v);lo=Math.min(lo??Infinity,zero,...vs);hi=Math.max(hi??-Infinity,zero,...vs);if(hi-lo<1){hi+=.5;lo-=.5}
  const x=i=>L+(pts.length<2?(w-L-Rr)/2:i/(pts.length-1)*(w-L-Rr)),y=v=>T+(hi-v)/(hi-lo)*(h-T-B);
  return`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img"><line x1="${L}" x2="${w-Rr}" y1="${y(zero)}" y2="${y(zero)}" stroke="var(--mute)" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/><path d="M${pts.map((p,i)=>x(i).toFixed(1)+' '+y(p.v).toFixed(1)).join('L')}" fill="none" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>${pts.map((p,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="9" fill="transparent"><title>${esc(p.d)}: ${fmt(p.v)}</title></circle>`).join('')}</svg>`}
function goalCard(){let card=$('#goal');if(!card){const t=$('#gBody');if(!t)return;t.insertAdjacentHTML('afterbegin',`<div class="card" id="goal" style="margin-bottom:16px"><div class="row" style="justify-content:space-between;align-items:baseline;margin-top:0;flex-wrap:wrap;gap:10px"><h3 style="margin:0">Handicap goal</h3><label>Target handicap <input type="number" id="glT" min="0" max="36" step="0.1" inputmode="decimal" style="width:90px"></label></div><div id="glBody"></div></div>`);card=$('#goal')}
  if(typeof B18==='undefined')return;const all=b18().filter(B18.usable).sort((a,b)=>a.ts-b.ts),body=$('#glBody');if(!all.length){card.hidden=true;return}card.hidden=false;
  const ix=idx(all),T=R.goal?.target??(ix!=null?Math.max(0,Math.floor(ix)-3):12);if(document.activeElement?.id!=='glT')$('#glT').value=T;
  const b=B18.bench(T),W=all.slice(-20),A=B18.avg(W),sg=B18.sg(A,b);
  const cats=[['Off the tee','tee'],['Approach','app'],['Around the green','arg'],['Putting','putt']];
  /* index over time and rolling 10-round strokes gained against the target golfer */
  const ixs=[],roll={tee:[],app:[],arg:[],putt:[],total:[]};
  all.forEach((r,i)=>{const v=idx(all.slice(0,i+1));if(v!=null)ixs.push({d:r.date,v});if(i>=4){const A2=B18.avg(all.slice(Math.max(0,i-9),i+1)),s=B18.sg(A2,b);for(const k in roll)roll[k].push({d:r.date,v:s[k]})}});
  const gap=ix!=null?ix-T:null,need=cats.map(([l,k])=>[l,k,sg[k]]).sort((a,b)=>a[2]-b[2]);
  let o=`<p class="muted" style="margin-top:6px">${ix!=null?`Estimated handicap now <b>${f1(ix)}</b> from your last 20 round differentials. `:''}Target <b>${f1(T)}</b>${gap!=null?(gap>0?`: ${f1(gap)} to go, about ${f1(Math.max(0,A.toPar-b.toPar))} strokes per 18 against a ${f1(T)} golfer over your last ${A.rounds} rounds.`:': you are there. Set a lower one.'):'.'}</p>`;
  o+=`<div class="grid2" style="margin-top:8px"><div class="gx"><div class="gh" style="display:flex;justify-content:space-between"><span class="kl">Handicap over time</span><span class="muted num" style="font-size:13px">${ixs.length?`${f1(ixs[0].v)} in ${esc(ixs[0].d.slice(0,7))} → ${f1(ixs[ixs.length-1].v)} now`:''}</span></div>${spark(ixs,{w:520,h:200,zero:T,fmt:f1})}<p class="muted" style="margin:4px 0 0">Line: your estimated handicap after each round (best 8 of the last 20 differentials). Dashed: your target.</p></div>
<div><div class="kl">Where the ${f1(Math.max(0,A.toPar-b.toPar))} strokes have to come from</div>${need.map(([l,k,v])=>{const w=Math.min(100,Math.abs(v)/Math.max(1,...need.map(q=>Math.abs(q[2])))*100);return`<div class="gh" style="display:flex;justify-content:space-between;margin-top:10px"><span>${l}</span><b class="num">${sgn(v)}</b></div><div class="rvbar"><span style="width:${w}%;background:${v<0?'light-dark(#9E3B2E,#F08C7A)':'var(--acc)'}"></span></div>`}).join('')}<p class="muted" style="margin:6px 0 0">Strokes per 18 against a ${f1(T)} handicap, last ${A.rounds} rounds. Minus is what you need to gain there; plus is already at the target level.</p></div></div>`;
  o+=`<div class="kl" style="margin-top:14px">Strokes gained against your target, rolling 10 rounds</div><div class="gl">${cats.map(([l,k])=>{const p=roll[k],last=p[p.length-1],first=p[0];return`<div class="gm"><div class="gh"><b>${l}</b><span class="num">${last?sgn(last.v):'–'}</span></div>${spark(p)}<div class="muted" style="font-size:13px">${p.length>1?(last.v>first.v+0.3?'improving':last.v<first.v-0.3?'slipping':'flat')+` since ${esc(first.d.slice(0,7))}`:'needs 5+ rounds'}</div></div>`}).join('')}</div>`;
  const RS=rounds();if(RS.length){const t=sum(RS.flatMap(r=>r.holes));o+=`<p class="muted" style="margin-bottom:0">From your shot log (${RS.length} round${RS.length===1?'':'s'}): ${sgn(-t.dec,2)} on decisions, ${sgn(-t.exe,2)} on execution. Decisions are the cheapest strokes toward the goal: they need no practice.</p>`}
  o+=`<p class="muted" style="margin-bottom:0">Dashed line on each chart is the ${f1(T)} handicap level; above it you are already good enough there. Same estimates as the strokes gained card above (from round totals), but always against your target.</p>`;
  body.innerHTML=o}
async function saveGoal(t){R.goal={target:t,set:day()};saveLocal();if(R.db)try{await R.db.collection(`data/users/${R.uid}`).doc('goal').set(R.goal)}catch(e){console.warn('save goal',e)}}
document.addEventListener('change',e=>{if(e.target.id==='glT'){const v=parseFloat(e.target.value);if(isFinite(v)&&v>=0&&v<=54){saveGoal(v);goalCard()}}});
addEventListener('cc:plan',()=>goalCard());

/* review card on My game, above the putting log */
{const p=$('#pCard');if(p&&!$('#rvCard'))p.insertAdjacentHTML('beforebegin','<div class="card" id="rvCard" style="margin-top:16px"><h3 style="margin-top:0">Round review: decisions vs execution</h3><div id="rvBody"></div></div>')}
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='game'){rv();goalCard()}}));

/* ---------- private storage in the viewer's Claude account ---------- */
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  R.db=db;R.uid=uid;const ss=await col().get(),remote=ss.docs.map(d=>d.data()),ids=new Set(remote.map(x=>x.id));
  for(const x of R.shots)if(!ids.has(x.id)){remote.push(x);try{await col().doc(x.id).set(x)}catch(e){}}
  R.shots=remote;
  try{const g=await db.collection(`data/users/${uid}`).doc('goal').get();const d=g.exists?g.data():null;if(d&&d.target!=null)R.goal=d;else if(R.goal)await saveGoal(R.goal.target)}catch(e){}
  saveLocal();entry();rv();goalCard();dispatchEvent(new Event('cc:shots'))}catch(e){console.warn('shot log db unavailable',e)}})();
window.__ccRR={R,put,del,entry,rv,ctx,holeShots,E};/* for js/shot-track.js */
hook();rv();goalCard();
})();
