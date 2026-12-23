/* Putting in 3D. A putting video goes through js/swing3d.js like any swing (add it under Swing notes with the club Putter).
   Without one this shows an example stroke with the fault that causes a miss, next to the same stroke without it; the miss it
   opens on comes from the putting log. window.__cc3Putt = {open(), pick(putts)}. Load after js/swing3d.js. */
(()=>{
const G=typeof window!=='undefined'?window:globalThis,S3=G.__cc33,C=G.__cc3Swing;
const F={
 decel:{t:'Swing through as far as back',miss:'Short',cue:'Same length through',bad:{back:.36,through:.1},good:{back:.26,through:.3},see:'Blue goes back a long way and quits at the ball. Green goes back less and keeps going, so the putter is not slowing down when it hits the ball.',try:'Put a tee behind the ball and one the same distance in front. Swing from tee to tee, ten putts from 30 feet.'},
 long:{t:'Shorten the stroke',miss:'Long',cue:'Quiet, shorter stroke',bad:{back:.44,through:.56},good:{back:.28,through:.31},see:'Blue is a long stroke with a lot of speed in it. Green is shorter at the same rhythm.',try:'From 30 feet, roll three balls to stop short of the hole, at it and just past it, changing only the length of the stroke.'},
 head:{t:'Keep your head still',miss:'Left or right',cue:'Listen for it to drop',bad:{back:.26,through:.32,head:.075},good:{back:.26,through:.3},see:'Blue looks up early: the head goes with the ball and the shoulders follow, which turns the putter face. Green keeps the head where it started.',try:'From 5 feet, keep looking at the spot where the ball was until you hear it drop. Ten in a row.'},
 hips:{t:'Keep your lower body quiet',miss:'Off-centre strikes',cue:'Belt buckle still',bad:{back:.26,through:.3,hips:-.055},good:{back:.26,through:.3},see:'Blue slides the hips away from the hole and back. Green rocks the shoulders over legs that do not move.',try:'Putt with your lead hip lightly against a wall or a bag. It should not press harder or leave.'}};
/* which one the putting log points at, in the same terms as its own card: lag putts by length, short ones by side */
function pick(A){const lag=A.filter(p=>p.ft>=20&&!p.in&&p.sp),sh=A.filter(p=>p.ft<=8&&!p.in&&p.ln),s=lag.filter(p=>p.sp==='short').length;
  if(lag.length>=5&&s/lag.length>=.6)return{id:'decel',why:`Your lag putts finish short ${s} of ${lag.length} times.`};if(lag.length>=5&&s/lag.length<=.4)return{id:'long',why:`Your lag putts run long ${lag.length-s} of ${lag.length} times.`};
  const r=sh.filter(p=>p.ln==='right').length,m=Math.max(r,sh.length-r);if(sh.length>=5&&m/sh.length>=.65)return{id:'head',why:`Your short misses go ${r>=m?'right':'left'} ${m} of ${sh.length} times.`};return null}
const api={pick,F};G.__cc3Putt=api;if(!S3)return;
const {esc}=S3._.K,puttNotes=()=>(window.__ccSwing?.notes||[]).filter(n=>/putter/i.test(n.club||'')&&(n.media||[]).some(m=>m.type==='video')).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const open=()=>S3.open({kind:'putt',title:'Putting stroke',fill:async my=>{const L=(window.__ccPutts?.P.list||[]).flatMap(x=>x.seq||[]),p=pick(L);let id=p?.id||'head';
  const set=()=>{my.S=C.example(F[id].bad);my.A=my.G=C.example(F[id].good);my.move=id==='head'?'head':id==='hips'?'sway':'none'};set();
  my.track=null;my.spd=.5;my.t=0;my.look=[0,.72,.3];my.cam='fo';my.cams={fo:[0,1.0,3.7],dtl:[-3.5,1.15,.35],top:[-.7,3.6,1.6]};my.keyT=['With the fault','Steady stroke'];
  my.onTap=b=>{const d=b.dataset;if(d.pf){id=d.pf;set();my.t=0;my.on=true;S3._.marks();my.fill();S3._.paint();return true}if(d.see3dp){S3.open({note:d.see3dp});return true}};
  my.fill=()=>{const f=F[id],P=S3._.panel,V=puttNotes(),top=P.scrollTop;P.innerHTML=S3._.player()+`<div class="sBtns" style="margin-top:6px">${S3._.seg('fig',[['before','Fault'],['both','Both'],['after','Steady']],my.fig,'Figures')}</div>
    <h3>${esc(f.t)}</h3>${p&&p.id===id?`<p>${esc(p.why)} This is the usual reason.</p>`:''}<p>${esc(f.see)}</p><p><b>Think:</b> ${esc(f.cue)}.</p><p><b>Try it:</b> ${esc(f.try)}</p>
    <h4>What your putts do</h4><div class="sMv">${Object.entries(F).map(([k,x])=>`<button type="button" data-pf="${k}" aria-pressed="${k===id}">${esc(x.miss)}</button>`).join('')}</div>
    <div class="sBtns">${V[0]?`<button type="button" class="btn pri" data-see3dp="${esc(V[0].id)}">My own putting stroke</button>`:''}<button type="button" class="btn${V[0]?'':' pri'}" data-s="add" data-club="Putter">Add a putting video</button></div>
    <p class="sFine">${V[0]?'Both figures here are examples.':'Both figures are examples, not you. Film one putt face on, whole body in the picture, and you will see your own stroke here instead.'}</p>`;P.scrollTop=top;S3._.bar()};
  await S3._.show3d();if(S3._n===my)my.fill()}});
api.open=open;
})();
