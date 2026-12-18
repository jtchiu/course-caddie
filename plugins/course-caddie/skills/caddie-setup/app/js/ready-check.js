/* Ready-to-play check (Dec 11, roadmap 2 item 4).
   One list of what the caddie needs before the first tee, each line tappable to fix it:
     shots    TrackMan range shots loaded (not the sample golfer)      fix: Data tab, Load your data
     rounds   18Birdies / TrackMan course rounds loaded                 fix: Data tab, Load your data
     offline  today's "save for offline" copy, incl. the course map     fix: window.__ccOff.warm()
     sync     nothing waiting to sync, nothing refused                  fix: window.__ccOff.flush()
     gps      the last location fix today, measured against this course fix: GPS check dialog (gps-check.js)
     warmup   today's 10-minute putting warm-up (putt-warmup.js)        fix: window.__ccWarmup.open()
   API for the welcome screen (js/welcome.js renders the rows itself):
     window.__ccReady.items()   -> [{id, ok:true|false|null, label, detail, fixLabel, level:'ok'|'warn'|'bad'|'wait', fix?:()=>void}]
                                   synchronous, computed from local state each call; ok:null = still checking / running a fix
     window.__ccReady.onChange(fn) -> unsubscribe; fn(items) runs whenever any line changes
     window.__ccReady.refresh() -> items, and notifies if changed;  .ready() -> true when no line is ok:false
     window.__ccReady.render(el) -> optional ready-made list (rows are button.rcRow)
   Last GPS result: navigator.geolocation is wrapped so every fix or refusal from any part of the app
   (GPS button, Check GPS, course picker) is kept in LS cc_gpslast {at,lat,lon,acc} / {at,err}.
   Fallback entry points: phone menu "Ready to play?" (after Play without signal) and desktop toolbar "Ready" after Today.
   Nothing here writes to db. */
(()=>{
const Q=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSG=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const LSS=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const today=t=>!!t&&new Date(t).toDateString()===new Date().toDateString();
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})};
const day=d=>{const x=new Date(d);return isNaN(x)?'':x.toLocaleDateString(undefined,{month:'short',day:'numeric'})};
const YD=1.09361;

/* ---------- remember the last GPS result, whoever asked for it ---------- */
let gpsLast=LSG('cc_gpslast',null);
function keepFix(p){gpsLast={at:Date.now(),lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy};LSS('cc_gpslast',gpsLast);soon()}
function keepErr(e){/* a timeout after a good fix doesn't wipe the fix */if(gpsLast&&gpsLast.lat!=null&&e.code!==1&&Date.now()-gpsLast.at<600000)return;gpsLast={at:Date.now(),err:e.code||0};LSS('cc_gpslast',gpsLast);soon()}
try{const g=navigator.geolocation;if(g&&!g.__ccRc){
  const gc=g.getCurrentPosition.bind(g),wp=g.watchPosition.bind(g);
  g.getCurrentPosition=(ok,bad,o)=>gc(p=>{keepFix(p);ok&&ok(p)},e=>{keepErr(e);bad&&bad(e)},o);
  g.watchPosition=(ok,bad,o)=>wp(p=>{keepFix(p);ok&&ok(p)},e=>{keepErr(e);bad&&bad(e)},o);
  g.__ccRc=1}}catch(e){}
const policyOff=()=>{try{return!!document.featurePolicy&&!document.featurePolicy.allowsFeature('geolocation')}catch(e){return false}};

/* ---------- state of fixes in progress ---------- */
const busy={};let warmErr='';

/* ---------- the checks ---------- */
function cc(){return window.__cc||{}}
function course(){return cc().S&&cc().S.course}
function goData(){const ws=Q('#ws');if(ws&&!ws.hidden&&window.__ccWelcome)window.__ccWelcome.close();const t=Q('nav [data-tab=data]');if(t)t.click();setTimeout(()=>{const c=Q('#ldCard')||Q('#dimCard');if(c)c.scrollIntoView({behavior:'smooth',block:'start'})},60);closeDlg()}

function cShots(){const S=cc().S;const it={id:'shots',label:'TrackMan shots loaded',fixLabel:'Load',fix:goData};
  if(!S||!S.clubs){return{...it,ok:null,level:'wait',detail:'Loading your bag…',fix:null}}
  const n=S.clubs.reduce((s,k)=>s+(k.shots?k.shots.length:0),0);
  if(S.sampleOn||!(S.imported&&S.imported.length))return{...it,ok:false,level:'bad',detail:S.sampleOn?'Showing the sample golfer. Import your TrackMan CSVs so the clubs and aims are yours.':'No TrackMan sessions yet. Import your CSVs on Data.'};
  const last=S.imported.map(s=>s.date).filter(Boolean).sort().pop();
  return{...it,ok:true,level:'ok',detail:`${n} shots in ${S.imported.length} session${S.imported.length>1?'s':''}${last?', latest '+day(last):''}`,fix:null,fixLabel:null}}

function cRounds(){const b18=LSG('cc_b18',[]),tr=LSG('cc_trounds',[]);const nb=Array.isArray(b18)?b18.length:0,nt=Array.isArray(tr)?tr.length:0;
  const it={id:'rounds',label:'Past rounds loaded',fixLabel:'Load',fix:goData};
  if(!nb&&!nt)return{...it,ok:false,level:'bad',detail:'No 18Birdies or TrackMan rounds, so the target score uses the plan alone. Import them on Data.'};
  const parts=[];if(nb)parts.push(`${nb} 18Birdies`);if(nt)parts.push(`${nt} TrackMan course`);
  return{...it,ok:true,level:'ok',detail:parts.join(' and ')+` round${nb+nt>1?'s':''}`,fix:null,fixLabel:null}}

function cOffline(){const O=window.__ccOff,c=course();const nm=c?c.name:'the course';
  const it={id:'offline',label:'Saved for no signal',fixLabel:'Save now',fix:fixOffline};
  if(!O)return{...it,ok:null,level:'wait',detail:'Offline mode is not loaded.',fix:null,fixLabel:null};
  if(busy.offline)return{...it,ok:null,level:'wait',detail:`Saving ${nm} and your data on this phone…`,fix:null,fixLabel:null};
  const w=O.state&&O.state.warmed,maps=w&&(w.rows||[]).find(r=>r[0]==='Course maps'),mapsOk=maps&&!/not saved/.test(String(maps[1]));
  if(!w)return{...it,ok:false,level:'bad',fail:!!warmErr,detail:warmErr||`Nothing saved on this phone yet. Tap to save ${nm} and your data while you have signal.`};
  if(!today(w.at))return{...it,ok:false,level:'bad',fail:!!warmErr,detail:warmErr||`Last saved ${ago(w.at)}. Save again today, with signal, so scores and shots from the course keep working.`};
  if(!w.fresh||!mapsOk)return{...it,ok:false,level:'warn',fail:!!warmErr,detail:warmErr||`Saved ${ago(w.at)} but with no signal, so it may be an older copy. Save again with a bar or two.`};
  return{...it,ok:true,level:'ok',detail:`${nm} and your data saved ${ago(w.at)}`,fix:null,fixLabel:null}}
async function fixOffline(){const O=window.__ccOff;if(!O||busy.offline)return;
  if(!navigator.onLine){warmErr='No signal right now. Save when you have a bar or two.';notify();return}
  busy.offline=1;warmErr='';notify();try{await O.warm()}catch(e){warmErr='Could not save: '+(e.message||e)}busy.offline=0;notify()}

function cSync(){const O=window.__ccOff;const it={id:'sync',label:'Everything synced',fixLabel:'Sync now',fix:fixSync};
  if(!O)return{...it,ok:null,level:'wait',detail:'Offline mode is not loaded.',fix:null,fixLabel:null};
  const n=O.pending(),st=O.state||{},f=(st.failed||[]).length;
  if(busy.sync||st.flushing)return{...it,ok:null,level:'wait',detail:`Sending ${n} change${n===1?'':'s'} to your account…`,fix:null,fixLabel:null};
  if(n)return{...it,ok:false,level:'warn',detail:`${n} change${n>1?'s':''} saved on this phone, not yet in your account.`+(navigator.onLine?'':' They sync on their own when you get a signal.')};
  if(f)return{...it,ok:false,level:'warn',fail:true,detail:`${f} change${f>1?'s were':' was'} refused by your account and kept off the queue. Open Play without signal for details.`,fixLabel:'Details',fix:()=>{closeDlg();Q('#offBtn')?.click()||Q('#offPill')?.click()}};
  return{...it,ok:true,level:'ok',detail:st.lastSync?`Last sync ${ago(st.lastSync)}`:'Nothing waiting',fix:null,fixLabel:null}}
async function fixSync(){const O=window.__ccOff;if(!O)return;if(!navigator.onLine){notify();return}busy.sync=1;notify();try{await O.flush()}catch(e){}busy.sync=0;notify()}

/* how to allow location, for the device in hand */
const touch=matchMedia('(pointer:coarse)').matches;
function allowHow(){const ua=navigator.userAgent||'';
  if(/iPhone|iPad|iPod/.test(ua)||(/Mac/.test(ua)&&navigator.maxTouchPoints>1))return'iPhone Settings, Claude, Location: While Using';
  if(/Android/.test(ua))return'phone Settings, Apps, Claude or your browser, Permissions, Location';
  return'allow Location for this site in your browser’s address bar'}
function cGps(){const c=course(),it={id:'gps',label:'GPS on this course',fixLabel:'Check GPS',fix:fixGps};
  if(policyOff()||!navigator.geolocation)return{...it,ok:true,level:'warn',detail:'Optional. This viewer doesn’t pass your location to the page, so type yards with Yards or tap the map.'};
  if(c&&(!c.origin||c.demo))return{...it,ok:true,level:'warn',detail:`${c.name} has no GPS coordinates (traced from a plan), so tap the map to place your ball.`,fixLabel:null,fix:null};
  const g=gpsLast;
  if(!g)return{...it,ok:true,level:'warn',detail:`Optional. No location yet: ${touch?'tap':'click'} to check GPS, or type yards with Yards.`};
  if(g.err!=null){const why=g.err===1?'Location was refused':g.err===3?'Location timed out':touch?'No position from the phone':'No position from this computer';
    return{...it,ok:true,level:'warn',detail:`Optional. ${why} ${ago(g.at)}, so type yards with Yards or tap the map. ${touch?'Tap':'Click'} to check again${g.err===1?' ('+allowHow()+')':', outside'}.`}}
  const acc=Math.round((g.acc||0)*YD),when=ago(g.at);
  if(!c)return{...it,ok:!!today(g.at),level:today(g.at)?'ok':'bad',detail:`Last fix ${when}, ±${acc} yds`};
  const L=window.__ccGps&&window.__ccGps.locate(c,g.lat,g.lon);
  const miles=y=>y>880?(y/1760).toFixed(y>17600?0:1)+' miles':Math.round(y)+' yds';
  if(!today(g.at))return{...it,ok:false,level:'bad',detail:`Last fix ${when}. Check again today.`};
  if(L&&L.off<150&&acc<=30)return{...it,ok:true,level:'ok',detail:`Fix ${when} on hole ${L.hole}, ±${acc} yds`,fixLabel:null,fix:null};
  if(L&&L.off<150)return{...it,ok:false,level:'warn',detail:`Fix ${when} at ${c.name} but only ±${acc} yds. Step outside and check again.`};
  return{...it,ok:false,level:'warn',detail:`Location works (±${acc} yds, ${when}) but you were ${L?miles(L.off):'far'} from ${c.name}. Check again at the course.`}}
function fixGps(){closeDlg();if(window.__ccGpsCheck)window.__ccGpsCheck();else Q('#gpsBtn')?.click()}

function cWarm(){const it={id:'warmup',label:'Putting warm-up',fixLabel:'Start',fix:()=>{closeDlg();window.__ccWarmup&&window.__ccWarmup.open()}};
  if(!window.__ccWarmup)return null;
  const W=window.__ccWarm;
  if(W&&today(W.date+'T12:00'))return{...it,ok:true,level:'ok',detail:W.short||'Done today',fix:null,fixLabel:null};
  return{...it,ok:false,level:'warn',detail:'10 minutes on the practice green: pace, then short ones. It sets today’s putting tip.'}}

const CHECKS=[cShots,cRounds,cOffline,cSync,cGps,cWarm];
function items(){const out=[];for(const f of CHECKS){try{const r=f();if(r)out.push(r)}catch(e){}}return out}
const ready=()=>!items().some(x=>x.ok===false);

/* ---------- change notification ---------- */
const subs=new Set();let lastKey='',tm=0;
const key=a=>a.map(x=>x.id+':'+x.ok+':'+x.level+':'+(x.fail?1:0)+':'+x.detail).join('|');
function notify(){const a=items(),k=key(a);if(k===lastKey)return a;lastKey=k;
  for(const f of subs){try{f(a)}catch(e){}}
  try{window.dispatchEvent(new CustomEvent('cc:ready',{detail:{items:a,ready:!a.some(x=>x.ok===false)}}))}catch(e){}
  return a}
function soon(){clearTimeout(tm);tm=setTimeout(notify,150)}
function onChange(f){subs.add(f);return()=>subs.delete(f)}
const hook=()=>{if(window.__ccOff&&!hook.off){hook.off=1;window.__ccOff.onChange(soon)}};
hook();
for(const ev of['online','offline','focus','cc:plan','storage'])window.addEventListener(ev,soon);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)soon()});
document.addEventListener('change',e=>{if(e.target&&e.target.id==='courseSel')soon()},true);
document.addEventListener('click',()=>setTimeout(soon,400),true);
setInterval(()=>{hook();soon()},20000);

/* ---------- ready-made list + fallback dialog ---------- */
const css=`.rcList{display:flex;flex-direction:column;gap:0;margin:0}
.rcRow{display:grid;grid-template-columns:12px 1fr auto;align-items:center;gap:4px 12px;width:100%;padding:12px 2px;border:0;border-bottom:1px solid var(--line);background:none;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.rcRow:last-child{border-bottom:0}.rcRow[disabled]{cursor:default}.rcRow:not([disabled]):hover{background:var(--soft)}
.rcRow i{width:10px;height:10px;border-radius:50%;background:var(--mute);grid-row:1/3}
.rcRow[data-l=ok] i{background:#4F8A5B}.rcRow[data-l=warn] i{background:#D49A2A}.rcRow[data-l=todo] i{background:none;box-shadow:inset 0 0 0 1.6px var(--mute)}.rcRow[data-f] i{background:#C0533A;box-shadow:none}
.rcRow[data-l=wait] i{background:var(--mute);animation:rcP 1.2s ease-in-out infinite}@keyframes rcP{50%{opacity:.3}}
.rcRow b{font-weight:600;font-size:15px}.rcRow small{grid-column:2;color:var(--mute);font-size:13.5px;line-height:1.35}
.rcRow em{grid-row:1/3;grid-column:3;font-style:normal;font-size:14px;font-weight:600;color:var(--acc);white-space:nowrap}
.rcHead{display:flex;gap:10px;align-items:center;margin:0 0 4px;font-size:15px}.rcHead[data-r=yes]{color:var(--acc)}
.rcDlg{border:0;border-radius:20px;padding:0;width:min(460px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;background:var(--bg);color:var(--ink)}
.rcDlg::backdrop{background:#0006}.rcDlg .in{padding:18px 18px calc(16px + env(safe-area-inset-bottom,0px))}
.rcDlg h3{margin:0 0 4px;font-size:19px;font-weight:600}.rcDlg .row{display:flex;justify-content:flex-end;margin-top:12px}
@media(max-width:520px){.rcDlg{border-radius:22px 22px 0 0;margin:auto 0 0;width:100vw;max-width:100vw}.rcDlg .in{padding-bottom:max(34px,calc(16px + env(safe-area-inset-bottom,0px)))}}
@media(max-width:900px){#rdyBtn{display:none}}`;
document.head.insertAdjacentHTML('beforeend',`<style>${css}</style>`);

function listHtml(a){const bad=a.filter(x=>x.ok===false).length,wait=a.some(x=>x.ok==null);
  const head=bad?`${bad} thing${bad>1?'s':''} to sort before you tee off`:wait?'Checking…':'Ready to play';
  return`<p class="rcHead" data-r="${bad||wait?'no':'yes'}" role="status">${esc(head)}</p><div class="rcList">`+a.map(x=>
    `<button type="button" class="rcRow" data-rc="${x.id}" data-l="${x.level==='bad'?'todo':x.level}"${x.fail?' data-f="1"':''}${x.fix?'':' disabled'}><i></i><b>${esc(x.label)}</b><small>${esc(x.detail||'')}</small>${x.fix&&x.fixLabel?`<em>${esc(x.fixLabel)}</em>`:''}</button>`).join('')+'</div>'}
function render(el){if(!el)return()=>{};const paint=a=>{el.innerHTML=listHtml(a||items())};paint();
  if(!el.__rc){el.__rc=1;el.addEventListener('click',e=>{const b=e.target.closest('.rcRow');if(!b||b.disabled)return;const x=items().find(i=>i.id===b.dataset.rc);if(x&&x.fix)x.fix()})}
  const off=onChange(paint);return off}

let dlg=null,offR=null;
function openDlg(){if(!dlg){document.body.insertAdjacentHTML('beforeend',`<dialog class="rcDlg" id="rdyDlg" aria-labelledby="rdyT"><div class="in"><h3 id="rdyT">Ready to play?</h3><div id="rdyBody"></div><div class="row"><button class="btn pri" id="rdyClose" autofocus>Done</button></div></div></dialog>`);
    dlg=Q('#rdyDlg');Q('#rdyClose').onclick=closeDlg;dlg.addEventListener('close',()=>{offR&&offR();offR=null})}
  notify();offR&&offR();offR=render(Q('#rdyBody'));try{dlg.showModal()}catch(e){dlg.setAttribute('open','')}}
function closeDlg(){if(dlg&&dlg.open){try{dlg.close()}catch(e){dlg.removeAttribute('open')}}}

/* phone menu: after "Play without signal" (or Game plan); desktop toolbar: after Today */
function addMenu(){const m=Q('#mcMenu');if(!m)return false;if(Q('#mcMenu [data-rc-open]'))return true;
  const after=Q('#mcMenu [data-off]')?.closest('li')||Q('#mcMenu [data-go="plan"]')?.closest('li');if(!after)return false;
  after.insertAdjacentHTML('afterend','<li><button data-rc-open="1">Ready to play? <span id="rdyMenuNm"></span></button></li>');
  m.addEventListener('click',e=>{if(!e.target.closest('[data-rc-open]'))return;try{m.close()}catch(x){}openDlg()});return true}
function addBtn(){if(Q('#rdyBtn'))return true;const a=Q('#rpBtn')||Q('#planBtn2');if(!a)return false;
  a.insertAdjacentHTML('afterend','<button class="btn" id="rdyBtn" title="Shots, rounds, offline copy, sync and GPS: what to sort before the first tee">Ready?</button>');
  Q('#rdyBtn').onclick=openDlg;return true}
function mark(a){const n=a.filter(x=>x.ok===false).length,s=Q('#rdyMenuNm');if(s)s.textContent=n?`${n} to do`:'';const b=Q('#rdyBtn');if(b)b.textContent=n?`Ready? (${n})`:'Ready ✓'}
onChange(mark);
const mount=()=>{const ok=addMenu()&addBtn();mark(items());return ok};
if(!mount()){let tries=0;const iv=setInterval(()=>{if(mount()||++tries>40)clearInterval(iv)},500)}

window.__ccReady={items,onChange,refresh:notify,ready,render,open:openDlg,get gpsLast(){return gpsLast}};
setTimeout(notify,0);
})();
