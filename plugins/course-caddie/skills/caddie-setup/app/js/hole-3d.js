/* The hole in 3D, with your own shots flying over it.
   Built from what the caddie already knows: the course map (fairway, green, sand, water outlines), optimize() for every club, and, for the courses in
   TERRAIN, real ground and tree heights from USGS lidar (data/terrain/<file>.json, made by caddie-import/scripts/terrain.py).
   One or two clubs at a time: flight, where every shot finishes, the 2-in-3 pattern, and the numbers that decide between them.
   It keeps its own hole: stepping through holes here never moves the ball or the hole on Play.
   API: window.__cc3Hole = {open({course, tee, n, clubs:[ids]}), close()}; open() with nothing shows the shot on Play. Load after js/kit.js and js/three-load.js. */
(()=>{
const C=()=>window.__cc||{},S=()=>C().S,Q=s=>document.querySelector(s),K=window.__ccKit;if(!K||!window.__cc3)return;
const esc=K.esc,still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
/* courses with measured heights: course id -> file and origin (a map with another origin has other coordinates) */
const TERRAIN={woodside:'woodside','bethpage-black':'bethpage','bethpage-red':'bethpage','bethpage-blue':'bethpage','bethpage-green':'bethpage','bethpage-yellow':'bethpage','eisenhower-red':'eisenhower','eisenhower-blue':'eisenhower','harbor-links':'harbor-links',heartland:'heartland','oyster-bay':'oyster-bay','timber-point':'timber-point',
  douglaston:'douglaston','montauk-downs':'montauk-downs',centennial:'centennial',concordia:'concordia',ballyowen:'ballyowen','mount-airy':'mount-airy','jack-frost':'jack-frost','split-rock':'split-rock','mansion-ridge':'mansion-ridge','mountain-view':'mountain-view',riverwinds:'riverwinds','torrey-north':'torrey-north','cabot-karoo':'cabot-karoo','cypress-links':'cypress-links','rocky-point':'rocky-point',dunedin:'dunedin','glen-abbey':'glen-abbey'};
const COL=['#ff6a1a','#2f5bff'],GUESS=21;/* GUESS: height in yards given to traced trees nobody measured */

/* ---------- heights ---------- */
const files=new Map();
async function unpack(b64,T){const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),r=new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')));return new T(await r.arrayBuffer())}
async function terrain(id){const f=TERRAIN[id];if(!f)return null;if(files.has(f))return files.get(f);
  const r=await fetch(`data/terrain/${f}.json`);if(!r.ok)throw new Error('heights '+r.status);const j=await r.json(),g=await unpack(j.ground,Uint16Array),t=j.trees?await unpack(j.trees,Uint8Array):null;/* no trees in the file: the survey is older than the course, only its ground still counts */
  for(let y=0;y<j.h;y++)for(let x=1,i=y*j.w+1;x<j.w;x++,i++){g[i]+=g[i-1];if(t)t[i]+=t[i-1]}
  const o={...j,g,t};files.set(f,o);return o}
/* ground height in yards at a map point; 0 everywhere without a survey */
function groundOf(T){if(!T)return()=>0;const k=.01*1.09361;
  return(x,y)=>{const u=Math.max(0,Math.min(T.w-1.001,(x-T.x0)/T.step)),v=Math.max(0,Math.min(T.h-1.001,(y-T.y0)/T.step)),i=u|0,j=v|0,a=u-i,b=v-j,n=j*T.w+i,g=T.g;
    return k*((g[n]*(1-a)+g[n+1]*a)*(1-b)+(g[n+T.w]*(1-a)+g[n+T.w+1]*a)*b)}}
function treeAt(T,x,y){if(!T?.t)return 0;const i=Math.round((x-T.x0)/T.step),j=Math.round((y-T.y0)/T.step);return i<0||j<0||i>=T.w||j>=T.h?0:T.t[j*T.w+i]/2}
const inP=(p,F)=>{const b=F.b;if(p[0]<b[0]||p[0]>b[2]||p[1]<b[1]||p[1]>b[3])return false;let s=false;for(let i=0,P=F.p,j=P.length-1;i<P.length;j=i++){const a=P[i],c=P[j];if((a[1]>p[1])!==(c[1]>p[1])&&p[0]<(c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0])s=!s}return s};
const segD=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)};
const lineD=(p,L)=>{let m=1e9;for(let i=1;i<L.length;i++)m=Math.min(m,segD(p,L[i-1],L[i]));return m};
const rnd=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/* ---------- which hole, which shots ---------- */
/* the caddie's answers for one shot, worked out on Play's own planner and then put back as they were */
function shotFor(course,tee,n,at){const s=S(),cc=C(),keep={course:s.course,tee:s.tee,hole:s.hole,ball:s.ball,pin:s.pin,aimAt:s.aimAt,sel:s.sel,typed:s.typed,lastRes:s.lastRes,cache:s.cache};
  const h=course.holes.find(x=>x.n===n)||course.holes[0],t=h.tees[tee]?tee:Object.keys(h.tees)[0];
  Object.assign(s,{course,tee:t,hole:h.n,ball:[...(at?.ball||h.tees[t])],pin:[...(at?.pin||h.pin)],aimAt:null,sel:null,typed:null,cache:null});
  try{const H=cc.holeData(),R=at?.R||(s.clubs?.length?cc.optimize():[]);return{course,tee:t,n:h.n,h,H,ball:s.ball,pin:s.pin,R,yds:Math.round(cc.teeLen(h,t)),onTee:cc.atTee(s.ball,h)}}finally{Object.assign(s,keep)}}
const live=()=>{const s=S();return!s.typed&&s.lastRes?{ball:s.ball,pin:s.pin,R:s.lastRes}:null};
/* two clubs to start with: the caddie's pick, and driver when it was not picked off a tee, else the next full club */
function firstTwo(m,want){const R=m.R.filter(r=>!r.putt),ok=(want||[]).filter(id=>R.some(r=>r.club.id===id));if(ok.length)return ok.slice(0,2);if(!R.length)return[];
  const a=R[0],b=R.find(r=>r.club.id==='Driver'&&r!==a)||R.find(r=>r!==a&&!r.club.partial);return m.onTee&&b?[a.club.id,b.club.id]:[a.club.id]}

/* ---------- screen ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
#h3{padding:0;border:0;margin:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:var(--panel);color:var(--ink);overflow:hidden}
#h3[open]{display:grid;grid-template:minmax(0,1fr) auto/minmax(0,1fr)}
#h3 .hv{position:relative;overflow:hidden;background:#cfe0e8;min-height:0}
#h3 canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline-offset:-3px}
#h3 .hTop{position:absolute;left:12px;right:12px;top:max(12px,env(safe-area-inset-top));display:flex;gap:8px;align-items:center;justify-content:space-between;pointer-events:none}
#h3 .hTop>*{pointer-events:auto}
#h3 .hHole{display:flex;align-items:center;min-width:0;border-radius:99px;background:var(--over)}
#h3 .hHole h2{margin:0;font-size:16px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#h3 .hHole h2 b{font-weight:600}
#h3 .hR{flex:none;width:44px;height:44px;border:0;border-radius:99px;background:transparent;color:var(--ink);cursor:pointer;display:grid;place-items:center;padding:0}
#h3 .hX{background:var(--over)}
#h3 .hCam{position:absolute;left:12px;right:12px;bottom:12px;display:flex;justify-content:center;pointer-events:none}
#h3 .hCam div{display:flex;padding:3px;border-radius:99px;background:var(--over);pointer-events:auto;max-width:100%}
#h3 .hCam button{min-height:44px;padding:0 14px;border:0;border-radius:99px;background:transparent;color:var(--ink);font:inherit;font-size:15px;font-weight:500;cursor:pointer;white-space:nowrap}
#h3 .hCam button[aria-pressed=true]{background:var(--acc);color:var(--accInk)}
#h3 .hMsg{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:24px;color:#1b2a22;font-size:17px;background:#cfe0e8}
#h3 [hidden]{display:none!important}
#h3 .hL{position:absolute;left:0;top:0;padding:3px 9px;border-radius:8px;background:#16201bdd;color:#fff;font-size:14px;font-weight:500;line-height:1.3;white-space:nowrap;pointer-events:none;will-change:transform}
#h3 .hP{padding:12px 16px max(14px,env(safe-area-inset-bottom));max-height:44dvh;overflow:auto}
#h3 .hCl{display:flex;gap:6px;overflow-x:auto;margin:0 -16px;padding:0 16px 2px;scrollbar-width:none}
#h3 .hCl button{flex:none;display:flex;align-items:center;gap:7px;min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:99px;background:transparent;color:var(--ink);font:inherit;font-size:15px;cursor:pointer}
#h3 .hCl button[aria-pressed=true]{border-color:var(--ink);font-weight:600}
#h3 .dt{flex:none;width:11px;height:11px;border-radius:50%;background:var(--c)}
#h3 table{width:100%;border-collapse:collapse;margin-top:8px;font-size:15px;font-variant-numeric:tabular-nums}
#h3 th{font-weight:400;font-size:14px;color:var(--mute);text-align:right;padding:4px 0}#h3 td{text-align:right;padding:7px 0;border-top:1px solid var(--line)}
#h3 th:first-child,#h3 td:first-child{text-align:left}#h3 td:first-child{font-weight:600}#h3 td .dt{display:inline-block;margin-right:7px}
#h3 .hP p{margin:10px 0 0;font-size:15px;line-height:1.45}#h3 .hP .muted{font-size:14px}
#h3 button:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
@media(min-width:901px){#h3[open]{grid-template:minmax(0,1fr)/minmax(0,1fr) 380px}#h3 .hP{max-height:none;padding:24px 24px 28px;border-left:1px solid var(--line)}#h3 .hCl{flex-wrap:wrap;margin:0;padding:0}#h3 table{margin-top:18px}#h3 .hTop{left:16px;right:16px;top:16px}#h3 .hCam{bottom:16px}}
@media(max-width:380px){#h3 .hCam button{padding:0 10px;font-size:14px}}
.h3Btn{display:none}
@media(max-width:900px){body.mc-play .h3Btn{display:grid;place-items:center;position:absolute;right:10px;bottom:86px;width:44px;height:44px;border:0;border-radius:99px;background:var(--over);color:var(--ink);font:inherit;font-size:15px;font-weight:600;cursor:pointer}
 body.mc-play .viewReset{bottom:138px}body.mc-aimmode .h3Btn{display:none!important}}
</style>`);
const arrow=d=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
document.body.insertAdjacentHTML('beforeend',`<dialog id="h3" aria-labelledby="h3T"><div class="hv"><canvas id="h3C" tabindex="0" role="img" aria-label="The hole in 3D. Drag to turn, pinch or scroll to zoom."></canvas><div id="h3L" aria-hidden="true"></div>
<div class="hMsg" id="h3M" role="status"></div>
<div class="hTop"><div class="hHole"><button class="hR" data-h="prev" aria-label="Previous hole">${arrow('M15 6l-6 6 6 6')}</button><h2 id="h3T"></h2><button class="hR" data-h="next" aria-label="Next hole">${arrow('M9 6l6 6-6 6')}</button></div><button class="hR hX" data-h="close" aria-label="Close the 3D view">${arrow('M6 6l12 12M18 6L6 18')}</button></div>
<div class="hCam" id="h3V"><div role="group" aria-label="Camera"><button data-v="ball">Ball</button><button data-v="land">Landing</button><button data-v="green">Green</button><button data-v="top">Above</button><button data-v="fly">Fly</button></div></div></div>
<div class="hP"><div class="hCl" id="h3K" role="group" aria-label="Clubs to show, up to two"></div><div id="h3I" aria-live="polite"></div></div></dialog>`);
const D=Q('#h3'),cv=Q('#h3C');
let M=null,sel=[],G=null,view='ball',run=0;/* M the shot, sel club ids, G the live scene */

/* ---------- the words under the picture ---------- */
const pct=x=>Math.round(x*100)+'%',low=s=>s.replace(/^[A-Z](?=[a-z])/,c=>c.toLowerCase()),cap=s=>s[0].toUpperCase()+s.slice(1);
const picks=()=>sel.map(id=>M.R.find(r=>r.club.id===id)).filter(Boolean);
const feet=y=>Math.round(y*3);
function why(a,b){const[x,y]=a.e<=b.e?[a,b]:[b,a],d=y.e-x.e,nx=esc(cap(low(x.club.name))),ny=esc(low(y.club.name));
  if(d<.03)return`These two score about the same here.`;
  const t=y.trouble-x.trouble,w=y.pen-x.pen,far=y.leave.mid-x.leave.mid,g=x.green-y.green;
  const r=t>=.05?`${pct(x.trouble)} of its shots finish in trees, sand or water, against ${pct(y.trouble)} with ${ny}`:w>=.03?`it finds water ${pct(x.pen)} of the time, against ${pct(y.pen)}`:g>=.05?`it hits the green ${pct(x.green)} of the time, against ${pct(y.green)}`:far>=8?`it leaves you ${Math.round(far)} yds closer`:'its shots finish in better spots overall';
  const but=far<=-15?`, even though it leaves you ${Math.round(-far)} yds farther back`:t<=-.05?`, even with more of them in trouble (${pct(x.trouble)} against ${pct(y.trouble)})`:'';
  return`${nx} is better by ${d.toFixed(2)} strokes: ${r}${but}.`}
/* finishes under a measured tree, when that tells another story than the traced outlines behind the trouble number */
const under=r=>G?.T&&r.ends?.length?r.ends.filter(p=>treeAt(G.T,...p)>=4).length/r.ends.length:0;
/* the tallest measured tree the middle shot has to fly over, and how high the ball is there */
function overTrees(r){const T=G?.T;if(!T?.t||!r)return'';const B=M.ball,f=r.f,c=r.club.carry,g=G.ground,gb=g(...B),e=g(B[0]+f[0]*c,B[1]+f[1]*c);let worst=null;
  for(let d=40;d<c-10;d+=4){const x=B[0]+f[0]*d,y=B[1]+f[1]*d,t=Math.min(...[-4,0,4].map(q=>treeAt(T,x+f[1]*q,y-f[0]*q)));if(t<7)continue;/* a tree has to stand right across the line: tee positions are only good to about 15 yds */const top=g(x,y)+t,z=gb+(e-gb)*d/c+C().flyH(d,c);if(!worst||z-top<worst.m)worst={m:z-top,d,t}}
  if(!worst)return'';const n=esc(cap(low(r.club.name)));
  return worst.m<0?`${n} meets a tree ${Math.round(worst.d)} yds out on its usual flight. That tree was measured at about ${feet(worst.t)} ft.`:`${n} clears the trees on its line by about ${feet(worst.m)} ft at the closest point, ${Math.round(worst.d)} yds out (tree about ${feet(worst.t)} ft).`}
function words(){const P=picks(),R=M.R.filter(r=>!r.putt);
  Q('#h3T').innerHTML=`<b>Hole ${M.n}</b> Par ${M.h.par}, ${M.yds} yds`;
  Q('#h3K').innerHTML=chips(R).map(r=>{const i=sel.indexOf(r.club.id);return`<button type="button" data-k="${esc(r.club.id)}" aria-pressed="${i>=0}">${i>=0?`<i class="dt" style="--c:${COL[i]}"></i>`:''}${esc(r.club.name)}</button>`}).join('');
  let o='';
  if(P.length){const reach=P.some(r=>r.club.total>=r.D-15);
    o=`<table><thead><tr><th>Club</th><th>${reach?'Green':'Fairway'}</th><th>Trouble</th><th>Leaves</th><th>Strokes</th></tr></thead><tbody>${P.map((r,i)=>`<tr><td><i class="dt" style="--c:${COL[i]}"></i>${esc(r.club.name)}</td><td>${pct(reach?r.green:r.fw)}</td><td>${pct(r.trouble)}</td><td>${r.leave.mid<20?Math.round(r.leave.mid*3)+' ft':Math.round(r.leave.mid)+' yds'}</td><td>${r.e.toFixed(2)}</td></tr>`).join('')}</tbody></table>`;
    if(P.length===2)o+=`<p>${why(...P)}</p>`;
    const tr=P.map(overTrees).filter(Boolean);if(tr.length)o+=`<p>${tr.join(' ')}</p>`;
    const un=P.filter(r=>under(r)>=r.trouble+.1);if(un.length)o+=`<p>Going by the measured trees, ${un.map(r=>`${pct(under(r))} of your ${esc(low(r.club.name))} shots`).join(' and ')} finish under a tree. The trouble number only counts the trees on the course map.</p>`}
  else o=`<p>${M.R[0]?.putt?'Your ball is on the green, so there is no full shot to show.':'Import your TrackMan sessions on the Data page to see your own shots fly here.'}</p>`;
  if(G){const up=G.ground(...M.pin)-G.ground(...M.ball),n=feet(Math.abs(up));
    o+=G.T?`<p>The green is ${n<2?'level with':`${n} ft ${up>0?'above':'below'}`} your ball. The club numbers don't count this yet.</p><p class="muted">Ground${G.T.t?' and tree':''} heights: ${esc(G.T.src)} (${esc(G.T.flown)}).${G.T.t?'':' Tree heights are a guess.'}</p>`
    :`<p class="muted">${M.H.generic?'This hole is not mapped yet, so the shape is a plain one at the scorecard yardage.':G.lost?'The height survey did not load, so the ground is drawn flat.':`Drawn flat: there is no height survey for this course here yet.${M.H.f.trees.length?' Tree heights are a guess.':''}`}</p>`}
  Q('#h3I').innerHTML=o}
function chips(R){const L=R.slice(0,7);for(const id of['Driver',...sel]){const r=R.find(x=>x.club.id===id);if(r&&!L.includes(r))L.push(r)}return L}

/* ---------- the scene ---------- */
/* map yards (x east, y north) -> scene (x east, y up, z south), around the middle of the hole */
function build(T3,m,T){const g=groundOf(T),line=[m.H.h.tees[m.tee]||m.H.line[0],...m.H.line.slice(1)],pts=[...line,m.ball,m.pin],PAD=150;
  const x0=Math.min(...pts.map(p=>p[0]))-PAD,x1=Math.max(...pts.map(p=>p[0]))+PAD,y0=Math.min(...pts.map(p=>p[1]))-PAD,y1=Math.max(...pts.map(p=>p[1]))+PAD,cx=(x0+x1)/2,cy=(y0+y1)/2,base=g(...m.pin);
  const ground=(x,y)=>g(x,y)-base,v=(x,y,up=0)=>new T3.Vector3(x-cx,ground(x,y)+up,cy-y);
  const scene=new T3.Scene(),sky=document.createElement('canvas');sky.width=4;sky.height=256;{const k=sky.getContext('2d'),q=k.createLinearGradient(0,0,0,256);q.addColorStop(0,'#6fa6cf');q.addColorStop(.5,'#cfe0e8');q.addColorStop(1,'#cfe0e8');k.fillStyle=q;k.fillRect(0,0,4,256)}
  const st=new T3.CanvasTexture(sky);st.colorSpace=T3.SRGBColorSpace;scene.background=st;scene.fog=new T3.Fog('#cfe0e8',420,1150);
  scene.add(new T3.HemisphereLight('#eaf4ff','#6d7f4a',1.9));
  const W=x1-x0,Hh=y1-y0,big=Math.max(W,Hh),sun=new T3.DirectionalLight('#fff0d2',2.6);sun.position.set(-big*.45,big*.55,big*.35);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.6;
  {const c=sun.shadow.camera,r=big*.62;c.left=-r;c.right=r;c.top=r;c.bottom=-r;c.near=1;c.far=big*2;c.updateProjectionMatrix()}scene.add(sun);
  /* ground: the map painted once, laid over the heights; its outer edge runs on into the haze */
  const px=2048/big,tw=Math.round(W*px),th=Math.round(Hh*px),paint=document.createElement('canvas');paint.width=tw;paint.height=th;const k=paint.getContext('2d'),R=rnd(m.n*977+7);
  const X=x=>(x-x0)*px,Y=y=>(y1-y)*px,shape=F=>{k.beginPath();F.p.forEach((p,i)=>i?k.lineTo(X(p[0]),Y(p[1])):k.moveTo(X(p[0]),Y(p[1])));k.closePath()};
  const RO='#6f8f47';k.fillStyle=RO;k.fillRect(0,0,tw,th);
  for(let i=0;i<9000;i++){k.fillStyle=R()<.5?'rgba(52,78,30,.13)':'rgba(170,190,100,.12)';const r=2+R()*7;k.fillRect(R()*tw,R()*th,r,r*.7)}
  const f=m.H.f,a=Math.atan2(m.pin[1]-line[line.length-2][1],m.pin[0]-line[line.length-2][0]);
  k.fillStyle='rgba(60,80,36,.55)';for(const F of f.trees){shape(F);k.fill()}
  const mown=(L,c,s,w)=>{for(const F of L){shape(F);k.fillStyle=c;k.fill();k.save();k.clip();k.translate(X((F.b[0]+F.b[2])/2),Y((F.b[1]+F.b[3])/2));k.rotate(-a);k.fillStyle=s;const n=Math.hypot(F.b[2]-F.b[0],F.b[3]-F.b[1])*px;for(let q=-n;q<n;q+=2*w*px)k.fillRect(-n,q,2*n,w*px);k.restore()}};
  mown(f.fairway,'#8db355','rgba(255,255,190,.10)',7);mown(f.tee,'#94bb5e','rgba(255,255,190,.10)',2);
  k.lineJoin='round';k.lineWidth=5*px;k.strokeStyle='#86ab4f';for(const F of f.green){shape(F);k.stroke()}mown(f.green,'#aed67a','rgba(255,255,210,.13)',1.6);
  k.lineWidth=1.6*px;k.strokeStyle='#58753a';for(const F of f.sand){shape(F);k.stroke();k.fillStyle='#ecdcae';k.fill()}
  for(const F of f.water){shape(F);k.lineWidth=3*px;k.strokeStyle='#5f7a44';k.stroke();k.fillStyle='#4d8296';k.fill()}
  k.lineWidth=6;k.strokeStyle=RO;k.strokeRect(0,0,tw,th);
  const tex=new T3.CanvasTexture(paint);tex.colorSpace=T3.SRGBColorSpace;tex.anisotropy=8;
  const nx=Math.min(260,Math.round(W/2.5)),ny=Math.min(260,Math.round(Hh/2.5)),geo=new T3.PlaneGeometry(1,1,nx,ny),pos=geo.attributes.position;
  for(let j=0,i=0;j<=ny;j++)for(let q=0;q<=nx;q++,i++){const x=x0+W*q/nx,y=y1-Hh*j/ny,e=q===0||j===0||q===nx||j===ny,p=v(x,y);if(e){if(q===0)p.x-=1600;if(q===nx)p.x+=1600;if(j===0)p.z-=1600;if(j===ny)p.z+=1600}pos.setXYZ(i,p.x,p.y,p.z)}
  geo.computeVertexNormals();const land=new T3.Mesh(geo,new T3.MeshLambertMaterial({map:tex}));land.receiveShadow=true;scene.add(land);
  /* water sits level at the height of its own surface */
  const wet=new T3.MeshPhongMaterial({color:'#4f8aa1',shininess:60,specular:'#26343a'});
  for(const F of f.water){if(F.b[2]<x0||F.b[0]>x1||F.b[3]<y0||F.b[1]>y1||F.p.length<3)continue;const z=[];for(let x=F.b[0];x<=F.b[2];x+=4)for(let y=F.b[1];y<=F.b[3];y+=4)if(inP([x,y],F))z.push(ground(x,y));if(!z.length)continue;z.sort((p,q)=>p-q);
    const w=new T3.Mesh(new T3.ShapeGeometry(new T3.Shape(F.p.map(p=>new T3.Vector2(p[0]-cx,p[1]-cy)))),wet);w.rotation.x=-Math.PI/2;w.position.y=z[z.length>>1]+.12;w.receiveShadow=true;scene.add(w)}
  /* trees: one for each measured crown, tallest first; without a survey, spaced through the traced woods */
  const near=line.concat([m.pin]),B=m.ball,first=picks()[0]?.f||[(m.pin[0]-B[0])/(Math.hypot(m.pin[0]-B[0],m.pin[1]-B[1])||1),(m.pin[1]-B[1])/(Math.hypot(m.pin[0]-B[0],m.pin[1]-B[1])||1)];let L=[];
  if(T?.t){const cell=[];for(let j=0;j<T.h;j++)for(let i=0;i<T.w;i++){const t=T.t[j*T.w+i]/2,x=T.x0+i*T.step,y=T.y0+j*T.step;if(t>=3.5&&x>x0&&x<x1&&y>y0&&y<y1)cell.push([x,y,t])}
    cell.sort((p,q)=>q[2]-p[2]);const taken=new Set(),key=(i,j)=>i*4096+j;
    for(const[x,y,t]of cell){const i=Math.round((x-T.x0)/T.step),j=Math.round((y-T.y0)/T.step);if(taken.has(key(i,j)))continue;const r=Math.max(1,Math.round(t*.24/T.step));for(let p=-r;p<=r;p++)for(let q=-r;q<=r;q++)if(p*p+q*q<=r*r+.5)taken.add(key(i+p,j+q));L.push([x+(R()-.5)*2,y+(R()-.5)*2,t])}}
  else for(const F of f.trees)for(let x=Math.max(x0,F.b[0]);x<Math.min(x1,F.b[2]);x+=8)for(let y=Math.max(y0,F.b[1]);y<Math.min(y1,F.b[3]);y+=8){const p=[x+R()*6,y+R()*6];if(inP(p,F))L.push([...p,GUESS*(.8+R()*.35)])}
  const open=['fairway','green','sand','water','tee'];
  L=L.filter(([x,y,t])=>{for(const q of open)for(const F of f[q])if(inP([x,y],F)&&(q!=='fairway'||!T?.t))return false;/* leave a gap where the ball and the camera behind it stand: tee positions are only good to about 15 yds */
    const dx=x-B[0],dy=y-B[1],al=dx*first[0]+dy*first[1],off=Math.abs(-dx*first[1]+dy*first[0]);return!(al>-34&&al<14&&off<9)});
  if(L.length>1100){L=L.map(q=>[q,lineD(q,near)]).sort((p,q)=>p[1]-q[1]).slice(0,1100).map(q=>q[0])}
  const ico=(r,sy,dx,dy,dz)=>{const q=new T3.IcosahedronGeometry(1,1),p=q.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),n=1+.12*Math.sin(X*7+Y*5+dx*9)*Math.cos(Z*6+dz*5);p.setXYZ(i,X*r*n+dx,Y*sy*n+dy,Z*r*n+dz);const w=.66+.34*Math.min(1,Math.max(0,(Y*sy+dy-.32)/.5));nor.push(X,Y,Z);shade.push(w,w,w)}return p.array},nor=[],shade=[];
  const parts=[ico(.19,.27,0,.7,0),ico(.15,.19,.1,.5,.07)],all=new Float32Array(parts.reduce((s,p)=>s+p.length,0));{let o=0;for(const p of parts){all.set(p,o);o+=p.length}}
  const cg=new T3.BufferGeometry();cg.setAttribute('position',new T3.BufferAttribute(all,3));cg.setAttribute('normal',new T3.Float32BufferAttribute(nor,3));cg.setAttribute('color',new T3.Float32BufferAttribute(shade,3));
  const tg=new T3.CylinderGeometry(.014,.024,.5,5).translate(0,.25,0),crown=new T3.InstancedMesh(cg,new T3.MeshLambertMaterial({vertexColors:true}),Math.max(1,L.length)),trunk=new T3.InstancedMesh(tg,new T3.MeshLambertMaterial({color:'#6a563f'}),Math.max(1,L.length));
  const mt=new T3.Matrix4(),qt=new T3.Quaternion(),up=new T3.Vector3(0,1,0),cl=new T3.Color();
  L.forEach(([x,y,t],i)=>{const w=t*(.85+R()*.25);qt.setFromAxisAngle(up,R()*6.28);mt.compose(v(x,y,-.2),qt,new T3.Vector3(w,t,w));crown.setMatrixAt(i,mt);trunk.setMatrixAt(i,mt);crown.setColorAt(i,cl.setHSL(.235+R()*.055,.36+R()*.12,.3+R()*.09))});
  crown.count=trunk.count=L.length;crown.castShadow=trunk.castShadow=true;crown.receiveShadow=true;if(L.length){crown.computeBoundingSphere();trunk.computeBoundingSphere();scene.add(crown,trunk)}
  /* flag, tee markers, ball: a little larger than life so they read from the tee */
  const flat=c=>new T3.MeshLambertMaterial({color:c}),pole=new T3.Mesh(new T3.CylinderGeometry(.09,.09,5,6),flat('#f6f3ea'));pole.position.copy(v(...m.pin,2.5));pole.castShadow=true;
  const fs=new T3.Shape([new T3.Vector2(0,0),new T3.Vector2(2.4,-.75),new T3.Vector2(0,-1.5)]),flag=new T3.Mesh(new T3.ShapeGeometry(fs),new T3.MeshBasicMaterial({color:'#e2432f',side:T3.DoubleSide}));flag.position.copy(v(...m.pin,5));
  const ball=new T3.Mesh(new T3.SphereGeometry(.38,16,12),new T3.MeshLambertMaterial({color:'#fff',emissive:'#888'}));ball.position.copy(v(...B,.38));scene.add(pole,flag,ball);
  if(m.onTee)for(const q of[-3,3]){const b=new T3.Mesh(new T3.SphereGeometry(.3,10,8),flat('#24412F'));b.position.copy(v(B[0]-first[1]*q,B[1]+first[0]*q,.3));scene.add(b)}
  const shots=new T3.Group();scene.add(shots);
  const sat=L.map(([x,y,t],i)=>{const m=new T3.Matrix4();crown.getMatrixAt(i,m);const p=v(x,y);return{x:p.x,z:p.z,y0:p.y,t,m,off:false}});
  return{scene,v,ground,T,shots,flag,first,line,big,crown,trunk,sat,sun,trees:L.length}}

/* flights and finishes for the clubs picked */
function drawShots(T3){const g=G.shots;g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});g.clear();G.lab=[{p:G.v(...M.pin,7),t:`Pin ${Math.round(C().dist(M.ball,M.pin))}`}];G.arc=null;
  const B=M.ball,fly=C().flyH,ell=C().ellPts;
  const path=(f,carry,side,end,n)=>{const r=[f[1],-f[0]],cp=[B[0]+f[0]*carry+r[0]*side,B[1]+f[1]*carry+r[1]*side],full=Math.hypot(cp[0]-B[0],cp[1]-B[1]),stop=end?Math.hypot(end[0]-B[0],end[1]-B[1]):1e9,cut=stop<full-3?stop/full:1,h0=G.ground(...B),h1=G.ground(...cp),P=[];
    for(let i=0;i<=n;i++){const u=cut*i/n,x=B[0]+(cp[0]-B[0])*u,y=B[1]+(cp[1]-B[1])*u,q=G.v(x,y);q.y=Math.max(q.y+.3,h0+(h1-h0)*u+fly(u*full,full)+.4);P.push(q)}
    if(cut===1&&end){P.push(G.v(...end,.4))}return P};
  picks().forEach((r,i)=>{const c=r.club,f=r.f,rt=[f[1],-f[0]],col=COL[i],smp=c.sample||c.shots||[],main=path(f,c.carry,0,null,48);if(!i)G.arc=main;
    const tube=new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(main),64,.3,6),new T3.MeshBasicMaterial({color:col,fog:false}));g.add(tube);
    const thin=[];smp.slice(0,60).forEach((s,j)=>{const P=path(f,s.carry,s.side,r.ends?.[j],16);for(let q=1;q<P.length;q++)thin.push(P[q-1],P[q])});
    if(thin.length)g.add(new T3.LineSegments(new T3.BufferGeometry().setFromPoints(thin),new T3.LineBasicMaterial({color:col,transparent:true,opacity:.3,depthWrite:false})));
    if(r.ends?.length){const pg=new T3.BufferGeometry().setFromPoints(r.ends.map(p=>G.v(...p,.7)));
      for(const[s,k,o]of[[11,'#ffffff',1],[8,col,2]]){const q=new T3.Points(pg.clone(),new T3.PointsMaterial({color:k,size:s*G.pr,sizeAttenuation:false,map:G.dot,alphaTest:.5,transparent:true,depthTest:false,fog:false}));q.renderOrder=4+i*2+o;g.add(q)}pg.dispose()}
    const at=(sd,d)=>[B[0]+f[0]*d+rt[0]*sd,B[1]+f[1]*d+rt[1]*sd],E=c.ell&&ell(c.ell,1.515);
    if(E){const cx=E.reduce((s,p)=>s+p[0],0)/E.length,cy=E.reduce((s,p)=>s+p[1],0)/E.length,V=[],I=[],n=E.length,rings=7;V.push(...G.v(...at(cx,cy),.45));
      for(let q=1;q<=rings;q++)for(const p of E){const w=q/rings;V.push(...G.v(...at(cx+(p[0]-cx)*w,cy+(p[1]-cy)*w),.45))}
      for(let a=0;a<n;a++){const b=(a+1)%n;I.push(0,1+a,1+b);for(let q=0;q<rings-1;q++){const o=1+q*n,w=o+n;I.push(o+a,w+a,w+b,o+a,w+b,o+b)}}
      const eg=new T3.BufferGeometry();eg.setAttribute('position',new T3.Float32BufferAttribute(V,3));eg.setIndex(I);const em=new T3.Mesh(eg,new T3.MeshBasicMaterial({color:col,transparent:true,opacity:.26,side:T3.DoubleSide,depthTest:false,fog:false}));em.renderOrder=1+i;g.add(em);
      const ring=new T3.LineLoop(new T3.BufferGeometry().setFromPoints(E.map(p=>G.v(...at(...p),.5))),new T3.LineBasicMaterial({color:col,depthTest:false,transparent:true,fog:false}));ring.renderOrder=3+i;g.add(ring)}
    const land=main[main.length-1].clone();land.y+=3;G.lab.push({p:land,t:`${c.name} ${Math.round(c.total)}`,c:col})});
  const box=Q('#h3L');box.innerHTML=G.lab.map(l=>`<span class="hL"${l.c?` style="background:${l.c}"`:''}>${esc(l.t)}</span>`).join('');G.lab.forEach((l,i)=>l.el=box.children[i]);G.dirty=true}

/* ---------- cameras ---------- */
function cam(name){const m=M,P=picks(),B=m.ball,f=G.first,a=P[0],D0=C().dist(B,m.pin),V=(x,y,h)=>G.v(x,y,h),tall=cv.clientHeight>cv.clientWidth;
  const reach=a?Math.max(...P.map(r=>Math.min(r.club.total,D0+20))):Math.min(D0,200),lp=[B[0]+f[0]*reach,B[1]+f[1]*reach];
  if(name==='land'){const E=P.length?P.map(r=>[B[0]+r.f[0]*Math.min(r.club.total,D0+20),B[1]+r.f[1]*Math.min(r.club.total,D0+20)]):[lp],q=[E.reduce((s,p)=>s+p[0],0)/E.length,E.reduce((s,p)=>s+p[1],0)/E.length],far=Math.max(...E.map(p=>C().dist(p,q))),d=C().dist(B,q)||1,u=[(q[0]-B[0])/d,(q[1]-B[1])/d],b=78+far*(tall?1.9:1.1);
    return[V(q[0]-u[0]*b,q[1]-u[1]*b,b*(tall?.95:.68)),V(q[0],q[1],0)]}
  if(name==='green'){const L=G.line,q=D0<45?B:L[L.length-2],d=Math.hypot(m.pin[0]-q[0],m.pin[1]-q[1])||1,u=[(m.pin[0]-q[0])/d,(m.pin[1]-q[1])/d];return[V(m.pin[0]-u[0]*52,m.pin[1]-u[1]*52,24),V(m.pin[0],m.pin[1],0)]}
  if(name==='top'){const T=G.line[0],d=Math.hypot(m.pin[0]-T[0],m.pin[1]-T[1])||1,u=[(m.pin[0]-T[0])/d,(m.pin[1]-T[1])/d],pts=[...G.line,B,m.pin,...P.map(r=>[B[0]+r.f[0]*r.club.total,B[1]+r.f[1]*r.club.total])],al=pts.map(p=>(p[0]-T[0])*u[0]+(p[1]-T[1])*u[1]),si=pts.map(p=>-(p[0]-T[0])*u[1]+(p[1]-T[1])*u[0]);
    const mn=Math.min(...al),mx=Math.max(...al),sn=Math.min(...si),sx=Math.max(...si),A=(mn+mx)/2,s=(sn+sx)/2,k=Math.tan(25*Math.PI/180),h=Math.max((mx-mn+90)/2/k,(sx-sn+110)/2/k/G.camera.aspect),t=[T[0]+u[0]*A-u[1]*s,T[1]+u[1]*A+u[0]*s];return[V(t[0]-u[0]*h*.12,t[1]-u[1]*h*.12,h),V(t[0],t[1],0)]}
  const near=m.onTee||D0>60,bk=near?22:14,p=V(B[0]-f[0]*bk,B[1]-f[1]*bk),t=V(B[0]+f[0]*Math.min(reach,150)*.8,B[1]+f[1]*Math.min(reach,150)*.8),y=V(...B).y;p.y=y+(near?9:6);t.y=y+(near?2:0);return[p,t]}/* heights from the ball, so an uphill hole doesn't push the ball out of the picture */
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function go(name,jump){if(!G)return;view=name;for(const b of Q('#h3V').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.v===name);
  const fly=name==='fly'&&G.arc,[p,t]=cam(name==='fly'?'land':name),c=G.camera,o=G.controls;G.free=false;
  if(jump||still()){c.position.copy(p);o.target.copy(t);G.tw=null;G.dirty=true;return}
  G.tw=fly?{fly:true,t0:0,ms:4200,arc:new window.THREE.CatmullRomCurve3(G.arc),p,t}:{t0:0,ms:1100,p0:c.position.clone(),q0:o.target.clone(),p,t}}
function tween(now){const w=G.tw,c=G.camera,o=G.controls;if(!w.t0)w.t0=now;const k=Math.min(1,(now-w.t0)/w.ms),T3=window.THREE;
  if(!w.fly){const e=ease(k);c.position.lerpVectors(w.p0,w.p,e);o.target.lerpVectors(w.q0,w.t,e)}
  else if(k<.72){const u=Math.min(1,k/.72),q=w.arc.getPointAt(u),d=w.arc.getTangentAt(u);/* ride just behind and above the ball */
    const bk=new T3.Vector3(d.x,0,d.z).normalize();c.position.copy(q).addScaledVector(bk,-16);c.position.y=q.y+6;o.target.copy(q).addScaledVector(bk,30);o.target.y=q.y-8*u-2;w.p0=c.position.clone();w.q0=o.target.clone()}
  else{const e=ease((k-.72)/.28);c.position.lerpVectors(w.p0,w.p,e);o.target.lerpVectors(w.q0,w.t,e)}
  c.lookAt(o.target);if(k>=1)G.tw=null}

/* trees between the camera and what it looks at step aside, so a green or a landing spot is never hidden; from the ball only those at your elbow do */
function clear(){const c=G.camera.position,o=G.controls.target,far=view==='land'||view==='green'?.9:0,dx=o.x-c.x,dz=o.z-c.z,l2=dx*dx+dz*dz||1,L=Math.sqrt(l2),T3=window.THREE,no=clear.no||(clear.no=new T3.Matrix4().makeScale(0,0,0));let ch=false;
  G.sat.forEach((q,i)=>{const w=q.t*.24+3,ex=q.x-c.x,ez=q.z-c.z,u=(ex*dx+ez*dz)/l2,at=Math.max(0,Math.min(far,u)),d=Math.hypot(ex-dx*at,ez-dz*at),h=c.y+(o.y-c.y)*at,off=d<w&&h-2<q.y0+q.t&&(at>0||Math.hypot(ex,ez)<w);
    if(off!==q.off){q.off=off;G.crown.setMatrixAt(i,off?no:q.m);G.trunk.setMatrixAt(i,off?no:q.m);ch=true}});
  if(ch)G.crown.instanceMatrix.needsUpdate=G.trunk.instanceMatrix.needsUpdate=true}

/* ---------- running it ---------- */
function size(){if(!G)return;const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;G.renderer.setSize(w,h,false);G.camera.aspect=w/h;G.camera.fov=w<h?58:46;G.camera.updateProjectionMatrix();G.dirty=true}
function labels(){const w=cv.clientWidth,h=cv.clientHeight,put=[],q=new window.THREE.Vector3();
  for(const l of G.lab||[]){q.copy(l.p).project(G.camera);const x=(q.x+1)/2*w,b=l.el.offsetWidth/2||40;let y=(1-q.y)/2*h;if(q.z>1||x<-20||x>w+20||y<50||y>h+10){l.el.style.visibility='hidden';continue}
    const X=Math.max(b+6,Math.min(w-b-6,x));for(const o of put)if(Math.abs(o[0]-X)<o[2]+b+4&&Math.abs(o[1]-y)<27)y=o[1]-28;put.push([X,y,b]);l.el.style.visibility='';l.el.style.transform=`translate(${(X-b).toFixed(1)}px,${(y-26).toFixed(1)}px)`}}
function frame(now){if(!G||!D.open)return;G.raf=requestAnimationFrame(frame);let moved=G.dirty;if(G.tw){tween(now);moved=true}else if(G.controls.update())moved=true;if(!moved)return;G.dirty=false;
  const c=G.camera,lo=G.under(c.position);if(c.position.y<lo)c.position.y=lo;clear();
  G.flag.rotation.y=Math.atan2(c.position.x-G.flag.position.x,c.position.z-G.flag.position.z);G.renderer.render(G.scene,c);labels()}
function drop(){if(!G)return;cancelAnimationFrame(G.raf);G.scene.traverse(o=>{o.geometry?.dispose();for(const m of[].concat(o.material||[])){m.map?.dispose();m.dispose()}if(o.isInstancedMesh)o.dispose()});G.scene.background?.dispose?.();G.sun?.shadow?.map?.dispose()}
function shut(){run++;drop();if(G){G.controls.dispose();G.dot.dispose();G.renderer.dispose();G=null}Q('#h3L').innerHTML=''}
const msg=t=>{const m=Q('#h3M');m.hidden=!t;m.textContent=t||'';Q('#h3V').hidden=!!t};
async function show(m,want){const id=++run;M=m;sel=firstTwo(m,want);words();if(!G)msg('Building the hole…');
  let T3,T=null,noT=false;
  try{T3=await window.__cc3.load()}catch(e){if(id===run)msg('The 3D view needs a connection the first time. Close it and try again when you have signal.');return}
  try{const s=S().courses.find(c=>c.id===m.course.id);if(s?.origin)T=await terrain(m.course.id)}catch(e){noT=true;console.warn('heights',e)}
  if(id!==run||!D.open)return;
  await new Promise(r=>setTimeout(r,0));if(id!==run)return;
  try{let base=G;if(!base){const renderer=new T3.WebGLRenderer({canvas:cv,antialias:true}),pr=Math.min(devicePixelRatio||1,1.75);renderer.setPixelRatio(pr);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T3.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
      const d=document.createElement('canvas');d.width=d.height=32;const k=d.getContext('2d');k.fillStyle='#fff';k.beginPath();k.arc(16,16,15,0,7);k.fill();const camera=new T3.PerspectiveCamera(50,1,1,4200);
      base={renderer,pr,camera,dot:new T3.CanvasTexture(d),controls:window.__cc3.orbit(cv,camera,{min:12,max:900,maxPolar:Math.PI*.485})};
      base.controls.addEventListener('start',()=>{if(G){G.tw=null;for(const b of Q('#h3V').querySelectorAll('button'))b.setAttribute('aria-pressed','false')}});
      cv.addEventListener('webglcontextrestored',()=>{if(G){G.renderer.shadowMap.needsUpdate=true;G.dirty=true}})}
    else drop();
    const s=build(T3,m,T);G={...base,...s,tw:null};const v0=s.v(0,0);/* v0 anchors scene coordinates back to the map */
    G.under=p=>s.ground(p.x-v0.x,v0.z-p.z)+2;G.renderer.shadowMap.needsUpdate=true;G.lost=noT;size();drawShots(T3);words();
    msg('');go(view==='fly'?'land':view,true);cancelAnimationFrame(G.raf);G.raf=requestAnimationFrame(frame)}
  catch(e){console.warn('3d hole',e);shut();msg('This device could not draw the 3D view. The map on Play shows the same shots.')}}
function open(o={}){const s=S();if(!s?.course)return;const c=o.course?(s.courses.find(x=>x.id===o.course)||C().findCourse?.(o.course)):s.course;if(!c)return;
  const here=!o.n&&!o.course&&live(),tee=o.tee||(c===s.course?s.tee:Object.keys(c.holes[0].tees)[0]);view='ball';
  if(!D.open)D.showModal();document.documentElement.style.overflow='hidden';show(shotFor(c,tee,o.n||(c===s.course?s.hole:1),here),o.clubs||(here&&s.sel&&!here.R[0]?.putt&&s.sel!==here.R[0]?.club.id?[here.R[0].club.id,s.sel]:null));cv.focus({preventScroll:true})}
function close(){if(D.open)D.close()}
D.addEventListener('close',()=>{shut();if(!['#ws','#rx','#mt','#pm','#tv'].some(i=>Q(i)&&!Q(i).hidden))document.documentElement.style.overflow=''});
function step(d){const L=M.course.holes,i=L.findIndex(h=>h.n===M.n);show(shotFor(M.course,M.tee,L[(i+d+L.length)%L.length].n))}
D.addEventListener('click',e=>{const h=e.target.closest('[data-h]'),v=e.target.closest('[data-v]'),k=e.target.closest('[data-k]');
  if(h){const a=h.dataset.h;a==='close'?close():step(a==='next'?1:-1)}
  else if(v)go(v.dataset.v);
  else if(k){const id=k.dataset.k,i=sel.indexOf(id);if(i>=0){if(sel.length>1)sel.splice(i,1)}else if(sel.length<2)sel.push(id);else sel[1]=id;
    const x=Q('#h3K').scrollLeft;words();Q('#h3K').scrollLeft=x;Q(`#h3K [data-k="${CSS.escape(id)}"]`)?.focus({preventScroll:true});if(G){drawShots(window.THREE);if(view==='land')go('land')}}});
D.addEventListener('keydown',e=>{if(!G||e.target!==cv)return;const o=G.controls,c=G.camera,q=c.position.clone().sub(o.target),k=e.key;let sp=new window.THREE.Spherical().setFromVector3(q);
  if(k==='ArrowLeft')sp.theta-=.12;else if(k==='ArrowRight')sp.theta+=.12;else if(k==='ArrowUp')sp.phi=Math.max(.05,sp.phi-.08);else if(k==='ArrowDown')sp.phi=Math.min(o.maxPolarAngle,sp.phi+.08);else if(k==='+'||k==='=')sp.radius*=.88;else if(k==='-')sp.radius*=1.14;else return;
  e.preventDefault();G.tw=null;c.position.copy(o.target).add(q.setFromSpherical(sp));G.dirty=true});
new ResizeObserver(size).observe(cv);

/* ---------- ways in ---------- */
Q('#planBtn2')?.insertAdjacentHTML('beforebegin','<button class="btn" id="h3Desk" title="This hole in 3D, with your shots flying over it">3D view</button>');Q('#h3Desk')?.addEventListener('click',()=>open());
Q('.mapwrap')?.insertAdjacentHTML('beforeend','<button type="button" class="h3Btn" id="h3Phone" aria-label="See this hole in 3D">3D</button>');Q('#h3Phone')?.addEventListener('click',()=>open());
window.__cc3Hole={open,close,get state(){return G&&{view,trees:G.trees,clubs:[...sel],n:M.n,course:M.course.id,real:!!G.T,calls:G.renderer.info.render.calls,tris:G.renderer.info.render.triangles}}};
})();
