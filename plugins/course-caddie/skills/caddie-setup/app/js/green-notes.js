/* Green-reading notes: a quick read per green (slope, grain, speed, tricky pin spots), saved privately to each viewer's
   Claude account and shown again when you come back to that hole. Each visit adds one dated read, so the summary builds
   up round after round. Ties into the caddie's putting rules (#rec tips), the phone card, and the putting log (cc_putts).
   Loaded as its own file so index.html needs only the <script> tag. */
(()=>{
const $=s=>document.querySelector(s),cc=()=>window.__cc||{};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
{const st=document.createElement('style');st.textContent=`
.gnote{border-top:1px solid var(--line);margin-top:14px;padding-top:12px;order:3}
.gnh{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.gnote .gsum{font-size:14px;margin-top:6px;line-height:1.45}.gnote .gsum b{font-weight:600}
.gnote ul{margin:6px 0 0;padding-left:18px;font-size:14px;line-height:1.45}.gnote li{margin:3px 0}
.gnote .gl{font-size:13px;color:var(--mute);margin-top:10px}
.gnr{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:6px;margin-top:4px}
.gk{min-height:44px;padding:6px 8px;border:1px solid var(--line);border-radius:12px;background:transparent;cursor:pointer;font-weight:500;font-size:14px;line-height:1.15}
.gk:hover{border-color:var(--mute)}.gk[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
.gnote input[type=text]{width:100%;margin-top:4px;color:var(--ink)}
.gna{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
.gnote .gx{font-size:12px;color:var(--mute);margin-top:8px}
.mcGn{margin-top:8px;font-size:13.5px;line-height:1.35;color:var(--ink);display:flex;gap:8px;align-items:baseline}
.mcGn span{flex:1;min-width:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.mcGn button{border:0;background:transparent;color:var(--acc);font-weight:600;font-size:13.5px;padding:6px 0;min-height:32px;cursor:pointer;white-space:nowrap}
#gnBody .gc{margin-top:12px}#gnBody .gc b{font-weight:600}#gnBody table td{vertical-align:top}
@media(max-width:900px){body.mc-side .gnote{order:8}}`;document.head.appendChild(st)}

/* the four answers, all relative to how you walk onto the green (front = the side you approach from) */
const SLOPE=[['btf','Back to front'],['ftb','Front to back'],['ltr','Left to right'],['rtl','Right to left'],['flat','Flat']];
const GRAIN=[['tof','To the front'],['tob','To the back'],['tor','To the right'],['tol','To the left'],['none','No grain']];
const SPEED=[[1,'Slow'],[2,'Medium'],[3,'Fast'],[4,'Very fast']];
const ZONE=[['all','Whole green'],['F','Front pin'],['B','Back pin'],['L','Left pin'],['R','Right pin'],['M','Middle pin']];
const lab=(L,v)=>(L.find(x=>x[0]===v)||[])[1]||'';
const G={map:{},db:null,uid:null,open:false,draft:null};
try{G.map=JSON.parse(localStorage.getItem('cc_greens')||'{}')}catch(e){}
const saveLocal=()=>{try{localStorage.setItem('cc_greens',JSON.stringify(G.map))}catch(e){}};
const col=()=>G.db.collection(`data/users/${G.uid}/lists/greens`);
const pad=x=>String(x).padStart(2,'0'),today=()=>{const d=new Date();return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const md=d=>{const[y,m,dd]=d.split('-');return['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m-1]+' '+(+dd)+(y!==String(new Date().getFullYear())?' '+y:'')};

function here(){const S=cc().S;if(!S||!S.course)return null;const c=S.course,cid=String(c.from||c.id||'');if(!cid)return null;
  const hole=S.typed?(parseInt($('#hNum')?.textContent)||S.hole):S.hole;
  return{id:(cid+'_'+hole).replace(/[^\w-]/g,'_'),course:cid,courseName:String(c.name||cid).replace(/\s*\(my map\)$/,''),hole}}

/* summary: slope and grain by majority of reads, speed from the latest read (it changes day to day) */
function summary(doc){if(!doc||!doc.reads?.length)return null;const R=[...doc.reads].sort((a,b)=>a.date.localeCompare(b.date));
  const vote=k=>{const m={};for(const r of R)if(r[k])m[r[k]]=(m[r[k]]||0)+1;const e=Object.entries(m).sort((a,b)=>b[1]-a[1]);return e.length?{v:e[0][0],n:e[0][1],of:R.filter(r=>r[k]).length}:null};
  const sp=[...R].reverse().find(r=>r.speed),notes=[...R].reverse().filter(r=>r.text);
  return{slope:vote('slope'),grain:vote('grain'),speed:sp?{v:sp.speed,date:sp.date}:null,notes,rounds:R.length,last:R[R.length-1].date}}
function sumText(s){const p=[];
  if(s.slope)p.push(s.slope.v==='flat'?'Flat':'Slopes '+lab(SLOPE,s.slope.v).toLowerCase()+(s.slope.of>1&&s.slope.n<s.slope.of?` (${s.slope.n} of ${s.slope.of} reads)`:''));
  if(s.grain&&s.grain.v!=='none')p.push('grain runs '+lab(GRAIN,s.grain.v).toLowerCase());
  if(s.speed)p.push(lab(SPEED,+s.speed.v).toLowerCase()+' on '+md(s.speed.date));
  const t=p.join(', ');return t?t[0].toUpperCase()+t.slice(1):''}
/* putting log for this hole, any date (putting-log.js keeps cc_putts in step with the db) */
function puttsHere(h){try{return JSON.parse(localStorage.getItem('cc_putts')||'[]').filter(x=>x.course===h.course&&+x.hole===+h.hole).sort((a,b)=>a.date.localeCompare(b.date))}catch(e){return[]}}

async function save(doc){G.map[doc.id]=doc;saveLocal();if(G.db)try{await col().doc(doc.id).set(JSON.parse(JSON.stringify(doc)))}catch(e){console.warn('save green note',e)}}
async function removeDoc(id){delete G.map[id];saveLocal();if(G.db)try{await col().doc(id).delete()}catch(e){}}

/* ---------- panel in the Play side panel (and the phone sheet) ---------- */
function ensureBox(){let b=$('#gnote');if(b)return b;const pl=$('#plog'),side=$('.side');if(!side)return null;
  b=document.createElement('div');b.className='gnote';b.id='gnote';if(pl)pl.after(b);else side.appendChild(b);return b}
function panel(){const box=ensureBox();if(!box)return;const h=here();if(!h){box.innerHTML='';return}
  const doc=G.map[h.id],s=summary(doc),pt=puttsHere(h);
  if(!G.draft||G.draft.id!==h.id){const t=doc?.reads?.find(r=>r.date===today());G.draft={id:h.id,slope:t?.slope||null,grain:t?.grain||null,speed:t?.speed||null,zone:t?.zone||'all',text:t?.text||''};if(!t)G.open=false}
  const d=G.draft,chip=(k,v,l)=>`<button type="button" class="gk" data-gk="${k}" data-v="${v}" aria-pressed="${String(d[k])===String(v)}">${l}</button>`;
  let o=`<div class="gnh"><b>Green notes, hole ${h.hole}</b><span class="muted" id="gnMsg">${s?`${s.rounds} read${s.rounds===1?'':'s'}, last ${md(s.last)}`:'None yet'}</span></div>`;
  if(s){const st=sumText(s);if(st)o+=`<div class="gsum"><b>${esc(st)}.</b></div>`;
    if(s.notes.length)o+=`<ul>${s.notes.slice(0,4).map(r=>`<li>${r.zone&&r.zone!=='all'?`<b>${esc(lab(ZONE,r.zone))}:</b> `:''}${esc(r.text)} <span class="muted">${md(r.date)}</span></li>`).join('')}</ul>`}
  else if(!G.open)o+=`<div class="gsum muted">Add your read once you're on the green: slope, grain, speed and any pin spot that fooled you. It shows here, and in the caddie's putting advice, every time you come back.</div>`;
  if(pt.length)o+=`<div class="gx">Your putts on this green: ${pt.slice(-5).map(x=>`${x.putts>=4?'4+':x.putts} from ${x.first>=60?'60+':x.first} ft`).join(', ')}${pt.length>5?` (last 5 of ${pt.length})`:''}.</div>`;
  if(!G.open)o+=`<div class="gna"><button type="button" class="btn" data-gk="open">${doc?.reads?.some(r=>r.date===today())?"Edit today's read":"Add today's read"}</button></div>`;
  else o+=`<div class="gl">Slope (high side to low side, as you walk on)</div><div class="gnr" role="group" aria-label="Slope">${SLOPE.map(([v,l])=>chip('slope',v,l)).join('')}</div>
<div class="gl">Speed today</div><div class="gnr" role="group" aria-label="Speed">${SPEED.map(([v,l])=>chip('speed',v,l)).join('')}</div>
<div class="gl">Grain runs (shiny = down-grain)</div><div class="gnr" role="group" aria-label="Grain">${GRAIN.map(([v,l])=>chip('grain',v,l)).join('')}</div>
<div class="gl">Tricky spot or tip (optional)</div><div class="gnr" role="group" aria-label="Which pin">${ZONE.map(([v,l])=>chip('zone',v,l)).join('')}</div>
<input type="text" id="gnText" maxlength="140" placeholder="e.g. back-left pin breaks hard toward the pond" value="${esc(d.text)}" aria-label="Note">
<div class="gna"><button type="button" class="btn pri" data-gk="save">Done</button>${doc?.reads?.some(r=>r.date===today())?'<button type="button" class="btn" data-gk="del">Delete today\'s</button>':''}</div>`;
  box.innerHTML=o}
document.addEventListener('input',e=>{if(e.target.id==='gnText'&&G.draft)G.draft.text=e.target.value});
document.addEventListener('keydown',e=>{if(e.target.id==='gnText'&&e.key==='Enter'){e.preventDefault();$('#gnote [data-gk=save]')?.click()}});
document.addEventListener('click',async e=>{const b=e.target.closest('#gnote [data-gk]');if(!b)return;const k=b.dataset.gk,d=G.draft,h=here();if(!d||!h)return;
  if(k==='open'){G.open=true;panel();return}
  if(k==='cancel'){G.open=false;G.draft=null;panel();return}
  if(k==='del'){const doc=G.map[h.id];if(doc){doc.reads=doc.reads.filter(r=>r.date!==today());if(doc.reads.length)await save(doc);else await removeDoc(h.id)}G.open=false;G.draft=null;refreshAll();return}
  const store=async()=>{const text=($('#gnText')?.value||'').trim().slice(0,140);
    const old=G.map[h.id];if(!d.slope&&!d.speed&&!d.grain&&!text){/* everything untapped again: today's read goes */if(old){old.reads=old.reads.filter(r=>r.date!==today());if(old.reads.length)await save(old);else await removeDoc(h.id)}return}
    const doc=old||{id:h.id,course:h.course,courseName:h.courseName,hole:h.hole,reads:[]};
    const r={date:today(),slope:d.slope,speed:d.speed,grain:d.grain,zone:text?d.zone:null,text:text||null};
    doc.reads=doc.reads.filter(x=>x.date!==r.date).concat([r]).sort((a,b)=>a.date.localeCompare(b.date)).slice(-30);doc.courseName=h.courseName;doc.updated=Date.now();
    await save(doc)};
  if(k==='save'){d.text=$('#gnText')?.value||'';await store();G.open=false;G.draft=null;refreshAll();return}
  const v=k==='speed'?+b.dataset.v:b.dataset.v;d[k]=(String(d[k])===String(v)&&k!=='zone')?null:v;panel();
  if(k!=='zone'||d.text.trim()){await store();recTips();phone()}});/* chips save as they are tapped; Done only closes */

/* ---------- the read, applied to this putt or approach (added under the caddie's own putting tips) ---------- */
function frame(){const C=cc(),S=C.S;if(!S||S.typed||!C.holeData||!C.dist)return null;const H=C.holeData(),L=H.line||[],P=S.pin;if(!P||L.length<1)return null;
  let a=L.length>1?L[L.length-2]:L[0];if(C.dist(a,P)<20)a=L[0];const D=C.dist(a,P);if(D<1)return null;const u=[(P[0]-a[0])/D,(P[1]-a[1])/D];
  return{u,r:[u[1],-u[0]],B:S.ball,P,D:C.dist(S.ball,P)}}
const vec={btf:f=>[-f.u[0],-f.u[1]],ftb:f=>f.u,ltr:f=>f.r,rtl:f=>[-f.r[0],-f.r[1]],tof:f=>[-f.u[0],-f.u[1]],tob:f=>f.u,tor:f=>f.r,tol:f=>[-f.r[0],-f.r[1]]};
const LOW={btf:'short of the pin',ftb:'past the pin',ltr:'right of the pin',rtl:'left of the pin'};
function readTips(){const h=here(),s=summary(G.map[h?.id]);if(!s)return null;const S=cc().S,R=S?.lastRes,top=R&&R[0];if(!top)return null;
  const f=frame(),t=[],sl=s.slope?.v,gr=s.grain?.v,sp=s.speed?+s.speed.v:0;const D=f?f.D:+($('#dPin')?.textContent)||0;
  if(top.putt){
    if(f&&f.D>0.3&&(sl&&sl!=='flat'||gr&&gr!=='none')){const p=[(f.P[0]-f.B[0])/f.D,(f.P[1]-f.B[1])/f.D],rp=[p[1],-p[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
      if(sl&&sl!=='flat'){const fall=vec[sl](f),al=dot(p,fall),cr=dot(fall,rp);
        const hill=al>0.45?'downhill':al<-0.45?'uphill':'',brk=cr>0.35?'right':cr<-0.35?'left':'';
        const what=[hill?(hill==='downhill'?'Downhill':'Uphill'):'',brk?`breaks ${brk==='right'?'left to right':'right to left'}`:''].filter(Boolean).join(', ');
        if(what)t.push([`${what}.`,`${hill==='downhill'?`Die it at the hole${sp>=3?': on a fast green, pick a spot short of the cup and roll it to there':''}. `:hill==='uphill'?'Be firm, it will not run past much. ':''}${brk?`Start it ${brk==='right'?'left':'right'} of the hole and let it fall.`:''}`.trim()])}
      if(gr&&gr!=='none'){const g=vec[gr](f),al=dot(p,g),cr=dot(g,rp);
        if(al>0.45)t.push(['Down-grain.','It rolls out farther than it looks. Ease off.']);else if(al<-0.45)t.push(['Into the grain.','It will slow up fast. Hit it a little firmer.']);
        else if(Math.abs(cr)>0.35)t.push(['Cross-grain.',`It drifts ${cr>0?'right':'left'} with the grain at the end, more as it slows.`])}}
    if(sp>=3&&(!t.length||!/fast/.test(t[0][1])))t.push([sp>=4?'Very fast today.':'Fast today.','Lag to finish inside the circle short of the hole rather than past it.']);
    else if(sp===1)t.push(['Slow today.','Be firm: uphill putts need an extra foot of pace.']);
  }else if(D<=200){
    if(sl&&LOW[sl])t.push([`Leave it ${LOW[sl]}.`,`Your read says this green slopes ${lab(SLOPE,sl).toLowerCase()}, so the uphill putt is from ${LOW[sl].replace(' of the pin','')} of the hole.${sl!=='btf'?' The caddie scores leaves as if greens tilt back to front, so trust your note over its safe side here.':''}`]);
    if(sp>=3&&D<=60)t.push([sp>=4?'Very fast green.':'Fast green.','Land chips shorter than usual and let them release.']);
  }
  const pin=s.notes.filter(r=>r.zone&&r.zone!=='all').slice(0,2),gen=s.notes.filter(r=>!r.zone||r.zone==='all').slice(0,1);
  for(const r of[...gen,...pin])t.push([r.zone&&r.zone!=='all'?lab(ZONE,r.zone)+':':'Your note:',`${r.text} (${md(r.date)})`]);
  if(!t.length&&sumText(s))t.push(['Your read:',sumText(s)+'.']);
  return{t,line:sumText(s)}}
function recTips(){const rec=$('#rec');if(!rec)return;rec.querySelector('.gnTips')?.remove();const x=readTips();if(!x||!x.t.length)return;
  const el=document.createElement('div');el.className='tips gnTips';el.innerHTML=`<div class="tt">Your green notes</div><ul>${x.t.map(([a,b])=>`<li><b>${esc(a)}</b> ${esc(b)}</li>`).join('')}</ul>`;
  const pg=[...rec.querySelectorAll('.tips')].find(n=>!n.classList.contains('gnTips')&&/Putting and short game/.test(n.textContent));if(pg)pg.after(el);else rec.appendChild(el)}
/* phone card: one line with the read under the club, and a button to the notes */
function phone(){const body=$('#mcBody');if(!body)return;body.querySelector('.mcGn')?.remove();if(!body.querySelector('.mcMain'))return;
  const S=cc().S,top=S?.lastRes?.[0];if(!top)return;const D=+($('#dPin')?.textContent)||0,h=here(),s=summary(G.map[h?.id]);
  if(!top.putt&&(!s||D>200))return;const x=s?readTips():null;
  const txt=x?(top.putt&&x.t.length?x.t.slice(0,2).map(([a,b])=>a+' '+b.split('. ')[0].replace(/\.$/,'')).join('. '):x.t[0]?x.t[0][0]+' '+x.t[0][1].split('. ')[0]:x.line):'No read for this green yet.';
  const el=document.createElement('div');el.className='mcGn';el.innerHTML=`<span>${esc(txt)}</span><button type="button" data-gnopen>${s?'Green notes':'Add read'}</button>`;
  (body.querySelector('.mcMain')?.lastElementChild||body).appendChild(el)}
document.addEventListener('click',e=>{if(!e.target.closest('[data-gnopen]'))return;const st=$('#mcMore');if(st)st.click();
  setTimeout(()=>{const t=$('.mcTop b');if(t)t.textContent='Green notes';if(!G.map[here()?.id])G.open=true;panel();$('#gnote')?.scrollIntoView({block:'start'})},30)});

/* ---------- My game: all your green notes, by course ---------- */
function ensureCard(){let c=$('#gnCard');if(c)return c;const p=$('#pCard');if(!p)return null;
  c=document.createElement('div');c.className='card';c.id='gnCard';c.style.marginTop='16px';c.innerHTML='<h3 style="margin:0">Green notes</h3><div id="gnBody"></div>';p.after(c);return c}
function card(){const c=ensureCard();if(!c)return;const body=$('#gnBody'),docs=Object.values(G.map).filter(d=>d.reads?.length);c.classList.toggle('is-empty',!docs.length);
  if(!docs.length){body.innerHTML='<p class="empty-note">No green notes yet. On the Play tab, add a quick read on each green (slope, grain, speed, tricky pins). They come back on that green next time, and the caddie folds them into its putting advice.</p>';return}
  const by={};for(const d of docs)(by[d.course]=by[d.course]||{name:d.courseName,list:[]}).list.push(d);
  body.innerHTML=Object.entries(by).sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([cid,g])=>`<div class="gc"><b>${esc(g.name)}</b> <span class="muted">${g.list.length} green${g.list.length===1?'':'s'}</span><div class="scroll"><table class="t"><thead><tr><th>Hole</th><th>Read</th><th>Notes</th><th></th></tr></thead><tbody>${g.list.sort((a,b)=>a.hole-b.hole).map(d=>{const s=summary(d);
    return`<tr><td><b>${d.hole}</b></td><td>${esc(sumText(s)||'–')}<br><span class="muted">${s.rounds} read${s.rounds===1?'':'s'}</span></td><td>${s.notes.slice(0,2).map(r=>esc((r.zone&&r.zone!=='all'?lab(ZONE,r.zone)+': ':'')+r.text)).join('<br>')||'–'}</td><td><button class="btn" data-go-c="${esc(cid)}" data-go-h="${d.hole}" style="min-height:36px;padding:4px 12px">Play</button></td></tr>`}).join('')}</tbody></table></div></div>`).join('')+
  '<p class="muted" style="margin-top:12px">Slope and grain show what most of your reads said; speed is your latest read, since it changes day to day. <button class="btn" id="gnClear" style="margin-left:6px">Remove my green notes</button></p>'}
document.addEventListener('click',async e=>{if(e.target.id!=='gnClear')return;const ids=Object.keys(G.map);G.map={};saveLocal();refreshAll();if(G.db)for(const id of ids){try{await col().doc(id).delete()}catch(err){}}});

/* ---------- keep everything in step with the app ---------- */
function refreshAll(){panel();recTips();phone();card()}
let q=false;const later=()=>{if(q)return;q=true;requestAnimationFrame(()=>{q=false;panel();recTips();phone()})};
new MutationObserver(m=>{if(m.some(x=>[...x.addedNodes].some(n=>n.nodeType===1&&n.classList?.contains('gnTips'))))return;later()}).observe($('#rec'),{childList:true});
new MutationObserver(()=>{const b=$('#mcBody');if(b&&b.querySelector('.mcMain')&&!b.querySelector('.mcGn'))phone()}).observe($('#mcBody')||document.createElement('i'),{childList:true});
new MutationObserver(later).observe($('#hNum'),{childList:true,characterData:true,subtree:true});
$('#courseSel')?.addEventListener('change',()=>setTimeout(later));
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='game')card()}));
window.addEventListener('storage',e=>{if(e.key==='cc_putts')panel()});
document.addEventListener('click',e=>{if(e.target.closest('#plog [data-k]'))setTimeout(panel,50)});
window.__ccGreens={get:id=>G.map[id],summary,here,put:async doc=>{await save(doc);refreshAll()}};/* put: js/caddie-talk.js adds green reads said to the caddie */

/* ---------- private storage in the viewer's Claude account ---------- */
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  G.db=db;G.uid=uid;const ss=await col().get(),remote={};for(const d of ss.docs){const x=d.data();if(x?.id)remote[x.id]=x}
  for(const[id,x]of Object.entries(G.map)){const r=remote[id];if(!r){remote[id]=x;try{await col().doc(id).set(x)}catch(e){}}
    else{const dates=new Set(r.reads.map(z=>z.date)),extra=x.reads.filter(z=>!dates.has(z.date));if(extra.length){r.reads=r.reads.concat(extra).sort((a,b)=>a.date.localeCompare(b.date));try{await col().doc(id).set(r)}catch(e){}}}}
  G.map=remote;saveLocal();G.draft=null;refreshAll()}catch(e){console.warn('green notes db unavailable',e)}})();
refreshAll();
})();
