/* After-round recap (the 3 shots that cost the most, turned into the next practice plan) and progress over time (handicap and strokes gained by part of the game, month by month). Reads the viewer's own private data only. */
(()=>{
{const st=document.createElement('style');st.textContent=`.rcs{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:10px}.rcs li{border:1px solid var(--line);border-radius:16px;padding:12px 14px}
.rcs .rh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}.rcs .rc{font-variant-numeric:tabular-nums;font-weight:500;color:var(--bad);white-space:nowrap}
.rcs .rf{margin-top:6px;font-size:14px}.rcs .rf b{font-weight:500}.rcn{display:inline-block;min-width:22px;height:22px;line-height:22px;text-align:center;border-radius:99px;background:var(--soft);font-size:13px;font-weight:600;margin-right:6px}
.pgm{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:10px}.pgc{border:1px solid var(--line);border-radius:16px;padding:12px 14px}.pgc svg{width:100%;height:84px;display:block}.pgx svg{width:100%;height:180px;display:block}
.pgc .ph,.pgx .ph{display:flex;justify-content:space-between;align-items:baseline;gap:6px;font-size:14px}.pgt td.neg{color:var(--bad)}.pgt td.dim{color:var(--mute)}
.rcsg{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:10px}`;document.head.appendChild(st)}
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=x=>(Math.round(x*10)/10).toFixed(1),sgn=(x,d=1)=>(x>0.005?'+':x<-0.005?'−':'')+Math.abs(x).toFixed(d);
const lerp=(t,x)=>{if(x<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(x<=t[i][0]){const a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}const a=t[t.length-2],b=t[t.length-1];return b[1]+(b[1]-a[1])*(x-b[0])/(b[0]-a[0])};
const LS=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],mon=m=>MON[+m.slice(5,7)-1]+' '+m.slice(2,4);
const AREA={tee:'Off the tee',app:'Approach',arg:'Short game',putt:'Putting'},AK=['tee','app','arg','putt'];

/* the average-amateur baseline the TrackMan course-rounds card uses, so every measured round is on one scale */
const AFW=[[0,2.3],[10,2.4],[20,2.55],[40,2.75],[60,2.85],[80,2.95],[100,3.05],[125,3.15],[150,3.3],[175,3.45],[200,3.6],[225,3.75],[250,3.9],[300,4.15],[400,4.6],[500,5.1],[650,5.8]];
const APUTT=[[0,1],[2,1.01],[3,1.05],[5,1.25],[8,1.5],[10,1.6],[15,1.75],[20,1.85],[30,1.98],[40,2.06],[60,2.2],[90,2.35]];
const AM={name:'average amateur',E(lie,d){if(lie==='green')return d<=0?0:lerp(APUTT,d*3);if(d<=0)return 0;const f=lerp(AFW,d);
  switch(lie){case'tee':case'fairway':return f;case'sand':return f+(d<60?0.45:0.35);case'recovery':case'trees':return f+0.75;default:return f+(d<30?0.15:0.25)}}};
const base=()=>window.__ccCourseRounds?.BASE?.amateur||AM;
const TAGS={good:'good strike',fat:'fat',thin:'thin',top:'topped',pull:'pulled',push:'pushed',hook:'hooked',slice:'sliced',shank:'shanked',short:'short',long:'long',penalty:'penalty'};
const tagName=t=>(window.__ccShots?.TAGS||{})[t]||TAGS[t]||t;
const LIEW={tee:'the tee',fairway:'the fairway',rough:'the rough',sand:'a bunker',trees:'the trees',recovery:'the trees',green:'the green',water:'the water'};

/* ---------- data: what this golfer has saved ---------- */
const D={shots:[],trounds:[],putts:[],b18:[],db:null,uid:null,src:null,rsel:null};
const DB={shots:[],trounds:[],putts:[],b18:[]};
function loadLocal(){const api=window.__ccShots?.list?.();D.shots=api||merge(LS('cc_shots'),DB.shots);D.trounds=merge(LS('cc_trounds'),DB.trounds);D.putts=merge(LS('cc_putts'),DB.putts);D.b18=merge(LS('cc_b18'),DB.b18)}
const merge=(a,b,key='id')=>{const m=new Map();for(const x of a||[])m.set(x[key],x);for(const x of b||[])if(!m.has(x[key]))m.set(x[key],x);return[...m.values()]};

/* every round with shots in it, scored shot by shot against the average amateur */
function logRounds(){const B=base(),m=new Map(),PL=D.putts||[];
  for(const s of D.shots||[]){if(!s||!s.date)continue;const k='log|'+s.date+'|'+s.course;if(!m.has(k))m.set(k,{k,src:'log',date:s.date,course:s.course,name:s.courseName||s.course,holes:new Map()});
    const r=m.get(k);if(!r.holes.has(s.hole))r.holes.set(s.hole,[]);r.holes.get(s.hole).push(s)}
  return[...m.values()].map(r=>{const items=[];let strokes=0,done=0;
    for(const[n,L]of r.holes){L.sort((a,b)=>a.n-b.n);const par=L[0].par;let holed=false;
      L.forEach((s,i)=>{let end=s.end;const nx=L[i+1];if(!end&&nx)end={lie:nx.lie,d:nx.d};if(end&&!end.lie&&!end.holed&&nx)end={...end,lie:nx.lie};
        strokes+=1+(s.pen||0);if(!end)return;if(end.holed)holed=true;
        const l0=s.lie==='trees'?'recovery':s.lie,e0=B.E(l0,s.d),l1=end.lie==='water'?'rough':end.lie==='trees'?'recovery':end.lie,e1=end.holed?0:B.E(l1||'rough',end.d||0);
        const cat=s.n===1&&par>=4?'tee':s.d<=30?'arg':'app',sg=e0-1-(s.pen||0)-e1,dec=s.cad&&s.ep!=null?Math.max(0,s.ep-s.cad.e):0;
        items.push({src:'log',hole:n,par,n:s.n,cat,club:s.club,lie:s.lie,from:s.d,to:end.holed?'holed':end.lie,d1:end.d,sg,pen:s.pen||0,tags:s.tags||[],dec,cad:s.cad?.club,course:s.course})});
      const p=PL.find(q=>q.id===(L[0].date+'_'+L[0].course+'_'+n).replace(/[^\w-]/g,'_'));
      if(p&&!holed){const n2=+p.putts||0;strokes+=n2;items.push({src:'log',hole:n,par,cat:'putt',club:'Putter',n:n2,first:+p.first,from:p.first/3,sg:B.E('green',p.first/3)-n2,course:L[0].course});done++}
      else if(holed)done++}
    return{...r,items,nh:r.holes.size,strokes:done===r.holes.size?strokes:null}})}
function tmRounds(){const CR=window.__ccCourseRounds;if(!CR)return[];const B=base();
  return(D.trounds||[]).map(R=>{let S;try{S=CR.scoreRound(R,B)}catch(e){return null}const hs=[...new Set(S.map(x=>x.h))];
    const items=S.map(x=>({src:'tm',hole:x.h.n,par:x.h.par,cat:x.cat,club:x.club==='putts'?'Putter':x.club,n:x.n,first:x.first,lie:x.lie,from:x.from,to:x.to,d1:x.d1,sg:x.sg,pen:x.pen||0,tags:[],course:R.course}));
    return{k:'tm|'+R.id,src:'tm',date:R.date,course:R.course,name:R.course,items,nh:hs.length,strokes:hs.reduce((a,h)=>a+(h.strokes||0),0),par:hs.reduce((a,h)=>a+h.par,0)}}).filter(Boolean)}
function measured(){const L=[...tmRounds(),...logRounds()].filter(r=>r.items.length);
  /* the same round logged in the app and imported from TrackMan counts once: keep the one with more holes */
  /* two rounds on one day at different courses (Cypress Links in the morning, Rocky Point after) stay two rounds */
  const by=new Map();for(const r of L){const k=r.date;const o=by.get(k);if(!o)by.set(k,[r]);else o.push(r)}
  const out=[];for(const rs of by.values()){rs.sort((a,b)=>b.nh-a.nh);const keep=[];for(const r of rs)if(!keep.some(k=>sameCourse(r,k)))keep.push(r);out.push(...keep)}
  return out.sort((a,b)=>b.date.localeCompare(a.date)||b.k.localeCompare(a.k))}
const tok=s=>String(s||'').toLowerCase().replace(/\(.*?\)|\b(golf|club|course|links|country|cc|the)\b/g,' ').split(/[^a-z0-9]+/).filter(w=>w.length>2);
/* which app course a round is: its id when it has one, else the course whose whole name is in the round's name (or the other way) */
function courseId(r){const cs=(window.__cc?.S?.courses||[]).filter(c=>!c.demo);if(!r)return null;{const c=cs.find(c=>c.id===r.course);if(c)return c.from||c.id}
  const R=new Set(tok(r.name||r.course));if(!R.size)return null;let best=null,bs=0;
  for(const c of cs){const C=tok(c.name);if(!C.length)continue;if(C.every(w=>R.has(w))&&C.length>bs){best=c;bs=C.length}}if(best)return best.from||best.id;
  const sub=cs.filter(c=>{const C=new Set(tok(c.name));return[...R].every(w=>C.has(w))});return sub.length===1?(sub[0].from||sub[0].id):null}
/* same course: same app course when both are known; else one name's words all in the other's ("Karoo" and "Cabot Citrus Farms: Karoo"),
   so Cabot Karoo and Cabot Wedge, or Bethpage Black and Red, are different courses */
const sameCourse=(a,b)=>{const ia=courseId(a),ib=courseId(b);if(ia&&ib)return ia===ib;const A=tok(a.name),B=tok(b.name);if(!A.length||!B.length)return false;
  const SA=new Set(A),SB=new Set(B);return A.every(w=>SB.has(w))||B.every(w=>SA.has(w))};
const per18=r=>{const c={tee:0,app:0,arg:0,putt:0};for(const x of r.items)c[x.cat]+=x.sg;const k=18/Math.max(1,r.nh);for(const a of AK)c[a]*=k;c.total=AK.reduce((s,a)=>s+c[a],0);return c};

/* ---------- what a costly shot says, and which drill fixes it ---------- */
const DRILL={gate:'Fairway gate',ladder:'Pin-high ladder, 110 to 160 yds',wedge:'Wedge distances, 50 to 90 yds',updn:'Up and down 9',lag:'Lag ladder',circ:'Circle drill, 3 to 6 feet',bogey:'Bogey rule round',po18:'Putt-out 18'};
const club=c=>{c=String(c||'?');let m;if(m=c.match(/^(\d+)(Iron|Wood|Hybrid)$/))return m[1]+' '+m[2].toLowerCase();if(m=c.match(/^(\d+)([iwh])$/i))return m[1]+' '+{i:'iron',w:'wood',h:'hybrid'}[m[2].toLowerCase()];if(m=c.match(/^(\d{2})°?$/))return m[1]+'° wedge';if(/^dr(iver)?$/i.test(c))return'Driver';if(/^[pgsl]w$/i.test(c))return({p:'Pitching',g:'Gap',s:'Sand',l:'Lob'})[c[0].toLowerCase()]+' wedge';if(m=c.match(/^(\d+)Wedge$/))return m[1]+'° wedge';if(m=c.match(/^(Pitching|Gap|Sand|Lob)Wedge$/))return m[1]+' wedge';return c};
const yd=d=>d==null?'':d<20?Math.round(d*3)+' ft':Math.round(d)+' yds',yds=d=>d==null?'':Math.round(d)+' yds';
function explain(x){const tg=(x.tags||[]).filter(t=>t!=='good'&&t!=='penalty'),fault=tg.length?tg.map(tagName).join(', '):null,cost=-x.sg;
  if(x.cat==='putt'){const ft=Math.round(x.first||0);return{what:`${x.n} putt${x.n===1?'':'s'} from ${ft} ft`,why:x.n>=3?`a three-putt: the first putt left too much${ft>=25?' from long range':''}`:'the putt from inside 10 feet missed',
    drill:ft>=20?'lag':'circ',fix:ft>=20?'Lag to a 3-foot circle from 30 to 50 feet.':'Make the 3 to 6 footers automatic.'}}
  const from=`${esc(club(x.club))} from ${x.lie==='green'?yd(x.from):yds(x.from)}${x.lie&&x.lie!=='tee'?' in '+(LIEW[x.lie]||x.lie):x.lie==='tee'?' off the tee':''}`;
  const to=x.to==='holed'?'holed':x.to?`finished in ${LIEW[x.to]||x.to}${x.d1!=null&&x.to!=='green'?', '+yds(x.d1)+' left':x.to==='green'?', '+yd(x.d1)+' from the hole':''}`:'';
  const pen=x.pen?`, +${x.pen} penalty`:'';
  if(x.dec>=0.25&&x.dec>=0.4*cost)return{what:`${from}, ${to}${pen}`,why:`the choice: the caddie had ${esc(x.cad||'another club')}, and your club and aim cost about ${f1(x.dec)} before you swung${fault?'; the strike was '+fault:''}`,drill:'bogey',fix:'Play the caddie\'s line after a miss: the fat side of the green, back to the fairway.'};
  if(x.cat==='tee')return{what:`${from}, ${to}${pen}`,why:fault?`a ${fault} tee shot`:x.pen?'a tee shot into a penalty area':x.to==='recovery'||x.to==='trees'?'a tee shot into the trees':'a missed fairway',drill:'gate',fix:'Full routine on every ball, aiming away from your miss.'};
  if(x.cat==='arg')return{what:`${from}, ${to}${pen}`,why:fault?`a ${fault} chip or pitch`:x.to!=='green'?'the short shot did not reach the green':'the chip finished too far away',drill:'updn',fix:'Mixed lies from 10 to 30 yds, one from a bunker.'};
  const w=x.from<100;return{what:`${from}, ${to}${pen}`,why:fault?`a ${fault} approach`:x.pen?'an approach into a penalty area':x.to==='sand'?'an approach into a bunker':x.to==='green'?'an approach that left a long putt':'a missed green',
    drill:w?'wedge':'ladder',fix:w?'Count carries within 5 yds, using the 50 or 54 too.':'Count carries within 5 yds; take one more club when it comes up short.'}}

/* ---------- after-round recap card ---------- */
function recap(){const box=$('#rcBody');if(!box)return;const RS=measured(),card=box.closest('.card');card.classList.toggle('is-empty',!RS.length);$('#rcSelL').hidden=RS.length<2;
  if(!RS.length){box.innerHTML='<p class="empty-note">No round with shots yet. Log your shots on the Play tab as you play, or import a TrackMan course round below. After each round this names the three shots that cost you the most against an average amateur, why, and moves the drill that fixes each one to the top of your weekly practice plan.</p>';publish(null);return}
  if(!R.sel||!RS.find(r=>r.k===R.sel))R.sel=RS[0].k;const sel=$('#rcSel');sel.innerHTML=RS.map(r=>`<option value="${esc(r.k)}"${r.k===R.sel?' selected':''}>${esc(r.date)} ${esc(r.name)}${r.src==='tm'?' (TrackMan)':''}</option>`).join('');
  const r=RS.find(x=>x.k===R.sel),c={tee:0,app:0,arg:0,putt:0},others=RS.filter(x=>x!==r).slice(0,5);for(const x of r.items)c[x.cat]+=x.sg;
  /* this round as played, against your usual over the same number of holes (last 5 other rounds) */
  const ref=others.length?(()=>{const s={tee:0,app:0,arg:0,putt:0},h=others.reduce((a,x)=>a+x.nh,0);for(const o of others)for(const x of o.items)s[x.cat]+=x.sg;for(const a of AK)s[a]*=r.nh/h;return s})():null;
  const big=[...r.items].filter(x=>x.sg<-0.2).sort((a,b)=>a.sg-b.sg).slice(0,3),lostAll=r.items.filter(x=>x.sg<0).reduce((a,x)=>a-x.sg,0),lost3=big.reduce((a,x)=>a-x.sg,0);
  const head=`${r.nh} hole${r.nh===1?'':'s'}${r.strokes?`, ${r.strokes} strokes${r.par?` (${r.strokes-r.par>0?'+':''}${r.strokes-r.par})`:''}`:''}, ${r.src==='tm'?'TrackMan course round':'from your shot log'}`;
  let o=`<p class="muted" style="margin-top:6px">${esc(r.date)} at ${esc(r.name)}: ${head}.${big.length?` These ${big.length===1?'shot':big.length+' shots'} cost <b>${f1(lost3)}</b> of the ${f1(lostAll)} strokes you dropped on bad shots.`:''}</p>`;
  o+=`<div class="rcsg">${AK.map(a=>`<div class="kpi"><div class="kl">${AREA[a]}</div><div class="kv num" style="font-size:26px">${sgn(c[a])}</div><div class="kb">${ref?`usual ${sgn(ref[a])} over ${r.nh} holes`:'this round'}</div></div>`).join('')}</div>`;
  if(!big.length)o+='<div class="msg">No shot cost more than a fifth of a stroke against an average amateur. Nothing new for the practice plan from this round.</div>';
  else{const ex=big.map(explain);o+=`<h3 style="margin-top:16px">The ${big.length===1?'shot':big.length+' shots'} that cost the most</h3><ol class="rcs">${big.map((x,i)=>{const e=ex[i],ga=window.__cc?.goAttr?.(x.course,x.hole);
      return`<li><div class="rh"><b><span class="rcn">${i+1}</span>${ga?`<button type="button" class="lnk"${ga}>Hole ${x.hole}</button>`:'Hole '+x.hole}${x.cat!=='putt'&&x.n?`, shot ${x.n}`:''}</b><span class="rc">${sgn(x.sg,2)} strokes</span></div><div>${e.what}.</div><div class="muted">Why it cost: ${e.why}.</div><div class="rf">Practice: <b>${esc(DRILL[e.drill])}</b>. ${esc(e.fix)}</div></li>`}).join('')}</ol>`;
    o+=`<p class="muted" style="margin-bottom:0">${$('#pp')&&!$('#pp').hidden?'These drills now lead your weekly practice plan in Practice, with time for each.':'Import your 18Birdies archive to get the full weekly practice plan; these drills go to the top of it.'} Strokes are against an average amateur from the same spot, so the TrackMan card and this one agree.</p>`;
    publish(dayPub(r.date)||{k:r.k,label:`${r.date} ${r.name}`,items:big.map((x,i)=>({drill:ex[i].drill,s:-x.sg,why:`Hole ${x.hole}: ${ex[i].why}`}))})}
  box.innerHTML=o;if(!big.length)publish(dayPub(r.date))}
/* a day with more than one round: the practice plan takes the whole day's drills (js/day-recap.js), not one round's */
function dayPub(date){try{return window.__ccDayRecap?.practice?.(date)||null}catch(e){return null}}
const R={sel:null};let lastPub='';
function publish(p){const key=JSON.stringify(p);if(key===lastPub)return;lastPub=key;window.__ccRecap=p;dispatchEvent(new CustomEvent('cc:recap',{detail:p}))}

/* ---------- progress over time ---------- */
function idx(rs){const d=rs.filter(r=>r.hcp!=null&&r.n>=9).slice(-20).map(r=>r.hcp).sort((a,b)=>a-b);if(d.length<3)return null;const k=Math.max(1,Math.round(d.length*8/20));return d.slice(0,k).reduce((s,x)=>s+x,0)/k}
function months(){const out=new Map(),get=m=>{if(!out.has(m))out.set(m,{m,b:[],r:[]});return out.get(m)};
  const B=typeof B18!=='undefined'?(D.b18||[]).filter(B18.usable).sort((a,b)=>a.ts-b.ts):[];for(const r of B)get(r.date.slice(0,7)).b.push(r);
  for(const r of measured())get(r.date.slice(0,7)).r.push(r);
  const L=[...out.values()].sort((a,b)=>a.m.localeCompare(b.m)),T=(LS('cc_goal')||{}).target??15,bench=typeof B18!=='undefined'?B18.bench(T):null;
  for(const x of L){const upto=B.filter(r=>r.date.slice(0,7)<=x.m);x.ix=idx(upto);
    if(x.b.length&&bench){const A=B18.avg(x.b,false);x.toPar=A.toPar;x.est=B18.sg(A,bench);x.putts=A.putts}
    if(x.r.length){const s={tee:0,app:0,arg:0,putt:0},h=x.r.reduce((a,r)=>a+r.nh,0);for(const r of x.r)for(const i of r.items)s[i.cat]+=i.sg;for(const a of AK)s[a]*=18/h;s.total=AK.reduce((q,a)=>q+s[a],0);x.meas=s;x.mh=h}}
  return{L,T}}
function spark(pts,{w=260,h=84,zero=null,fmt=f1,unit=''}={}){if(!pts.length)return'<p class="muted" style="margin:8px 0">No data yet.</p>';const L=6,Rr=6,T=10,B=10,vs=pts.map(p=>p.v);
  let lo=Math.min(...vs,zero??Infinity),hi=Math.max(...vs,zero??-Infinity);if(hi-lo<1){hi+=.5;lo-=.5}
  const x=i=>L+(pts.length<2?(w-L-Rr)/2:i/(pts.length-1)*(w-L-Rr)),y=v=>T+(hi-v)/(hi-lo)*(h-T-B);
  return`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img">${zero!=null?`<line x1="${L}" x2="${w-Rr}" y1="${y(zero)}" y2="${y(zero)}" stroke="var(--mute)" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`:''}${pts.length>1?`<path d="M${pts.map((p,i)=>x(i).toFixed(1)+' '+y(p.v).toFixed(1)).join('L')}" fill="none" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`:''}${pts.map((p,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3" fill="var(--acc)" vector-effect="non-scaling-stroke"/><circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="12" fill="transparent"><title>${esc(p.d)}: ${fmt(p.v)}${unit}</title></circle>`).join('')}</svg>`}
function trend(pts){if(pts.length<4)return null;const n=Math.min(3,Math.floor(pts.length/2)),a=pts.slice(-n),b=pts.slice(-2*n,-n),m=x=>x.reduce((s,p)=>s+p.v,0)/x.length;return{d:m(a)-m(b),n}}
function progress(){const box=$('#pgBody');if(!box)return;const{L,T}=months(),hasB=L.some(x=>x.est),hasM=L.some(x=>x.meas),card=box.closest('.card');
  card.classList.toggle('is-empty',!L.length);$('#pgSrcL').hidden=!(hasB&&hasM);
  if(!L.length){box.innerHTML='<p class="empty-note">Nothing to chart yet. Import your 18Birdies archive (above) for handicap and strokes gained by month from round totals; logged shots and TrackMan course rounds add months measured shot by shot.</p>';return}
  if(!D.src||(D.src==='est'&&!hasB)||(D.src==='meas'&&!hasM))D.src=hasB?'est':'meas';$('#pgSrc').value=D.src;
  const key=D.src==='est'?'est':'meas',W=L.filter(x=>x[key]).slice(-12),Mk=W;
  const ixp=L.filter(x=>x.ix!=null&&x.b.length).slice(-12).map(x=>({d:mon(x.m),v:x.ix})),first=ixp[0],last=ixp[ixp.length-1];
  const series=a=>Mk.map(x=>({d:mon(x.m)+` (${D.src==='est'?x.b.length:x.r.length} round${(D.src==='est'?x.b.length:x.r.length)===1?'':'s'})`,v:x[key][a]}));
  const tr=AK.map(a=>[a,trend(series(a))]).filter(x=>x[1]),up=tr.filter(x=>x[1].d>0.3).sort((p,q)=>q[1].d-p[1].d),dn=tr.filter(x=>x[1].d<-0.3).sort((p,q)=>p[1].d-q[1].d);
  const vs=D.src==='est'?`a ${f1(T)} handicap${(LS('cc_goal')||{}).target!=null?' (your target)':''}`:'an average amateur';
  let o='';
  if(tr.length){const n=tr[0][1].n,parts=[];if(up.length)parts.push(`${up.map(([a,t])=>`${AREA[a].toLowerCase()} improved ${f1(t.d)}`).join(', ')}`);if(dn.length)parts.push(`${dn.map(([a,t])=>`${AREA[a].toLowerCase()} slipped ${f1(-t.d)}`).join(', ')}`);
    o+=`<div class="msg">Last ${n} month${n===1?'':'s'} with rounds against the ${n} before: ${parts.length?parts.join('; ')+' strokes per 18':'no part of the game moved more than 0.3 strokes per 18'}.</div>`}
  o+=`<div class="grid2" style="margin-top:8px"><div class="pgx"><div class="ph"><span class="kl">Handicap at the end of each month</span><span class="muted num" style="font-size:13px">${first&&last&&first!==last?`${f1(first.v)} in ${esc(first.d)} → ${f1(last.v)} in ${esc(last.d)}`:''}</span></div>${ixp.length?spark(ixp,{w:520,h:180,zero:(LS('cc_goal')||{}).target??null}):'<p class="muted" style="margin:8px 0">Needs your 18Birdies archive: its rounds carry the handicap differential.</p>'}<p class="muted" style="margin:4px 0 0">Best 8 of your last 20 18Birdies round differentials, as of each month's last round.${(LS('cc_goal')||{}).target!=null?' Dashed: your target.':''}</p></div>
  <div class="pgx"><div class="ph"><span class="kl">${D.src==='est'?'Score over par per 18, monthly average':'Strokes gained per 18, all parts, monthly'}</span></div>${spark(D.src==='est'?Mk.map(x=>({d:mon(x.m),v:x.toPar})):series('total'),{w:520,h:180,zero:D.src==='est'?null:0,fmt:D.src==='est'?f1:v=>sgn(v)})}<p class="muted" style="margin:4px 0 0">${D.src==='est'?'Lower is better.':'Above the dashed line you beat an average amateur.'}</p></div></div>`;
  o+=`<div class="kl" style="margin-top:14px">Strokes gained per 18 against ${vs}, by month</div><div class="pgm">${AK.map(a=>{const p=series(a),t=trend(p),lv=p[p.length-1];return`<div class="pgc"><div class="ph"><b>${AREA[a]}</b><span class="num">${lv?sgn(lv.v):'–'}</span></div>${spark(p,{zero:0,fmt:v=>sgn(v)})}<div class="muted" style="font-size:13px">${t?(t.d>0.3?'improving':t.d<-0.3?'slipping':'flat')+`, last ${t.n} vs ${t.n} before`:'trend needs 4+ months'}</div></div>`}).join('')}</div>`;
  const cell=v=>v==null?'<td class="dim">–</td>':`<td class="${v<0?'neg':''}">${sgn(v)}</td>`;
  o+=`<div class="scroll" style="margin-top:14px"><table class="t pgt"><thead><tr><th>Month</th><th>Rounds</th><th>Handicap</th>${D.src==='est'?'<th>Over par /18</th>':''}${AK.map(a=>`<th>${AREA[a]}</th>`).join('')}<th>Total</th></tr></thead><tbody>${[...W].reverse().map(x=>{const s=x[key];return`<tr><td><b>${esc(mon(x.m))}</b></td><td>${D.src==='est'?(x.b.length||'–'):(x.r.length||'–')}</td><td>${x.ix!=null?f1(x.ix):'–'}</td>${D.src==='est'?`<td>${x.toPar!=null?f1(x.toPar):'–'}</td>`:''}${AK.map(a=>cell(s?.[a])).join('')}${cell(s?.total)}</tr>`}).join('')}</tbody></table></div>`;
  o+=`<p class="muted" style="margin-bottom:0">${D.src==='est'?`From 18Birdies round totals, the same estimate as the strokes gained card in Summary (fairways and greens at average worth, short game is what is left), always against ${vs} so months compare. A month with one round swings a lot.`:`Measured shot by shot from your shot log and TrackMan course rounds, against ${vs} from the same spot. A round in both counts once.`} Last 12 months with rounds shown.</p>`;
  box.innerHTML=o}

/* ---------- cards on My game, above the TrackMan course rounds ---------- */
function mount(){if($('#rcCard'))return true;const a=$('#trCard')||$('#rvCard')||$('#pCard');if(!a)return false;
  a.insertAdjacentHTML('beforebegin',`<div class="card" id="rcCard" style="margin-top:16px"><div class="row" style="justify-content:space-between;align-items:baseline;margin-top:0;flex-wrap:wrap;gap:10px"><h3 style="margin:0">After-round recap</h3><label class="flt" id="rcSelL">Round <select id="rcSel"></select></label></div><div id="rcBody"></div></div>
<div class="card" id="pgCard" style="margin-top:16px"><div class="row" style="justify-content:space-between;align-items:baseline;margin-top:0;flex-wrap:wrap;gap:10px"><h3 style="margin:0">Progress over time</h3><label class="flt" id="pgSrcL">Strokes gained from <select id="pgSrc"><option value="est">18Birdies round totals</option><option value="meas">Shot by shot (log + TrackMan)</option></select></label></div><div id="pgBody"></div></div>`);return true}
const draw=()=>{if(!mount())return;loadLocal();try{recap()}catch(e){console.warn('recap',e)}try{progress()}catch(e){console.warn('progress',e)}};
document.addEventListener('change',e=>{if(e.target.id==='rcSel'){R.sel=e.target.value;draw()}if(e.target.id==='pgSrc'){D.src=e.target.value;progress()}});
document.addEventListener('click',e=>{if(e.target.closest('nav [data-tab=game]'))setTimeout(draw,0)});
addEventListener('cc:shots',draw);addEventListener('cc:plan',()=>setTimeout(draw,0));

/* private db: read the same collections the other cards write, so this works on a fresh device too */
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;D.db=db;D.uid=uid;
  const get=async c=>{try{return(await db.collection(`data/users/${uid}/lists/${c}`).get()).docs.map(d=>d.data())}catch(e){return[]}};
  const[sh,tr,pu,b]=await Promise.all([get('shots'),get('courserounds'),get('putts'),get('rounds18b')]);Object.assign(DB,{shots:sh,trounds:tr,putts:pu,b18:b});draw()}catch(e){console.warn('recap db unavailable',e)}})();
draw();setTimeout(draw,2500);
window.__ccRecapProgress={measured,months,explain,draw,courseId,sameCourse,DRILL,publish};
})();
