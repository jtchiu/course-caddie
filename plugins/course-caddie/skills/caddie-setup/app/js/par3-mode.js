/* Par-3 mode (Dec 11, for Cypress Links): on a course where every hole is a par 3, the phone drawer becomes one tee card per hole.
   Card: club (partial wedges named by swing), the FLY distance (a partial's full-swing total is no use on a 13-yd green),
   the aim, the safe side of the green (from water and sand around it), and one row of taps at a time: score, putts, then how the tee shot missed the green (skipped when score - putts = 1).
   A score tap starts the live round if none is on (window.__ccRound.start(), same liverounds doc, so recap and pace keep
   working) and moves to the next tee; the last score opens the finish screen (window.__ccFinish.open, js/finish-round.js). The map keeps the drawer-B conventions (shotFrame, dispersion plates); par-3 mode adds a
   dashed accent arc just outside the green on the safe side.
   Off the tee (ball moved for a chip) the normal drawer comes back. Menu: "Par-3 card" on/off (LS cc_p3off).
   Phones only (under 900px), loaded after mobile-round.js and round-plan.js; desktop untouched. */
(()=>{
const Q=s=>document.querySelector(s),mq=matchMedia('(max-width:900px)'),C=()=>window.__cc||{},S=()=>C().S;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const css=`
#p3{display:none}
@media(max-width:900px){
 body.mc-p3 #mcBody,body.mc-p3 .mcFoot,body.mc-p3 #rpStrip,body.mc-p3 #mcNextBtn,body.mc-p3 #mcYds,body.mc-p3 #mcTy{display:none!important}
 body.mc-p3 #p3{display:block}
 #p3 .mcDist .t b{font-size:clamp(22px,6.4vw,26px)}
 .p3Aim{margin-top:10px;font-size:15px;line-height:1.35;min-height:calc(2em*1.35)}
 .p3Aim b{font-weight:600;color:var(--acc)}
 .p3Sc{margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}
 .p3K{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:13px;color:var(--mute);margin-bottom:8px}
 .p3K b{color:var(--ink);font-weight:600;font-size:15px;font-variant-numeric:tabular-nums}
 .p3K button{border:0;background:transparent;padding:0;min-height:32px;font:inherit;color:var(--acc);font-weight:600;cursor:pointer}
 .p3Row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
 .p3Row button{min-height:52px;border:1px solid var(--line);border-radius:14px;background:transparent;font-size:20px;font-weight:500;color:var(--ink);cursor:pointer;font-variant-numeric:tabular-nums}
 .p3Row button.par{border-color:var(--acc)}
 .p3Row button[aria-pressed=true]{border:1.5px solid var(--acc);background:var(--acc);color:var(--accInk);font-weight:600}
 .p3Row+.p3Row{margin-top:8px}
 .p3Gm button{font-size:16px}
 .p3Sum{display:flex;flex-wrap:wrap;gap:6px;margin:-2px 0 8px}
 .p3Sum button{min-height:32px;padding:0 12px;border:0;border-radius:99px;background:var(--soft);font:inherit;font-size:14px;color:var(--ink);cursor:pointer}
}
@media(max-width:900px) and (max-height:640px){.p3Row button{min-height:44px}.p3Aim{min-height:0}}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const mc=Q('#mc');if(!mc)return;
const box=document.createElement('div');box.id='p3';box.setAttribute('aria-live','polite');mc.insertBefore(box,Q('#mcBody'));
const CHEV='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

const isP3=c=>!!c?.holes?.length&&c.holes.every(h=>h.par===3);
const onTee=()=>{const s=S(),h=s?.course?.holes?.[s.hole-1];if(!h||!s.ball||s.typed)return false;return C().atTee?C().atTee(s.ball,h):Object.values(h.tees).some(t=>Math.hypot(t[0]-s.ball[0],t[1]-s.ball[1])<12)};
const active=()=>mq.matches&&document.body.classList.contains('mc-play')&&isP3(S()?.course)&&!LSg('p3off',false);

/* the club as a golfer says it: partial wedges get their swing; fly = carry of this swing, full = the full swing's carry */
function clubInfo(c){const s=S(),full=s?.clubs||[];
  if(c.swing&&c.base){const b=full.find(x=>x.id===c.base);return{name:c.name,fly:Math.round(c.carry),full:b?Math.round(b.carry):null}}
  if(c.partial&&c.fly){const k=c.fly/(c.carry||c.fly),sw=k>=.9?'smooth':k>=.72?'¾ swing':k>=.5?'half swing':'short swing';
    return{name:c.name.replace(/ partial$/,'')+', '+sw,fly:Math.round(c.fly),full:Math.round(c.carry)}}
  return{name:c.name,fly:Math.round(c.carry||0),tot:Math.round(c.total||0)}}

/* safe side: walk out from the pin (left, right, short, long; +-20 deg fans) to the green edge, then on to water or sand */
function sides(){const s=S(),H=C().holeData?.(),lie=C().lieAt;if(!s||!H||!lie)return null;const B=s.ball,P=s.pin,D=Math.hypot(P[0]-B[0],P[1]-B[1]);if(D<5)return null;
  const u=[(P[0]-B[0])/D,(P[1]-B[1])/D],rot=(v,a)=>{const c=Math.cos(a),n=Math.sin(a);return[v[0]*c-v[1]*n,v[0]*n+v[1]*c]};
  const base={L:[-u[1],u[0]],R:[u[1],-u[0]],F:[-u[0],-u[1]],Bk:u},out={};
  for(const[k,v0]of Object.entries(base)){let best=null;
    for(const a of[-20,0,20]){const v=rot(v0,a*Math.PI/180);let e=null;
      for(let d=1;d<=60;d++){const q=[P[0]+v[0]*d,P[1]+v[1]*d],l=lie(q,H);if(e==null&&l!=='green')e=d;if(e!=null&&(l==='water'||l==='sand')){const g=d-e;if(!best||g<best.gap||(g===best.gap&&l==='water'))best={type:l,gap:g,edge:e};break}}}
    out[k]=best&&best.gap<=20?best:null}
  return out}
const word=t=>t==='water'?'water':'a bunker';
function safeTxt(sel){const o=sides();if(!o)return'';const near=[];
  const lat=o.L&&!o.R?'right':o.R&&!o.L?'left':o.L&&o.R?(o.L.gap>o.R.gap+3?'left':o.R.gap>o.L.gap+3?'right':''):'';
  const dep=o.Bk&&!o.F?'short':o.F&&!o.Bk?'long':'';
  const say=(h,side)=>`${word(h.type)} ${h.gap<2?'right beside':Math.max(1,h.gap)+' yds'} ${side==='F'?(h.gap<2?'the front of':'short of'):side==='Bk'?(h.gap<2?'the back of':'past'):side==='L'?(h.gap<2?'the left of':'left of'):(h.gap<2?'the right of':'right of')} the green`;
  for(const k of['L','R','F','Bk'])if(o[k])near.push(say(o[k],k));
  if(!near.length)return{side:'',txt:'<b>No water or sand near this green.</b> Short of the pin is the easy miss.'};
  const side=[lat,dep].filter(Boolean),why=near.slice(0,2).join(', ');
  if(!side.length)return{side:'',txt:`<b>Hit the middle:</b> ${esc(why)}.`};
  /* the aim can point at the hazard side when the shots curve away from it: say where they centre */
  let ctr='';const s=S(),E=sel?.ends||[];if(lat&&E.length&&s){const P=s.pin,B=s.ball,D=Math.hypot(P[0]-B[0],P[1]-B[1]),r=[(P[1]-B[1])/D,-(P[0]-B[0])/D],off=E.reduce((a,e)=>a+(e[0]-P[0])*r[0]+(e[1]-P[1])*r[1],0)/E.length,a=sel.a||0;
    if((lat==='left'&&a>0)||(lat==='right'&&a<0)){const n=Math.round(Math.abs(off));ctr=n<2?' The aim allows for your curve: your shots centre on the pin.':` The aim allows for your curve: your shots centre ${n} yds ${off>0?'right':'left'} of the pin.`}}
  return{side,txt:`<b>Safe side is ${side.join(' and ')}:</b> ${esc(why)}.${ctr}`}}

/* live round: start one on the first score tap (round-plan.js keeps it, in the same liverounds doc) */
const R=()=>window.__ccRound;
function live(){const L=R()?.live,s=S();return L&&!L.done&&s?.course&&L.course===s.course.id?L:null}
function scoreLine(){const L=live();if(!L)return'';const done=L.holes.filter(h=>L.scores[h.n]!=null);if(!done.length)return'';
  const tot=done.reduce((a,h)=>a+L.scores[h.n],0),par=done.reduce((a,h)=>a+h.par,0),d=tot-par,dt=d===0?'E':(d>0?'+':'')+d;
  return done.length===L.holes.length?`Final <b>${tot}</b> (${dt}) · <button type="button" id="p3Card">Card</button>`:`Thru ${done.length} · <b>${dt}</b> (${tot})`}

/* per hole, one row at a time: score, then putts, then how the tee shot missed the green.
   On a par 3, score - putts = 1 means the tee shot was on the green, so the miss row is skipped. Putts and misses ride on the
   live round doc (LIVE.putts{n}, LIVE.green{n}: short|long|left|right|hit), saved by round-plan.js with the scores. */
let more=false,advT=0,force=null,forceN=null;
const GM=[['short','Short'],['long','Long'],['left','Left'],['right','Right']],gmW={short:'short',long:'long',left:'left',right:'right',hit:'on the green'};
function holeState(L,n){const sc=L?.scores?.[n],pu=L?.putts?.[n],gm=L?.green?.[n];
  const needG=sc!=null&&pu!=null&&!(sc===1||sc-pu===1);
  let step=sc==null?'score':pu==null?'putts':needG&&!gm?'green':'done';if(force&&forceN===n)step=force;
  return{sc,pu,gm:needG?gm:sc!=null&&pu!=null?'hit':null,needG,step}}
function render(){const on=active()&&onTee();document.body.classList.toggle('mc-p3',on);if(!on){box.innerHTML='';drawArc();return}
  const s=S(),Rs=s.lastRes,h=s.course.holes[s.hole-1];
  if(!s.clubs?.length||!Rs?.length){box.innerHTML='';document.body.classList.remove('mc-p3');return}
  const top=Rs[0],sel=Rs.find(r=>r.club.id===s.sel)||top,ci=clubInfo(sel.club),many=Rs.filter(r=>!r.manual).length>1;
  let aim=sel===top?(Q('#rec .aim')?.textContent||''):'';if(!aim){const a=sel.a||0,y=Math.round(Math.tan(Math.abs(a)*Math.PI/180)*sel.D);aim=y<2?'Aim at the pin':`Aim ${y} yds ${a>0?'right':'left'} of the pin`}
  aim=aim.replace(/^Fly it about \d+ yds\.\s*/,'').replace(/\.?\s*$/,'.');
  const sf=safeTxt(sel);
  const dist=`<div class="mcDist"><div class="c"><b>${ci.fly}</b>fly</div>${ci.full?`<div class="t"><b>${ci.full}</b>full swing</div>`:ci.tot&&ci.tot-ci.fly>=3?`<div class="t"><b>${ci.tot}</b>total</div>`:''}</div>`;
  const n=s.hole,L=live(),H=holeState(L,n),par=h?.par||3;
  const chip=(k,v,lab,on,cls='')=>`<button type="button" data-${k}="${v}" class="${cls}" aria-pressed="${!!on}">${lab}</button>`;
  let label,row;
  if(H.step==='score'){const big=H.sc!=null&&(H.sc>5||H.sc===1);label=`Score on ${n}`;
    row=`<div class="p3Row" role="group" aria-label="Strokes on hole ${n}">${[2,3,4,5].map(v=>chip('p3',v,v,H.sc===v,v===par?'par':'')).join('')}<button type="button" data-p3more aria-expanded="${more||big}" aria-pressed="${big}">${big?H.sc===1?'Ace':H.sc:'6+'}</button></div>`+
      (more||big?`<div class="p3Row" role="group" aria-label="More scores">${[1,6,7,8,9].map(v=>chip('p3',v,v===1?'Ace':v,H.sc===v)).join('')}</div>`:'')}
  else if(H.step==='putts'){label=`Putts on ${n}`;row=`<div class="p3Row" role="group" aria-label="Putts on hole ${n}">${[0,1,2,3,4].map(v=>chip('p3p',v,v===4?'4+':v,H.pu===v,v===2?'par':'')).join('')}</div>`}
  else if(H.step==='green'){label='Tee shot missed the green';row=`<div class="p3Row p3Gm" role="group" aria-label="How the tee shot missed the green">${GM.map(([v,l])=>chip('p3g',v,l,H.gm===v)).join('')}${chip('p3g','hit','On',H.gm==='hit')}</div>`}
  else{label='Hole done';row=''}
  const sum=H.sc!=null?`<div class="p3Sum"><button type="button" data-p3edit="score">${H.sc===1?'Ace':H.sc}</button>${H.pu!=null?`<button type="button" data-p3edit="putts">${H.pu} putt${H.pu===1?'':'s'}</button>`:''}${H.pu!=null&&H.gm?`<button type="button" data-p3edit="green">${H.gm==='hit'?'hit the green':'missed '+gmW[H.gm]}</button>`:''}</div>`:'';
  box.innerHTML=`<div class="mcCarry mcB"><button class="mcClubB" id="p3Club" ${many?`aria-haspopup="dialog" aria-label="${esc(ci.name)}. Compare clubs"`:'disabled'}>${esc(ci.name)}${many?`<i>${CHEV}</i>`:''}</button>${dist}</div>
<div class="p3Aim">${esc(aim)}${sf?' '+sf.txt:''}</div>
<div class="p3Sc"><div class="p3K"><span>${label}</span><span>${scoreLine()}</span></div>${sum}${row}</div>`;
  drawArc(sf)}
/* round-plan.js saves LIVE (all of it) when setScore fills a hole: re-set one score to save putts and misses too */
function persist(L){const n=L.holes.find(h=>L.scores[h.n]!=null)?.n;if(n==null)return;const v=L.scores[n];delete L.scores[n];R().setScore(n,v)}
function next(L,n,c){clearTimeout(advT);const nx=c.holes.find(h=>h.n>n&&L.scores[h.n]==null);
  if(nx)advT=setTimeout(()=>{if(S()?.hole===n)C().goHole?.(c.id,nx.n)},500);
  else if(L.holes.every(h=>L.scores[h.n]!=null)&&window.__ccFinish)advT=setTimeout(()=>{const L2=live();if(L2&&L2.holes.every(h=>L2.scores[h.n]!=null))window.__ccFinish.open(L2)},500)}/* js/finish-round.js */
box.addEventListener('click',e=>{const t=e.target;
  if(t.closest('#p3Club:not([disabled])')){Q('#mcClubB')?.click();return}/* mobile-round's compare sheet */
  if(t.closest('#p3Card')){R()?.open?.();return}
  if(t.closest('[data-p3more]')){more=!more;render();return}
  const s=S(),n=s.hole,c=s.course;
  const ed=t.closest('[data-p3edit]');if(ed){clearTimeout(advT);force=ed.dataset.p3edit;forceN=n;render();return}
  const b=t.closest('[data-p3],[data-p3p],[data-p3g]');if(!b)return;
  let L=live();if(!L&&R()?.start){R().start();L=live()}if(!L){toast('Could not start the round. Open Today from the menu to start it.');return}
  L.putts=L.putts||{};L.green=L.green||{};
  if(b.dataset.p3!=null){const v=+b.dataset.p3;more=false;if(L.scores[n]!==v){delete L.scores[n];R().setScore(n,v)}/* setScore fills an empty hole and saves */
    if(L.putts[n]!=null&&L.putts[n]>=v)delete L.putts[n]}
  else if(b.dataset.p3p!=null){const v=+b.dataset.p3p;L.putts[n]=Math.min(v,Math.max(0,(L.scores[n]||9)-1));persist(L)}
  else{L.green[n]=b.dataset.p3g;persist(L)}
  force=null;const H=holeState(L,n);if(H.pu!=null&&!H.needG&&L.green[n]!=='hit'){L.green[n]='hit';persist(L)}render();if(H.step==='done')next(L,n,c)});
function toast(t){const m=Q('#mapNote');if(m){m.textContent=t;m.classList.add('mcShow');setTimeout(()=>m.classList.remove('mcShow'),5000)}}

/* map: a dashed accent arc just outside the green on the safe side (drawMap rewrites #map, so redraw after it) */
const svg=Q('#map');let arcSf=null;
function drawArc(sf){if(sf!==undefined)arcSf=sf;const old=Q('#p3arc');if(old)old.remove();
  if(!document.body.classList.contains('mc-p3')||!arcSf?.side?.length||!svg)return;
  const s=S(),H=C().holeData?.(),h=H?.h,lie=C().lieAt;if(!s||!h||!lie)return;
  const tee=h.tees[s.tee]||Object.values(h.tees)[0],g=h.pin,L0=Math.hypot(g[0]-tee[0],g[1]-tee[1]);if(!L0)return;
  const u=[(g[0]-tee[0])/L0,(g[1]-tee[1])/L0],r=[u[1],-u[0]],toV=p=>{const d=[p[0]-tee[0],p[1]-tee[1]];return[d[0]*r[0]+d[1]*r[1],-(d[0]*u[0]+d[1]*u[1])]};
  const P=s.pin,B=s.ball,D=Math.hypot(P[0]-B[0],P[1]-B[1]),f=[(P[0]-B[0])/D,(P[1]-B[1])/D],fr=[f[1],-f[0]],sc=s.scale||1;
  const cen={left:-90,right:90,short:180,long:0},ang=arcSf.side.length===2?(cen[arcSf.side[0]]+cen[arcSf.side[1]]+(arcSf.side.includes('left')&&arcSf.side.includes('short')?360:0))/2:cen[arcSf.side[0]];
  const pts=[];for(let a=ang-50;a<=ang+50;a+=5){const t=a*Math.PI/180,v=[f[0]*Math.cos(t)+fr[0]*Math.sin(t),f[1]*Math.cos(t)+fr[1]*Math.sin(t)];let d=1;while(d<45&&lie([P[0]+v[0]*d,P[1]+v[1]*d],H)==='green')d++;pts.push(toV([P[0]+v[0]*(d+4),P[1]+v[1]*(d+4)]))}
  const g2=document.createElementNS('http://www.w3.org/2000/svg','path');g2.id='p3arc';g2.setAttribute('d','M'+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L'));
  g2.setAttribute('fill','none');g2.setAttribute('stroke','var(--acc)');g2.setAttribute('stroke-width',(sc*3).toFixed(2));g2.setAttribute('stroke-dasharray',`${(sc*8).toFixed(1)} ${(sc*6).toFixed(1)}`);g2.setAttribute('stroke-linecap','round');g2.setAttribute('aria-hidden','true');
  const sl=svg.querySelector('#shotlayer');svg.insertBefore(g2,sl||null)}
if(svg)new MutationObserver(m=>{if(m.some(x=>[...x.addedNodes].some(n=>n.id!=='p3arc'))&&!svg.querySelector('#p3arc'))drawArc()}).observe(svg,{childList:true});

/* menu: Par-3 card on/off, shown only on an all-par-3 course */
const ul=Q('#mcMenu ul');
if(ul){ul.querySelector('[data-go="tee"]')?.closest('li')?.insertAdjacentHTML('afterend','<li id="p3MenuLi" hidden><button data-p3t>Par-3 card <span id="p3MenuNm"></span></button></li>');
  Q('#mcMenu').addEventListener('click',e=>{if(!e.target.closest('[data-p3t]'))return;LSs('p3off',!LSg('p3off',false));Q('#mcMenu').close();render()});
  Q('#mcMenuBtn')?.addEventListener('click',()=>{const li=Q('#p3MenuLi');if(li){li.hidden=!isP3(S()?.course);Q('#p3MenuNm').textContent=LSg('p3off',false)?'off':'on'}},true)}

let busy=false;const later=()=>{if(!busy){busy=true;requestAnimationFrame(()=>{busy=false;render()})}};
for(const sel of['#rec','#dPin','#hNum','#alts'])if(Q(sel))new MutationObserver(later).observe(Q(sel),{childList:true,subtree:true,characterData:true,attributes:sel==='#alts'});
new MutationObserver(later).observe(document.body,{attributes:true,attributeFilter:['class']});
Q('#courseSel')?.addEventListener('change',()=>setTimeout(later,60));
mq.addEventListener('change',later);
window.__ccP3={render,sides,safeTxt,clubInfo};
later();
})();
