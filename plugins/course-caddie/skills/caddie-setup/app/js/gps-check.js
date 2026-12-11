/* GPS check (Dec 11): a live readout so a golfer can see whether location works in the Claude viewer before the round.
   Phone menu "Check GPS" opens a dialog that watches position (watchPosition) and shows: permission, fix (accuracy, age),
   and where that fix lands: the nearest course that has GPS coordinates (courses with an origin), the hole you are on,
   and the yards to this hole's pin. "Put my ball here" places the ball when the fix is on the current hole.
   Courses traced from plans or guides (no origin) cannot use GPS; the dialog says so. Uses window.__cc {S,dist,setHole,render}. */
(()=>{
const Q=s=>document.querySelector(s),C=()=>window.__cc||{};
const YD=1.09361,toLocal=(c,lat,lon)=>{const[a,b]=c.origin;return[(lon-b)*111320*Math.cos(a*Math.PI/180)*YD,(lat-a)*110574*YD]};
const segD=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)};
/* distance from a local point to a hole: its tee-to-green line, every tee included */
const holeD=(h,p)=>{const L=h.line&&h.line.length>1?h.line:[Object.values(h.tees)[0],h.pin];let d=1e9;for(let i=1;i<L.length;i++)d=Math.min(d,segD(p,L[i-1],L[i]));for(const t of Object.values(h.tees))d=Math.min(d,Math.hypot(p[0]-t[0],p[1]-t[1]));return d};
/* where a fix sits: nearest hole on a course with an origin */
function locate(c,lat,lon){if(!c?.origin||c.demo)return null;const p=toLocal(c,lat,lon);let best=null;for(const h of c.holes){const d=holeD(h,p);if(!best||d<best.d)best={h,d}}return{p,hole:best.h.n,off:best.d}}
window.__ccGps={locate,toLocal};

const css=`.gpsDlg{border:0;border-radius:20px;padding:0;width:min(440px,calc(100vw - 24px));background:var(--card,Canvas);color:var(--ink,CanvasText)}
.gpsDlg::backdrop{background:#0006}.gpsDlg .in{padding:18px 18px 14px}.gpsDlg h3{margin:0 0 4px;font-size:17px;font-weight:600}
.gpsDlg .sub{margin:0 0 12px;color:var(--mute);font-size:14px}.gpsDlg dl{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;margin:0 0 12px;font-size:15px}
.gpsDlg dt{color:var(--mute)}.gpsDlg dd{margin:0;font-variant-numeric:tabular-nums}.gpsDlg .ok{color:var(--acc)}.gpsDlg .bad{color:var(--bad)}
.gpsDlg .row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}.gpsDlg .note{font-size:14px;margin:0 0 12px}`;
document.head.insertAdjacentHTML('beforeend',`<style>${css}</style>`);
document.body.insertAdjacentHTML('beforeend',`<dialog class="gpsDlg" id="gpsDlg" aria-label="GPS check"><div class="in">
<h3>GPS check</h3><p class="sub">Leave this open for a minute: the accuracy should settle under about 10 yds outdoors.</p>
<dl><dt>Permission</dt><dd id="gpsPerm">checking…</dd><dt>Fix</dt><dd id="gpsFix">waiting…</dd><dt>Accuracy</dt><dd id="gpsAcc">–</dd><dt>Readings</dt><dd id="gpsN">0</dd><dt>Where</dt><dd id="gpsWhere">–</dd></dl>
<p class="note" id="gpsNote"></p>
<div class="row"><button class="btn" id="gpsPlace" hidden>Put my ball here</button><button class="btn pri" id="gpsClose">Done</button></div></div></dialog>`);
const dlg=Q('#gpsDlg');let wid=null,n=0,last=null,tick=0;
const set=(id,t,cls)=>{const e=Q(id);e.textContent=t;e.className=cls||''};
const miles=y=>y>1760*0.5?(y/1760).toFixed(y>17600?0:1)+' miles':Math.round(y)+' yds';
function nearestCourse(lat,lon){let best=null;for(const c of C().S?.courses||[]){if(!c.origin||c.demo)continue;const p=toLocal(c,lat,lon);let d=1e9;for(const h of c.holes)d=Math.min(d,holeD(h,p));if(!best||d<best.d)best={c,d}}return best}
function show(){if(!last)return;const{latitude:la,longitude:lo,accuracy:ac}=last.coords,S=C().S,c=S?.course,acc=Math.round(ac*YD);
  set('#gpsFix',`${la.toFixed(5)}, ${lo.toFixed(5)} · ${Math.max(0,Math.round((Date.now()-last.timestamp)/1000))} s ago`);
  set('#gpsAcc',`±${acc} yds`,acc<=12?'ok':acc>40?'bad':'');set('#gpsN',String(n));
  let where='',note='',place=false;
  if(c&&c.origin&&!c.demo){const L=locate(c,la,lo);
    if(L.off<60){where=`${c.name}, hole ${L.hole}${L.hole===S.hole?'':' (you have hole '+S.hole+' open)'}`;
      if(L.hole===S.hole){const C2=C(),d=C2.dist?C2.dist(L.p,S.pin):0;where+=`, ${Math.round(d)} yds to the pin`;place=true}
      note='GPS works here. Use GPS in the menu, or the button below, to put your ball where you stand.'}
    else{where=`${miles(L.off)} from the nearest hole at ${c.name}`;note='Your location comes through. It will place your ball once you are on the course.'}}
  else{const nc=nearestCourse(la,lo);where=nc?`${miles(nc.d)} from ${nc.c.name}, the nearest course with GPS`:'no course with GPS coordinates';
    note=c?`${c.name} has no GPS coordinates yet (its map was traced from a course plan or yardage guide), so GPS can't place your ball on it: tap where your ball is. Your location does come through, so GPS works on the courses mapped from OpenStreetMap.`:''}
  set('#gpsWhere',where);set('#gpsNote',note);Q('#gpsPlace').hidden=!place}
const policyOff=()=>{try{return!!document.featurePolicy&&!document.featurePolicy.allowsFeature('geolocation')}catch(e){return false}};
const DENIED='Location was refused. If your phone never asked, the Claude viewer is not passing location to this page (the claude.ai web viewer does not today), so tap the map to place your ball. If it did ask, check iPhone Settings, Privacy & Security, Location Services, Claude: While Using the App.';
function fail(e){const m={1:policyOff()?'The Claude viewer does not pass your location to this page, so GPS cannot work here. Tap the map to place your ball.':DENIED,2:'No position from the phone yet (indoors or no signal). Step outside and wait a minute.',3:'Timed out waiting for a position. Step outside and try again.'}[e.code]||('Location error: '+e.message);
  set('#gpsFix',e.code===1?'blocked':'no fix','bad');set('#gpsNote',m);if(e.code===1)set('#gpsPerm','denied','bad')}
async function perm(){try{if(navigator.permissions){const s=await navigator.permissions.query({name:'geolocation'});set('#gpsPerm',{granted:'allowed',prompt:'will ask',denied:'denied'}[s.state]||s.state,s.state==='granted'?'ok':s.state==='denied'?'bad':'');return}}catch(e){}set('#gpsPerm','not reported by this viewer')}
function open(){n=0;last=null;set('#gpsFix','waiting…');set('#gpsAcc','–');set('#gpsN','0');set('#gpsWhere','–');set('#gpsNote','');Q('#gpsPlace').hidden=true;
  try{dlg.showModal()}catch(e){dlg.setAttribute('open','')}perm();
  if(policyOff()){set('#gpsPerm','blocked by the viewer','bad');set('#gpsFix','none','bad');set('#gpsNote','The Claude viewer does not pass your location to this page, so GPS cannot work here. Tap the map to place your ball.');return}
  if(!navigator.geolocation){set('#gpsFix','this viewer has no location','bad');set('#gpsNote','Location is not available in this viewer. Tap the map to place your ball.');return}
  wid=navigator.geolocation.watchPosition(p=>{n++;last=p;if(Q('#gpsPerm').textContent!=='allowed')set('#gpsPerm','allowed','ok');show()},fail,{enableHighAccuracy:true,maximumAge:0,timeout:20000});
  tick=setInterval(show,1000)}
function close(){if(wid!=null)navigator.geolocation.clearWatch(wid);wid=null;clearInterval(tick);if(dlg.open)dlg.close()}
Q('#gpsClose').onclick=close;dlg.addEventListener('close',close);
Q('#gpsPlace').onclick=()=>{const S=C().S,c=S?.course;if(!last||!c)return;const L=locate(c,last.coords.latitude,last.coords.longitude);if(!L||L.hole!==S.hole)return;
  S.ball=[...L.p];S.sel=null;S.aimAt=null;S.gps=`GPS fix ±${Math.round(last.coords.accuracy*YD)} yds. `;close();Q('#modeBall')?.click()};
window.__ccGpsCheck=open;
/* phone menu: "Check GPS" right after "Use GPS" */
const add=()=>{const b=Q('#mcMenu [data-go=gps]');if(!b||Q('#mcMenu [data-gpscheck]'))return!!b;b.closest('li').insertAdjacentHTML('afterend','<li><button data-gpscheck>Check GPS</button></li>');
  Q('#mcMenu [data-gpscheck]').onclick=()=>{const m=Q('#mcMenu');if(m?.open)m.close();open()};return true};
if(!add()){const mo=new MutationObserver(()=>{if(add())mo.disconnect()});mo.observe(document.body,{childList:true,subtree:true})}
})();
