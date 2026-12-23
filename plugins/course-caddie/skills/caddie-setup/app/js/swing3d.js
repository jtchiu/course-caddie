/* 3D swing: first your own swing as a 3D golfer, next to your video or laid over it, seen from where your camera stood; then, when
   you ask for it, the same swing with one thing changed (the green figure), on new videos too.
   Opens from Work on this, from a swing note with a video, and from All tools. The body is read by js/swing3d-track.js once per
   video and kept in data/users/<id>/lists/swing3d/<note id> (a track, see js/swing3d-core.js); goal-<club> in the same list is the
   swing and the change new swings with that club are held against {club, note, move, ts}.
   Coach me (js/swing3d-coach.js) goes through the note step by step on the figure: it plays up to the moment, stops there, rings the joint
   and where it should be, and gives the thought and the drill.
   window.__cc33 = {open({note, move, coach}), close(), has(id)}. Load after js/kit.js, js/swing-notes.js and the other swing3d files. */
(()=>{
const K=window.__ccKit,C=window.__cc3Swing,B=window.__cc3Body;if(!K||!C||!B||!window.__cc3)return;
const {esc}=K,$=s=>document.querySelector(s),SW=()=>window.__ccSwing,W={};
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,wide=()=>matchMedia('(min-width:901px)').matches;
document.head.insertAdjacentHTML('beforeend',`<style>
#s3{padding:0;border:0;margin:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:var(--panel);color:var(--ink);overflow:hidden}
#s3[open]{display:grid;grid-template:minmax(0,1.25fr) minmax(0,1fr)/minmax(0,1fr)}
#s3 [hidden]{display:none!important}
#s3 .sv{position:relative;overflow:hidden;background:linear-gradient(#c9dbe6,#e6eee9 62%,#d9e5da);min-height:0;touch-action:none}
#s3 .sGl,#s3 .sVid{position:absolute;inset:0;overflow:hidden}#s3 .sVid{display:none;background:#0b0f0d}
#s3 .sv[data-v=side] .sVid{display:block;right:50%}#s3 .sv[data-v=side] .sGl{left:50%}
#s3 .sv[data-v=over] .sVid{display:block}#s3 .sv[data-v=over] .sGl{pointer-events:none}
#s3 .sPts{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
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
#s3 .sMsg{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:14px;text-align:center;padding:70px 24px 24px;color:#16201b;font-size:17px;line-height:1.4;z-index:1}#s3 .sv[data-v=side] .sMsg,#s3 .sv[data-v=over] .sMsg{background:#e6eee9}
#s3 .sMsg p{margin:0;max-width:34ch;text-wrap:balance}
#s3 .sP{overflow:auto;padding:14px 16px max(18px,env(safe-area-inset-bottom));min-height:0}
#s3 .sRow{display:flex;gap:10px;align-items:center}
#s3 .sPlay{flex:none;width:48px;height:48px;border:0;border-radius:99px;background:var(--acc);color:var(--accInk);display:grid;place-items:center;cursor:pointer;padding:0}
#s3 .sBar{flex:1;min-width:0;position:relative}#s3 .sBar input{width:100%;min-height:32px;margin:0;display:block}
#s3 .sPh{position:relative;height:30px;font-size:13px}#s3 .sPh button{position:absolute;top:0;transform:translateX(-50%);border:0;background:none;color:var(--mute);font:inherit;padding:5px 4px 8px;cursor:pointer;white-space:nowrap}#s3 .sPh button[aria-pressed=true]{color:var(--ink);font-weight:600}
#s3 .sPh button:first-child{transform:none;left:0!important}#s3 .sPh button:last-child{transform:none;left:auto!important;right:0}
#s3 .sTg::before{content:'';display:inline-block;width:10px;height:10px;border-radius:99px;border:2px solid currentColor;margin-right:8px;vertical-align:-1px}#s3 .sTg[aria-pressed=true]::before{background:currentColor}
#s3 .sSpd{flex:none;min-width:52px}
#s3 h3{margin:14px 0 0;font-size:22px;font-weight:600;line-height:1.2;letter-spacing:-.01em}
#s3 .sN{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 18px;margin:8px 0 0}#s3 .sN>div{display:grid}#s3 .sN b{font-size:30px;font-weight:500;letter-spacing:-.02em;line-height:1.1;font-variant-numeric:tabular-nums}#s3 .sN .g b{color:var(--acc)}#s3 .sN span{font-size:14px;color:var(--mute)}
#s3 p{margin:8px 0 0;line-height:1.45}
#s3 .sMv{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}#s3 .sMv button{min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);font:inherit;font-size:15px;cursor:pointer;text-align:left}#s3 .sMv button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
#s3 h4{margin:18px 0 0;font-size:15px;font-weight:600}
#s3 .sF{display:grid;gap:4px;margin-top:14px;font-size:14px;color:var(--mute)}#s3 .sF select{width:100%}
.sF .sFr{display:flex;justify-content:space-between;font-size:16px}
#s3 .sBtns{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
#s3 .sCue{position:absolute;left:12px;right:12px;bottom:70px;display:flex;justify-content:center;pointer-events:none;z-index:2}#s3 .sCue span{background:#0e1a14e6;color:#fff;border-radius:12px;padding:9px 16px;font-size:19px;font-weight:600;line-height:1.25;letter-spacing:-.01em;text-align:center;text-wrap:balance}
#s3 .sStep{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-top:12px;font-size:14px;color:var(--mute)}#s3 .sStep+h3{margin-top:4px}
#s3 .sNav{display:flex;gap:8px;margin-top:14px}#s3 .sNav .pri{flex:1;min-width:0}
#s3 .sDr{margin-top:14px;padding:12px 14px;border-radius:12px;background:var(--soft)}#s3 .sDr p{margin-top:4px}
#s3 .sHas i{display:inline-block;width:11px;height:11px;border-radius:99px;border:3px solid #ff7a3d;margin-right:7px;vertical-align:-1px}#s3 .sHas .g i{border-color:#2fbf74}
#s3 .sGood{margin:10px 0 0;padding-left:20px;display:grid;gap:8px;line-height:1.45}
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
document.body.insertAdjacentHTML('beforeend',`<dialog id="s3" aria-labelledby="s3T"><div class="sv"><div class="sVid"></div><div class="sGl"></div><canvas class="sPts" aria-hidden="true" hidden></canvas><div class="sTop"><div class="sT"><h2 id="s3T"></h2></div><button type="button" class="sX" data-s="close" aria-label="Close">${ICON.x}</button></div><div class="sKey" hidden></div><div class="sMsg" role="status" hidden></div><div class="sCue" hidden></div><div class="sCam" hidden></div></div><div class="sP"></div></dialog>`);
const el=$('#s3'),sv=el.querySelector('.sv'),msg=el.querySelector('.sMsg'),key=el.querySelector('.sKey'),camBox=el.querySelector('.sCam'),cueBox=el.querySelector('.sCue'),panel=el.querySelector('.sP'),ptBox=el.querySelector('.sPts'),glBox=el.querySelector('.sGl'),vBox=el.querySelector('.sVid');
let N=null;/* what is open */
const FIG=['before','both','after'],FT={before:'Your swing',both:'Both',after:'Changed'};
function say(html){msg.innerHTML=html||'';msg.hidden=!html}
function halt(){N?.stage?.dispose();if(N?.video){N.video.pause();N.video.removeAttribute('src');N.video.load();N.video.remove()}if(N){N.stage=N.video=null;N.rig=null;N.lock=null;N.fly=null}cueBox.hidden=true;delete sv.dataset.v}
function close(){N?.ctl?.abort();halt();N=null;if(el.open)el.close()}
el.addEventListener('close',()=>{if(N){N.ctl?.abort();halt();N=null}});

async function open(o={}){const L=withVid(),n=o.note&&typeof o.note==='object'?o.note:notes().find(x=>x.id===o.note)||(o.kind?null:L[0]);N?.ctl?.abort();halt();
  const my=N={note:n,move:o.move||null,fig:(o.kind||'swing')==='swing'?'before':'both',cam:'fo',view:n?'side':'3d',mode:'3d',spd:.5,pts:true,coach:!!o.coach,co:null,t:0,on:!still(),ctl:new AbortController(),kind:o.kind||'swing'};if(!el.open)el.showModal();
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
async function ready(my,tr){say('<p>Building your swing…</p>');await new Promise(r=>setTimeout(r,40));if(N!==my)return;let S=null;try{S=C.build(tr,{club:my.note.club})}catch(e){console.warn('swing3d build',e)}if(!S){say('<p>This video could not be turned into a 3D swing. Try a clip with your whole body in the picture.</p><button class="btn pri" type="button" data-s="read">Read it again</button>');return}
  my.track=tr;my.S=S;my.want=wanted(my.note).filter(x=>C.ok(S,x[0]));my.rank=S.putt?[]:C.rank(S);my.cam=S.view;
  const g=await get(goalId(my.note.club)).catch(()=>null);if(N!==my)return;if(g&&g.note&&g.note!==my.note.id&&C.MOVES[g.move]){const gn=notes().find(x=>x.id===g.note),gt=gn&&await get(g.note).catch(()=>null);if(N!==my)return;if(gt?.views){my.goal={...g,n:gn,S:C.build(gt,{club:gn.club})};if(!my.goal.S)my.goal=null}}my.saved=g||null;
  my.from=my.goal?'goal':'self';if(!my.move)my.move=my.goal?my.goal.move:my.want[0]?.[0]||my.rank[0]?.id||(S.putt?'head':'tall');if(!C.ok(S,my.move))my.move=my.rank[0]?.id||'arms';
  my.t=S.times.address;setGoal();if(my.coach&&plan())step(0);await show3d();draw()}
/* the green figure: this swing, or the swing saved as the goal, with the one change made; its clock follows this swing's */
function setGoal(){const G=N.from==='goal'&&N.goal?N.goal.S:N.S;N.A=C.change(G,N.move);N.G=G;N.m=C.measure(N.S,N.move);N.a=C.measure(G,N.move,N.A)}
const goalPose=t=>C.pose(N.A,N.G===N.S?t:C.sync(N.S.times,N.G.times,t));

/* ---------- coaching: one step of js/swing3d-coach.js at a time ---------- */
function plan(){const my=N;if(!my.plan)my.plan=window.__cc3Coach?.plan(my.S,my.note,notes())||[];return my.plan.length?my.plan:null}
/* the part of the swing that plays: all of it, or the part around this step */
const span=my=>my.co?[my.co.from,my.co.to]:[my.S.times.address,my.S.times.finish];
function step(i){const my=N,L=plan();if(!L)return;const s=my.co=L[i];my.ci=i;my.from='self';if(s.move)my.move=s.move;my.fig=s.move?'both':'before';my.held=false;my.stop=false;my.wrap=false;my.hold=0;my.on=!still();my.cam=s.cam;setGoal();seek(my.on?s.from:s.t);
  if(my.stage){if(my.video&&my.on){my.video.playbackRate=Math.max(.1,my.spd);my.video.play().catch(()=>{my.on=false;bar()})}cams();place();marks();legend();draw();paint();panel.scrollTop=0}}
function uncoach(){const my=N;my.co=null;my.stop=false;my.held=false;cueBox.hidden=true;ptBox.hidden=true;legend();marks();draw();paint();panel.scrollTop=0}
/* stops the swing at the moment the step is about */
function freeze(t0,t1){const my=N,s=my.co;if(!s||s.kind!=='fix'||my.held||t1<s.t)return false;my.held=my.stop=true;my.hold=3;my.t=s.t;if(my.video){my.video.pause();my.video.currentTime=s.t+.001}paint();return true}
function seek(t){const my=N;my.t=t;if(my.video){if(!my.on)my.video.pause();my.video.currentTime=t+.001}}

/* ---------- 3D ---------- */
const CAMS={fo:[.05,1.35,4.7],dtl:[-4.7,1.45,.3],top:[-1.7,4.3,2.6]};
function guide(T,S,id,scene){const G=new T.Group();if(N.fig==='before'||N.co){scene.add(G);return G}const a=S.addr,mat=new T.LineBasicMaterial({color:0xd9480f}),line=P=>G.add(new T.Line(new T.BufferGeometry().setFromPoints(P.map(p=>new T.Vector3(...p))),mat)),bar=(p,q)=>{const m=new T.Mesh(new T.CylinderGeometry(.006,.006,1,8),new T.MeshBasicMaterial({color:0xd9480f}));B.aim(T,m,p,q);G.add(m)};mat.dispose();
  if(id==='head'){for(const v of[0,1]){const r=new T.Mesh(new T.TorusGeometry(.165,.006,8,48),new T.MeshBasicMaterial({color:0xd9480f}));r.position.set(...a.head);if(v)r.rotation.y=Math.PI/2;G.add(r)}}
  else if(id==='tall'||id==='posture'){const y=a.head[1]+.115;bar([a.head[0]-.5,y,a.head[2]],[a.head[0]+.5,y,a.head[2]]);bar([a.head[0],y,a.head[2]-.4],[a.head[0],y,a.head[2]+.4])}
  else if(id==='hips'){const z=a.pc[2]-.16;bar([a.pc[0],.03,z],[a.pc[0],1.25,z])}
  else if(id==='sway'||id==='shift'){const x=a.pc[0]-.18;bar([x,.03,a.pc[2]],[x,1.25,a.pc[2]])}
  scene.add(G);return G}
async function show3d(){const my=N;halt();my.mode='3d';ptBox.hidden=true;say('<p>Building your swing…</p>');const m=my.note&&vidOf(my.note);if(!m||!my.S.cams)my.view='3d';const over=my.view==='over',S=my.S;if(my.view!=='3d')sv.dataset.v=my.view;
  if(my.view!=='3d'&&!(my.track.views[my.cam]&&S.cams[my.cam]))my.cam=S.view;
  let st;try{st=await B.stage(glBox,{bg:!over})}catch(e){console.warn('swing3d stage',e);if(N===my)say('<p>The 3D view did not start. It needs a signal the first time; try again.</p><button class="btn pri" type="button" data-s="again">Try again</button>');return}
  if(N!==my||my.mode!=='3d'){st.dispose();return}const T=st.T;my.stage=st;const cam=st.cam=new T.PerspectiveCamera(30,1,.1,40);
  my.rig={you:B.make(T,'you',{club:my.note?.club||'Putter'}),goal:B.make(T,'goal',{club:my.note?.club||'Putter',...(over?{color:0x3dfa92,opacity:.6}:{})}),ball:null};st.scene.add(my.rig.you.group,my.rig.goal.group);
  if(!over){const g=new T.Mesh(new T.CircleGeometry(3.2,64),new T.MeshStandardMaterial({color:0x7fae78,roughness:1}));g.rotation.x=-Math.PI/2;g.receiveShadow=true;st.scene.add(g);
    const tl=new T.Mesh(new T.PlaneGeometry(3.4,.012),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7}));tl.rotation.x=-Math.PI/2;tl.position.set(S.ball[0]+1.75,.004,S.ball[2]);st.scene.add(tl);
    const ball=my.rig.ball=new T.Mesh(new T.SphereGeometry(.0214,20,14),new T.MeshStandardMaterial({color:0xffffff,roughness:.4}));ball.castShadow=true;ball.position.set(...S.ball);st.scene.add(ball)}
  my.extra?.(T,st.scene);
  const at=my.look||[S.addr.pc[0]+.02,.93,S.addr.pc[2]+.18];st.canvas.setAttribute('role','img');st.canvas.setAttribute('aria-label',over?'3D golfer over your video.':'3D golfer. Drag to turn, pinch to zoom.');st.canvas.style.opacity=over?.72:1;st.canvas.style.transform=my.view!=='3d'&&my.track.flip?'scaleX(-1)':'';
  my.at=at;my.byHand=false;my.orb=over?null:window.__cc3.orbit(st.canvas,cam,{target:{x:at[0],y:at[1],z:at[2]},min:1.2,max:8,pan:false,onChange:()=>{st.need();if(my.byHand&&my.cam&&!my.lock){my.cam=null;cams()}}});
  if(over)st.canvas.style.touchAction='auto';sv.style.touchAction=over?'auto':'none';
  my.orb?.addEventListener('start',()=>{if(my.lock)unlock();my.byHand=true;my.fly=null});my.orb?.addEventListener('end',()=>{my.byHand=false});
  st.onSize=(w,h)=>{cam.aspect=w/h;my.zoom=1.03/Math.min(1,w/h/.82);if(!my.lock)cam.updateProjectionMatrix();fitTo();if(my.cam&&!my.lock)place(true);else paint()};
  st.onFrame=tick;st.onDraw=dots;my.gd=null;marks();place(true);if(my.view!=='3d'&&!await film(my,m))return;st.start();say('');cams();legend();paint();bar()}
/* the golfer's own video, beside the figure or under it; it keeps the time */
async function film(my,m){const v=my.video=document.createElement('video');v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.setAttribute('aria-label','Your swing video');vBox.append(v);v.src=src(m);
  let bad=false,warm;await new Promise(r=>{const d=()=>r();v.addEventListener('loadeddata',d,{once:true});v.addEventListener('error',()=>{bad=true;r()},{once:true});v.load();warm=v.play().then(()=>v.pause()).catch(()=>{});setTimeout(d,15000)});/* else its pause lands on the real start */await Promise.race([warm,new Promise(r=>setTimeout(r,1500))]);if(N!==my||my.video!==v)return false;
  if(bad||!v.videoWidth){sv.dataset.v='';say('<p>Your video did not load. It needs a signal.</p><button class="btn pri" type="button" data-s="again">Try again</button><button class="btn" type="button" data-s="only">Show the 3D figure only</button>');return false}
  v.pause();v.playbackRate=my.spd;my.t=Math.max(my.S.times.address,Math.min(my.S.times.finish,my.t));v.currentTime=my.t+.001;if(my.on)v.play().catch(()=>{my.on=false;bar()});fitTo();return true}
/* the part of the picture around the golfer, the same in the video and in the 3D view next to it */
function crop(k){const my=N;my.crops=my.crops||{};if(my.crops[k])return my.crops[k];let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const f of my.S.frames)for(const j of['nose','shL','shT','elL','elT','wrL','wrT','toL','toT','hipL','hipT']){const L=C.lens(my.S,my.track,k),[ox,oy]=L.at(f.t),p=spot(L,f[j]);x0=Math.min(x0,ox+p[0]);x1=Math.max(x1,ox+p[0]);y0=Math.min(y0,oy-p[1]);y1=Math.max(y1,oy-p[1])}
  const h=y1-y0;return my.crops[k]=[x0-h*.07,y0-h*.17,x1+h*.07,y1+h*.12]}
function spot(L,p){const d=p.map((v,i)=>v-L.mid[i]),q=L.R.map(r=>r[0]*d[0]+r[1]*d[1]+r[2]*d[2]),k=L.s*L.zoom(N.ft||0)*L.D/(L.D-q[2]);return[q[0]*k,q[1]*k]}
function fitTo(){const my=N,L=my?.lock;if(!L)return;const w=glBox.clientWidth,h=glBox.clientHeight,c=crop(my.cam),cw=c[2]-c[0],ch=c[3]-c[1],s=Math.min(w/cw,h/ch);my.fit={s,w,h,x:(c[0]+c[2])/2,y:(c[1]+c[3])/2};const f=my.fit,v=my.video;if(v){const X=L.flip?L.w-f.x:f.x;v.style.width=L.w*s+'px';v.style.height=L.h*s+'px';v.style.left=w/2-X*s+'px';v.style.top=h/2-f.y*s+'px'}}
/* the 3D camera stands where the phone stood: the figure is then as big and in the same spot as the golfer in that frame */
function aimLock(){const my=N,L=my.lock,f=my.fit,st=my.stage;if(!L||!f||!st)return;const T=st.T,c=st.cam,[ox,oy]=L.at(my.ft),n=.1,q=n/(L.s*L.zoom(my.ft)*L.D),V=a=>new T.Vector3(...a);c.position.set(...L.eye);c.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(L.R[0]),V(L.R[1]),V(L.R[2])));
  const l=f.x-f.w/2/f.s,r=f.x+f.w/2/f.s,u=f.y-f.h/2/f.s,d=f.y+f.h/2/f.s;c.projectionMatrix.makePerspective((l-ox)*q,(r-ox)*q,(oy-u)*q,(oy-d)*q,n,40);c.projectionMatrixInverse.copy(c.projectionMatrix).invert()}
/* a drag lets go of the phone's spot and turns freely from there */
function unlock(){const my=N,L=my.lock,f=my.fit,st=my.stage;my.lock=null;if(!L||!f||!st)return;const T=st.T,[ox,oy]=L.at(my.ft),a=(f.x-ox)/L.s,b=(oy-f.y)/L.s,at=[0,1,2].map(i=>L.mid[i]+L.R[0][i]*a+L.R[1][i]*b),D=f.h/f.s/L.s/2/Math.tan(15*Math.PI/180);st.cam.fov=30;st.cam.updateProjectionMatrix();my.orb.target.set(...at);st.cam.position.set(...at.map((v,i)=>v+L.R[2][i]*D));my.orb.update();if(my.cam){my.cam=null;cams()}}
function place(now){const my=N,st=my.stage;if(!st||my.mode!=='3d')return;const L=!my.cams&&my.S.cams&&my.track&&my.cam!=='top'?C.lens(my.S,my.track,my.cam||'fo'):null;if(L){my.lock=L;my.vcam=my.cam||'fo';my.fly=null;fitTo();paint();return}if(my.lock){const k=my.cam;unlock();my.cam=k;cams()}const p=(my.cams||CAMS)[my.cam||'fo'],T=st.T,at=new T.Vector3(...(p.length>3?p.slice(3):my.at)),to=new T.Vector3(p[0],p[1],p[2]).sub(at).multiplyScalar(my.zoom||1).add(at);if(now||still()){my.fly=null;my.orb.target.copy(at);st.cam.position.copy(to);my.orb.update()}else{const o=my.orb.target.clone();my.fly={a:st.cam.position.clone().sub(o),b:to.sub(at),o,at,k:0}};st.need()}
function marks(){const st=N.stage;if(!st||N.mode!=='3d')return;if(N.gd){N.gd.traverse(x=>{x.geometry?.dispose();x.material?.dispose()});N.gd.removeFromParent()}N.gd=guide(st.T,N.S,N.move,st.scene);st.need()}
/* glides the camera to the view that was picked */
function fly(dt){const my=N;let go=false;if(my?.fly){const f=my.fly;f.k=Math.min(1,f.k+dt*2.6);const e=f.k*f.k*(3-2*f.k),r=f.a.length()+(f.b.length()-f.a.length())*e,v=f.a.clone().normalize().lerp(f.b.clone().normalize(),e).normalize().multiplyScalar(r);my.orb.target.copy(f.o).lerp(f.at,e);my.stage.cam.position.copy(my.orb.target).add(v);my.byHand=false;if(f.k>=1)my.fly=null;go=true}if(my?.mode==='3d'&&!my.lock)my.orb?.update();return go}
/* moves the clock; true when the picture has to be drawn again */
function tick(dt){const my=N;if(!my)return false;let go=fly(dt);
  if(my.video)return vtick(dt)||go;
  if(my.on){const[a,b]=span(my);if(my.hold>0){my.hold-=dt;return go}my.stop=false;const was=my.t;my.t+=dt*my.spd*my.S.slow;if(freeze(was,my.t))return true;if(my.t>=b){my.t=b;paint();my.hold=.9;my.t=a;my.wrap=true;return true}if(my.wrap){my.wrap=my.held=false;my.hold=.45;my.t=a}paint();return true}return go}
/* the video shows whole frames: over it, the figure takes the time of the frame on screen */
function frameTime(t){const F=N.S.ctl;if(N.view!=='over')return t;let i=0;while(i<F.length-1&&F[i+1].t<=t+.004)i++;return F[i+1]&&F[i+1].t-F[i].t<.07?F[i].t:t}
function paint(){const my=N;if(!my?.S)return;if(my.mode==='3d'&&my.rig){const t=my.ft=frameTime(my.t),p=C.pose(my.S,t),f=my.fig;my.rig.you.group.visible=f!=='after';my.rig.goal.group.visible=f!=='before';my.rig.you.set(p);const q=f==='before'&&!my.onPose?p:goalPose(t);if(f!=='before')my.rig.goal.set(q);my.onPose?.(p,q);aimLock();my.now=p;my.goalNow=q;{const s=my.co,on=!!s&&s.kind==='fix'&&Math.abs(my.t-s.t)<.05;const say=on?s.say:'';if(cueBox.hidden===on||cueBox.textContent!==say){cueBox.hidden=!on;cueBox.innerHTML=on?`<span>${esc(say)}</span>`:''}}
    const ball=my.rig.ball;if(ball){const gone=my.t>my.S.times.impact+.004*my.S.slow;if(gone){const k=(my.t-my.S.times.impact)/my.S.slow,v=my.S.putt?1.1:26;ball.position.set(my.S.ball[0]+k*v,my.S.ball[1]+(my.S.putt?0:k*v*.32),my.S.ball[2])}else ball.position.set(...my.S.ball);ball.visible=!gone||ball.position.x<5}my.stage.need()}
  bar()}
/* ---------- the points the figure is built from, on the video and on the figure ---------- */
const PTS={eaL:1,eaT:2,nose:0,eyL:1,eyT:2,moL:1,moT:2,cr:0,nk:0,sc:0,sp2:0,sp1:0,pc:0,shL:1,shT:2,elL:1,elT:2,wrL:1,wrT:2,haL:1,haT:2,piL:1,piT:2,tmL:1,tmT:2,hipL:1,hipT:2,knL:1,knT:2,anL:1,anT:2,heL:1,heT:2,toL:1,toT:2,clubhead:0},SMALL=/^(ea|ey|mo|ha|pi|tm|nose)/,
  JOIN=[['cr','nk'],['nk','sc'],['sc','sp2'],['sp2','sp1'],['sp1','pc'],['sc','shL'],['sc','shT'],['shL','elL'],['elL','wrL'],['shT','elT'],['elT','wrT'],['wrL','haL'],['wrL','piL'],['wrL','tmL'],['wrT','haT'],['wrT','piT'],['wrT','tmT'],['haL','piL'],['haT','piT'],['pc','hipL'],['pc','hipT'],['hipL','knL'],['knL','anL'],['hipT','knT'],['knT','anT'],['anL','heL'],['heL','toL'],['anL','toL'],['anT','heT'],['heT','toT'],['anT','toT'],['eaL','eyL'],['eyL','nose'],['nose','eyT'],['eyT','eaT'],['moL','moT'],['grip','clubhead']],
  DOT=['#ffffff','#ffd23f','#5ad1ff'];
const hasPts=()=>!!(N&&N.S&&N.S.cams&&N.track&&N.kind==='swing');
function dots(){const my=N,p=my?.now,co=my?.co,on=p&&my.rig&&(co?co.mark&&Math.abs(my.t-co.t)<.4:hasPts()&&my.pts&&my.fig==='before');ptBox.hidden=!on;if(!on)return;const r=Math.min(2,devicePixelRatio||1),W=sv.clientWidth,H=sv.clientHeight;if(ptBox.width!==Math.round(W*r)||ptBox.height!==Math.round(H*r)){ptBox.width=Math.round(W*r);ptBox.height=Math.round(H*r)}const g=ptBox.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,W,H);
  const w=glBox.clientWidth,h=glBox.clientHeight,x0=glBox.offsetLeft,flip=my.view!=='3d'&&!!my.track.flip,at=k=>p[k]||p.at?.[k],panes=[];
  /* on the picture: through the phone's own spot, whatever way the figure has been turned */
  const L=my.view==='side'?C.lens(my.S,my.track,my.cam||my.vcam):null;if(L&&my.fit){const f=my.fit,[ox,oy]=L.at(my.ft);panes.push([0,L.eye,q=>{const e=spot(L,q),x=w/2+(ox+e[0]-f.x)*f.s;return[flip?w-x:x,h/2+(oy-e[1]-f.y)*f.s]}])}
  const cam=my.stage.cam;cam.updateMatrixWorld();const v=new my.stage.T.Vector3();panes.push([x0,cam.position.toArray(),q=>{v.set(...q).project(cam);const x=(v.x+1)*w/2;return[flip?w-x:x,(1-v.y)*h/2]}]);
  const big=Math.min(1.35,Math.max(.8,h/520));
  if(co){/* where this joint is (orange) and where it should be (green), on the video and on the figure */const a=p[co.mark],b=my.goalNow?.[co.mark];if(!a||!b)return;const R=(co.mark==='head'?22:15)*big;g.globalAlpha=Math.min(1,2*(1-Math.abs(my.t-co.t)/.4));g.lineCap='round';
    const ring=(q,c)=>{for(const[w,s]of[[6.5,'#0a120e80'],[3.2,c]]){g.beginPath();g.arc(...q,R,0,7);g.lineWidth=w;g.strokeStyle=s;g.stroke()}};
    for(const[dx,,to]of panes){g.save();g.beginPath();g.rect(dx,0,w,h);g.clip();g.translate(dx,0);const A=to(a),Z=to(b),l=Math.hypot(Z[0]-A[0],Z[1]-A[1]);if(my.fig!=='after')ring(A,'#ff7a3d');if(my.fig!=='before')ring(Z,'#3dfa92');
      if(l>8&&my.fig==='both'){const u=[(Z[0]-A[0])/l,(Z[1]-A[1])/l],k=9*big,x=[Z[0]-u[0]*2,Z[1]-u[1]*2];for(const[lw,s]of[[6.5,'#0a120e80'],[3.2,'#ffffff']]){g.beginPath();g.moveTo(...A);g.lineTo(...x);for(const r of[1,-1]){g.moveTo(...x);g.lineTo(x[0]-u[0]*k+r*u[1]*k*.7,x[1]-u[1]*k-r*u[0]*k*.7)}g.lineWidth=lw;g.strokeStyle=s;g.stroke()}}g.restore()}g.globalAlpha=1;return}
  for(const[dx,eye,to]of panes){g.save();g.beginPath();g.rect(dx,0,w,h);g.clip();g.translate(dx,0);const P={};for(const k of[...Object.keys(PTS),'grip']){const q=at(k);if(q)P[k]=to(q)}
    /* the places on the body's surface that face this camera */
    if(p.dots){g.fillStyle='#ffffffb0';g.beginPath();for(const[a,n]of p.dots){const e=[0,1,2].map(i=>eye[i]-a[i]);if(e[0]*n[0]+e[1]*n[1]+e[2]*n[2]<.2*Math.hypot(...e))continue;const q=to(a);g.moveTo(q[0]+.9*big,q[1]);g.arc(...q,.9*big,0,7)}g.fill()}
    for(const[a,b]of JOIN){if(!P[a]||!P[b])continue;g.beginPath();g.moveTo(...P[a]);g.lineTo(...P[b]);g.lineWidth=3.2*big;g.strokeStyle='#0a120e66';g.stroke();g.lineWidth=1.4*big;g.strokeStyle=DOT[Math.max(PTS[a]||0,PTS[b]||0)];g.stroke()}
    for(const k in PTS){if(!P[k])continue;g.beginPath();g.arc(...P[k],(SMALL.test(k)?1.9:3.3)*big,0,7);g.fillStyle=DOT[PTS[k]];g.fill();g.lineWidth=1;g.strokeStyle='#0a120e';g.stroke()}g.restore()}}
function vtick(dt){const my=N,v=my.video;if(!v||!my.rig)return false;if(my.on&&!v.paused){if(v.currentTime>=span(my)[1]-.01||v.ended){v.pause();my.hold=.8}}else if(my.on&&my.hold>0){my.hold-=dt;if(my.hold<=0){if(my.stop)my.stop=false;else{my.held=false;v.currentTime=span(my)[0]}v.play().catch(()=>{my.on=false;bar()})}}
  /* a video tells its time in uneven steps: the figure runs on its own clock and leans towards the video's, so it glides */
  if(my.on&&!v.paused&&!v.seeking&&my.view!=='over'){const e=v.currentTime,own=my.t+dt*v.playbackRate,d=e-own,t=Math.abs(d)>.15?e:Math.max(my.t,own+d*Math.min(1,dt*4));if(freeze(my.t,t))return true;if(t===my.t)return false;my.t=t;paint();return true}
  if(my.on&&!v.paused&&!v.seeking&&freeze(my.t,v.currentTime))return true;
  if(Math.abs(v.currentTime-my.t)>.0005&&!v.seeking){my.t=v.currentTime;paint();return true}return false}

/* ---------- controls ---------- */
const seg=(k,L,cur,lab)=>`<div class="sSeg" role="group" aria-label="${lab}">${L.map(([v,t])=>`<button type="button" data-${k}="${v}" aria-pressed="${String(v===cur)}">${t}</button>`).join('')}</div>`;
function cams(){camBox.hidden=false;const V=N.track?.views||{},two=V.fo&&V.dtl,base=[['fo','Face on'],['dtl','Down the line'],['top','From above']];camBox.innerHTML=N.view==='over'?(two?seg('cam',base.slice(0,2),N.cam,'Camera'):''):N.view==='side'?(two?seg('cam',base.slice(0,2),N.cam,'Camera'):''):seg('cam',N.camList||base,N.cam,'Camera')}
function legend(){const g=N.from==='goal'&&N.goal,b=N.keyT||['Your swing',g?`Your goal, from ${esc(day(N.goal.n.date))}`:'With the change'];key.hidden=!!N.co||N.fig==='before'&&!N.keyT;key.innerHTML=(b[0]&&N.fig!=='after'?`<span><i></i>${b[0]}</span>`:'')+(N.fig!=='before'?`<span><i class="g"></i>${b[1]}</span>`:'')}
const PH=[['address','Start'],['top','Top'],['impact','Impact'],['finish','Finish']];
function bar(){const my=N,r=panel.querySelector('#s3R');if(!r||!my.S)return;const P=my.S.times,k=(my.t-P.address)/(P.finish-P.address);if(document.activeElement!==r||my.on)r.value=Math.round(Math.max(0,Math.min(1,k))*1000);const ph=C.phase(P,my.t);if(my.ph!==ph){my.ph=ph;r.setAttribute('aria-valuetext',ph)}
  panel.querySelectorAll('.sPh button').forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(P[b.dataset.ph]-my.t)<.03*my.S.slow)));const p=panel.querySelector('.sPlay'),w=my.on?'Pause':'Play';if(p&&p.getAttribute('aria-label')!==w){p.setAttribute('aria-label',w);p.innerHTML=my.on?ICON.pause:ICON.play}}
const num=(v,u)=>v==null?'–':u==='in'?`${v}″`:`${v}°`;
function player(){const P=N.S.times,x=t=>100*(P[t]-P.address)/(P.finish-P.address);return`<div class="sRow"><button type="button" class="sPlay" data-s="play" aria-label="Play">${ICON.play}</button><div class="sBar"><input type="range" id="s3R" min="0" max="1000" value="0" aria-label="Moment in the swing"><div class="sPh">${PH.map(([k,t])=>`<button type="button" data-ph="${k}" style="left:${x(k)}%">${N.S.putt&&k==='top'?'Back':t}</button>`).join('')}</div></div><button type="button" class="btn sSpd" data-s="spd" aria-label="Speed">${SPD(N.spd)}</button></div>`}
const SPD=s=>({.25:'¼×',.5:'½×',1:'1×'}[s]);
function words(){const my=N,M=C.MOVES[my.move],x=my.want.find(w=>w[0]===my.move)?.[1],g=my.from==='goal'&&my.goal,m=my.m,a=my.a;const lab=M.now;let rows='';
  if(m)rows=`<div class="sN num">${g&&a?`<div><b>${num(a.now,m.u)}</b><span>${esc(day(my.goal.n.date))}</span></div>`:''}<div><b>${num(m.now,m.u)}</b><span>${g?'This swing':'Now'}</span></div><div class="g"><b>${a?num(a.after,m.u):M.want!=null?num(M.want,m.u):num(0,m.u)}</b><span>${g?'Goal':'With the change'}</span></div></div><p class="muted">${esc(lab)}. ${m.fine?'That is already within a good range.':''}${g&&a?progress(M,a.now,m.now):''}</p>`;
  return`<h3>${esc(x?.say||x?.cue||M.t)}</h3>${rows}<p>${esc(M.see)}</p><p class="muted">${esc(x?.why||x?.better||M.why)}</p>`}
function progress(M,was,now){const d=Math.abs(M.want!=null?M.want-was:was)-Math.abs(M.want!=null?Math.max(0,M.want-now):now),big=M.u==='in'?1.5:8;return d>=big?` Closer to the goal than on ${esc(day(N.goal.n.date))}.`:d<=-big?` Further from the goal than on ${esc(day(N.goal.n.date))}.`:' About the same as before; a difference this small could be the reading.'}
/* the panel while coaching: the thought, what to do, the numbers this video can show, and the drill */
const WHERE={Address:'At address',Backswing:'Going back',Top:'At the top',Downswing:'Coming down',Impact:'At impact','Follow-through':'After impact'};
function coachPanel(){const my=N,L=my.plan,i=my.ci,s=L[i],next=L[i+1],M=C.MOVES[s.move],m=s.move?my.m:null,g=my.goal&&s.move&&C.ok(my.goal.S,s.move)&&m?C.measure(my.goal.S,s.move):null,isGoal=my.saved&&my.saved.note===my.note.id&&L.some(x=>x.move===my.saved.move),mv=L.find(x=>x.move)?.move,D=s.drill;
  const views=my.S.cams?`<div class="sBtns">${seg('view',[['side','Side by side'],['over','On my video'],['3d','3D only']],my.view,'What to show')}</div>`:'',head=`<div class="sStep num"><span>${s.kind==='keep'?'Last step':`${i+1} of ${L.length-1} · ${WHERE[C.phase(my.S.times,s.t)]||''}`}</span>${s.main?'<span class="pill">Your main miss</span>':''}</div><h3>${esc(s.say)}</h3>`,
    nav=`<div class="sNav">${i?`<button type="button" class="btn" data-st="${i-1}">Back</button>`:''}${next?`<button type="button" class="btn pri" data-st="${i+1}">${next.kind==='keep'?'What to keep':'Next'}</button>`:`<button type="button" class="btn pri" data-st="0">Start over</button>`}</div>`,end=`<div class="sBtns"><button type="button" class="btn" data-s="uncoach">Leave coaching</button></div>`;
  if(s.kind==='keep')return player()+head+(s.good.length?`<ul class="sGood">${s.good.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:'<p>You have been through every step. Pick one of them for your next range session.</p>')+nav
    +`<h4>Your next swing</h4><p>Film it from the same spot and add it. Your changed figure can be laid over it to see if you got closer.</p>${s.next?`<p class="muted">${esc(s.next)}</p>`:''}<div class="sBtns">${isGoal?`<span class="pill" style="align-self:center">New ${esc(club(my.note.club))} swings are held against this</span>`:mv?`<button type="button" class="btn" data-s="cgoal" data-m="${mv}">Hold new ${esc(club(my.note.club))} swings against this</button>`:''}</div>`+views+end;
  return player()+head+(s.better||s.why?`<p>${esc(s.better||s.why)}</p>`:'')
    +(m?`<div class="sN sHas num"><div><b>${num(m.now,m.u)}</b><span><i></i>Now</span></div><div class="g"><b>${num(my.a?my.a.after:0,m.u)}</b><span><i></i>With the change</span></div></div><p class="muted">${esc(M.now)}. ${m.fine?'That is already within a good range.':''}${g?progress(M,g.now,m.now):''}</p>`:'')+nav
    +(s.now||s.better&&s.why?`<h4>What happens now</h4><p>${esc(s.now||s.why)}</p>`:'')+(s.move?`<p class="muted">The orange ring is where you are at this moment, the green ring is where you should be. The green figure is your own swing with only this changed.</p>`:s.id==='face'?`<p class="muted">Your clubface is too blurred in the video to show here, so there is no green figure for this one. TrackMan measures it.</p>${window.__cc3Face?.open?'<div class="sBtns"><button type="button" class="btn" data-s="face">Your clubface in 3D</button></div>':''}`:'<p class="muted">There is no green figure for this one.</p>')
    +(D?`<div class="sDr"><b>Drill: ${esc(D.name)}</b><p>${esc(D.how)}</p>${D.goal?`<p class="muted">Goal: ${esc(D.goal)}</p>`:''}${D.club?`<p class="muted">From your ${esc(club(D.club))} notes; it works the same here.</p>`:''}</div>`:'')+views+end}
function draw(){const my=N;if(!my||!my.S)return;if(my.fill)return my.fill();if(my.co){const keep=panel.scrollTop;panel.innerHTML=coachPanel();panel.scrollTop=keep;bar();return}const top=[...new Set([...(my.goal?[my.goal.move]:[]),...my.want.map(x=>x[0]),...my.rank.slice(0,3).map(x=>x.id),my.move])].filter(id=>C.ok(my.S,id)).slice(0,6),rest=Object.keys(C.MOVES).filter(id=>!top.includes(id)&&C.ok(my.S,id)&&!(my.S.putt&&!['head','sway'].includes(id))),L=withVid(),isGoal=my.saved&&my.saved.note===my.note.id&&my.saved.move===my.move,keep=panel.scrollTop;
  const lbl=id=>{const m=C.measure(my.S,id);return esc(C.MOVES[id].t)+(m&&!m.fine&&!(C.MOVES[id].want!=null)?` <span class="num">${num(m.now,m.u)}</span>`:'')};
  const pick1=L.length>1?`<label class="sF">Swing<select data-nt>${L.map(n=>`<option value="${esc(n.id)}"${n.id===my.note.id?' selected':''}>${esc(nameOf(n))}</option>`).join('')}</select></label>`:'',views=my.S.cams?`<div class="sBtns" style="margin-top:6px">${seg('view',[['side','Side by side'],['over','On my video'],['3d','3D only']],my.view,'What to show')}</div>`:'',e=my.S.err&&Object.values(my.S.err).map(x=>x.inch),off=e?Math.max(1,Math.round(Math.max(...e)*2)/2):null;
  const fine=`<p class="sFine">Read from your video${my.S.two?', both camera angles':', one camera angle, so depth is a guess'}. ${off?`Half of the joints land within about ${off} inch${off===1?'':'es'} of where your video shows them. ${my.S.fill?`The figure and your outline in the video overlap by about ${Math.round(my.S.fill*100)}%. `:''}Hands, head and shoulders can still be off by two to three inches in places. `:''}Distances are for someone 5′10″. ${my.S.clubSeen?'The club is read from your video where it can be seen.':'The club is drawn from a normal wrist hinge, not read from the video, and hands can be off where they blur.'}</p>`;
  if(my.fig==='before'){const M=C.MOVES[my.move],w=my.want.find(x=>x[0]===my.move)?.[1];panel.innerHTML=player()+views+`<h3>Your swing</h3><p>${my.view==='over'?'The figure is laid over you, frame by frame. It should cover you from address to finish.':my.view==='side'?'Your video on the left, your 3D swing on the right, from the same spot. Drag the figure to see it from any side.':'Drag to turn it, pinch to zoom.'}</p><div class="sBtns">${plan()?'<button type="button" class="btn pri" data-st="0">Coach me</button>':''}<button type="button" class="btn${plan()?'':' pri'}" data-fig="both">Add a change</button>${hasPts()?`<button type="button" class="btn sTg" data-s="pts" aria-pressed="${my.pts}">Points</button>`:''}</div>${hasPts()?`<p class="muted">${my.S.ctl[0].puff?`${Object.keys(PTS).length} joints move the figure and ${my.S.ctl[0].puff.length} small points shape its surface. The ones facing the camera are drawn on your video too`:`The ${Object.keys(PTS).length} points move the figure, and the same points are drawn on your video`}. Yellow is your lead side, blue your trail side, white your head, spine and club.</p>`:''}<p class="muted">${plan()?`Coach me goes through your swing in ${my.plan.length} short steps, starting with “${esc(my.plan[0].say)}”.`:`Next: ${esc(w?.say||w?.cue||M.t)}, shown in green on top of this swing.`}</p>${pick1}${fine}`;panel.scrollTop=keep;bar();return}
  panel.innerHTML=player()+views+`<div class="sBtns" style="margin-top:8px">${seg('fig',FIG.map(f=>[f,FT[f]]),my.fig,'Figures')}</div>`
    +words()+(my.goal?`<h4>The green figure is</h4><div class="sMv"><button type="button" data-from="goal" aria-pressed="${my.from==='goal'}">Your goal from ${esc(day(my.goal.n.date))}</button><button type="button" data-from="self" aria-pressed="${my.from==='self'}">This swing, changed</button></div>`:'')
    +`<h4>${my.want.length?'Your swing thoughts, and what this video shows':'What to change'}</h4><div class="sMv">${top.map(id=>`<button type="button" data-mv="${id}" aria-pressed="${id===my.move}">${lbl(id)}</button>`).join('')}</div>`
    +(rest.length?`<label class="sF">Try another change<select data-mvs><option value="">Choose one</option>${rest.map(id=>`<option value="${id}">${esc(C.MOVES[id].t)}</option>`).join('')}</select></label>`:'')
    +`<div class="sBtns">${isGoal?`<span class="pill" style="align-self:center">New ${esc(club(my.note.club))} swings are held against this</span>`:`<button type="button" class="btn" data-s="goal">Hold new ${esc(club(my.note.club))} swings against this</button>`}</div>`+pick1+fine;panel.scrollTop=keep;bar()}
el.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!N)return;if(N.onTap?.(b)===true)return;const d=b.dataset,my=N;
  if(d.s==='close')close();else if(d.s==='add'){close();K.go('practice','swCard');setTimeout(()=>{$('#swOpen')?.click();const c=$('#swClub');if(c&&d.club)c.value=d.club},300)}
  else if(d.s==='read')readIt();else if(d.s==='stop'){my.ctl.abort();my.ctl=new AbortController();open({note:my.note,move:my.move})}
  else if(d.s==='again')show3d();else if(d.s==='only'){my.view='3d';show3d().then(draw)}
  else if(d.view){if(d.view!==my.view){my.view=d.view;if(!my.cam||my.cam==='top'&&d.view!=='3d')my.cam=my.S.view;draw();show3d()}}
  else if(d.s==='play'){my.on=!my.on;my.hold=0;my.wrap=my.stop=false;{const[a,b]=span(my);if(my.on&&my.co&&(my.t>=b-.03||my.t<a-.01))seek(a);my.held=!!my.co&&my.t>=my.co.t-.01}if(my.video){const v=my.video;if(my.on){if(!my.co&&v.currentTime>=my.S.times.finish-.03)v.currentTime=my.S.times.address;v.playbackRate=Math.max(.1,my.spd);v.play().catch(()=>{my.on=false;bar()})}else v.pause()}else if(!my.co&&my.on&&my.t>=my.S.times.finish-.01)my.t=my.S.times.address;bar()}
  else if(d.s==='spd'){my.spd=my.spd===.5?.25:my.spd===.25?1:.5;b.textContent=SPD(my.spd);if(my.video)my.video.playbackRate=Math.max(.1,my.spd)}
  else if(d.s==='pts'){my.pts=!my.pts;b.setAttribute('aria-pressed',String(my.pts));ptBox.hidden=true;paint()}
  else if(d.st)step(+d.st);else if(d.s==='uncoach')uncoach();else if(d.s==='face')window.__cc3Face.open({club:my.note.club});
  else if(d.s==='cgoal'){my.saved={club:my.note.club,note:my.note.id,move:d.m,ts:Date.now()};put(goalId(my.note.club),my.saved);draw()}
  else if(d.s==='goal'){my.saved={club:my.note.club,note:my.note.id,move:my.move,ts:Date.now()};put(goalId(my.note.club),my.saved);draw()}
  else if(d.ph)jump(my.S.times[d.ph]);
  else if(d.fig){my.fig=d.fig;ptBox.hidden=true;legend();draw();marks();paint()}
  else if(d.cam){my.cam=d.cam;cams();place()}
  else if(d.from){my.from=d.from;if(d.from==='goal')my.move=my.goal.move;setGoal();marks();legend();draw();paint()}
  else if(d.mv)pick(d.mv)});
function pick(id){const my=N;my.move=id;if(my.from==='goal'&&my.goal&&!C.ok(my.goal.S,id))my.from='self';setGoal();marks();legend();draw();paint()}
function jump(t){const my=N;my.on=false;my.hold=0;my.stop=false;my.t=t;if(my.video){my.video.pause();my.video.currentTime=t+.001}paint();bar()}
el.addEventListener('change',e=>{const d=e.target.dataset;if(!N)return;if('mvs'in d&&e.target.value)pick(e.target.value);else if('nt'in d)open({note:e.target.value,move:N.move})});
el.addEventListener('input',e=>{if(e.target.id!=='s3R'||!N)return;const P=N.S.times;jump(P.address+(P.finish-P.address)*e.target.value/1000)});
/* The app behind stays still, and Escape works like Close */
/* a deleted note takes its reading, and a goal made from it, along */
async function forget(id){mem.delete(id);const a=await K.account();if(!a)return;try{await col(a).doc(id).delete();const q=await col(a).get();for(const d of q.docs)if(/^goal-/.test(d.id)&&d.data()?.note===id){mem.delete(d.id);await col(a).doc(d.id).delete()}}catch(e){console.warn('swing3d delete',e)}}
window.__cc33={open,close,forget,has:id=>!!mem.get(id)?.views,get _n(){return N},_:{show3d,setGoal,paint,player,say,legend,cams,place,marks,bar,halt,fly,draw,seg,el,panel,num,C,B,K}};
/* the swing cards were drawn before this file loaded */
window.dispatchEvent(new Event('cc:swing3d'));
document.addEventListener('click',e=>{const b=e.target.closest('[data-see3d]');if(b){e.preventDefault();open({note:b.dataset.note3||b.closest('[data-note]')?.dataset.note,move:b.dataset.see3d||null,coach:'coach3'in b.dataset})}});
})();
