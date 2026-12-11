/* Hole fix by GPS (Dec 11): "I'm on the tee" / "I'm on the green" in the phone menu.
   Some maps are only lined up with satellite imagery to about 15 yds (Rocky Point). Standing on a tee or in the middle of a green,
   the golfer can move that hole's tee or green to their GPS fix. The whole hole follows: tees, centre line, pin and every feature
   tagged with that hole are moved by one similarity (keeps the tee if only the green is fixed, and the reverse), the same way
   the traced holes were laid tee -> green in the first place.
   Fixes are saved per golfer as raw lat/lon in db data/users/<id>/lists/geofix/<courseId>
   {id, course, holes:{n:{tee:{lat,lon,acc,n,ts,tee}|{cleared,ts}, green:{...}}}}, mirrored in localStorage cc_geofix,
   so they load on later rounds and work offline (js/offline.js queues the write and keeps a phone copy).
   Only courses with an origin (GPS coordinates) can be fixed. Uses window.__cc {S,dist}, window.__ccGps.locate. */
(()=>{
const Q=s=>document.querySelector(s),C=()=>window.__cc||{},YD=1.09361;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toLocal=(c,lat,lon)=>{const[a,b]=c.origin;return[(lon-b)*111320*Math.cos(a*Math.PI/180)*YD,(lat-a)*110574*YD]};
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const LSK='cc_geofix',MAXOFF=70;
const F={map:{},db:null,uid:null};
try{F.map=JSON.parse(localStorage.getItem(LSK)||'{}')||{}}catch(e){F.map={}}
const saveLocal=()=>{try{localStorage.setItem(LSK,JSON.stringify(F.map))}catch(e){}};
const col=()=>F.db.collection(`data/users/${F.uid}/lists/geofix`);
async function saveDoc(cid){saveLocal();if(!F.db)return;try{await col().doc(cid).set(F.map[cid])}catch(e){console.warn('hole fix save',e)}}
const live=x=>x&&!x.cleared&&isFinite(x.lat)&&isFinite(x.lon);

/* ---------- apply the fixes to a course, from the hole's original geometry ---------- */
const ORIG=new WeakMap();/* course object -> {n: {tees,line,pin,feats:[[obj,p]]}} */
const cl=p=>p.map(q=>[...q]);
function origOf(c,h){let m=ORIG.get(c);if(!m){m={};ORIG.set(c,m)}
  if(!m[h.n]){const feats=[];for(const list of Object.values(c.features||{}))for(const it of list)if(it&&it.h===h.n&&Array.isArray(it.p))feats.push([it,cl(it.p)]);
    m[h.n]={tees:Object.fromEntries(Object.entries(h.tees).map(([k,v])=>[k,[...v]])),line:cl(h.line||[]),pin:[...h.pin],feats}}
  return m[h.n]}
/* the points a fix moves: the fixed tee set's tee, and the green centre (the map's pin) */
function anchors(c,h,fx){const o=origOf(c,h),tn=fx?.tee?.tee,A0=o.tees[tn]||o.tees[Object.keys(o.tees)[0]],B0=o.pin;
  const A1=live(fx?.tee)?toLocal(c,fx.tee.lat,fx.tee.lon):A0,B1=live(fx?.green)?toLocal(c,fx.green.lat,fx.green.lon):B0;return{o,A0,B0,A1,B1}}
function xform(A0,B0,A1,B1){/* z -> A1 + (z-A0)*(B1-A1)/(B0-A0), complex */
  const ux=B0[0]-A0[0],uy=B0[1]-A0[1],vx=B1[0]-A1[0],vy=B1[1]-A1[1],L=ux*ux+uy*uy||1,re=(vx*ux+vy*uy)/L,im=(vy*ux-vx*uy)/L;
  return p=>{const x=p[0]-A0[0],y=p[1]-A0[1];return[+(A1[0]+x*re-y*im).toFixed(1),+(A1[1]+x*im+y*re).toFixed(1)]}}
function applyHole(c,h,fx){const{o,A0,B0,A1,B1}=anchors(c,h,fx),T=xform(A0,B0,A1,B1);
  for(const[k,v]of Object.entries(o.tees))h.tees[k]=T(v);h.line=o.line.map(T);h.pin=T(o.pin);for(const[it,p]of o.feats)it.p=p.map(T);
  h.gfix=live(fx?.tee)||live(fx?.green)?{tee:live(fx?.tee),green:live(fx?.green)}:undefined;if(!h.gfix)delete h.gfix}
function applyCourse(c){if(!c?.origin||c.demo)return false;const fx=F.map[c.id]?.holes||{},key=JSON.stringify(fx);if(c.__gfixKey===key)return false;
  const prev=ORIG.get(c)||{},ns=new Set([...Object.keys(fx),...Object.keys(prev)].map(Number));
  for(const n of ns){const h=c.holes.find(x=>x.n===n);if(h)applyHole(c,h,fx[n])}c.__gfixKey=key;return true}
/* run on every course list the app builds (boot, imports, course editor); keep the ball/pin where they were relative to the move */
function sweep(){const S=C().S;if(!S?.courses)return;let cur=false;const c=S.course,h=c?.holes?.[S.hole-1],t0=h&&h.tees[S.tee]&&[...h.tees[S.tee]],p0=h&&[...h.pin];
  for(const x of S.courses)if(applyCourse(x)&&x===c)cur=true;
  if(cur&&h&&!S.typed){const t1=h.tees[S.tee];if(t0&&t1&&S.ball&&D(S.ball,t0)<1)S.ball=[...t1];if(S.pin&&p0&&D(S.pin,p0)<1)S.pin=[...h.pin];S.cache=null;redraw()}}
function redraw(){const S=C().S;if(!S?.course)return;S.cache=null;if(S.mode==='aim')Q('#modeAim')?.click();else Q('#autoAimBtn')?.click()}
setInterval(sweep,1200);

/* ---------- reading GPS: a few seconds of fixes, averaged ---------- */
function sample(onTick){return new Promise(res=>{const R=[],t0=Date.now();let id=null,done=false,timer=null;
  const fin=err=>{if(done)return;done=true;if(id!=null)navigator.geolocation.clearWatch(id);clearInterval(timer);
    const good=R.filter(r=>r.acc<=16),use=good.length?good:R.filter(r=>r.acc<=30);
    if(!use.length)return res({err:err||(R.length?'weak':'none'),best:R.length?Math.min(...R.map(r=>r.acc)):null});
    let w=0,la=0,lo=0;for(const r of use){const k=1/(r.acc*r.acc);w+=k;la+=r.lat*k;lo+=r.lon*k}
    res({lat:la/w,lon:lo/w,acc:Math.max(2,Math.round(Math.min(...use.map(r=>r.acc)))),n:use.length})};
  const stop=()=>fin();sample.stop=stop;
  try{id=navigator.geolocation.watchPosition(p=>{R.push({lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy*YD});
      const good=R.filter(r=>r.acc<=16).length,el=Date.now()-t0;onTick&&onTick(R,good);if((good>=5&&el>=4000)||(good>=3&&el>=10000))fin()},
    e=>fin(e.code===1?'denied':e.code===3?'timeout':'none'),{enableHighAccuracy:true,maximumAge:0,timeout:20000})}catch(e){fin('none')}
  timer=setInterval(()=>{const g=R.filter(r=>r.acc<=16).length,el=Date.now()-t0;onTick&&onTick(R,g);if(el>20000||(g>=1&&el>=12000))fin('timeout')},1000)})}

/* ---------- dialog ---------- */
const css=`.hfDlg{border:0;border-radius:20px;padding:0;width:min(440px,calc(100vw - 24px));background:var(--panel,Canvas);color:var(--ink,CanvasText)}
.hfDlg::backdrop{background:#0006}.hfDlg .in{padding:18px 18px 14px}.hfDlg h3{margin:0 0 4px;font-size:17px;font-weight:600}
.hfDlg .sub{margin:0 0 12px;color:var(--mute);font-size:14px}.hfDlg .msg{font-size:15px;margin:0 0 12px;line-height:1.4}
.hfDlg .bar{height:6px;border-radius:3px;background:var(--soft,#0001);overflow:hidden;margin:0 0 12px}.hfDlg .bar i{display:block;height:100%;width:0;background:var(--acc);transition:width .4s}
.hfDlg .bad{color:var(--bad)}.hfDlg .saved{font-size:14px;color:var(--mute);margin:0 0 12px}.hfDlg .saved[hidden],.hfDlg .bar[hidden]{display:none}
.hfDlg .row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}.hfDlg .row .btn[hidden]{display:none}
.hfDlg .lnk{background:none;border:0;padding:0;color:var(--acc);font:inherit;font-size:14px;text-decoration:underline;cursor:pointer}`;
document.head.insertAdjacentHTML('beforeend',`<style>${css}</style>`);
document.body.insertAdjacentHTML('beforeend',`<dialog class="hfDlg" id="hfDlg" aria-labelledby="hfT"><div class="in">
<h3 id="hfT">Fix this hole</h3><p class="sub" id="hfSub"></p><div class="bar" id="hfBar"><i></i></div><p class="msg" id="hfMsg" aria-live="polite"></p>
<p class="saved" id="hfSaved" hidden></p>
<div class="row"><button class="btn" id="hfCancel">Cancel</button><button class="btn" id="hfAgain" hidden>Try again</button><button class="btn pri" id="hfOk" hidden>Move it</button></div></div></dialog>`);
const dlg=Q('#hfDlg');let job=null,pend=null;
const dir=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],n=['north','north-east','east','south-east','south','south-west','west','north-west'];return n[Math.round(((Math.atan2(dx,dy)*180/Math.PI+360)%360)/45)%8]};
function savedLine(){const S=C().S,c=S?.course,fx=F.map[c?.id]?.holes?.[S?.hole],e=Q('#hfSaved');const p=[];
  if(live(fx?.tee))p.push(`tee (${esc(fx.tee.tee||'')}, ${fx.tee.date||''})`);if(live(fx?.green))p.push(`green (${fx.green.date||''})`);
  e.hidden=!p.length;e.innerHTML=p.length?`Saved for hole ${S.hole}: ${p.join(' and ')}. <button class="lnk" id="hfUndo">Put this hole back to the original map</button>`:'';
  const u=Q('#hfUndo');if(u)u.onclick=async()=>{const n=S.hole;const H=F.map[c.id].holes;const ts=Date.now();H[n]={tee:{cleared:true,ts},green:{cleared:true,ts}};
    await done(c.id,`Hole ${n} is back on the original map.`)}}
function ui({msg,ok,again,bar,bad}){const m=Q('#hfMsg');m.innerHTML=msg||'';m.className='msg'+(bad?' bad':'');const o=Q('#hfOk');o.hidden=!ok;if(ok)o.textContent=ok;Q('#hfAgain').hidden=!again;
  Q('#hfBar').hidden=bar==null;if(bar!=null)Q('#hfBar i').style.width=Math.round(bar*100)+'%';Q('#hfCancel').textContent=ok||again||bar!=null?'Cancel':'Done'}
async function done(cid,text){saveDoc(cid);sweep();ui({msg:text});savedLine()}
async function open(kind){const S=C().S,c=S?.course;if(!c)return;job=kind;pend=null;
  const h=c.holes[S.hole-1],what=kind==='tee'?`the ${S.tee} tee`:'the green';
  Q('#hfT').textContent=kind==='tee'?`I'm on the tee: hole ${S.hole}`:`I'm on the green: hole ${S.hole}`;
  Q('#hfSub').textContent=kind==='tee'?`Stand on ${what} markers. Moves this hole's tee to where you are; the green stays put.`:`Stand in the middle of the green. Moves this hole's green to where you are; the tee stays put.`;
  try{dlg.showModal()}catch(e){dlg.setAttribute('open','')}savedLine();
  if(!c.origin||c.demo)return ui({msg:`${esc(c.name)} has no GPS coordinates (its map was traced from a course plan), so it can't be fixed by GPS.`,bad:1});
  if(S.typed)return ui({msg:'Leave typed yardage first (the ✕ next to the yards), then try again.',bad:1});
  if(!navigator.geolocation)return ui({msg:'This viewer has no location. GPS works in the Claude iPhone app.',bad:1});
  read(kind)}
async function read(kind){const S=C().S,c=S.course,h=c.holes[S.hole-1];ui({msg:'Reading GPS… hold still for a few seconds.',bar:0});
  const r=await sample((R,g)=>{if(!dlg.open)return;const best=R.length?Math.round(Math.min(...R.map(x=>x.acc))):null;
    ui({msg:R.length?`Reading GPS… ${R.length} reading${R.length>1?'s':''}, best ±${best} yds.`:'Waiting for GPS…',bar:Math.min(1,g/5)})});
  if(!dlg.open||job!==kind)return;
  if(r.err){return ui({bad:1,again:1,msg:r.err==='denied'?'Location was refused. In the Claude iPhone app, check Settings, Privacy & Security, Location Services, Claude: While Using the App. (The claude.ai website does not pass location to this page.)':
    r.err==='weak'?`GPS is too rough right now (best ±${Math.round(r.best)} yds). Step out from under trees and try again.`:'No GPS position. Step outside and try again.'})}
  const p=toLocal(c,r.lat,r.lon),fx=F.map[c.id]?.holes?.[h.n],{A0,B0,A1,B1}=anchors(c,h,fx);
  const orig=kind==='tee'?A0:B0,cur=kind==='tee'?A1:B1,off=D(p,orig),mv=D(p,cur);
  if(off>MAXOFF){const L=window.__ccGps?.locate(c,r.lat,r.lon);const other=L&&L.off<60&&L.hole!==S.hole?` GPS puts you nearer hole ${L.hole}.`:'';
    return ui({bad:1,again:1,msg:`You are ${Math.round(off)} yds from where the map has ${kind==='tee'?'this tee':'this green'}, too far to be a map error.${other} Check the hole number, then try again.`})}
  const other=kind==='tee'?A1:B1,keep=kind==='tee'?B1:A1,len0=D(other,keep),len1=D(p,keep);
  pend={kind,lat:+r.lat.toFixed(7),lon:+r.lon.toFixed(7),acc:r.acc,n:r.n,tee:S.tee};
  const yd=kind==='tee'?`Hole plays ${Math.round(len1)} yds tee to green centre (map had ${Math.round(len0)}).`:`${Math.round(len1)} yds from the ${esc(S.tee)} tee to the green centre (map had ${Math.round(len0)}).`;
  ui({ok:kind==='tee'?'Move the tee here':'Move the green here',again:1,
    msg:mv<3?`GPS ±${r.acc} yds from ${r.n} reading${r.n>1?"s":""}. The map is already within ${Math.max(1,Math.round(mv))} yds of you. Save it anyway to pin it down.`:
      `GPS ±${r.acc} yds from ${r.n} reading${r.n>1?"s":""}. Moves ${kind==='tee'?'the tee':'the green'} ${Math.round(mv)} yds ${dir(cur,p)}. ${yd}`+(r.acc>10?' The fix is a bit rough: wait for better GPS if you can.':'')})}
Q('#hfOk').onclick=async()=>{if(!pend)return;const S=C().S,c=S.course,n=S.hole,M=F.map[c.id]||(F.map[c.id]={id:c.id,course:c.name,holes:{}});const H=M.holes[n]||(M.holes[n]={});
  const{kind,...x}=pend;H[kind]={...x,ts:Date.now(),date:new Date().toISOString().slice(0,10)};pend=null;
  if(kind==='tee'){sweep();const t=c.holes[n-1].tees[S.tee];if(t&&!S.typed){S.ball=[...t];S.sel=null;S.aimAt=null;redraw()}}
  await done(c.id,kind==='tee'?`Tee moved. Saved for your next rounds here, and your ball is on the new tee.`:`Green moved. Saved for your next rounds here.`)};
Q('#hfAgain').onclick=()=>{if(job)read(job)};
const close=()=>{job=null;pend=null;sample.stop&&sample.stop();if(dlg.open)dlg.close()};
Q('#hfCancel').onclick=close;dlg.addEventListener('close',()=>{if(dlg.open)return;job=null;sample.stop&&sample.stop()});
window.__ccHoleFix={open,F,sweep,applyCourse,toLocal};

/* phone menu: after "Check GPS" (or "Use GPS") */
const add=()=>{if(Q('#mcMenu [data-hfix]'))return true;const a=Q('#mcMenu [data-gpscheck]')||Q('#mcMenu [data-go=gps]');if(!a)return false;
  a.closest('li').insertAdjacentHTML('afterend','<li><button data-hfix="tee">I\'m on the tee <span>fix map</span></button></li><li><button data-hfix="green">I\'m on the green <span>fix map</span></button></li>');
  for(const b of document.querySelectorAll('#mcMenu [data-hfix]'))b.onclick=()=>{const m=Q('#mcMenu');if(m?.open)m.close();open(b.dataset.hfix)};return true};
if(!add()){const mo=new MutationObserver(()=>{if(add())mo.disconnect()});mo.observe(document.body,{childList:true,subtree:true})}

/* ---------- private storage: merge phone copy with the account, newest per hole and kind wins ---------- */
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  F.db=db;F.uid=uid;const ss=await col().get(),remote={};for(const d of ss.docs){const x=d.data();if(x?.id)remote[x.id]=x}
  const push=[];
  for(const[cid,loc]of Object.entries(F.map)){const r=remote[cid];if(!r){remote[cid]=loc;push.push(cid);continue}let ch=false;
    for(const[n,lh]of Object.entries(loc.holes||{})){const rh=r.holes[n]||(r.holes[n]={});for(const k of['tee','green'])if(lh[k]&&(!rh[k]||lh[k].ts>rh[k].ts)){rh[k]=lh[k];ch=true}}if(ch)push.push(cid)}
  F.map=remote;saveLocal();for(const cid of push)try{await col().doc(cid).set(F.map[cid])}catch(e){}sweep()}catch(e){console.warn('hole fix db unavailable',e)}})();
sweep();
})();
