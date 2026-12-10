/* Swing notes: what Claude saw in a swing video, read against TrackMan, with one fix and one drill to tick off each week.
   Notes are written by Claude (Course Caddie plugin, caddie-swing skill) to data/users/<id>/lists/swing; this card only shows them. */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const week=(t=new Date())=>{const d=new Date(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())),n=d.getUTCDay()||7;d.setUTCDate(d.getUTCDate()+4-n);
  const y=new Date(Date.UTC(d.getUTCFullYear(),0,1));return d.getUTCFullYear()+'-W'+String(Math.ceil(((d-y)/864e5+1)/7)).padStart(2,'0')};
const W={notes:[],done:{},db:null,uid:null,all:false,del:null};
try{W.done=JSON.parse(localStorage.getItem('cc_swdone')||'{}')}catch(e){}
try{W.notes=JSON.parse(localStorage.getItem('cc_swing')||'[]')}catch(e){}
{const st=document.createElement('style');st.textContent=`
#swCard .swn{border-top:1px solid var(--line);padding-top:14px;margin-top:14px}
#swCard .swn:first-of-type{border-top:0;margin-top:6px;padding-top:0}
#swCard .swh{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}
#swCard .swh b{font-size:16px}
#swCard ul{margin:8px 0;padding-left:18px}#swCard li{margin-bottom:4px}
#swCard .swfix{margin:8px 0 0;padding:10px 12px;border-radius:12px;background:var(--soft)}
#swCard .swrow{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:8px}
#swCard label.swck{display:inline-flex;gap:8px;align-items:center;min-height:44px;cursor:pointer}
#swCard label.swck input{width:20px;height:20px}
#swCard .swlim{font-size:13px;color:var(--mute);margin:6px 0 0}
#swCard .btn[hidden],#swCard .swn[hidden]{display:none}`;document.head.appendChild(st)}
function ensure(){let c=$('#swCard');if(c)return c;const after=$('#pp')||$('#pCard');if(!after)return null;
  c=document.createElement('div');c.className='card';c.id='swCard';c.style.marginTop='16px';
  c.innerHTML='<h3 style="margin:0">Swing notes</h3><div id="swBody"></div>';after.after(c);return c}
const VIEW={dtl:'Down the line',fo:'Face on'};
const CONF={likely:'TrackMan backs it',watch:'Worth watching'};
const POSN={address:'Address',takeaway:'Takeaway',top:'Top',downswing:'Downswing',impact:'Impact',finish:'Finish'};
const club=c=>String(c||'').replace(/(\d+)(Iron|Wedge|Wood|Hybrid)/,'$1 $2').replace(/PitchingWedge/,'Pitching wedge').replace(/(\d+) (Iron|Wedge|Wood|Hybrid)/,(m,a,b)=>a+' '+b.toLowerCase());
function tmLine(t){if(!t)return'';const f=(k,l,u='°')=>t[k]==null?'':`${l} ${t[k]>0?'+':''}${t[k]}${u}`;
  return[f('face','face'),f('path','path'),f('f2p','face-to-path'),f('attack','attack')].filter(Boolean).join(' · ')+(t.shots?` over ${t.shots} shots`:'')}
function render(){const c=ensure();if(!c)return;const b=$('#swBody'),wk=week(),dn=W.done[wk]||[];
  const N=W.notes.slice().sort((a,z)=>String(z.date).localeCompare(String(a.date))||(z.ts||0)-(a.ts||0));
  c.classList.toggle('is-empty',!N.length);
  if(!N.length){b.innerHTML='<p class="empty-note" style="margin-top:8px">What Claude sees in your swing videos, checked against your TrackMan face and path numbers, with one fix and one drill. Film one swing in slow motion (down the line or face on), send it to Claude with the Course Caddie plugin and ask it to check your swing; the note lands here.</p>';return}
  const show=W.all?N:N.slice(0,2);
  b.innerHTML=`<p class="muted" style="margin:6px 0 0">From your swing videos, read by Claude against your TrackMan numbers. Frames show positions; face, path and attack angle come from TrackMan, not the video.</p>`+show.map(n=>{const id=n.id,on=dn.includes(id);
    const tm=tmLine(n.tm);
    return`<div class="swn"><div class="swh"><b>${esc(club(n.club)||'Swing')}</b><span class="muted">${esc(VIEW[n.view]||n.view||'')}</span><span class="muted num">${esc(n.date||'')}</span></div>
    ${n.summary?`<div style="margin-top:4px">${esc(n.summary)}</div>`:''}
    ${tm?`<div class="swrow"><span class="pill num">TrackMan: ${esc(tm)}</span>${n.tm&&n.tm.miss?`<span class="muted">${esc(n.tm.miss)}</span>`:''}</div>`:''}
    ${(n.findings||[]).length?`<ul>${n.findings.slice(0,4).map(f=>`<li>${f.pos?`<b>${esc(POSN[f.pos]||f.pos)}.</b> `:''}${esc(f.text)} ${f.conf?`<span class="pill">${esc(CONF[f.conf]||f.conf)}</span>`:''}</li>`).join('')}</ul>`:''}
    ${n.fix||n.drill?`<div class="swfix">${n.fix?`<div><b>Fix:</b> ${esc(n.fix)}</div>`:''}${n.drill?`<div style="margin-top:4px"><b>${esc(n.drill.name||'Drill')}.</b> ${esc(n.drill.how||'')}${n.drill.goal?` <span class="muted">Goal: ${esc(n.drill.goal)}</span>`:''}</div>`:''}</div>`:''}
    <div class="swrow">${n.drill?`<label class="swck"><input type="checkbox" data-swdone="${esc(id)}"${on?' checked':''}> Did this drill this week</label>`:''}
      <button class="btn" type="button" data-swdel="${esc(id)}">${W.del===id?'Tap again to delete':'Delete note'}</button></div>
    ${n.limits?`<p class="swlim">${esc(n.limits)}</p>`:''}</div>`}).join('')
    +(N.length>2?`<div class="swrow"><button class="btn" type="button" id="swAll">${W.all?'Show fewer':`Show all ${N.length} notes`}</button></div>`:'');
}
const cache=()=>{try{localStorage.setItem('cc_swing',JSON.stringify(W.notes));localStorage.setItem('cc_swdone',JSON.stringify(W.done))}catch(e){}};
document.addEventListener('click',async e=>{const t=e.target.closest?.('[data-swdel],#swAll');if(!t||!t.closest('#swCard'))return;
  if(t.id==='swAll'){W.all=!W.all;render();return}
  const id=t.dataset.swdel;if(W.del!==id){W.del=id;render();setTimeout(()=>{if(W.del===id){W.del=null;render()}},4000);return}
  W.del=null;W.notes=W.notes.filter(n=>n.id!==id);cache();render();
  if(W.db)try{await W.db.collection(`data/users/${W.uid}/lists/swing`).doc(id).delete()}catch(err){console.warn('swing delete',err)}});
document.addEventListener('change',async e=>{const id=e.target.dataset?.swdone;if(!id)return;const wk=week(),L=new Set(W.done[wk]||[]);
  e.target.checked?L.add(id):L.delete(id);W.done[wk]=[...L];cache();
  if(W.db)try{await W.db.collection(`data/users/${W.uid}/lists/swingdone`).doc(wk).set({week:wk,ids:W.done[wk]})}catch(err){console.warn('swing done save',err)}});
render();
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  W.db=db;W.uid=uid;const ss=await db.collection(`data/users/${uid}/lists/swing`).get();
  W.notes=ss.docs.map(d=>({...(d.data()||{}),id:d.id}));
  try{const dd=await db.collection(`data/users/${uid}/lists/swingdone`).get();for(const d of dd.docs){const r=d.data();if(r&&r.week)W.done[r.week]=[...new Set([...(r.ids||[]),...(W.done[r.week]||[])])]}}catch(e){}
  cache();render()}catch(e){console.warn('swing notes db unavailable',e)}})();
})();
