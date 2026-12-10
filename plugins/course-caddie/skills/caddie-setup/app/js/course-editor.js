/* Course editor: trace your own hole maps from a course guide, yardage book photo or satellite screenshot.
   Traced holes are written in the app's course format (features {type:[{h,p}]}, per-hole tees/line/pin/yds, yards,
   tee at [0,0], +y toward the green, +x right) and saved privately with the viewer's courses. */
(()=>{
const CC=window.__cc;if(!CC)return;
const{S}=CC;
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TYPES=[['fairway','Fairway','--fw'],['green','Green','--gr'],['bunker','Bunker','--sand'],['water','Water','--water'],['trees','Trees','--trees'],['tee','Tee box','--tee']];
const TV=Object.fromEntries(TYPES.map(t=>[t[0],t[2]]));
const rd=x=>Math.round(x*10)/10,D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),plen=P=>{let s=0;for(let i=1;i<P.length;i++)s+=D(P[i-1],P[i]);return s};
const clone=o=>JSON.parse(JSON.stringify(o));

{const st=document.createElement('style');st.textContent=`
.ced summary{cursor:pointer;font-weight:600}
.cedbox{position:relative;overflow:auto;max-height:68vh;border:1px solid var(--line);border-radius:14px;margin:10px 0;background:var(--rough);touch-action:pan-x pan-y}
#cedIn{position:relative}#cedIn img{display:block;width:100%;height:100%;user-select:none;-webkit-user-select:none;pointer-events:none}
#cedSvg{position:absolute;inset:0;width:100%;height:100%;cursor:crosshair}
.ced .seg{display:flex;flex-wrap:wrap;gap:6px}.ced .seg .btn{padding:8px 12px}
.cedstep{font-weight:600;margin:14px 0 4px;font-size:15px}
.ced label{display:inline-flex;align-items:center;gap:6px}
.ced .row{margin:6px 0}
.cedsw{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.cedtip{position:sticky;top:0;left:0;z-index:2;padding:6px 10px;font-size:13px;background:var(--over);border-bottom:1px solid var(--line)}`;document.head.appendChild(st)}

/* ---------- UI ---------- */
const anchor=$('#ncSave')?.closest('details');if(!anchor)return;
const box=document.createElement('details');box.className='card ced';box.id='ced';box.style.marginTop='12px';
box.innerHTML=`<summary>Map a hole yourself</summary>
<p class="muted">Load a picture of the hole: a course guide page, a yardage book photo or a satellite screenshot (for a PDF guide, screenshot the page). Tap the tee and the middle of the green, then trace the fairway, green, bunkers, water and trees. The caddie then plays the hole like any mapped course. Your maps are saved privately to your account; one image can cover several holes.</p>
<div class="row"><label>Course <select id="cedC"></select></label><label>Hole <select id="cedH"></select></label><label class="btn" for="cedF" style="display:inline-flex;align-items:center">Load image</label><input id="cedF" type="file" accept="image/*" hidden></div>
<div id="cedMsg" class="muted"></div>
<div class="cedbox" id="cedBox" hidden><div class="cedtip" id="cedTip"></div><div id="cedIn"><img id="cedImg" alt="Hole image being traced"><svg id="cedSvg" role="img" aria-label="Tracing layer: tap to add points"></svg></div></div>
<div id="cedTools" hidden>
 <div class="row"><button class="btn" id="cedZo" aria-label="Zoom out">−</button><button class="btn" id="cedZi" aria-label="Zoom in">+</button><button class="btn" id="cedZf">Fit</button></div>
 <div class="cedstep">1. Tee and green</div>
 <div class="seg" id="cedM1"><button class="btn" data-m="tee0">Tee</button><button class="btn" data-m="green0">Green centre</button><button class="btn" data-m="bend">Dogleg point</button></div>
 <div class="row"><label>The tee you tapped <select id="cedT"></select></label></div>
 <div class="cedstep">2. Scale</div>
 <div class="row"><label><input type="radio" name="cedS" value="card" checked> Tee to green is the scorecard yardage</label></div>
 <div class="row"><label><input type="radio" name="cedS" value="two"> Two points I know the distance between</label></div>
 <div class="row" id="cedTwo" hidden><button class="btn" data-m="scale">Tap the two points</button><label><input type="number" id="cedYd" placeholder="Yards" min="5" max="900" style="width:100px"> yds apart</label></div>
 <div class="muted" id="cedScale"></div>
 <div class="cedstep">3. Trace the shapes</div>
 <p class="muted" style="margin:0 0 6px">Pick a type, tap around its edge, then tap the first point (or Finish) to close it.</p>
 <div class="seg" id="cedM2">${TYPES.map(([k,l,v])=>`<button class="btn" data-m="${k}"><span class="cedsw" style="background:var(${v})"></span>${l}</button>`).join('')}<button class="btn" data-m="erase">Erase a shape</button></div>
 <div class="row"><button class="btn" id="cedDone">Finish shape</button><button class="btn" id="cedUndo">Undo point</button></div>
 <div class="row"><button class="btn pri" id="cedSave">Save hole</button><button class="btn" id="cedNext">Next hole</button><button class="btn" id="cedClear">Clear this hole's map</button></div>
 <div id="cedOut"></div>
</div>`;
anchor.after(box);

const E={cid:null,n:1,img:null,z:1,mode:'tee0',tr:null,drafts:{}};
const blank=()=>({tee:null,green:null,bends:[],teeName:null,smode:'card',s2:[],syd:null,shapes:[],cur:null});

function base(id){return S.courses.find(c=>c.id===id)}
function listCourses(){/* a built-in course you already mapped shows once, as your copy */
  const copied=new Set(S.userCourses.map(c=>c.from).filter(Boolean));return S.courses.filter(c=>!copied.has(c.id))}
function fillCourses(){const L=listCourses();if(!E.cid||!L.some(c=>c.id===E.cid)){const cur=S.course&&(S.userCourses.find(c=>c.from===S.course.id)||S.course);E.cid=(cur&&L.some(c=>c.id===cur.id))?cur.id:L[0]?.id}
  $('#cedC').innerHTML=L.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}${c.mapped?.length?` · ${c.mapped.length} mapped`:''}</option>`).join('');$('#cedC').value=E.cid;fillHoles()}
function fillHoles(){const c=base(E.cid);if(!c)return;E.n=Math.min(E.n,c.holes.length);
  $('#cedH').innerHTML=c.holes.map(h=>`<option value="${h.n}">${h.n} · par ${h.par}${c.trace?.[h.n]?' ✓':''}</option>`).join('');$('#cedH').value=E.n;loadHole()}
function ydsOf(c,h){const y={};for(const[t,p]of Object.entries(h.tees))y[t]=Math.round(h.yds?.[t]||plen([p,...h.line.slice(1)]));return y}

function loadHole(){const c=base(E.cid),h=c.holes[E.n-1],key=c.id+'/'+E.n,y=ydsOf(c,h);
  let tr=E.drafts[key];
  if(!tr&&c.trace?.[E.n]){const t=clone(c.trace[E.n]);tr={...blank(),...t,needImg:t.img};}
  if(!tr)tr=blank();
  if(!tr.teeName||!(tr.teeName in y))tr.teeName=Object.keys(y).reduce((a,b)=>y[b]>y[a]?b:a);
  E.tr=tr;E.drafts[key]=tr;
  $('#cedT').innerHTML=Object.keys(y).map(t=>`<option value="${esc(t)}">${esc(t)} · ${y[t]} yds</option>`).join('');$('#cedT').value=tr.teeName;
  document.querySelector(`input[name=cedS][value=${tr.smode}]`).checked=true;$('#cedTwo').hidden=tr.smode!=='two';$('#cedYd').value=tr.syd||'';
  $('#cedOut').innerHTML='';
  if(tr.needImg){/* coordinates are kept as fractions of the image width until an image is on screen */
    if(E.img?.key===tr.needImg)denorm(tr);else fetchImg(tr.needImg).then(ok=>{if(E.tr===tr&&!ok&&!E.img)msg('This hole was traced on an image that is not on this device. Load the same image to keep editing it.')})}
  setMode(tr.tee?(tr.green?'fairway':'green0'):'tee0')}
function denorm(tr){if(!tr.needImg||!E.img)return;const W=E.img.W,m=p=>p&&[p[0]*W,p[1]*W];
  tr.tee=m(tr.tee);tr.green=m(tr.green);tr.bends=(tr.bends||[]).map(m);tr.s2=(tr.s2||[]).map(m);tr.shapes=(tr.shapes||[]).map(s=>({t:s.t,p:s.p.map(m)}));tr.needImg=null}
function msg(t){$('#cedMsg').textContent=t||''}

/* ---------- images ---------- */
function hash(s){let h=5381;for(let i=0;i<s.length;i+=Math.max(1,s.length>>12))h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)+s.length.toString(36)}
async function readFile(f){const url=URL.createObjectURL(f),im=new Image();
  try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=url})}catch(e){msg('That file could not be opened as an image. Try a PNG or JPEG screenshot.');return}
  const shrink=(mx,q)=>{const s=Math.min(1,mx/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.round(im.naturalWidth*s);cv.height=Math.round(im.naturalHeight*s);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);return{url:cv.toDataURL('image/jpeg',q),W:cv.width,H:cv.height}};
  const work=shrink(1800,0.85),small=shrink(1100,0.72);URL.revokeObjectURL(url);
  /* a hole traced before a reload keeps its points as fractions of the width, so any copy of the same image lines up */
  setImg({...work,key:hash(small.url),small:small.url,stored:false},true)}
function setImg(img,fresh){const tr=E.tr;
  if(E.img&&!fresh)return;E.img=img;
  if(tr?.needImg){if(img.key!==tr.needImg)msg('This is a different image from the one this hole was traced on, so the old tracing has been placed on it as-is. Clear the hole if it does not line up.');denorm(tr)}
  $('#cedImg').src=img.url;$('#cedBox').hidden=false;$('#cedTools').hidden=false;$('#cedSvg').setAttribute('viewBox',`0 0 ${img.W} ${img.H}`);requestAnimationFrame(fit)}
async function fetchImg(key){let d=null;
  try{d=JSON.parse(localStorage.getItem('cc_himg_'+key)||'null')}catch(e){}
  if(!d&&S.db)try{const s=await S.db.collection(`data/users/${S.uid}/lists/holeimg`).doc(key).get();if(s.exists)d=s.data()}catch(e){console.warn('hole image',e)}
  if(!d?.img)return false;const im=new Image();await new Promise(r=>{im.onload=r;im.onerror=r;im.src=d.img});if(!im.naturalWidth)return false;
  E.img=null;setImg({url:d.img,W:im.naturalWidth,H:im.naturalHeight,key,small:d.img,stored:true},true);msg('');return true}
async function storeImg(){const I=E.img;if(!I||I.stored)return'';let ok=false;
  try{localStorage.setItem('cc_himg_'+I.key,JSON.stringify({img:I.small}));ok=true}catch(e){}
  if(S.db)try{await S.db.collection(`data/users/${S.uid}/lists/holeimg`).doc(I.key).set({img:I.small,w:I.W,h:I.H,saved:new Date().toISOString()});ok=true}catch(e){console.warn('hole image save',e);ok=ok||false}
  I.stored=ok;return ok?'':' The image itself was too big to keep, so load it again to edit this hole later (the map is saved).'}

/* ---------- zoom and drawing ---------- */
function setZ(z){const b=$('#cedBox'),cx=(b.scrollLeft+b.clientWidth/2)/E.z,cy=(b.scrollTop+b.clientHeight/2)/E.z;
  E.z=Math.max(0.05,Math.min(z,8));const i=$('#cedIn');i.style.width=E.img.W*E.z+'px';i.style.height=E.img.H*E.z+'px';
  b.scrollLeft=cx*E.z-b.clientWidth/2;b.scrollTop=cy*E.z-b.clientHeight/2;draw()}
function fit(){if(!E.img)return;const b=$('#cedBox'),w=b.clientWidth||320;setZ(w/E.img.W)}
$('#cedZi').onclick=()=>setZ(E.z*1.6);$('#cedZo').onclick=()=>setZ(E.z/1.6);$('#cedZf').onclick=fit;

const TIPS={tee0:'Tap the tee you will play from.',green0:'Tap the middle of the green.',bend:'Tap the turn point of a dogleg (optional). Undo removes the last one.',scale:'Tap two points you know the distance between, e.g. a 150 marker and the green centre.',erase:'Tap inside a shape to remove it.'};
function setMode(m){E.mode=m;if(E.tr?.cur&&E.tr.cur.t!==m)finish();
  for(const b of box.querySelectorAll('[data-m]'))b.setAttribute('aria-pressed',b.dataset.m===m);
  const T=TYPES.find(t=>t[0]===m);$('#cedTip').textContent=T?`Tracing ${T[1].toLowerCase()}: tap around the edge, tap the first point to close.`:TIPS[m]||'';draw()}
box.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b)setMode(b.dataset.m)});

function scaleK(){const t=E.tr,c=base(E.cid);if(!t.tee||!t.green)return null;
  if(t.smode==='two'){if(t.s2.length<2||!(t.syd>0))return null;return t.syd/D(t.s2[0],t.s2[1])}
  const y=ydsOf(c,c.holes[E.n-1])[t.teeName];return y>0?y/plen([t.tee,...t.bends,t.green]):null}
function scaleNote(){const t=E.tr,k=scaleK(),c=base(E.cid),y=ydsOf(c,c.holes[E.n-1])[t.teeName];
  if(!t.tee||!t.green){$('#cedScale').textContent='Tap the tee and the green first.';return}
  if(!k){$('#cedScale').textContent='Tap two points and type the yards between them.';return}
  const L=Math.round(plen([t.tee,...t.bends,t.green])*k),off=t.smode==='two'&&y?Math.round(L-y):0;
  $('#cedScale').textContent=`1 yard = ${(1/k).toFixed(1)} pixels. Tee to green plays ${L} yds on this trace`+(t.smode==='two'&&y?` (scorecard ${y}${Math.abs(off)>Math.max(12,y*0.06)?': check the points, that is '+Math.abs(off)+' yds out':''}).`:'.')}

function draw(){const svg=$('#cedSvg'),t=E.tr;if(!svg||!t||!E.img||t.needImg)return;const u=1/E.z,R=7*u,sw=2*u;let o='';
  const P=p=>p.map(q=>q.join(',')).join(' ');
  for(const s of t.shapes)o+=`<polygon points="${P(s.p)}" style="fill:var(${TV[s.t]});fill-opacity:.55;stroke:var(${TV[s.t]});stroke-width:${sw}"/>`;
  if(t.cur){const c=t.cur;o+=`<polyline points="${P(c.p)}" style="fill:var(${TV[c.t]});fill-opacity:.3;stroke:var(--ink,#000);stroke-width:${sw};stroke-dasharray:${4*u}"/>`;
    c.p.forEach((p,i)=>o+=`<circle cx="${p[0]}" cy="${p[1]}" r="${i?R*0.6:R}" style="fill:var(${TV[c.t]});stroke:#fff;stroke-width:${sw}"/>`)}
  const line=[t.tee,...t.bends,t.green].filter(Boolean);
  if(line.length>1)o+=`<polyline points="${P(line)}" fill="none" stroke="#fff" stroke-width="${3*u}" stroke-dasharray="${8*u} ${6*u}"/><polyline points="${P(line)}" fill="none" stroke="#000" stroke-width="${1.2*u}" stroke-dasharray="${8*u} ${6*u}"/>`;
  for(const b of t.bends)o+=`<circle cx="${b[0]}" cy="${b[1]}" r="${R*0.7}" fill="#fff" stroke="#000" stroke-width="${sw}"/>`;
  if(t.tee)o+=`<circle cx="${t.tee[0]}" cy="${t.tee[1]}" r="${R*1.3}" fill="#1d4ed8" stroke="#fff" stroke-width="${sw}"/><text x="${t.tee[0]}" y="${t.tee[1]+R*0.45}" font-size="${R*1.3}" text-anchor="middle" fill="#fff" font-weight="700">T</text>`;
  if(t.green)o+=`<line x1="${t.green[0]}" y1="${t.green[1]}" x2="${t.green[0]}" y2="${t.green[1]-R*4}" stroke="#000" stroke-width="${sw}"/><path d="M${t.green[0]} ${t.green[1]-R*4}l${R*2.4} ${R*0.7}l${-R*2.4} ${R*0.7}z" fill="#dc2626"/><circle cx="${t.green[0]}" cy="${t.green[1]}" r="${R*0.6}" fill="#dc2626" stroke="#fff" stroke-width="${sw}"/>`;
  if(t.smode==='two'){for(const p of t.s2)o+=`<circle cx="${p[0]}" cy="${p[1]}" r="${R}" fill="#facc15" stroke="#000" stroke-width="${sw}"/>`;if(t.s2.length===2)o+=`<line x1="${t.s2[0][0]}" y1="${t.s2[0][1]}" x2="${t.s2[1][0]}" y2="${t.s2[1][1]}" stroke="#facc15" stroke-width="${2.5*u}"/>`}
  svg.innerHTML=o;scaleNote()}

function inside(p,poly){let ins=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const[xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>p[1])!=(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)ins=!ins}return ins}
function finish(){const t=E.tr;if(t?.cur){if(t.cur.p.length>=3)t.shapes.push(t.cur);t.cur=null}}
$('#cedSvg').addEventListener('click',e=>{const svg=$('#cedSvg'),m=svg.getScreenCTM();if(!m||!E.tr)return;const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const v=pt.matrixTransform(m.inverse()),p=[Math.round(v.x*10)/10,Math.round(v.y*10)/10],t=E.tr,md=E.mode;
  if(md==='tee0'){t.tee=p;setMode(t.green?'fairway':'green0')}
  else if(md==='green0'){t.green=p;setMode('fairway')}
  else if(md==='bend'){if(!t.tee||!t.green){msg('Tap the tee and the green first.');return}
    t.bends.push(p);const f=[t.green[0]-t.tee[0],t.green[1]-t.tee[1]],pr=q=>(q[0]-t.tee[0])*f[0]+(q[1]-t.tee[1])*f[1];t.bends.sort((a,b)=>pr(a)-pr(b))}
  else if(md==='scale'){if(t.s2.length>=2)t.s2=[];t.s2.push(p)}
  else if(md==='erase'){for(let i=t.shapes.length-1;i>=0;i--)if(inside(p,t.shapes[i].p)){t.shapes.splice(i,1);break}}
  else{if(!t.cur||t.cur.t!==md){finish();t.cur={t:md,p:[]}}
    if(t.cur.p.length>=3&&D(p,t.cur.p[0])<12/E.z)finish();else t.cur.p.push(p)}
  draw()});
$('#cedDone').onclick=()=>{finish();draw()};
$('#cedUndo').onclick=()=>{const t=E.tr;if(t.cur?.p.length){t.cur.p.pop();if(!t.cur.p.length)t.cur=null}else if(E.mode==='bend')t.bends.pop();else if(E.mode==='scale')t.s2.pop();else if(t.shapes.length&&t.shapes[t.shapes.length-1].t===E.mode){t.cur=t.shapes.pop();t.cur.p.pop()}draw()};
$('#cedT').onchange=e=>{E.tr.teeName=e.target.value;draw()};
for(const r of box.querySelectorAll('input[name=cedS]'))r.onchange=e=>{E.tr.smode=e.target.value;$('#cedTwo').hidden=E.tr.smode!=='two';if(E.tr.smode==='two')setMode('scale');else draw()};
$('#cedYd').oninput=e=>{E.tr.syd=+e.target.value||null;draw()};
$('#cedC').onchange=e=>{E.cid=e.target.value;E.n=1;fillHoles()};
$('#cedH').onchange=e=>{E.n=+e.target.value;loadHole()};
$('#cedF').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f){msg('');readFile(f)}};
$('#cedNext').onclick=()=>{const c=base(E.cid);E.n=E.n%c.holes.length+1;$('#cedH').value=E.n;loadHole()};

/* ---------- convert to the app's course format ---------- */
function geometry(c,h,t,k){
  const T=t.tee,G=t.green,f0=[G[0]-T[0],-(G[1]-T[1])],L=Math.hypot(...f0),f=[f0[0]/L,f0[1]/L],r=[f[1],-f[0]];
  const cv=p=>{const d=[p[0]-T[0],-(p[1]-T[1])];return[rd((d[0]*r[0]+d[1]*r[1])*k),rd((d[0]*f[0]+d[1]*f[1])*k)]};
  const line=[[0,0],...t.bends.map(cv),cv(G)],pin=line[line.length-1],y=ydsOf(c,h),d1=D(line[0],line[1])||1,dir=[line[1][0]/d1,line[1][1]/d1];
  const tees={};for(const n of Object.keys(h.tees)){const a=(y[t.teeName]||0)-(y[n]||0);tees[n]=[rd(dir[0]*a),rd(dir[1]*a)]}
  return{line,pin,tees,yds:y,feats:t.shapes.map(s=>({t:s.t,p:s.p.map(cv)}))}}
function editable(c){if(c.user)return c;let u=S.userCourses.find(x=>x.from===c.id);if(u)return u;
  u=clone(c);u.id='u-map-'+c.id;u.from=c.id;u.user=true;u.name=c.name+' (my map)';delete u.demo;S.userCourses.push(u);return u}
function rebuild(c){/* every hole needs a green and fairway once the course has features: untraced holes get the generic drawing */
  const F={};for(const[k]of TYPES)F[k]=(c.features?.[k]||[]).filter(it=>it.h);
  for(const h of c.holes){if(TYPES.some(([k])=>F[k].some(it=>it.h===h.n)))continue;const g=CC.synth(h);for(const[k,list]of Object.entries(g))for(const p of list)F[k].push({h:h.n,p,auto:1})}
  c.features=F;c.mapped=Object.keys(c.trace||{}).map(Number).sort((a,b)=>a-b)}
const normTr=(t,W)=>{const m=p=>p&&[+(p[0]/W).toFixed(5),+(p[1]/W).toFixed(5)];return{img:E.img?.key||null,tee:m(t.tee),green:m(t.green),bends:t.bends.map(m),teeName:t.teeName,smode:t.smode,s2:t.s2.map(m),syd:t.syd,shapes:t.shapes.map(s=>({t:s.t,p:s.p.map(m)}))}};

async function persist(c,n,note){CC.LS.set('courses',S.userCourses);await CC.saveDoc('courses',c.id,c);S.cache=null;
  const onIt=S.course&&(S.course.id===c.id||S.course.id===c.from),hole=S.hole;CC.mergeCourses();
  if(onIt){CC.setCourse(c.id);CC.setHole(S.course.id===c.id?hole:n)}
  E.cid=c.id;fillCourses();E.n=n;$('#cedH').value=n;$('#cedOut').innerHTML=`<div class="msg">${note}</div>`}
$('#cedSave').onclick=async()=>{const t=E.tr;finish();draw();
  if(!E.img||t.needImg){msg('Load the image first.');return}
  if(!t.tee||!t.green){msg('Tap the tee and the middle of the green first.');return}
  const k=scaleK();if(!k){msg('Set the scale: tap two points and type the yards between them, or use the scorecard yardage.');return}
  if(!t.shapes.some(s=>s.t==='green'))msg('Tip: trace the green too, or the caddie has no green to aim at on this hole.');else msg('');
  const c=editable(base(E.cid)),n=E.n,h=c.holes[n-1],g=geometry(c,h,t,k);
  Object.assign(h,{tees:g.tees,line:g.line,pin:g.pin,yds:g.yds});
  const F=c.features?clone(c.features):{};for(const[k2]of TYPES)F[k2]=(F[k2]||[]).filter(it=>it.h!==n);
  for(const s of g.feats)F[s.t].push({h:n,p:s.p});c.features=F;
  c.trace={...(c.trace||{}),[n]:normTr(t,E.img.W)};rebuild(c);
  const imgNote=await storeImg();c.trace[n].img=E.img.key;
  const cnt=TYPES.map(([k2,l])=>{const m=g.feats.filter(s=>s.t===k2).length;return m?`${l.toLowerCase()} ${m}`:''}).filter(Boolean).join(', ')||'no shapes traced';
  E.drafts[c.id+'/'+n]=t;
  await persist(c,n,`Hole ${n} saved to “${esc(c.name)}”: ${Math.round(plen(g.line))} yds tee to green on the trace (${esc(cnt)}). It plays on the Play tab now.${imgNote}`)};
$('#cedClear').onclick=async()=>{const b=base(E.cid);if(!b?.user||!b.trace?.[E.n]){E.tr=E.drafts[E.cid+'/'+E.n]=blank();loadHole();return}
  const c=b,n=E.n;delete c.trace[n];for(const[k]of TYPES)c.features[k]=(c.features[k]||[]).filter(it=>it.h!==n);rebuild(c);
  E.drafts[c.id+'/'+n]=blank();await persist(c,n,`Hole ${n} map cleared: it uses the generic hole drawing again.`);loadHole()};

box.addEventListener('toggle',()=>{if(box.open){fillCourses();if(E.img)requestAnimationFrame(fit)}});
})();
