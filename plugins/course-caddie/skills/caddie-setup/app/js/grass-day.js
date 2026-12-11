/* Grass-day distances: log carries hit off real grass (range grass or on the course), per club, and use them to correct the
   mat bias in the TrackMan data. Blends with the on-course carries already in My bag (S.oc, from TrackMan course rounds):
   a typed number always wins; otherwise grass and course-round carries are averaged by shot count. Clubs with neither get the
   bag-wide grass/mat ratio. Saved privately per viewer in db data/users/<id>/lists/grass/<g-date-where-ball>. */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const med=a=>{if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const ls={get(k,d){try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}}};
const CC=()=>window.__cc||{},St=()=>CC().S||{};
const G={list:ls.get('grass',[]),rb:+ls.get('grassrb',0)||0,fit:ls.get('grassfit',true)!==false,db:null,uid:null,mats:{},mtot:{}};
const STD=['Driver','3Wood','5Wood','3Hybrid','4Hybrid','4Iron','5Iron','6Iron','7Iron','8Iron','9Iron','PitchingWedge','50Wedge','52Wedge','54Wedge','56Wedge','58Wedge','60Wedge'];
const nm=c=>{let m;if(/^driver$/i.test(c))return'Driver';if(m=c.match(/^(\d+)\s*wood$/i))return m[1]+' wood';if(m=c.match(/^(\d+)\s*hybrid$/i))return m[1]+' hybrid';if(m=c.match(/^(\d+)\s*iron$/i))return m[1]+' iron';if(/^pitching\s*wedge$/i.test(c))return'Pitching wedge';if(/^gap\s*wedge$/i.test(c))return'Gap wedge';if(/^sand\s*wedge$/i.test(c))return'Sand wedge';if(/^lob\s*wedge$/i.test(c))return'Lob wedge';if(m=c.match(/^(\d+)\s*wedge$/i))return m[1]+'° wedge';return c};
const TEE=c=>/^driver$/i.test(c);
const todayISO=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const col=()=>G.db.collection(`data/users/${G.uid}/lists/grass`);
const saveLocal=()=>ls.set('grass',G.list);
async function put(doc){saveLocal();if(G.db)try{await col().doc(doc.id).set(JSON.parse(JSON.stringify(doc)))}catch(e){console.warn('grass save',e)}}
async function del(id){G.list=G.list.filter(x=>x.id!==id);saveLocal();if(G.db)try{await col().doc(id).delete()}catch(e){}}

/* TrackMan sessions recorded on grass ("Hitting Surface: Grass") count too */
function tmGrass(){const S=St(),out=[];for(const s of[...(S.imported||[])])if(/grass/i.test(s.surface||''))for(const r of s.shots||[])if(r[1]>0)out.push({c:r[0],carry:r[1],total:r[2]>0?r[2]:null,ball:'own',src:'tm'});return out}
/* every grass shot, range balls scaled up by the viewer's range-ball factor */
function shots(){const out=[];
  for(const d of G.list)for(const[c,carry,total]of d.shots||[]){if(!(carry>0))continue;const k=d.ball==='range'?1+G.rb/100:1;out.push({c,carry:carry*k,total:total>0?total*k:null,ball:d.ball,date:d.date})}
  return out.concat(tmGrass())}
/* per club: median carry (and total) after dropping clear mishits */
function stats(){const by={};for(const x of shots())(by[x.c]||(by[x.c]=[])).push(x);const R={};
  for(const[c,a]of Object.entries(by)){const own=a.filter(x=>x.ball!=='range'),use=own.length>=3?own:a;/* range balls only fill in when there are too few own-ball shots */
    const m=med(use.map(x=>x.carry)),keep=use.length>=3?use.filter(x=>x.carry>=m*.75&&x.carry<=m*1.2):use;
    const tt=keep.filter(x=>x.total>0).map(x=>x.total);
    R[c]={carry:med(keep.map(x=>x.carry)),total:tt.length>=2?med(tt):null,n:keep.length,all:a.length,range:use.some(x=>x.ball==='range')}}
  return R}
let ST=stats();
/* bag-wide ratio from every club with a measured grass number (grass log or course rounds), shrunk toward 1 */
function ratio(){const S=St(),rs=[],ts=[];
  for(const[c,mat]of Object.entries(G.mats)){const g=ST[c],o=S.oc?.[c];if(!(mat>0)||TEE(c))continue;
    let car=0,w=0;if(g&&g.n>=3){car+=g.carry*g.n;w+=g.n}if(o&&o.src!=='typed'&&+o.carry>0){const n=+o.n||5;car+=+o.carry*n;w+=n}
    if(w){rs.push(car/w/mat);const gt=g?.total,ot=o&&o.src!=='typed'?+o.total:0,mt=G.mtot[c];if(mt>0&&(gt||ot))ts.push((gt||ot)/mt)}}
  if(!Object.keys(ST).some(c=>ST[c].n>=3)||rs.length<2)return null;
  const m=rs.length,sh=m/(m+2),r=1+(med(rs)-1)*sh,t=ts.length>=2?1+(med(ts)-1)*(ts.length/(ts.length+2)):null;return{r,t,m}}

/* hook read by buildClubs in index.html: what this club carries (and totals) on grass */
window.__ccOC=(c,mat,mtot)=>{G.mats[c]=mat;G.mtot[c]=mtot;const S=St(),o=S.oc?.[c],g=ST[c];
  if(o&&o.src==='typed')return o;/* a number you typed always wins */
  const parts=[];if(g&&g.n)parts.push({carry:g.carry,total:g.total,n:g.n,w:'grass'});if(o&&+o.carry>0)parts.push({carry:+o.carry,total:+o.total||null,n:+o.n||5,w:'course'});
  if(parts.length){const n=parts.reduce((s,p)=>s+p.n,0),carry=parts.reduce((s,p)=>s+p.carry*p.n,0)/n;
    const tp=parts.filter(p=>p.total>0);let total=null;if(tp.length){const tn=tp.reduce((s,p)=>s+p.n,0);total=carry+tp.reduce((s,p)=>s+(p.total-p.carry)*p.n,0)/tn}/* roll from whatever measured it */
    const why=parts.map(p=>p.w==='grass'?`${p.n} grass shot${p.n===1?'':'s'} (${Math.round(p.carry)})`:`${p.n} course-round shots (${Math.round(p.carry)})`).join(' + ');
    return{carry,total,n,src:parts.length>1?'grass+course':parts[0].w,why:'From '+why}}
  if(!G.fit||!(mat>0)||TEE(c))return null;/* driver is teed up on the mat and on the course alike */const R=ratio();if(!R)return null;
  return{carry:mat*R.r,total:R.t&&mtot>0?mtot*R.t:null,n:null,src:'grass-fit',why:`Not measured: your mat carry × ${R.r.toFixed(3)}, the grass/mat ratio of your ${R.m} measured clubs`}};

function refresh(){ST=stats();window.__ccRefresh?.();window.__ccRefresh?.();/* twice: the bag-wide ratio needs every club's mat carry */render()}

/* ---------- card ---------- */
const css=document.createElement('style');css.textContent='.grf{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end;margin-top:12px}.grf label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--mute)}.grf .grw{flex:1 1 260px}.grf .grw input{width:100%}.grf input[type=date]{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:8px 12px;min-height:44px;color:inherit;font:16px Geist,system-ui,sans-serif}#grCard details summary{cursor:pointer}';document.head.appendChild(css);
function ensure(){if($('#grCard'))return $('#grCard');const wm=$('#wmCard');if(!wm)return null;const d=document.createElement('div');d.className='card';d.id='grCard';d.style.marginTop='16px';wm.parentNode.insertBefore(d,wm);
  d.innerHTML=`<h3 style="margin:0 0 4px">Grass-day distances</h3>
  <p class="muted" style="margin-top:0">Mats flatter some strikes and roll the ball out too far. Hit a few full swings per club off real grass (range grass, or on the course with a rangefinder) and log the carries here. Every pick on the Play tab then uses your grass numbers.</p>
  <div class="grf">
    <label>Date <input type="date" id="grDate"></label>
    <label>Where <select id="grWhere"><option value="range">Range, on grass</option><option value="course">On the course</option></select></label>
    <label>Ball <select id="grBall"><option value="own">My ball</option><option value="range">Range balls</option></select></label>
    <label>Club <select id="grClub"></select></label>
    <label class="grw">Carries, yds <input type="text" id="grVals" inputmode="decimal" placeholder="e.g. 152 148 155, or 152/160 for carry/total" autocomplete="off"></label>
    <button class="btn" id="grAdd" type="button">Add shots</button>
  </div>
  <div id="grMsg"></div>
  <div id="grBody"></div>`;return d}
function clubOpts(){const S=St(),have=(S.clubs||[]).map(c=>c.id),all=[...new Set([...have,...STD.filter(c=>!have.includes(c))])];const cur=$('#grClub')?.value;
  return all.map(c=>`<option value="${esc(c)}"${c===cur?' selected':''}>${esc(nm(c))}${have.includes(c)?'':' (no mat data)'}</option>`).join('')}
function render(){const d=ensure();if(!d)return;const S=St();ST=stats();
  if(!$('#grDate').value)$('#grDate').value=todayISO();$('#grClub').innerHTML=clubOpts();
  const cl=S.clubs||[],rows=cl.filter(c=>ST[c.id]||S.oc?.[c.id]||c.ocSrc==='grass-fit');const R=ratio();
  let o='';
  if(!Object.keys(ST).length){d.classList.add('is-empty');o=`<p class="empty-note" style="margin-top:12px">No grass shots yet. Log 5 or more full swings with a few clubs (say 7 iron, 9 iron and a wedge) and the caddie fits the rest of the bag from them. Use the median of a few good shots, not your best one.</p>`}
  else{d.classList.remove('is-empty');
    const tot=Object.values(ST).reduce((s,g)=>s+g.all,0);
    o+=R?`<div class="msg">On grass you carry the ball <b>${Math.abs((R.r-1)*100).toFixed(1)}% ${R.r>=1?'farther':'shorter'}</b> than on the mat (median of ${R.m} measured clubs, eased toward even until more clubs are logged)${R.t?`, and it finishes ${Math.abs((R.t-1)*100).toFixed(0)}% ${R.t>=1?'past':'short of'} the mat total`:''}. ${G.fit?'Clubs you have not measured (except driver, which is teed up either way) use this ratio in place of the slider.':'Clubs you have not measured still use the slider.'}</div>`:`<div class="msg">${tot} grass shot${tot===1?'':'s'} logged. Log at least 3 shots with a second club to fit the clubs you have not measured.</div>`;
    o+=`<div class="scroll"><table class="t"><thead><tr><th>Club</th><th>Mat carry</th><th>Grass carry</th><th>Grass vs mat</th><th>Course rounds</th><th>Caddie uses</th></tr></thead><tbody>`;
    for(const c of rows){const g=ST[c.id],oc=S.oc?.[c.id],mat=c.mat||0,used=c.oc;
      o+=`<tr><td><b>${esc(c.name)}</b></td><td>${Math.round(mat)}</td><td>${g?`${Math.round(g.carry)} <span class="muted">(${g.n}${g.range?', range balls':''})</span>`:'–'}</td><td>${g&&mat?((g.carry/mat-1)*100>=0?'+':'−')+Math.abs((g.carry/mat-1)*100).toFixed(1)+'%':'–'}</td><td>${oc&&oc.src!=='typed'?Math.round(+oc.carry)+(oc.n?` <span class="muted">(${oc.n})</span>`:''):'–'}</td><td>${used?`<b>${Math.round(used)}</b>${oc?.src==='typed'?' <span class="pill" title="You typed this in the table above; clear it there to use grass numbers">typed</span>':c.ocSrc==='grass-fit'?' <span class="pill">fitted</span>':''}`:'mat'}</td></tr>`}
    o+=`</tbody></table></div>`;
    o+=`<div class="row" style="display:flex;flex-wrap:wrap;gap:16px;align-items:center"><label><input type="checkbox" id="grFit"${G.fit?' checked':''}> Fit clubs I haven't measured</label><label>Range balls fly shorter by <input type="number" id="grRb" class="oc" min="0" max="20" step="1" value="${G.rb}"> %</label></div>`;
    o+=`<details><summary>Logged days (${G.list.length})</summary><table class="t"><tbody>${[...G.list].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>{const by={};for(const s of x.shots)(by[s[0]]||(by[s[0]]=[])).push(s[1]);return`<tr><td>${esc(x.date)} · ${x.where==='course'?'course':'range'}${x.ball==='range'?', range balls':''}</td><td style="white-space:normal;text-align:left">${Object.entries(by).map(([c,v])=>`${esc(nm(c))}: ${v.map(Math.round).join(', ')}`).join('; ')}</td><td><button class="btn" data-grdel="${esc(x.id)}" type="button" style="min-height:36px;padding:4px 12px">Delete</button></td></tr>`}).join('')}</tbody></table>${tmGrass().length?`<p class="muted">Also counted: ${tmGrass().length} shots from TrackMan sessions recorded on grass.</p>`:''}</details>`}
  o+=`<p class="muted">How it is used: for each club, grass carries and the on-course carries from your TrackMan course rounds are averaged by shot count, and your shots with that club are stretched or shrunk to that carry. Roll comes from whichever measured it (log carry/total as 152/160 to add yours). A number you type in the table above always wins. Range-ball days count only for clubs with fewer than 3 shots with your own ball, scaled by the setting above, since many ranges use limited-flight balls. Log full swings only: half and ¾ wedges follow their full swing.</p>`;
  $('#grBody').innerHTML=o}

function parse(t){const out=[];for(const tok of String(t).split(/[\s,;]+/).filter(Boolean)){const m=tok.match(/^(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/);if(!m)return{err:`couldn't read “${tok}”`};const c=+m[1],tt=m[2]?+m[2]:null;if(c<10||c>400||(tt&&(tt<c-5||tt>c+120)))return{err:`“${tok}” looks off`};out.push([c,tt])}return{out}}
document.addEventListener('click',async e=>{
  if(e.target.id==='grAdd'){const p=parse($('#grVals').value),club=$('#grClub').value,msg=$('#grMsg');
    if(p.err||!p.out.length){msg.innerHTML=`<div class="msg">${esc(p.err||'Type one or more carries.')}</div>`;return}
    const date=$('#grDate').value||todayISO(),where=$('#grWhere').value,ball=$('#grBall').value,id=`g-${date}-${where}-${ball}`;
    let d=G.list.find(x=>x.id===id);if(!d){d={id,date,where,ball,shots:[]};G.list.push(d)}
    for(const[c,t]of p.out)d.shots.push([club,c,t]);d.updated=new Date().toISOString();
    $('#grVals').value='';msg.innerHTML=`<div class="msg">Added ${p.out.length} shot${p.out.length===1?'':'s'} with your ${esc(nm(club).toLowerCase())}.</div>`;await put(d);refresh()}
  const id=e.target.dataset?.grdel;if(id){await del(id);refresh()}});
document.addEventListener('keydown',e=>{if(e.target.id==='grVals'&&e.key==='Enter'){e.preventDefault();$('#grAdd').click()}});
document.addEventListener('change',e=>{if(e.target.id==='grFit'){G.fit=e.target.checked;ls.set('grassfit',G.fit);refresh()}
  if(e.target.id==='grRb'){G.rb=Math.max(0,Math.min(20,+e.target.value||0));ls.set('grassrb',G.rb);refresh()}});
/* keep the card current when the bag changes (imports, sample golfer, session filter) */
document.querySelector('nav button[data-tab="bag"]')?.addEventListener('click',()=>render());

(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  G.db=db;G.uid=uid;const ss=await col().get(),remote=ss.docs.map(d=>d.data()),ids=new Set(remote.map(x=>x.id));
  for(const x of G.list)if(!ids.has(x.id)){remote.push(x);try{await col().doc(x.id).set(x)}catch(e){}}/* push browser-only days up */
  G.list=remote;saveLocal();refresh()}catch(e){console.warn('grass db unavailable',e)}})();
refresh();
window.__ccGrass={stats:()=>ST,ratio,parse,G,refresh,/* js/round-learn.js adds and removes whole days */
  put:async d=>{G.list=G.list.filter(x=>x.id!==d.id);G.list.push(d);await put(d);refresh();dispatchEvent(new Event('cc:grass'))},
  del:async id=>{await del(id);refresh();dispatchEvent(new Event('cc:grass'))}};
})();
