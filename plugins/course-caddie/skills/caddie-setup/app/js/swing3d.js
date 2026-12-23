/* 3D swing: your own swing as a 3D golfer, the same swing with one thing changed (the green figure), and that green figure laid
   over your videos, new ones too.
   Opens from Work on this, from a swing note with a video, and from All tools. The body is read by js/swing3d-track.js once per
   video and kept in data/users/<id>/lists/swing3d/<note id> (a track, see js/swing3d-core.js); goal-<club> in the same list is the
   swing and the change new swings with that club are held against {club, note, move, ts}.
   window.__cc33 = {open({note, move}), close(), has(id)}. Load after js/kit.js, js/swing-notes.js and the other swing3d files. */
(()=>{
const K=window.__ccKit,C=window.__cc3Swing,B=window.__cc3Body;if(!K||!C||!B||!window.__cc3)return;
const {esc}=K,$=s=>document.querySelector(s),SW=()=>window.__ccSwing,W={};
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,wide=()=>matchMedia('(min-width:901px)').matches;
document.head.insertAdjacentHTML('beforeend',`<style>
#s3{padding:0;border:0;margin:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:var(--panel);color:var(--ink);overflow:hidden}
#s3[open]{display:grid;grid-template:minmax(0,1.25fr) minmax(0,1fr)/minmax(0,1fr)}
#s3 [hidden]{display:none!important}
#s3 .sv{position:relative;overflow:hidden;background:linear-gradient(#c9dbe6,#e6eee9 62%,#d9e5da);min-height:0;touch-action:none}
#s3 .sv.vid{background:#0b0f0d}
#s3 .sv video{position:absolute;max-width:none;max-height:none}
#s3 .sTop{position:absolute;left:12px;right:12px;top:max(12px,env(safe-area-inset-top));display:flex;gap:8px;align-items:center;justify-content:space-between;pointer-events:none;z-index:2}
#s3 .sTop>*{pointer-events:auto}
#s3 .sT{min-width:0;border-radius:99px;background:var(--over);padding:0 16px;height:44px;display:flex;align-items:center}
#s3 .sT h2{margin:0;font-size:16px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:0;line-height:1.2}#s3 .sT b{font-weight:600}
#s3 .sX{flex:none;width:44px;height:44px;border:0;border-radius:99px;background:var(--over);color:var(--ink);cursor:pointer;display:grid;place-items:center;padding:0}
#s3 .sCam{position:absolute;left:12px;right:12px;bottom:12px;display:flex;justify-content:center;pointer-events:none;z-index:2}
#s3 .sSeg{display:flex;padding:3px;border-radius:99px;background:var(--over);pointer-events:auto;max-width:100%}
#s3 .sSeg button{min-height:44px;padding:0 14px;border:0;border-radius:99px;background:transparent;color:var(--ink);font:inherit;font-size:15px;font-weight:500;cursor:pointer;white-space:nowrap}
#s3 .sSeg button[aria-pressed=true]{background:var(--acc);color:var(--accInk)}
#s3 .sP .sSeg{background:var(--soft)}#s3 .sP .sSeg button{padding:0 13px}
#s3 .sKey{position:absolute;left:12px;top:calc(max(12px,env(safe-area-inset-top)) + 52px);display:grid;gap:4px;z-index:1;font-size:14px;color:#16201b;pointer-events:none}
#s3 .sKey span{display:flex;align-items:center;gap:7px;background:#ffffffc9;border-radius:8px;padding:3px 9px;width:max-content}#s3 .sKey i{width:12px;height:12px;border-radius:4px;background:#2f4672}#s3 .sKey i.g{background:#2fbf74}
#s3 .sMsg{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:14px;text-align:center;padding:70px 24px 24px;color:#16201b;font-size:17px;line-height:1.4;z-index:1}#s3 .vid .sMsg{color:#fff}
#s3 .sMsg p{margin:0;max-width:34ch;text-wrap:balance}
#s3 .sP{overflow:auto;padding:14px 16px max(18px,env(safe-area-inset-bottom));min-height:0}
#s3 .sRow{display:flex;gap:10px;align-items:center}
#s3 .sPlay{flex:none;width:48px;height:48px;border:0;border-radius:99px;background:var(--acc);color:var(--accInk);display:grid;place-items:center;cursor:pointer;padding:0}
#s3 .sBar{flex:1;min-width:0;position:relative}#s3 .sBar input{width:100%;min-height:32px;margin:0;display:block}
#s3 .sPh{position:relative;height:30px;font-size:13px}#s3 .sPh button{position:absolute;top:0;transform:translateX(-50%);border:0;background:none;color:var(--mute);font:inherit;padding:5px 4px 8px;cursor:pointer;white-space:nowrap}#s3 .sPh button[aria-pressed=true]{color:var(--ink);font-weight:600}
#s3 .sPh button:first-child{transform:none;left:0!important}#s3 .sPh button:last-child{transform:none;left:auto!important;right:0}
#s3 .sSpd{flex:none;min-width:52px}
#s3 h3{margin:14px 0 0;font-size:22px;font-weight:600;line-height:1.2;letter-spacing:-.01em}
#s3 .sN{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 18px;margin:8px 0 0}#s3 .sN>div{display:grid}#s3 .sN b{font-size:30px;font-weight:500;letter-spacing:-.02em;line-height:1.1;font-variant-numeric:tabular-nums}#s3 .sN .g b{color:var(--acc)}#s3 .sN span{font-size:14px;color:var(--mute)}
#s3 p{margin:8px 0 0;line-height:1.45}
#s3 .sMv{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}#s3 .sMv button{min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);font:inherit;font-size:15px;cursor:pointer;text-align:left}#s3 .sMv button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
#s3 h4{margin:18px 0 0;font-size:15px;font-weight:600}
#s3 .sF{display:grid;gap:4px;margin-top:14px;font-size:14px;color:var(--mute)}#s3 .sF select{width:100%}
.sF .sFr{display:flex;justify-content:space-between;font-size:16px}
#s3 .sBtns{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
#s3 .sFine{font-size:14px;color:var(--mute);margin-top:16px}
#s3 button:focus-visible,#s3 select:focus-visible,#s3 input:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
@media(min-width:901px){#s3[open]{grid-template:minmax(0,1fr)/minmax(0,1fr) 400px}#s3 .sP{border-left:1px solid var(--line);padding:22px}}
@media(max-width:380px){#s3 .sSeg button{padding:0 11px;font-size:14px}}
</style>`);
const ICON={x:'<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15"/></svg>',play:'<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M5 2.5v15l13-7.5z"/></svg>',pause:'<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>'};

/* ---------- saved tracks and goals ---------- */
const mem=new Map(),col=a=>a.db.collection(`data/users/${a.uid}/lists/swing3d`);
async function get(id){if(mem.has(id))return mem.get(id);const a=await K.account();if(!a)return null;const s=await col(a).doc(id).get(),d=s.exists?s.data():null;mem.set(id,d);return d}
async function put(id,d){mem.set(id,d);const a=await K.account();if(a)try{await col(a).doc(id).set(JSON.parse(JSON.stringify(d)))}catch(e){console.warn('swing3d save',e)}}
const goalId=c=>'goal-'+String(c||'club').replace(/\W/g,'');
const notes=()=>SW()?.notes||[],vidOf=n=>{const V=(n?.media||[]).filter(m=>m&&m.type==='video');return V.find(m=>m.id===n.clip)||V[0]},withVid=()=>notes().filter(vidOf).sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.ts||0)-(a.ts||0));
const club=c=>SW()?.club(c)||c||'Swing',day=d=>{try{return new Date(d+'T12:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})}catch(e){return d||''}},nameOf=n=>`${club(n.club)}, ${day(n.date)}`;
const src=m=>'/_blob/'+m.id;

/* ---------- the window ---------- */
document.body.insertAdjacentHTML('beforeend',`<dialog id="s3" aria-labelledby="s3T"><div class="sv"><div class="sTop"><div class="sT"><h2 id="s3T"></h2></div><button type="button" class="sX" data-s="close" aria-label="Close">${ICON.x}</button></div><div class="sKey" hidden></div><div class="sMsg" role="status" hidden></div><div class="sCam" hidden></div></div><div class="sP"></div></dialog>`);
const el=$('#s3'),sv=el.querySelector('.sv'),msg=el.querySelector('.sMsg'),key=el.querySelector('.sKey'),camBox=el.querySelector('.sCam'),panel=el.querySelector('.sP');
let N=null;/* what is open */
const FIG=['before','both','after'],FT={before:'Before',both:'Both',after:'After'};
function say(html){msg.innerHTML=html||'';msg.hidden=!html}
function halt(){N?.stage?.dispose();if(N?.video){N.video.pause();N.video.removeAttribute('src');N.video.load();N.video.remove()}if(N){N.stage=N.video=null;N.rig=null}sv.classList.remove('vid')}
function close(){N?.ctl?.abort();halt();N=null;if(el.open)el.close()}
el.addEventListener('close',()=>{if(N){N.ctl?.abort();halt();N=null}});

async function open(o={}){const L=withVid(),n=o.note&&typeof o.note==='object'?o.note:notes().find(x=>x.id===o.note)||(o.kind?null:L[0]);N?.ctl?.abort();halt();
  const my=N={note:n,move:o.move||null,fig:'both',cam:'fo',mode:'3d',spd:.5,t:0,on:!still(),ghost:true,ctl:new AbortController(),kind:o.kind||'swing'};if(!el.open)el.showModal();
  $('#s3T').innerHTML=n?`<b>${esc(club(n.club))}</b> ${esc(day(n.date))}`:`<b>${esc(o.title||'3D swing')}</b>`;key.hidden=camBox.hidden=true;panel.innerHTML='';
  if(o.fill)return o.fill(my);
  if(!n){say('<p>Add a swing video first. Then you can see it here as a 3D golfer, with the change you are working on.</p><button class="btn pri" type="button" data-s="add">Add a swing</button>');return}
  say('<p>Opening your swing…</p>');let tr=null;try{tr=await get(n.id)}catch(e){console.warn('swing3d get',e)}if(N!==my)return;
  if(tr&&tr.views&&(!tr.clip||tr.clip===vidOf(n)?.id))return ready(my,tr);
  say(`<p>First your swing is read from the video, frame by frame, on this device. It takes a minute or two. The first time also downloads about 26 MB.</p><button class="btn pri" type="button" data-s="read">Read my swing</button>`);if(o.auto)readIt()}
async function readIt(){const my=N,n=my.note,m=vidOf(n);say('<p id="s3Say">Starting…</p><button class="btn" type="button" data-s="stop">Stop</button>');const step=t=>{const p=$('#s3Say');if(p&&N===my)p.textContent=t};
  /* a critique already found the golfer and the moment of impact */
  const F=n.findings||[],bx={};for(const f of F)if(Array.isArray(f.box)){const v=f.view||(f.box[0]<.5?'a':'b');bx[v]=bx[v]||f.box}const both=!['fo','dtl'].includes(n.view),imp=F.concat(n.strengths||[]).find(f=>f.pos==='impact'&&typeof f.t==='number');
  try{const tr=await window.__cc3Track.read({srcs:[src(m)],view:both?'both':n.view,club:n.club,boxes:bx.fo&&(bx.dtl||!both)?{fo:bx.fo,...(bx.dtl?{dtl:bx.dtl}:{})}:null,impact:imp?.t,say:step,signal:my.ctl.signal});tr.club=n.club;tr.clip=m.id;tr.ts=Date.now();
    await put(n.id,tr);window.dispatchEvent(new Event('cc:swing3d'));if(N===my)ready(my,tr)}
  catch(e){if(N!==my||e?.code==='cancelled')return;console.warn('swing3d read',e);say(`<p>${esc(window.__cc3Track.errText(e))}</p><button class="btn pri" type="button" data-s="read">Try again</button>`)}}

/* which changes this swing's own notes ask for, most wanted first */
const wanted=n=>[...(n.thoughts||[]),...(n.findings||[])].map(x=>[C.moveOf(x),x]).filter((x,i,A)=>x[0]&&A.findIndex(y=>y[0]===x[0])===i);
async function ready(my,tr){let S=null;try{S=C.build(tr,{club:my.note.club})}catch(e){console.warn('swing3d build',e)}if(!S){say('<p>This video could not be turned into a 3D swing. Try a clip with your whole body in the picture.</p><button class="btn pri" type="button" data-s="read">Read it again</button>');return}
  my.track=tr;my.S=S;my.want=wanted(my.note).filter(x=>C.ok(S,x[0]));my.rank=S.putt?[]:C.rank(S);my.cam=S.view;
  const g=await get(goalId(my.note.club)).catch(()=>null);if(N!==my)return;if(g&&g.note&&g.note!==my.note.id&&C.MOVES[g.move]){const gn=notes().find(x=>x.id===g.note),gt=gn&&await get(g.note).catch(()=>null);if(N!==my)return;if(gt?.views){my.goal={...g,n:gn,S:C.build(gt,{club:gn.club})};if(!my.goal.S)my.goal=null}}my.saved=g||null;
  my.from=my.goal?'goal':'self';if(!my.move)my.move=my.goal?my.goal.move:my.want[0]?.[0]||my.rank[0]?.id||(S.putt?'head':'tall');if(!C.ok(S,my.move))my.move=my.rank[0]?.id||'arms';
  my.t=S.times.address;setGoal();await show3d();draw()}
/* the green figure: this swing, or the swing saved as the goal, with the one change made; its clock follows this swing's */
function setGoal(){const G=N.from==='goal'&&N.goal?N.goal.S:N.S;N.A=C.change(G,N.move);N.G=G;N.m=C.measure(N.S,N.move);N.a=C.measure(G,N.move,N.A)}
const goalPose=t=>C.pose(N.A,N.G===N.S?t:C.sync(N.S.times,N.G.times,t));

/* ---------- 3D ---------- */
const CAMS={fo:[.05,1.35,4.7],dtl:[-4.7,1.45,.3],top:[-1.7,4.3,2.6]};
function guide(T,S,id,scene){const G=new T.Group(),a=S.addr,mat=new T.LineBasicMaterial({color:0xd9480f}),line=P=>G.add(new T.Line(new T.BufferGeometry().setFromPoints(P.map(p=>new T.Vector3(...p))),mat)),bar=(p,q)=>{const m=new T.Mesh(new T.CylinderGeometry(.006,.006,1,8),new T.MeshBasicMaterial({color:0xd9480f}));B.aim(T,m,p,q);G.add(m)};mat.dispose();
  if(id==='head'){for(const v of[0,1]){const r=new T.Mesh(new T.TorusGeometry(.165,.006,8,48),new T.MeshBasicMaterial({color:0xd9480f}));r.position.set(...a.head);if(v)r.rotation.y=Math.PI/2;G.add(r)}}
  else if(id==='tall'||id==='posture'){const y=a.head[1]+.115;bar([a.head[0]-.5,y,a.head[2]],[a.head[0]+.5,y,a.head[2]]);bar([a.head[0],y,a.head[2]-.4],[a.head[0],y,a.head[2]+.4])}
  else if(id==='hips'){const z=a.pc[2]-.16;bar([a.pc[0],.03,z],[a.pc[0],1.25,z])}
  else if(id==='sway'||id==='shift'){const x=a.pc[0]-.18;bar([x,.03,a.pc[2]],[x,1.25,a.pc[2]])}
  scene.add(G);return G}
async function show3d(){const my=N;halt();my.mode='3d';say('<p>Building your swing…</p>');let st;try{st=await B.stage(sv)}catch(e){console.warn('swing3d stage',e);if(N===my)say('<p>The 3D view did not start. It needs a signal the first time; try again.</p><button class="btn pri" type="button" data-s="again">Try again</button>');return}
  if(N!==my||my.mode!=='3d'){st.dispose();return}const T=st.T;my.stage=st;const cam=st.cam=new T.PerspectiveCamera(30,1,.1,40),S=my.S;
  const g=new T.Mesh(new T.CircleGeometry(3.2,64),new T.MeshStandardMaterial({color:0x7fae78,roughness:1}));g.rotation.x=-Math.PI/2;g.receiveShadow=true;st.scene.add(g);
  const tl=new T.Mesh(new T.PlaneGeometry(3.4,.012),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7}));tl.rotation.x=-Math.PI/2;tl.position.set(S.ball[0]+1.75,.004,S.ball[2]);st.scene.add(tl);
  const ball=new T.Mesh(new T.SphereGeometry(.0214,20,14),new T.MeshStandardMaterial({color:0xffffff,roughness:.4}));ball.castShadow=true;ball.position.set(...S.ball);st.scene.add(ball);
  my.rig={you:B.make(T,'you',{club:my.note?.club||'Putter'}),goal:B.make(T,'goal',{club:my.note?.club||'Putter'}),ball};st.scene.add(my.rig.you.group,my.rig.goal.group);my.extra?.(T,st.scene);
  const at=my.look||[S.addr.pc[0]+.02,.93,S.addr.pc[2]+.18];st.canvas.setAttribute('role','img');st.canvas.setAttribute('aria-label','3D golfer. Drag to turn, pinch to zoom.');
  const orb=my.orb=window.__cc3.orbit(st.canvas,cam,{target:{x:at[0],y:at[1],z:at[2]},min:1.2,max:8,pan:false,onChange:()=>{st.need();if(my.byHand&&my.cam){my.cam=null;cams()}}});orb.addEventListener('start',()=>{my.byHand=true;my.fly=null});orb.addEventListener('end',()=>{my.byHand=false});
  st.onSize=(w,h)=>{cam.aspect=w/h;const need=1.03/Math.min(1,w/h/.82);my.zoom=need;cam.updateProjectionMatrix();if(my.cam)place(true)};
  my.at=at;st.onFrame=dt=>tick(dt);sv.style.touchAction='none';my.gd=null;marks();st.start();place(true);say('');cams();legend();paint();if(my.on)panelPlay()}
function place(now){const my=N,st=my.stage;if(!st||my.mode!=='3d')return;const p=(my.cams||CAMS)[my.cam||'fo'],T=st.T,at=new T.Vector3(...(p.length>3?p.slice(3):my.at)),to=new T.Vector3(p[0],p[1],p[2]).sub(at).multiplyScalar(my.zoom||1).add(at);if(now||still()){my.fly=null;my.orb.target.copy(at);st.cam.position.copy(to);my.orb.update()}else{const o=my.orb.target.clone();my.fly={a:st.cam.position.clone().sub(o),b:to.sub(at),o,at,k:0}};st.need()}
function marks(){const st=N.stage;if(!st||N.mode!=='3d')return;if(N.gd){N.gd.traverse(x=>{x.geometry?.dispose();x.material?.dispose()});N.gd.removeFromParent()}N.gd=guide(st.T,N.S,N.move,st.scene);st.need()}
/* glides the camera to the view that was picked */
function fly(dt){const my=N;let go=false;if(my?.fly){const f=my.fly;f.k=Math.min(1,f.k+dt*2.6);const e=f.k*f.k*(3-2*f.k),r=f.a.length()+(f.b.length()-f.a.length())*e,v=f.a.clone().normalize().lerp(f.b.clone().normalize(),e).normalize().multiplyScalar(r);my.orb.target.copy(f.o).lerp(f.at,e);my.stage.cam.position.copy(my.orb.target).add(v);my.byHand=false;if(f.k>=1)my.fly=null;go=true}if(my?.mode==='3d')my.orb?.update();return go}
/* moves the clock; true when the picture has to be drawn again */
function tick(dt){const my=N;if(!my)return false;let go=fly(dt);
  if(my.mode==='video')return vtick(dt)||go;
  if(my.on){const P=my.S.times,a=P.address,b=P.finish;if(my.hold>0){my.hold-=dt;return go}my.t+=dt*my.spd*my.S.slow;if(my.t>=b){my.t=b;paint();my.hold=.9;my.t=a;my.wrap=true;return true}if(my.wrap){my.wrap=false;my.hold=.45;my.t=a}paint();return true}return go}
function paint(){const my=N;if(!my?.S)return;if(my.mode==='3d'&&my.rig){const p=C.pose(my.S,my.t),q=goalPose(my.t),f=my.fig;my.rig.you.group.visible=f!=='after';my.rig.goal.group.visible=f!=='before';my.rig.you.set(p);my.rig.goal.set(q);my.onPose?.(p,q);
    const gone=my.t>my.S.times.impact+.004*my.S.slow;if(gone){const k=(my.t-my.S.times.impact)/my.S.slow,v=my.S.putt?1.1:26;my.rig.ball.position.set(my.S.ball[0]+k*v,my.S.ball[1]+(my.S.putt?0:k*v*.32),my.S.ball[2])}else my.rig.ball.position.set(...my.S.ball);my.rig.ball.visible=!gone||my.rig.ball.position.x<5;my.stage.need()}
  bar()}

/* ---------- on the video ---------- */
async function showVideo(){const my=N,m=vidOf(my.note);halt();my.mode='video';my.on=false;sv.classList.add('vid');say('<p>Opening your video…</p>');const k=my.vv&&my.track.views[my.vv]?my.vv:my.vv=my.track.views[my.cam]?my.cam:my.S.view,V=my.track.views[k],ln=C.lens(my.track,k);my.lens=ln;
  const v=my.video=document.createElement('video');v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.setAttribute('aria-label','Your swing video');v.style.opacity=0;sv.prepend(v);v.addEventListener('error',()=>{if(N===my&&my.video===v&&v.getAttribute('src'))say('<p>This video did not load. It needs a signal.</p><button class="btn pri" type="button" data-s="video">Try again</button>')});
  /* the part of the frame around the golfer and the club, in the upright (right-handed) frame */
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const j=[1,13,17,21,25,29,33,45,49,61,65,77,81];for(const r of V.f)for(const i of j){const x=r[i]/10,y=r[i+1]/10;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}const h=y1-y0,mx=h*.3;my.crop=[x0-mx,y0-h*.24,x1+mx,y1+h*.1];
  v.src=src(m);let st;try{st=await B.stage(sv,{bg:false})}catch(e){say('<p>The 3D view did not start. Try again.</p><button class="btn pri" type="button" data-s="video">Try again</button>');return}if(N!==my||my.video!==v){st.dispose();return}
  const T=st.T;my.stage=st;st.canvas.style.pointerEvents='none';st.canvas.style.touchAction='auto';sv.style.touchAction='auto';if(ln.flip)st.canvas.style.transform='scaleX(-1)';st.cam=new T.OrthographicCamera(-1,1,1,-1,.01,30);st.cam.position.set(...(k==='fo'?[0,0,8]:[-8,0,0]));st.cam.lookAt(0,0,0);
  my.rig={goal:B.make(T,'goal',{club:my.note.club,color:0x3dfa92,opacity:.5})};st.scene.add(my.rig.goal.group);
  st.onSize=(w,hh)=>{const c=my.crop,cw=c[2]-c[0],ch=c[3]-c[1],s=Math.min(w/cw,hh/ch);my.fit={s,w,h:hh,x:(c[0]+c[2])/2,y:(c[1]+c[3])/2};const f=my.fit,X=ln.flip?ln.w-f.x:f.x;v.style.width=ln.w*s+'px';v.style.height=ln.h*s+'px';v.style.left=w/2-X*s+'px';v.style.top=hh/2-f.y*s+'px';lay()};
  st.onFrame=tick;st.start();if(v.readyState<2)await new Promise(r=>{const d=()=>r();v.addEventListener('loadeddata',d,{once:true});v.addEventListener('error',d,{once:true});v.load();v.play().then(()=>v.pause()).catch(()=>{});setTimeout(d,15000)});if(N!==my||my.video!==v)return;if(!v.videoWidth)return;
  v.pause();v.playbackRate=Math.max(.1,my.spd);my.t=Math.max(my.S.times.address,Math.min(my.S.times.finish,my.t));v.currentTime=my.t;v.style.opacity=1;say('');legend();cams();draw();lay()}
/* put the 3D world where this frame shows the golfer */
function lay(){const my=N;if(!my||my.mode!=='video'||!my.rig||!my.fit)return;const st=my.stage,f=my.fit,ln=my.lens,[ox,oy]=ln.at(my.t),c=st.cam,L=f.x-f.w/2/f.s,R=f.x+f.w/2/f.s,U=f.y-f.h/2/f.s,D=f.y+f.h/2/f.s;c.left=(L-ox)/ln.s;c.right=(R-ox)/ln.s;c.top=(oy-U)/ln.s;c.bottom=(oy-D)/ln.s;c.updateProjectionMatrix();
  my.rig.goal.group.visible=my.ghost;my.rig.goal.set(goalPose(my.t));st.need()}
function vtick(dt){const my=N,v=my.video;if(!v||!my.rig)return false;if(my.on&&!v.paused){if(v.currentTime>=my.S.times.finish-.01||v.ended){v.pause();my.hold=.8}}else if(my.on&&my.hold>0){my.hold-=dt;if(my.hold<=0){v.currentTime=my.S.times.address;v.play().catch(()=>{my.on=false;bar()})}}
  if(Math.abs(v.currentTime-my.t)>.0005&&!v.seeking){my.t=v.currentTime;lay();bar();return true}return false}

/* ---------- controls ---------- */
const seg=(k,L,cur,lab)=>`<div class="sSeg" role="group" aria-label="${lab}">${L.map(([v,t])=>`<button type="button" data-${k}="${v}" aria-pressed="${String(v===cur)}">${t}</button>`).join('')}</div>`;
function cams(){camBox.hidden=false;const V=N.track?.views||{};camBox.innerHTML=N.mode==='video'?(V.fo&&V.dtl?seg('vv',[['fo','Face on'],['dtl','Down the line']],N.vv,'Camera'):''):seg('cam',N.camList||[['fo','Face on'],['dtl','Down the line'],['top','From above']],N.cam,'Camera')}
function legend(){key.hidden=false;const g=N.from==='goal'&&N.goal,b=N.keyT||[N.mode==='video'?null:'Your swing',g?`Your goal, from ${esc(day(N.goal.n.date))}`:'With the change'];key.innerHTML=(b[0]&&N.fig!=='after'?`<span><i></i>${b[0]}</span>`:'')+(N.fig!=='before'||N.mode==='video'?`<span><i class="g"></i>${b[1]}</span>`:'')}
const PH=[['address','Start'],['top','Top'],['impact','Impact'],['finish','Finish']];
function bar(){const my=N,r=panel.querySelector('#s3R');if(!r||!my.S)return;const P=my.S.times,k=(my.t-P.address)/(P.finish-P.address);if(document.activeElement!==r||my.on)r.value=Math.round(Math.max(0,Math.min(1,k))*1000);const ph=C.phase(P,my.t);if(my.ph!==ph){my.ph=ph;r.setAttribute('aria-valuetext',ph)}
  panel.querySelectorAll('.sPh button').forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(P[b.dataset.ph]-my.t)<.03*my.S.slow)));const p=panel.querySelector('.sPlay'),w=my.on?'Pause':'Play';if(p&&p.getAttribute('aria-label')!==w){p.setAttribute('aria-label',w);p.innerHTML=my.on?ICON.pause:ICON.play}}
const panelPlay=()=>bar();
const num=(v,u)=>v==null?'–':u==='in'?`${v}″`:`${v}°`;
function player(){const P=N.S.times,x=t=>100*(P[t]-P.address)/(P.finish-P.address);return`<div class="sRow"><button type="button" class="sPlay" data-s="play" aria-label="Play">${ICON.play}</button><div class="sBar"><input type="range" id="s3R" min="0" max="1000" value="0" aria-label="Moment in the swing"><div class="sPh">${PH.map(([k,t])=>`<button type="button" data-ph="${k}" style="left:${x(k)}%">${N.S.putt&&k==='top'?'Back':t}</button>`).join('')}</div></div><button type="button" class="btn sSpd" data-s="spd" aria-label="Speed">${SPD(N.spd)}</button></div>`}
const SPD=s=>({.25:'¼×',.5:'½×',1:'1×'}[s]);
function words(){const my=N,M=C.MOVES[my.move],x=my.want.find(w=>w[0]===my.move)?.[1],g=my.from==='goal'&&my.goal,m=my.m,a=my.a;const lab=M.now;let rows='';
  if(m)rows=`<div class="sN num">${g&&a?`<div><b>${num(a.now,m.u)}</b><span>${esc(day(my.goal.n.date))}</span></div>`:''}<div><b>${num(m.now,m.u)}</b><span>${g?'This swing':'Now'}</span></div><div class="g"><b>${a?num(a.after,m.u):M.want!=null?num(M.want,m.u):num(0,m.u)}</b><span>${g?'Goal':'With the change'}</span></div></div><p class="muted">${esc(lab)}. ${m.fine?'That is already within a good range.':''}${g&&a?progress(M,a.now,m.now):''}</p>`;
  return`<h3>${esc(x?.say||x?.cue||M.t)}</h3>${rows}<p>${esc(M.see)}</p><p class="muted">${esc(x?.why||x?.better||M.why)}</p>`}
function progress(M,was,now){const d=Math.abs(M.want!=null?M.want-was:was)-Math.abs(M.want!=null?Math.max(0,M.want-now):now),big=M.u==='in'?1.5:8;return d>=big?` Closer to the goal than on ${esc(day(N.goal.n.date))}.`:d<=-big?` Further from the goal than on ${esc(day(N.goal.n.date))}.`:' About the same as before; a difference this small could be the reading.'}
function draw(){const my=N;if(!my||!my.S)return;if(my.fill)return my.fill();const top=[...new Set([...(my.goal?[my.goal.move]:[]),...my.want.map(x=>x[0]),...my.rank.slice(0,3).map(x=>x.id),my.move])].filter(id=>C.ok(my.S,id)).slice(0,6),rest=Object.keys(C.MOVES).filter(id=>!top.includes(id)&&C.ok(my.S,id)&&!(my.S.putt&&!['head','sway'].includes(id))),L=withVid(),isGoal=my.saved&&my.saved.note===my.note.id&&my.saved.move===my.move,keep=panel.scrollTop;
  const lbl=id=>{const m=C.measure(my.S,id);return esc(C.MOVES[id].t)+(m&&!m.fine&&!(C.MOVES[id].want!=null)?` <span class="num">${num(m.now,m.u)}</span>`:'')};
  panel.innerHTML=player()+`<div class="sBtns" style="margin-top:6px">${my.mode==='video'?`<button type="button" class="btn pri" data-s="3d">Back to 3D</button><button type="button" class="btn" data-s="ghost">${my.ghost?'Hide':'Show'} the green figure</button>`:`${seg('fig',FIG.map(f=>[f,FT[f]]),my.fig,'Figures')}<button type="button" class="btn pri" data-s="video">On my video</button>`}</div>`
    +words()+(my.goal?`<h4>The green figure is</h4><div class="sMv"><button type="button" data-from="goal" aria-pressed="${my.from==='goal'}">Your goal from ${esc(day(my.goal.n.date))}</button><button type="button" data-from="self" aria-pressed="${my.from==='self'}">This swing, changed</button></div>`:'')
    +`<h4>${my.want.length?'Your swing thoughts, and what this video shows':'What to change'}</h4><div class="sMv">${top.map(id=>`<button type="button" data-mv="${id}" aria-pressed="${id===my.move}">${lbl(id)}</button>`).join('')}</div>`
    +(rest.length?`<label class="sF">Try another change<select data-mvs><option value="">Choose one</option>${rest.map(id=>`<option value="${id}">${esc(C.MOVES[id].t)}</option>`).join('')}</select></label>`:'')
    +`<div class="sBtns">${isGoal?`<span class="pill" style="align-self:center">New ${esc(club(my.note.club))} swings are held against this</span>`:`<button type="button" class="btn" data-s="goal">Hold new ${esc(club(my.note.club))} swings against this</button>`}</div>`
    +(L.length>1?`<label class="sF">Swing<select data-nt>${L.map(n=>`<option value="${esc(n.id)}"${n.id===my.note.id?' selected':''}>${esc(nameOf(n))}</option>`).join('')}</select></label>`:'')
    +`<p class="sFine">Read from your video${my.S.two?', both camera angles':', one camera angle, so depth is a guess'}. Distances are for someone 5′10″ and can be off by about an inch. The club is drawn from a normal wrist hinge, not read from the video.</p>`;panel.scrollTop=keep;bar()}
el.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!N)return;if(N.onTap?.(b)===true)return;const d=b.dataset,my=N;
  if(d.s==='close')close();else if(d.s==='add'){close();K.go('practice','swCard');setTimeout(()=>{$('#swOpen')?.click();const c=$('#swClub');if(c&&d.club)c.value=d.club},300)}
  else if(d.s==='read')readIt();else if(d.s==='stop'){my.ctl.abort();my.ctl=new AbortController();open({note:my.note,move:my.move})}
  else if(d.s==='again')show3d();else if(d.s==='video')showVideo();else if(d.s==='3d'){my.on=!still();show3d().then(draw)}
  else if(d.s==='ghost'){my.ghost=!my.ghost;draw();lay()}
  else if(d.s==='play'){my.on=!my.on;my.hold=0;my.wrap=false;if(my.mode==='video'){const v=my.video;if(my.on){if(v.currentTime>=my.S.times.finish-.03)v.currentTime=my.S.times.address;v.playbackRate=Math.max(.1,my.spd);v.play().catch(()=>{my.on=false;bar()})}else v.pause()}else if(my.on&&my.t>=my.S.times.finish-.01)my.t=my.S.times.address;bar()}
  else if(d.s==='spd'){my.spd=my.spd===.5?.25:my.spd===.25?1:.5;b.textContent=SPD(my.spd);if(my.video)my.video.playbackRate=Math.max(.1,my.spd)}
  else if(d.s==='goal'){my.saved={club:my.note.club,note:my.note.id,move:my.move,ts:Date.now()};put(goalId(my.note.club),my.saved);draw()}
  else if(d.ph)jump(my.S.times[d.ph]);
  else if(d.fig){my.fig=d.fig;legend();draw();paint()}
  else if(d.cam){my.cam=d.cam;cams();place()}
  else if(d.vv){my.vv=d.vv;showVideo()}
  else if(d.from){my.from=d.from;if(d.from==='goal')my.move=my.goal.move;setGoal();marks();legend();draw();my.mode==='video'?lay():paint()}
  else if(d.mv)pick(d.mv)});
function pick(id){const my=N;my.move=id;if(my.from==='goal'&&my.goal&&!C.ok(my.goal.S,id))my.from='self';setGoal();marks();legend();draw();my.mode==='video'?lay():paint()}
function jump(t){const my=N;my.on=false;my.hold=0;my.t=t;if(my.mode==='video'&&my.video){my.video.pause();my.video.currentTime=t;lay()}else paint();bar()}
el.addEventListener('change',e=>{const d=e.target.dataset;if(!N)return;if('mvs'in d&&e.target.value)pick(e.target.value);else if('nt'in d)open({note:e.target.value,move:N.move})});
el.addEventListener('input',e=>{if(e.target.id!=='s3R'||!N)return;const P=N.S.times;jump(P.address+(P.finish-P.address)*e.target.value/1000)});
/* The app behind stays still, and Escape works like Close */
/* a deleted note takes its reading, and a goal made from it, along */
async function forget(id){mem.delete(id);const a=await K.account();if(!a)return;try{await col(a).doc(id).delete();const q=await col(a).get();for(const d of q.docs)if(/^goal-/.test(d.id)&&d.data()?.note===id){mem.delete(d.id);await col(a).doc(d.id).delete()}}catch(e){console.warn('swing3d delete',e)}}
window.__cc33={open,close,forget,has:id=>!!mem.get(id)?.views,get _n(){return N},_:{show3d,setGoal,paint,player,say,legend,cams,place,marks,bar,halt,fly,draw,seg,el,panel,num,C,B,K}};
/* the swing cards were drawn before this file loaded */
window.dispatchEvent(new Event('cc:swing3d'));
document.addEventListener('click',e=>{const b=e.target.closest('[data-see3d]');if(b){e.preventDefault();open({note:b.dataset.note3||b.closest('[data-note]')?.dataset.note,move:b.dataset.see3d||null})}});
})();
