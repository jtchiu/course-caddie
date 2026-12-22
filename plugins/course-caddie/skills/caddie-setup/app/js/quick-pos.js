/* Faster yardage without GPS (Dec 12).
   1) Say or type where the ball is, in the Yards box on the phone or by talking in the Chat panel (cc:said event): "152, right rough", "laser 148",
      "20 ft", "3 wood, 215 left rough", "45 bunker", "holed". The ball goes on the hole at that distance from the pin, on the
      named side and lie, and the shot is logged: it closes the shot you logged with "Log this shot", or logs the shot you
      just hit (the club on the card, or the club you named) from where the ball was.
   2) After "Log this shot" the ball moves to where that club usually finishes (your own shot pattern: on-course carry and
      roll and your side miss, plus how your logged finishes have differed from these guesses), with Short / Long / Left /
      Right nudges and OK. Tapping the map still puts it anywhere. Menu item turns it off (LS cc_qpAuto).
   Uses window.__cc and window.__ccRR (js/round-review.js); the strip is js/shot-track.js. Shots that were auto-placed carry
   auto {at,f} in data/users/<id>/lists/shots. Exposes window.__ccPos {parse, findSpot, place, predict}. */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const C=()=>window.__cc,RR=()=>window.__ccRR,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const phone=()=>matchMedia('(max-width:900px)').matches&&document.body.classList.contains('mc-play');
const yd=d=>d<20?Math.round(d*3)+' ft':Math.round(d)+' yds';
const LIEW={fairway:'in the fairway',rough:'in the rough',sand:'in a bunker',trees:'in the trees',green:'on the green',water:'in the water',tee:'on the tee'};
const TYLIE=['fairway','rough','sand','trees','tee'];

/* ---------- reading what was said ---------- */
const NW={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9};
const nn=s=>NW[s]||+s;
const N='(\\d|one|two|three|four|five|six|seven|eight|nine)';
const CLUBS=[
  [/\b(driver)\b/,()=>'Driver'],
  [new RegExp(`\\b${N} ?(wood|w)\\b`),m=>nn(m[1])+'Wood'],
  [new RegExp(`\\b${N} ?(hybrid|hy|h|rescue)\\b`),m=>nn(m[1])+'Hybrid'],
  [new RegExp(`\\b${N} ?(iron|i)\\b`),m=>nn(m[1])+'Iron'],
  [/\b(pw|pitching wedge|pitching|p wedge)\b/,()=>'PitchingWedge'],
  [/\b(gw|gap wedge|aw|approach wedge)\b/,()=>'~gap'],
  [/\b(sw|sand wedge)\b/,()=>'~sand'],
  [/\b(lw|lob wedge)\b/,()=>'~lob'],
  [/\b(4[6-9]|5\d|6[0-4]) ?(degree|degrees|deg|°)? ?wedge\b|\b(4[6-9]|5\d|6[0-4]) ?(degree|degrees|deg|°)\b/,m=>(m[1]||m[3])+'Wedge']];
function parse(txt){
  const raw=String(txt||'').trim();let t=' '+raw.toLowerCase().replace(/[’']/g,'').replace(/(\d)\s*(yds?|yards?|y)\b/g,'$1 yds').replace(/(\d)\s*(ft|feet|foot|f)\b/g,'$1 ft').replace(/[,.;:!?()]/g,' ').replace(/\s+/g,' ')+' ';
  const o={raw};
  for(const[re,f]of CLUBS){const m=t.match(re);if(m){o.club=f(m);o.clubTxt=m[0].trim();t=t.replace(m[0],' ');break}}
  o.holed=/\b(holed|holed out|in the hole|in the cup|chip(ped)? in|made it|sank it|drained it|jarred it)\b/.test(t);
  const m=t.match(/\b(\d{1,3}(?:\.\d)?) ?(yds|ft)?(?= )/);
  if(m){o.D=+m[1];o.unit=m[2]||null}
  if(/\b(water|pond|lake|creek|hazard|splash|in the drink|wet)\b/.test(t))o.lie='water';
  else if(/\b(bunker|sand|trap|beach|waste)\b/.test(t))o.lie='sand';
  else if(/\b(trees?|woods|pines?|forest|jail|bush|bushes|scrub|native)\b/.test(t))o.lie='trees';
  else if(/\b(green|putting surface|dance floor|on in)\b/.test(t))o.lie='green';
  else if(/\b(rough|first cut|second cut|cut|fringe|apron|collar|thick|heavy)\b/.test(t))o.lie='rough';
  else if(/\b(fairway|fw|short grass|middle|center|centre|down the middle)\b/.test(t))o.lie='fairway';
  if(/\bleft\b/.test(t))o.side='left';else if(/\bright\b/.test(t))o.side='right';
  if(/\bpin high\b/.test(t))o.lng='pinhigh';else if(/\b(long|over|past|behind|beyond|through)\b/.test(t))o.lng='long';
  if(/\bpenalty\b/.test(t))o.pen=true;
  if(o.D!=null){const feet=o.unit==='ft'||(o.unit!=='yds'&&o.lie==='green');o.feet=feet;o.yds=feet?o.D/3:o.D}
  if(o.unit==='ft'&&!o.lie)o.lie='green';
  if(o.holed){o.lie='green';o.yds=0}
  if(o.yds==null)o.err='Say the yards to the pin first, like "152, right rough" or "laser 148".';
  else if(!o.holed&&(o.yds<0.3||o.yds>650))o.err='That distance looks off. Yards to the pin, or feet on the green.';
  return o}
/* a club said out loud to a club in the bag */
function clubOf(tok){const B=C()?.S?.clubs||[];if(!tok)return null;if(tok[0]!=='~')return B.find(c=>c.id===tok)||null;
  const W=B.map(c=>({c,l:+(/^(\d\d)Wedge/.exec(c.id)||[])[1]||(c.id==='PitchingWedge'?46:0)})).filter(x=>x.l);
  const want={'~gap':50,'~sand':55,'~lob':60}[tok];if(!W.length)return null;W.sort((a,b)=>Math.abs(a.l-want)-Math.abs(b.l-want));return Math.abs(W[0].l-want)<=4?W[0].c:null}

/* ---------- where on the hole ---------- */
function geo(){const c=C(),S=c.S,H=c.holeData(),h=H.h,P=S.pin,tee=h.tees[S.tee]||Object.values(h.tees)[0];
  let L=[tee,...(H.line||h.line).slice(1)];L=[...L.slice(0,-1),P];if(L.length<2)L=[tee,P];return{c,S,H,P,L}}
/* the point on the hole line (walking back from the pin) that is D yds from the pin, straight */
function onLine(g,D){const{c,L,P}=g;
  for(let i=L.length-1;i>0;i--){const a=L[i],b=L[i-1];if(c.dist(b,P)>=D&&c.dist(a,P)<=D){let lo=0,hi=1;
    for(let k=0;k<30;k++){const m=(lo+hi)/2,q=[a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m];if(c.dist(q,P)<D)lo=m;else hi=m}return[a[0]+(b[0]-a[0])*hi,a[1]+(b[1]-a[1])*hi]}}
  const t=L[0],dd=c.dist(t,P)||1;return[P[0]+(t[0]-P[0])/dd*D,P[1]+(t[1]-P[1])/dd*D]}
/* a spot D yds from the pin with the lie and side that were said; null lie = whatever the map says */
function findSpot(D,lie,side,lng){const g=geo(),{c,H,P}=g;D=Math.max(D,0.3);
  const base=onLine(g,D),w=[(base[0]-P[0])/D,(base[1]-P[1])/D],u=[-w[0],-w[1]],r=[u[1],-u[0]];
  const ring=[];for(let a=-180;a<180;a++){const v=c.rot(w,a*Math.PI/180),q=[P[0]+v[0]*D,P[1]+v[1]*D];ring.push({a,q,lat:(q[0]-P[0])*r[0]+(q[1]-P[1])*r[1],lie:c.lieAt(q,H)})}
  const sgn=side==='left'?-1:side==='right'?1:0;
  const win=lng==='long'?[110,180]:lng==='pinhigh'?[55,125]:[0,D<25?110:80];
  let C1=ring.filter(p=>Math.abs(p.a)>=win[0]&&Math.abs(p.a)<=win[1]&&(!sgn||Math.sign(p.lat)===sgn||(Math.abs(p.lat)<1&&lie!=='rough')));
  const want=lie&&lie!=='tee'?lie:null;
  const tgt=lng==='long'?180:lng==='pinhigh'?90:0,ang=p=>Math.abs(Math.abs(p.a)-tgt);
  let M=want?C1.filter(p=>p.lie===want):C1;
  if(!M.length&&(want==='sand'||want==='trees'||want==='water')&&!lng)M=ring.filter(p=>Math.abs(p.a)<=120&&p.lie===want&&(!sgn||Math.sign(p.lat)===sgn));/* wider for a hazard near the green */
  if(want==='green'&&!M.length)M=ring.filter(p=>p.lie==='green'&&(!sgn||Math.sign(p.lat)===sgn));
  if(M.length){let pick;
    if(!want&&!sgn){const fw=M.filter(p=>p.lie==='fairway'&&Math.abs(p.lat)<=30).sort((a,b)=>ang(a)-ang(b))[0];pick=fw||M.slice().sort((a,b)=>ang(a)-ang(b))[0]}/* laser, no lie said: the fairway near the line, else the line */
    else if(!want&&sgn)pick=M.slice().sort((a,b)=>Math.abs(Math.abs(a.lat)-12)-Math.abs(Math.abs(b.lat)-12))[0];/* "152 right": a dozen yds right */
    else if(want==='fairway'&&sgn){const lats=M.map(p=>Math.abs(p.lat)),mid=(Math.min(...lats)+Math.max(...lats))/2;pick=M.slice().sort((a,b)=>Math.abs(Math.abs(a.lat)-mid)-Math.abs(Math.abs(b.lat)-mid))[0]}
    else{M=M.slice().sort((a,b)=>ang(a)-ang(b));pick=M[0];
      if(want==='rough'||want==='trees'){const deeper=M.find(p=>Math.abs(p.lat)>=Math.abs(pick.lat)+5&&ang(p)<ang(pick)+25);if(deeper)pick=deeper}}
    return{pt:pick.q,lie:pick.lie,found:true}}
  if(want==='sand'||want==='trees')return{typed:true,pt:base,lie:want,found:false};/* not on this map at that distance */
  const off={rough:25,water:0,green:0,fairway:0}[want]??(sgn?12:0);
  let q=[base[0]+r[0]*sgn*off,base[1]+r[1]*sgn*off];if(lng==='long')q=[P[0]+u[0]*D,P[1]+u[1]*D];
  const dd=c.dist(q,P)||1;q=[P[0]+(q[0]-P[0])/dd*D,P[1]+(q[1]-P[1])/dd*D];
  return{pt:q,lie:c.lieAt(q,H),found:false}}

/* ---------- moving the ball (same steps as a map tap) ---------- */
function moveBall(pt){const S=C().S;(S.hist||(S.hist=[])).push({ball:[...S.ball],pin:[...S.pin]});if(S.hist.length>30)S.hist.shift();const u=$('#undoBtn');if(u)u.hidden=false;
  S.ball=[...pt];S.sel=null;S.aimAt=null;S.gps=null;$('#modeBall')?.click()}
function setTyped(D,lie){if(lie==='green'){const S=C().S;S.typed={D:Math.max(1,Math.round(D*10)/10),lie:'fairway'};S.cache=null;S.ball=[0,0];S.pin=[0,S.typed.D];S.sel=null;S.aimAt=null;S.gps=null;const x=$('#tyX');if(x)x.hidden=false;$('#modeBall')?.click();return}/* on the green: a typed green around the pin, so the caddie says putt */
  $('#tyD').value=Math.max(5,Math.round(D));$('#tyLie').value=TYLIE.includes(lie)?lie:'fairway';const F=$('#typedF');if(F.requestSubmit)F.requestSubmit();else F.dispatchEvent(new Event('submit',{cancelable:true}))}

/* ---------- logging ---------- */
let quiet=false;/* while a said shot is being logged, don't auto-place it */
async function logNew(club){const rr=RR();rr.entry();const lb=$('#slog [data-k=log]');if(!lb)return null;const x=rr.ctx();const n0=rr.holeShots(x.hk).length;
  if(club&&rr.R.pick&&(C().S.lastRes||[]).some(q=>q.club.id===club.id&&!q.manual)){rr.R.pick.club=club.id;rr.R.pick.touched=true}
  quiet=true;try{lb.click();
  for(let i=0;i<120;i++){const L=rr.holeShots(x.hk);if(L.length>n0&&!L[L.length-1].end){const s=L[L.length-1];if(club&&s.clubId!==club.id){s.club=club.name;s.clubId=club.id}return s}await sleep(25)}
  return null}finally{quiet=false}}
async function place(txt){const p=parse(txt);if(p.err)return{ok:false,msg:p.err};
  const c=C(),S=c?.S,rr=RR();if(!S?.course||!rr)return{ok:false,msg:'Open a course on Play first.'};
  let x=rr.ctx();if(!x)return{ok:false,msg:'Open a course on Play first.'};
  clearQ();
  const club=p.club?clubOf(p.club):null,msgs=[];if(p.club&&!club)msgs.push(`${p.clubTxt} isn't in your bag, so the club on the card was logged.`);
  let L=rr.holeShots(x.hk),pend=L[L.length-1];if(pend&&pend.end)pend=null;
  if(pend&&club&&pend.clubId!==club.id){pend.club=club.name;pend.clubId=club.id}
  if(!pend&&x.lie!=='green'&&(S.lastRes||[]).some(q=>!q.putt))pend=await logNew(club);
  if(p.holed){if(!pend)return{ok:false,msg:'Nothing to mark as holed. On the green, log your putts.'};
    pend.end={holed:true,d:0,v:0,at:S.typed?null:[...S.pin],said:p.raw};await rr.put(pend);rr.rv();return{ok:true,msg:`Shot ${pend.n} holed.`}}
  const D=p.yds;let spot=null,typed=!!S.typed;
  if(!typed){spot=findSpot(D,p.lie,p.side,p.lng);if(spot.typed)typed=true}
  const lie=p.lie||(spot&&!typed?spot.lie:(S.typed?.lie||'fairway'));
  if(pend){pend.end={lie,d:Math.round(D*10)/10,v:rr.E(c,lie,D),at:typed||lie==='water'?null:[...spot.pt],said:p.raw};
    if(lie==='water'||p.pen){pend.tags=[...(pend.tags||[]).filter(t=>t!=='good'),'penalty'];if(lie!=='water')pend.pen=1}
    await rr.put(pend);rr.rv()}
  if(typed){if(!S.typed&&spot?.typed)msgs.push(`No ${lie==='sand'?'bunker':'trees'} on this map ${Math.round(D)} yds out, so the caddie plays it as typed yards from ${lie==='sand'?'a bunker':'the trees'}.`);setTyped(D,lie)}
  else{moveBall(spot.pt);if(lie==='water')msgs.push('Penalty added. Tap the map where you drop.');else if(p.lie&&spot.lie!==p.lie)msgs.push(`The map shows ${spot.lie} there; your call (${p.lie}) is what's logged.`)}
  return{ok:true,shot:pend,lie,D,extra:msgs.length>0,msg:(pend?`Shot ${pend.n} (${pend.club}) finished ${yd(D)} out, ${LIEW[lie]||lie}${p.side&&lie!=='green'?' on the '+p.side:''}.`:`Ball placed ${yd(D)} out, ${LIEW[lie]||lie}.`)+(msgs.length?' '+msgs.join(' '):'')}}

/* ---------- auto-place after "Log this shot" ---------- */
let Q=null,armed=null,note=null;
const auto=()=>LSg('cc_qpAuto',true);
function clearQ(){if(Q){Q=null;draw()}}
/* where shots with this club have finished compared with the auto guess, in the shot's own frame [along, right]; shrunk toward 0 */
function bias(clubId){const L=(window.__ccShots?.list?.()||[]).filter(s=>s.clubId===clubId&&s.auto?.at&&s.auto.f&&s.end?.at).slice(-12);if(L.length<3)return[0,0];
  let a=0,b=0;for(const s of L){const d=[s.end.at[0]-s.auto.at[0],s.end.at[1]-s.auto.at[1]],f=s.auto.f,r=[f[1],-f[0]];a+=d[0]*f[0]+d[1]*f[1];b+=d[0]*r[0]+d[1]*r[1]}
  const k=1/(L.length+3);return[Math.max(-25,Math.min(25,a*k)),Math.max(-20,Math.min(20,b*k))]}
function predict(res,s){const L=(res||[]).filter(q=>!q.putt&&q.club.id===s.clubId&&q.ends?.length);const r=(s.aim==='mine'?L.find(q=>q.manual):L.find(q=>!q.manual))||L[0];if(!r)return null;
  const E=r.ends,m=[E.reduce((a,p)=>a+p[0],0)/E.length,E.reduce((a,p)=>a+p[1],0)/E.length];let best=E[0],bd=1e9;for(const p of E){const d=Math.hypot(p[0]-m[0],p[1]-m[1]);if(d<bd){bd=d;best=p}}
  const f=r.f,rv=[f[1],-f[0]],ty=!!C().S.typed,[ba,bs]=ty?[0,0]:bias(s.clubId);
  /* the caddie's finishes already allow for the lie (club.lk); trees on a map count as rough there, so take the rest of the punch off here */
  const k=ty?1:({rough:.94,sand:.88,trees:.75}[s.lie]||1)/(r.club.lk||1),B=s.at||[0,0];if(k<1)best=[B[0]+(best[0]-B[0])*k,B[1]+(best[1]-B[1])*k];
  return{pt:[best[0]+f[0]*ba+rv[0]*bs,best[1]+f[1]*ba+rv[1]*bs],f,r,learned:Math.abs(ba)+Math.abs(bs)>=1}}
async function autoPlace(s,A){const c=C(),S=c.S,pr=predict(A.res,s);if(!pr)return;const H=A.H;
  const step=pr.r.club.total>=100?5:pr.r.club.total>=50?3:2;
  Q={id:s.id,hk:s.hk,typed:!!S.typed,start:A.ball,prevTyped:S.typed?{...S.typed}:null,H,P:A.pin,f:pr.f,pt:pr.pt,club:s.club,step,al:0,lt:0,learned:pr.learned};
  s.auto={at:Q.typed?null:[...pr.pt],f:pr.f};await RR().put(s);
  apply()}
function qLie(){return C().lieAt(Q.pt,Q.H)}
function qD(){return C().dist(Q.pt,Q.P)}
function apply(){if(!Q)return;const lie=qLie(),D=qD();
  if(Q.typed)setTyped(D,lie);else moveBall(Q.pt);draw()}
function nudge(k){if(!Q)return;const f=Q.f,r=[f[1],-f[0]],s=Q.step,v=k==='long'?[f[0]*s,f[1]*s]:k==='short'?[-f[0]*s,-f[1]*s]:k==='right'?[r[0]*s,r[1]*s]:[-r[0]*s,-r[1]*s];
  Q.pt=[Q.pt[0]+v[0],Q.pt[1]+v[1]];if(k==='long')Q.al+=s;if(k==='short')Q.al-=s;if(k==='right')Q.lt+=s;if(k==='left')Q.lt-=s;apply()}
async function confirmQ(){if(!Q)return;const rr=RR(),s=rr.R.shots.find(q=>q.id===Q.id);if(!s){clearQ();return}const lie=qLie(),D=qD();
  s.end={lie,d:Math.round(D*10)/10,v:rr.E(C(),lie,D),at:Q.typed?null:[...Q.pt]};if(lie==='water'&&!s.tags?.includes('penalty'))s.tags=[...(s.tags||[]).filter(t=>t!=='good'),'penalty'];
  Q=null;await rr.put(s);rr.rv();draw()}

/* ---------- the strip in the phone card (above the shot-track strip) ---------- */
{const st=document.createElement('style');st.textContent=`
#qpM:empty{display:none}#qpM{padding:0 2px 8px}
#qpM .qph{font-size:14px;line-height:1.35}#qpM .qph .muted{color:var(--mute)}
#qpM .qpN{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) minmax(0,1.15fr);gap:6px;margin-top:8px}
#qpM .qpN button{min-height:40px;padding:2px 4px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);font:inherit;font-size:14px;font-weight:500;cursor:pointer}
#qpM .qpN button.pri{background:var(--acc);border-color:var(--acc);color:var(--accInk);font-weight:600}
#qpM .qpNote{font-size:14px;line-height:1.35;color:var(--mute)}
body.qp-pend #stM .sth{display:none}body.qp-pend #stM .stS{margin-top:0}
#mcTy #mcTyLie{display:none}#mcTy{grid-template-columns:minmax(0,1fr) auto;row-gap:6px}
#mcTy .qpHint{grid-column:1/-1;font-size:13px;line-height:1.35;color:var(--mute);margin:0}#mcTy .qpHint.err{color:var(--bad)}
`;document.head.appendChild(st)}
function host(){const mc=$('#mc');if(!mc)return null;let m=$('#qpM');const anchor=$('#stM')||mc.querySelector('.mcFoot');if(!anchor)return null;
  if(!m){anchor.insertAdjacentHTML('beforebegin','<div id="qpM" aria-live="polite"></div>');m=$('#qpM')}else if(m.nextElementSibling!==anchor)anchor.before(m);return m}
function draw(){const m=host();document.body.classList.toggle('qp-pend',!!Q);if(!m)return;
  if(Q){const lie=qLie(),D=qD(),nud=[Q.al?Math.abs(Q.al)+(Q.al>0?' long':' short'):'',Q.lt?Math.abs(Q.lt)+(Q.lt>0?' right':' left'):''].filter(Boolean).join(' and ');
    m.innerHTML=`<div class="qph">${nud?`Moved ${esc(nud)}:`:`Placed where your ${esc(Q.club)} usually finishes${Q.learned?' on the course':''}:`} <b>${esc(yd(D))}</b> to the pin, ${esc(LIEW[lie]||lie)}. <span class="muted">Nudge it, tap the map, or OK.</span></div>
<div class="qpN" role="group" aria-label="Move the ball ${Q.step} yds"><button type="button" data-qp="short" aria-label="${Q.step} yds shorter">Short</button><button type="button" data-qp="long" aria-label="${Q.step} yds longer">Long</button><button type="button" data-qp="left" aria-label="${Q.step} yds left">Left</button><button type="button" data-qp="right" aria-label="${Q.step} yds right">Right</button><button type="button" class="pri" data-qp="ok">OK</button></div>`;return}
  if(note&&Date.now()-note.t<9000){m.innerHTML=`<div class="qpNote">${esc(note.msg)}</div>`;return}
  m.innerHTML=''}
function flash(msg){note={msg,t:Date.now()};draw();setTimeout(draw,9100)}
document.addEventListener('click',e=>{const b=e.target.closest('#qpM [data-qp]');if(!b)return;const k=b.dataset.qp;if(k==='ok')confirmQ();else nudge(k)});

/* arm on the shot log's Log button (phone "Log this shot" clicks it), then place once the new shot exists */
document.addEventListener('click',e=>{if(!e.target.closest('#slog [data-k=log]'))return;const S=C()?.S;if(!S||!phone()||!auto()||quiet)return;
  const x=RR()?.ctx();if(!x)return;armed={t:Date.now(),hk:x.hk,n:RR().holeShots(x.hk).length+1,ball:[...S.ball],pin:[...S.pin],res:S.lastRes,H:C().holeData()}},true);
addEventListener('cc:shots',()=>{const rr=RR();if(!rr)return;
  if(armed&&Date.now()-armed.t<5000){const L=rr.holeShots(armed.hk),s=L.find(q=>q.n===armed.n);if(s&&!s.end&&!s.auto){const A=armed;armed=null;autoPlace(s,A);return}}
  if(Q){const s=rr.R.shots.find(q=>q.id===Q.id);
    if(!s){const S=C().S;if(Q.typed&&Q.prevTyped)setTyped(Q.prevTyped.D,Q.prevTyped.lie);else if(!Q.typed)moveBall(Q.start);Q=null}/* Undo took the shot away: ball back where it was hit from */
    else if(s.end)Q=null}
  draw()});
/* a new hole or course drops a guess nobody confirmed (the shot stays open, as before) */
{const rec=$('#rec');if(rec)new MutationObserver(()=>{if(Q){const x=RR()?.ctx();if(!x||x.hk!==Q.hk)Q=null}draw()}).observe(rec,{childList:true})}

/* menu switch */
{const ul=$('#mcMenu ul');if(ul){ul.querySelector('[data-go="tee"]')?.closest('li')?.insertAdjacentHTML('beforebegin','<li><button data-qpt>Place ball after Log this shot <span id="qpMenuNm"></span></button></li>');
  const nm=()=>{const s=$('#qpMenuNm');if(s)s.textContent=auto()?'On':'Off'};nm();
  $('#mcMenu').addEventListener('click',e=>{if(!e.target.closest('[data-qpt]'))return;LSs('cc_qpAuto',!auto());nm();if(!auto())clearQ()})}}

/* ---------- the Yards box: say or type it ---------- */
const inp=$('#mcTyD'),form=$('#mcTy');
if(inp&&form){inp.type='text';inp.inputMode='text';inp.removeAttribute('min');inp.removeAttribute('max');inp.setAttribute('enterkeyhint','go');inp.setAttribute('autocapitalize','off');inp.setAttribute('autocorrect','off');inp.setAttribute('spellcheck','false');
  inp.placeholder='152, right rough';inp.setAttribute('aria-label','Where is your ball? Yards to the pin, then lie and side');
  form.insertAdjacentHTML('beforeend','<p class="qpHint" id="qpHint">Yards to the pin, lie and side: "152 right rough", "laser 148", "20 ft". Add the club if it wasn’t the caddie’s: "3 wood 215 left".</p>');
  const hint=$('#qpHint'),H0=hint.textContent;
  const close=()=>{form.hidden=true;$('#mcYds')?.setAttribute('aria-pressed','false');inp.blur();hint.textContent=H0;hint.classList.remove('err')};
  form.onsubmit=async e=>{e.preventDefault();const v=inp.value.trim();if(!v){inp.focus();return}
    const r=await place(v);if(!r.ok){hint.textContent=r.msg;hint.classList.add('err');inp.focus();return}
    inp.value='';close();if(r.extra||!r.shot)flash(r.msg)};
  $('#mcYds')?.addEventListener('click',()=>{hint.textContent=H0;hint.classList.remove('err')});}

/* ---------- talking: the Chat panel (js/caddie-talk.js) fires cc:said before asking the caddie; a position is handled here ---------- */
const POS=/^\s*(laser(ed)?\s+|i'?m\s+|im\s+|i\s+have\s+|got\s+|(\d|one|two|three|four|five|six|seven|eight|nine)\s*(iron|wood|hybrid|i|w|h)\s+|driver\s+|(pw|gw|sw|lw)\s+)?\d{1,3}\s*(y|yds?|yards?|ft|feet)?\b[\s,.a-z']*$/i;
document.addEventListener('cc:said',e=>{const d=e.detail||{},v=String(d.text||''),S=C()?.S;if(d.handled||!S?.course||v.length>70)return;
  if(d.hole!=null&&+d.hole!==S.hole)return;if(!POS.test(v.replace(/,/g,' ')))return;const p=parse(v);if(p.err||(!p.lie&&!p.side&&!p.holed&&!/laser/i.test(v)&&!p.unit))return;
  d.handled=true;d.tags=['shot'];d.reply=`Logged: ${p.holed?'holed':yd(p.yds)+(p.lie?', '+(LIEW[p.lie]||p.lie):'')+(p.side&&p.lie!=='green'?' on the '+p.side:'')}. Ball moved on the map.`;
  try{e.preventDefault()}catch(_){}
  setTimeout(()=>place(v).then(r=>{if(!r.ok||r.extra||!r.shot)flash(r.msg)}),0)});

window.__ccPos={parse,findSpot,place,predict,bias,get pending(){return Q}};
draw();
})();
