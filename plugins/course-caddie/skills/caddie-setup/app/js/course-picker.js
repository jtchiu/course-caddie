/* Course picker: searchable list, recent courses, and nearest course when location is allowed.
   Keeps #courseSel as the source of truth (other scripts listen to its change event). */
(function(){
const Q=s=>document.querySelector(s);
const cs=Q('#courseSel');if(!cs)return;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSK='cc_recentCourses';
const recent=()=>{try{return JSON.parse(localStorage.getItem(LSK)||'[]')}catch(e){return[]}};
const pushRecent=id=>{try{const r=[id,...recent().filter(x=>x!==id)].slice(0,6);localStorage.setItem(LSK,JSON.stringify(r))}catch(e){}};
const st=document.createElement('style');st.textContent=`
.picks #courseSel{display:none}
#cpBtn{display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;text-align:left;border-radius:12px;padding:8px 12px;min-height:44px;border:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;cursor:pointer}
#cpBtn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#cpBtn::after{content:'⌄';color:var(--mute)}
#cpDlg{padding:0;border:0;border-radius:22px;width:min(480px,100vw);max-width:100vw;height:min(640px,92dvh);max-height:100dvh;background:var(--bg);color:var(--ink);overflow:hidden}
#cpDlg[open]{display:flex;flex-direction:column}#cpDlg::backdrop{background:rgba(0,0,0,.45)}
.cpTop{padding:14px 14px 8px;display:grid;grid-template-columns:1fr auto;gap:8px;border-bottom:1px solid var(--line)}
.cpTop input{width:100%;font:inherit;font-size:16px;padding:10px 14px;border-radius:99px;border:1px solid var(--line);background:transparent;color:var(--ink)}
#cpNear{grid-column:1/-1;justify-self:start}#cpMsg{grid-column:1/-1;font-size:13px;color:var(--mute);min-height:1em}
#cpList{overflow:auto;padding:4px 6px 16px;flex:1}
.cpH{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mute);margin:12px 10px 4px}
.cpR{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;text-align:left;padding:10px;border:0;border-radius:12px;background:transparent;color:var(--ink);font:inherit;cursor:pointer}
.cpR:hover,.cpR:focus-visible{background:var(--soft)}.cpR.on{background:var(--soft)}
.cpR small{display:block;color:var(--mute);font-size:13px}.cpR em{font-style:normal;color:var(--mute);font-size:13px;white-space:nowrap}
#cpToast{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:10px 16px;border-radius:99px;font-size:14px;z-index:50;max-width:92vw;box-shadow:0 6px 20px rgba(0,0,0,.25)}
@media(max-width:520px){#cpDlg{border-radius:0;width:100vw;height:100dvh}}`;
document.head.appendChild(st);
const btn=document.createElement('button');btn.type='button';btn.id='cpBtn';btn.setAttribute('aria-haspopup','dialog');btn.innerHTML='<span>Course</span>';
cs.parentNode.insertBefore(btn,cs);
const dlg=document.createElement('dialog');dlg.id='cpDlg';dlg.setAttribute('aria-label','Choose a course');
dlg.innerHTML=`<div class="cpTop"><input id="cpQ" type="search" placeholder="Search courses or towns" autocomplete="off" aria-label="Search courses"><button class="btn" id="cpX">Close</button><button class="btn" id="cpNear">Nearest to me</button><div id="cpMsg"></div></div><div id="cpList" role="listbox"></div>`;
document.body.appendChild(dlg);
let here=null; // {lat,lon}
const S=()=>window.__cc&&window.__cc.S;
const courses=()=>{const s=S();return s&&s.courses?s.courses:[...cs.options].map(o=>({id:o.value,name:o.textContent}))};
const YD=1.09361;
function ll(c,p){const[la,lo]=c.origin;return[la+p[1]/(110574*YD),lo+p[0]/(111320*Math.cos(la*Math.PI/180)*YD)]}
function km(a,b,c,d){const R=6371,r=Math.PI/180,x=(d-b)*r*Math.cos((a+c)/2*r),y=(c-a)*r;return R*Math.hypot(x,y)}
// distance from here to the nearest tee or green of a course (so courses that share a park sort right)
function dkm(c){if(!here||!c.origin||c.demo||!c.holes)return null;let best=1e9;
  for(const h of c.holes){const pts=[h.pin,...Object.values(h.tees||{})];for(const p of pts){if(!p)continue;const[a,b]=ll(c,p);const d=km(here.lat,here.lon,a,b);if(d<best)best=d}}return best}
const fmt=d=>d==null?'':d<1.6?Math.round(d*1093.6)+' yds':(d*0.621).toFixed(d<16?1:0)+' mi';
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function row(c,cur){const d=dkm(c);const kind=c.demo?'invented layout':c.features?(c.traced?'hazards traced':'mapped'):'scorecard only';
  return`<button class="cpR${c.id===cur?' on':''}" role="option" data-id="${esc(c.id)}"><span>${esc(c.name)}<small>${esc([c.where,kind,c.holes?c.holes.length+' holes':''].filter(Boolean).join(' · '))}</small></span><em>${fmt(d)}</em></button>`}
function draw(){const q=norm(Q('#cpQ').value).trim(),cur=cs.value,all=courses();
  const words=q.split(/\s+/).filter(Boolean);
  const hit=c=>{const t=norm(c.name+' '+(c.where||''));return words.every(w=>t.includes(w))};
  let html='';
  if(!q){const r=recent().map(id=>all.find(c=>c.id===id)).filter(Boolean);
    if(here){const near=all.map(c=>[c,dkm(c)]).filter(x=>x[1]!=null).sort((a,b)=>a[1]-b[1]).slice(0,3);if(near.length)html+='<div class="cpH">Near you</div>'+near.map(x=>row(x[0],cur)).join('')}
    if(r.length)html+='<div class="cpH">Recent</div>'+r.map(c=>row(c,cur)).join('');
    html+='<div class="cpH">All courses</div>'}
  const list=all.filter(hit).sort((a,b)=>here?((dkm(a)??1e9)-(dkm(b)??1e9))||a.name.localeCompare(b.name):a.name.localeCompare(b.name));
  html+=list.length?list.map(c=>row(c,cur)).join(''):'<div class="cpH">No course matches. Add one in Data &amp; courses.</div>';
  Q('#cpList').innerHTML=html}
function choose(id,why){if(!id)return;if(cs.value!==id){cs.value=id;cs.dispatchEvent(new Event('change',{bubbles:true}))}pushRecent(id);label();
  if(why)toast(why)}
function label(){const c=courses().find(x=>x.id===cs.value);btn.firstChild.textContent=c?c.name:'Choose a course';btn.title=c&&c.where?c.where:''}
function toast(t){let e=Q('#cpToast');if(!e){e=document.createElement('div');e.id='cpToast';e.setAttribute('role','status');document.body.appendChild(e)}e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,4500)}
function locate(auto){return new Promise(res=>{
  if(!navigator.geolocation){if(!auto)Q('#cpMsg').textContent='This viewer has no location. Search by name instead.';return res(null)}
  if(!auto)Q('#cpMsg').textContent='Finding you…';
  navigator.geolocation.getCurrentPosition(p=>{here={lat:p.coords.latitude,lon:p.coords.longitude};Q('#cpMsg').textContent='';res(here)},
   ()=>{if(!auto)Q('#cpMsg').textContent='Location is blocked here. Search by name, or allow location for this page.';res(null)},
   {enableHighAccuracy:false,timeout:auto?8000:12000,maximumAge:300000})})}
function nearest(){let b=null;for(const c of courses()){const d=dkm(c);if(d!=null&&(!b||d<b[1]))b=[c,d]}return b}
btn.onclick=()=>{Q('#cpQ').value='';Q('#cpMsg').textContent=here?'':'';draw();dlg.showModal?dlg.showModal():dlg.setAttribute('open','');setTimeout(()=>Q('#cpQ').focus(),30)};
const close=()=>{dlg.close?dlg.close():dlg.removeAttribute('open')};
Q('#cpX').onclick=close;
dlg.addEventListener('click',e=>{if(e.target===dlg){close();return}const r=e.target.closest('.cpR');if(r){choose(r.dataset.id);close()}});
Q('#cpQ').addEventListener('input',draw);
Q('#cpQ').addEventListener('keydown',e=>{if(e.key==='Enter'){const r=Q('#cpList .cpR');if(r){choose(r.dataset.id);close()}}});
Q('#cpNear').onclick=async()=>{const p=await locate(false);if(!p)return;const n=nearest();
  if(n&&n[1]<3){choose(n[0].id,`${n[0].name} is ${fmt(n[1])} away`);close()}else draw()};
cs.addEventListener('change',()=>{pushRecent(cs.value);label()});
// keep the label in step when the app changes course itself
setInterval(label,800);
// On open: if location is already allowed (or the viewer grants it), jump to the nearest course within 3 km.
async function autoNearest(){
  let ok=true;try{if(navigator.permissions){const s=await navigator.permissions.query({name:'geolocation'});ok=s.state!=='denied'}}catch(e){}
  if(!ok)return;const p=await locate(true);if(!p)return;
  const wait=()=>new Promise(r=>{const t=setInterval(()=>{if(S()&&S().course&&courses().length>1){clearInterval(t);r()}},300);setTimeout(()=>{clearInterval(t);r()},10000)});
  await wait();const n=nearest();
  if(n&&n[1]<3&&n[0].id!==cs.value){const h=window.__cc;choose(n[0].id,`Location on: picked ${n[0].name}, the nearest course`);
    if(h&&h.setHole)h.setHole(1)}}
label();setTimeout(autoNearest,600);
window.__cc=Object.assign(window.__cc||{},{coursePicker:{open:()=>btn.click(),nearest:()=>Q('#cpNear').click()}});
})();
