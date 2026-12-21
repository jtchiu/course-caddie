/* What to change, drawn on the swing video at the moment it happens.
   A finding of a swing note with a time (`t`) becomes a stop: when the video plays through it, the picture freezes, zooms to
   the golfer (`box`), draws the finding's `marks` and shows its short `cue`, then plays on. Marks belong to that one frame
   (clips are handheld), so they are only ever drawn on the frozen picture, never over the moving video.
   box = [x0,y0,x1,y1]; marks = [{k:'line'|'arrow'|'ring', p:[x0,y0,x1,y1], want}], all as fractions of the whole frame;
   want = true for the goal (dashed green), else how it is now (solid red). A ring fills the box p.
   js/swing-notes.js puts html() under a video and passes the clicks on. */
(()=>{
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const POSN={address:'Address',takeaway:'Takeaway',top:'Top',downswing:'Downswing',impact:'Impact',finish:'Finish'};
const four=p=>Array.isArray(p)&&p.length===4&&p.every(n=>typeof n==='number'&&n>=0&&n<=1);
const clock=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`;
/* the stops of a note, in the order they happen */
function stops(n){return(n?.findings||[]).filter(f=>f&&typeof f.t==='number'&&f.t>=0&&(f.cue||f.better)).map(f=>({t:f.t,pos:POSN[f.pos]||'',cue:String(f.cue||f.better),more:f.cue&&f.better||f.text||'',
  box:four(f.box)&&f.box[2]>f.box[0]&&f.box[3]>f.box[1]?f.box:null,marks:(Array.isArray(f.marks)?f.marks:[]).filter(m=>m&&['line','arrow','ring'].includes(m.k)&&four(m.p)).slice(0,4)})).sort((a,b)=>a.t-b.t)}
/* the part of the frame to show in a W x H space: the box, widened to that shape, kept inside the picture */
function crop(box,vw,vh,W,H){const b=box||[0,0,1,1];let w=(b[2]-b[0])*vw,h=(b[3]-b[1])*vh;if(w/h<W/H)w=h*W/H;else h=w*H/W;w=Math.min(vw,w);h=Math.min(vh,h);
  const x=Math.max(0,Math.min(vw-w,(b[0]+b[2])/2*vw-w/2)),y=Math.max(0,Math.min(vh-h,(b[1]+b[3])/2*vh-h/2)),k=Math.min(W/w,H/h);return{x,y,w,h,k,dx:(W-w*k)/2,dy:(H-h*k)/2}}
/* on a wide picture a standing golfer is small, so go in on the marks: the part of the box around them, 60% of its height */
function near(m,wide){if(!wide||!m.box||!m.marks.length)return m.box;const b=m.box,Y=m.marks.flatMap(k=>[k.p[1],k.p[3]]),X=m.marks.flatMap(k=>[k.p[0],k.p[2]]),lo=Math.min(...Y),hi=Math.max(...Y),h=Math.max((b[3]-b[1])*.6,(hi-lo)*1.5),y=Math.max(Math.min(b[1],lo),Math.min(Math.max(b[3],hi)-h,(lo+hi)/2-h/2)),x=(Math.min(...X)+Math.max(...X)+b[0]+b[2])/4,w=(b[2]-b[0])/2*.6;
  return[Math.max(0,x-w),Math.max(0,y),Math.min(1,x+w),Math.min(1,y+h)]}
const api={stops,crop,near};(typeof window!=='undefined'?window:globalThis).__ccOver=api;
if(typeof document==='undefined')return;

let on=true;try{on=localStorage.getItem('cc_swfix')!=='0'}catch(e){}
const ST=new WeakMap(),st=v=>{let s=ST.get(v);if(!s)ST.set(v,s={i:0,layer:null,timer:0,own:false,stops:[]});return s};
{const c=document.createElement('style');c.textContent=`
#swCard .swv{position:relative}
#swCard .swhold{position:absolute;inset:0;display:block;width:100%;padding:0;border:0;border-radius:12px;overflow:hidden;background:#000;cursor:pointer}
#swCard .swhold canvas{position:absolute;inset:0;width:100%;height:100%}
#swCard .swhold span{position:absolute;left:8px;top:8px;max-width:calc(100% - 16px);box-sizing:border-box;padding:6px 10px;border-radius:9px;background:rgba(0,0,0,.78);color:#fff;font-size:16px;font-weight:600;line-height:1.3;text-align:left}#swCard .swhold span.low{top:auto;bottom:8px}
#swCard .swcue{margin:8px 0 0;min-height:3em;font-size:14.5px;line-height:1.45}
#swCard .swkey{display:inline-flex;align-items:center;gap:6px;margin-right:12px;white-space:nowrap}#swCard .swkey i{width:22px;border-top:3px solid #E2483B}#swCard .swkey .w{border-top:3px dashed #2FA85F}
#swCard .swstops{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}#swCard .swstops .btn{padding:8px 12px}`;document.head.appendChild(c)}
const idle=L=>L.some(m=>m.marks.length)?'<span class="swkey"><i></i>Now</span><span class="swkey"><i class="w"></i>Goal</span> The video stops at each change.':'The video stops at each change and tells you what to do there.';
function html(n){const L=stops(n);if(!L.length)return'';
  return`<div class="swcue">${idle(L)}</div><div class="swstops" role="group" aria-label="Changes in this swing">${L.map((m,i)=>`<button class="btn num" type="button" data-swstop-at="${i}" aria-pressed="false">${esc(m.pos||'Change')} ${clock(m.t)}</button>`).join('')}<button class="btn" type="button" data-swfix aria-pressed="${on}">Stop at changes: ${on?'on':'off'}</button></div>`}
const box=v=>v.closest('.swm');
function draw(c,v,m){const r=c.getBoundingClientRect(),d=Math.min(3,window.devicePixelRatio||1),W=c.width=Math.round(r.width*d),H=c.height=Math.round(r.height*d),g=c.getContext('2d'),vw=v.videoWidth,vh=v.videoHeight;if(!W||!H||!vw)return;
  const q=crop(near(m,W>H),vw,vh,W,H);g.drawImage(v,q.x,q.y,q.w,q.h,q.dx,q.dy,q.w*q.k,q.h*q.k);
  const X=x=>q.dx+(x*vw-q.x)*q.k,Y=y=>q.dy+(y*vh-q.y)*q.k;g.lineCap='round';g.lineJoin='round';
  for(const k of m.marks){const[x0,y0,x1,y1]=[X(k.p[0]),Y(k.p[1]),X(k.p[2]),Y(k.p[3])],p=new Path2D();
    if(k.k==='ring')p.ellipse((x0+x1)/2,(y0+y1)/2,Math.abs(x1-x0)/2,Math.abs(y1-y0)/2,0,0,7);else{p.moveTo(x0,y0);p.lineTo(x1,y1)}
    const head=new Path2D();if(k.k==='arrow'){const a=Math.atan2(y1-y0,x1-x0),h=11*d;for(const s of[-.55,.55]){head.moveTo(x1,y1);head.lineTo(x1-h*Math.cos(a+s),y1-h*Math.sin(a+s))}}
    for(const[col,w]of[['rgba(0,0,0,.65)',6.5],[k.want?'#4ADE80':'#FF5A4D',3.5]]){g.strokeStyle=col;g.lineWidth=w*d;g.setLineDash(k.want?[9*d,8*d]:[]);g.stroke(p);g.setLineDash([]);g.stroke(head)}}
  return m.marks.length?m.marks.reduce((a,k)=>a+Y((k.p[1]+k.p[3])/2),0)/m.marks.length<H*.55:false}/* true: the marks are in the top part, so the words go below them */
function close(v){const s=st(v);clearTimeout(s.timer);s.timer=0;if(!s.layer)return;s.layer.remove();s.layer=null;const b=box(v);if(!b)return;b.querySelector('.swcue').innerHTML=idle(s.stops);b.querySelectorAll('[data-swstop-at]').forEach(x=>x.setAttribute('aria-pressed','false'))}
const go=v=>{close(v);v.play().catch(()=>{})};
/* freeze at stop i; auto = play on by itself after enough time to read it */
async function hold(v,i,auto){const s=st(v),m=s.stops[i],b=box(v);if(!m||!b)return;close(v);s.i=i+1;s.own=true;v.pause();const turn=s.turn=(s.turn||0)+1;
  try{if(Math.abs(v.currentTime-m.t)>.004||v.readyState<2){const p=new Promise(r=>{const f=()=>{clearTimeout(t);v.removeEventListener('seeked',f);r()},t=setTimeout(f,4000);v.addEventListener('seeked',f)});v.currentTime=m.t;await p}
    if(v.requestVideoFrameCallback)await Promise.race([new Promise(r=>v.requestVideoFrameCallback(r)),new Promise(r=>setTimeout(r,120))])}
  finally{if(s.turn===turn)s.own=false}
  if(s.turn!==turn||!v.isConnected||!v.paused)return;
  const l=s.layer=document.createElement('button');l.type='button';l.className='swhold';l.setAttribute('aria-label','Play on');l.innerHTML=`<canvas aria-hidden="true"></canvas><span>${esc(m.cue)}</span>`;l.onclick=e=>{e.stopPropagation();go(v)};v.parentElement.append(l);
  try{if(draw(l.firstChild,v,m))l.lastChild.classList.add('low')}catch(e){console.warn('swing marks',e)}
  const cue=b.querySelector('.swcue');cue.innerHTML=`<b>${esc(m.pos)} ${clock(m.t)}.</b> ${esc(m.more)}${m.marks.length?' <span class="muted">Red is now, dashed green is the goal.</span>':''}${auto?' <button class="swt" type="button">Stay here</button>':' <span class="muted">Tap the picture to play on.</span>'}`;
  b.querySelectorAll('[data-swstop-at]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.swstopAt===i)));
  if(auto){s.timer=setTimeout(()=>go(v),Math.min(6500,Math.max(3500,1200+330*(m.cue+" "+m.more).split(/\s+/).length)));
    cue.querySelector('button').onclick=e=>{e.stopPropagation();clearTimeout(s.timer);s.timer=0;e.target.outerHTML='<span class="muted">Tap the picture to play on.</span>'}}}
const noteOf=v=>window.__ccSwing?.notes.find(n=>n.id===v.closest('[data-note]')?.dataset.note);
const load=v=>{const s=st(v),n=noteOf(v),b=box(v);s.stops=b&&b.querySelector('.swstops')?stops(n):[];return s};
function watch(v){const s=st(v);cancelAnimationFrame(s.raf);const f=()=>{if(v.paused||!v.isConnected)return;const m=s.stops[s.i];if(on&&m&&v.currentTime>=m.t&&!v.seeking){hold(v,s.i,true);return}s.raf=requestAnimationFrame(f)};s.raf=requestAnimationFrame(f)}
const mine=e=>e.target.tagName==='VIDEO'&&e.target.closest('#swCard')?e.target:null;
const next=(s,t)=>{const i=s.stops.findIndex(m=>m.t>t+.004);return i<0?s.stops.length:i};
document.addEventListener('play',e=>{const v=mine(e);if(!v)return;const s=load(v),was=s.i;close(v);/* after a stop, go on to the next one even when two share a time */
  if(!(was>0&&s.stops[was-1]&&Math.abs(s.stops[was-1].t-v.currentTime)<.01))s.i=next(s,v.ended?0:v.currentTime);watch(v)},true);
document.addEventListener('seeking',e=>{const v=mine(e);if(!v)return;const s=st(v);if(s.own)return;s.turn=(s.turn||0)+1;close(v);s.i=next(s,v.currentTime);if(!v.paused)watch(v)},true);
Object.assign(api,{html,
  show(v,i){load(v);v.scrollIntoView({block:'center'});return hold(v,i,false)},
  /* the stop for a time in the note, or -1 */
  at:(n,t)=>stops(n).findIndex(m=>Math.abs(m.t-t)<.005),
  toggle(){on=!on;try{localStorage.setItem('cc_swfix',on?'1':'0')}catch(e){}document.querySelectorAll('#swCard [data-swfix]').forEach(b=>{b.setAttribute('aria-pressed',String(on));b.textContent='Stop at changes: '+(on?'on':'off')})}});
})();
