/* Learn from a round: turns the shots you logged on the course (js/round-review.js + js/shot-track.js: start s.at, finish
   s.end.at) into grass distances. Each clean full swing from the tee or fairway gives a measured total (start to finish on the
   map); carry = total x that club's current carry/total ratio. "Add to my grass distances" saves them as one grass-day doc
   (data/users/<id>/lists/grass/g-<date>-course-own-round, src 'round'), so js/grass-day.js blends them with everything else
   and every club pick, the game plan and round plans move with them. Undo deletes that doc. Card #rlCard in My bag, after #grCard. */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const med=a=>{if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const CC=()=>window.__cc||{},St=()=>CC().S||{},RR=()=>window.__ccRR,GR=()=>window.__ccGrass;
const BAD=['fat','thin','top','shank','penalty'],LIES={tee:1,fairway:1,rough:.94};/* rough: the caddie's own typed-lie factor, so a rough shot counts as 94% of a fairway one */
const L={sel:null,msg:''};
const isWedge=id=>/wedge/i.test(id);

/* one round's shots -> per-shot measurements with a reason when a shot is left out */
function measure(shots,clubs){
  const byId=Object.fromEntries((clubs||[]).map(c=>[c.id,c])),out=[];
  const hk={};for(const s of shots)(hk[s.hk]||(hk[s.hk]=[])).push(s);for(const k in hk)hk[k].sort((a,b)=>a.n-b.n);
  for(const s of shots){const L2=hk[s.hk],nx=L2[L2.indexOf(s)+1],id=String(s.clubId||'').split('|')[0],cl=byId[id];
    const end=s.end?.at||(s.end?.holed?null:nx?.at)||null,r={s,id,club:cl?.name||s.club,why:null,total:null,carry:null};out.push(r);
    if(!cl){r.why='club not in your bag';continue}
    if(String(s.clubId).includes('|')){r.why='partial wedge';continue}
    if(!s.at||!end){r.why=s.at?'no finish marked':'yardage typed, no map position';continue}
    if(!LIES[s.lie]){r.why=`from the ${s.lie}`;continue}
    if(s.pen||s.end?.lie==='water'||(s.tags||[]).some(t=>BAD.includes(t))){r.why=(s.tags||[]).find(t=>BAD.includes(t))||'penalty';continue}
    const T=dist(s.at,end)/LIES[s.lie],exp=cl.total||cl.carry;r.rough=s.lie==='rough';
    if(!/^driver$/i.test(id)&&s.d<exp*(isWedge(id)?.85:.8)){r.why=`only ${Math.round(s.d)} to the pin, likely not a full swing`;continue}
    if(T<exp*.6||T>exp*1.35){r.why=`went ${Math.round(T)}, too far from your usual ${Math.round(exp)} to trust`;continue}
    r.total=T;r.carry=T*(cl.carry>0&&cl.total>0?cl.carry/cl.total:1)}
  return out}
function perClub(ms,clubs){const by={};for(const m of ms)if(m.total)(by[m.id]||(by[m.id]=[])).push(m);
  return(clubs||[]).filter(c=>by[c.id]).map(c=>{const a=by[c.id];return{id:c.id,name:c.name,n:a.length,rough:a.filter(x=>x.rough).length,total:med(a.map(x=>x.total)),carry:med(a.map(x=>x.carry)),was:c.carry,wasT:c.total,ocN:c.ocN||5}})}

function rounds(){const m=new Map();for(const s of RR()?.R?.shots||[]){const k=s.date+'|'+s.course;if(!m.has(k))m.set(k,{k,date:s.date,course:s.course,name:s.courseName||s.course,shots:[]});m.get(k).shots.push(s)}
  return[...m.values()].sort((a,b)=>b.date.localeCompare(a.date))}
const docId=r=>`g-${r.date}-course-own-round`;
const saved=r=>(GR()?.G?.list||[]).find(x=>x.id===docId(r));

/* what you hit from a given carry, before and after */
function pickTable(clubs,after){const full=(clubs||[]).filter(c=>!/^driver$/i.test(c.id)&&c.carry>0);if(!full.length)return'';const rows=[];
  const pick=(D,f)=>{let best=null;for(const c of full){const v=f(c);if(v>=D-4&&(!best||v<best.v))best={c,v}}return best?.c};
  for(let D=100;D<=200;D+=10){const a=pick(D,c=>c.carry),b=pick(D,c=>after[c.id]??c.carry);if(a&&b&&a.id!==b.id)rows.push(`<tr><td>${D} yds carry</td><td>${esc(a.name)}</td><td><b>${esc(b.name)}</b></td></tr>`)}
  return rows.length?`<h4 style="margin:14px 0 4px">Club changes</h4><div class="scroll"><table class="t"><thead><tr><th>To carry</th><th>Before</th><th>Now</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<p class="muted">No club changes between 100 and 200 yds.</p>'}

function ensure(){if($('#rlCard'))return $('#rlCard');const gr=$('#grCard'),wm=$('#wmCard'),ref=gr?gr.nextSibling:wm;if(!(gr||wm))return null;
  const d=document.createElement('div');d.className='card';d.id='rlCard';d.style.marginTop='16px';(gr||wm).parentNode.insertBefore(d,ref);
  d.innerHTML=`<h3 style="margin:0 0 4px">Learn from a round</h3><p class="muted" style="margin-top:0">Turns the shots you logged on the course into grass distances. Each full swing from the tee, fairway or rough where you marked the finish counts (rough shots count as 94% of a fairway one, the same as the caddie assumes). Mishits you tagged, penalties, partial swings and shots from sand or trees are left out.</p><div id="rlBody"></div>`;return d}

function render(){const d=ensure();if(!d)return;const S=St(),R=rounds(),body=$('#rlBody');
  if(!R.length){body.innerHTML='<p class="empty-note">No logged rounds yet. On the course, tap Log this shot, then tap where the ball finished.</p>';return}
  const r=R.find(x=>x.k===L.sel)||R[0];L.sel=r.k;
  const ms=measure(r.shots,S.clubs),pc=perClub(ms,S.clubs),sv=saved(r);
  let o=R.length>1?`<label class="muted" style="display:flex;gap:8px;align-items:center">Round <select id="rlSel">${R.map(x=>`<option value="${esc(x.k)}"${x.k===r.k?' selected':''}>${esc(x.date)} · ${esc(x.name)}</option>`).join('')}</select></label>`:`<p><b>${esc(r.date)} · ${esc(r.name)}</b></p>`;
  const used=ms.filter(m=>m.total).length;
  o+=`<p>${used} of ${ms.length} logged shots measured.</p>`;
  if(pc.length){const after={};
    if(sv&&sv.before){for(const c of S.clubs||[])after[c.id]=c.carry}
    else for(const c of pc)after[c.id]=c.was+(c.carry-c.was)*c.n/(c.n+c.ocN);
    const before=sv?.before||Object.fromEntries((S.clubs||[]).map(c=>[c.id,c.carry]));
    o+=`<div class="scroll"><table class="t"><thead><tr><th>Club</th><th>Shots</th><th>Went (total)</th><th>Carry, est.</th><th>Caddie ${sv?'used':'uses'}</th><th>${sv?'Caddie uses now':'After adding'}</th></tr></thead><tbody>${pc.map(c=>{const b=before[c.id]??c.was,a=after[c.id]??b,dl=a-b;return`<tr><td><b>${esc(c.name)}</b></td><td>${c.n}${c.rough?` <span class="muted">(${c.rough} rough)</span>`:''}</td><td>${Math.round(c.total)}</td><td>${Math.round(c.carry)}</td><td>${Math.round(b)}</td><td>${Math.round(a)}${Math.abs(dl)>=1?` <span class="muted">(${dl>0?'+':'−'}${Math.abs(Math.round(dl))})</span>`:''}</td></tr>`}).join('')}</tbody></table></div>`;
    o+=pickTable((S.clubs||[]).map(c=>({...c,carry:before[c.id]??c.carry})),after);
    o+=sv?`<div class="sla" style="margin-top:12px"><span class="msg" style="flex:1">Added to your grass distances. Club picks, the game plan and round plans use them now.</span><button class="btn" id="rlUndo">Undo</button></div>`
         :`<div class="sla" style="margin-top:12px"><button class="btn pri" id="rlAdd">Add to my grass distances</button></div>`;
    o+=`<p class="muted" style="font-size:13px">Totals are measured on the map from where you hit to where you marked the finish, so a GPS or tap error of a few yards counts. Carry is estimated from your usual roll with that club; firm ground in Florida can run the ball out further, so a club that rolled a lot reads a little long. Clubs with one shot move only a little.</p>`}
  else o+='<p class="muted">Nothing to learn from yet: mark where full swings finished to measure them.</p>';
  const out=ms.filter(m=>m.why);if(out.length)o+=`<details><summary>Left out (${out.length})</summary><table class="t"><tbody>${out.map(m=>`<tr><td>Hole ${m.s.hole}, shot ${m.s.n}</td><td>${esc(m.club)}</td><td style="white-space:normal;text-align:left">${esc(m.why)}</td></tr>`).join('')}</tbody></table></details>`;
  if(L.msg)o+=`<div class="msg">${esc(L.msg)}</div>`;
  body.innerHTML=o}

async function add(){const S=St(),r=rounds().find(x=>x.k===L.sel),g=GR();if(!r||!g)return;
  const ms=measure(r.shots,S.clubs).filter(m=>m.total);if(!ms.length)return;
  const doc={id:docId(r),date:r.date,where:'course',ball:'own',src:'round',course:r.course,courseName:r.name,
    shots:ms.map(m=>[m.id,Math.round(m.carry*10)/10,Math.round(m.total*10)/10]),before:Object.fromEntries((S.clubs||[]).map(c=>[c.id,Math.round(c.carry*10)/10])),updated:new Date().toISOString()};
  await g.put(doc);L.msg='';render()}
async function undo(){const r=rounds().find(x=>x.k===L.sel),g=GR();if(!r||!g)return;await g.del(docId(r));L.msg='Taken out of your grass distances.';render()}

document.addEventListener('click',e=>{if(e.target.id==='rlAdd')add();if(e.target.id==='rlUndo')undo()});
document.addEventListener('change',e=>{if(e.target.id==='rlSel'){L.sel=e.target.value;L.msg='';render()}});
document.querySelector('nav button[data-tab="bag"]')?.addEventListener('click',()=>setTimeout(render,0));
addEventListener('cc:shots',()=>{if($('#rlCard'))render()});
addEventListener('cc:grass',()=>{if($('#rlCard'))render()});
setTimeout(render,0);
window.__ccLearn={measure,perClub,rounds,render};
})();
