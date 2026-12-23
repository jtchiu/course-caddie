/* Where strokes go, by hole type (roadmap 3.2). Card #htCard on My game > Summary.
   Joins 18Birdies hole scores (LS cc_b18, lists/rounds18b) to the stored course maps (par, tee yardage, hole line, traced hazards)
   and to the TrackMan bag (window.__cc.S.clubs): score against par by par, hole length, dogleg direction and trouble on the miss side,
   overall and per course; each leak names the club that hole type asks for and how that club misses; double bogeys or worse are counted apart.
   Everything here is an estimate: 18Birdies stores one score per hole, not shots, and not the tee that was played.
   The calculation (HT.*) has no DOM in it, so tests/test_hole_types.py runs it under node.
   API: window.__ccHoleTypes = {analyse, holeFacts, shotFor, clubMiss, pickTee, render, get last()}. */
(()=>{
const root=typeof window!=='undefined'?window:globalThis,HT={};
const LEN={3:[140,180],4:[340,400],5:[490]};/* yards: par 3 short/mid/long, par 4 short/mid/long, par 5 short/long */
const HAZ=['water','bunker','trees'],BEND=12,MINP=12;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const median=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
HT.LEN=LEN;

/* ---------- hole facts from the course map ---------- */
function teeLine(h,tee){const t=(h.tees&&(h.tees[tee]||Object.values(h.tees)[0]))||h.line[0];return[t,...h.line.slice(1)]}
function holeYds(h,tee){if(h.yds&&h.yds[tee]>0)return h.yds[tee];const L=teeLine(h,tee);let s=0;for(let i=1;i<L.length;i++)s+=dist(L[i-1],L[i]);return s}
/* course maps are x east, y north: for a direction (dx,dy) the right-hand side is (dy,-dx) */
function along(p,L){let best=null,acc=0;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(len*len))),q=[a[0]+dx*t,a[1]+dy*t],d=dist(p,q);
  if(!best||d<best.d)best={d,s:acc+t*len,lat:((p[0]-a[0])*dy-(p[1]-a[1])*dx)/len};acc+=len}return best}
function bend(L){if(L.length<3)return 0;const a=[L[1][0]-L[0][0],L[1][1]-L[0][1]],n=L.length,b=[L[n-1][0]-L[n-2][0],L[n-1][1]-L[n-2][1]];
  return Math.atan2(a[0]*b[1]-a[1]*b[0],a[0]*b[0]+a[1]*b[1])*180/Math.PI}/* degrees, + = turns left */
const lenKey=(par,y)=>{const c=LEN[par];if(!c||!(y>0))return null;return par===5?(y<c[0]?'short':'long'):y<c[0]?'short':y<=c[1]?'mid':'long'};
const lenLabel=(par,k)=>{const c=LEN[par];return par===5?(k==='short'?`Short par 5s (under ${c[0]} yds)`:`Long par 5s (${c[0]} yds and up)`):
  k==='short'?`Short par ${par}s (under ${c[0]} yds)`:k==='mid'?`Mid par ${par}s (${c[0]} to ${c[1]} yds)`:`Long par ${par}s (over ${c[1]} yds)`};
/* trouble = traced water, bunkers and trees. Par 4/5: beside the tee-shot landing zone. Par 3: beside the green. */
function trouble(course,h,L,par,yds,teeShot){const F=course.features||{},out={L:new Set(),R:new Set()},own=isTraced(course,h.n);
  const lz=Math.max(120,Math.min(teeShot||220,yds-60)),pin=L[L.length-1],a=L[L.length-2],dl=dist(a,pin)||1,dir=[(pin[0]-a[0])/dl,(pin[1]-a[1])/dl];
  for(const k of HAZ)for(const f of F[k]||[]){if(f.auto||(f.h!=null?f.h!==h.n:own))continue;/* a hole traced in the app has its own frame: only its own shapes count */
    for(const p of f.p||[]){let lat;
      if(par===3){if(dist(p,pin)>30)continue;lat=(p[0]-pin[0])*dir[1]-(p[1]-pin[1])*dir[0];if(Math.abs(lat)<4)continue}
      else{const q=along(p,L);if(!q||q.s<lz-40||q.s>lz+25||Math.abs(q.lat)>45)continue;lat=q.lat}
      out[lat>0?'R':'L'].add(k)}}
  return{L:[...out.L],R:[...out.R]}}
const isTraced=(c,n)=>Array.isArray(c.mapped)&&c.mapped.includes(n);
/* a bundled map with the golfer's own traced holes (course editor copy) laid over it */
function known(course){const F=course.features||{},rest=(course.holes||[]).filter(h=>!isTraced(course,h.n));
  return{bends:rest.some(h=>(h.line||[]).length>2),traced:HAZ.some(k=>(F[k]||[]).some(f=>!f.auto&&(f.h==null||rest.some(h=>h.n===f.h))))}}
HT.overlay=function(base,mine){const M=(mine&&mine.mapped)||[];if(!M.length)return base;const F={...(base.features||{})};
  for(const k of HAZ)F[k]=[...(F[k]||[]).filter(f=>f.h==null||!M.includes(f.h)),...((mine.features||{})[k]||[]).filter(f=>!f.auto&&M.includes(f.h))];
  return{...base,htKnown:known(base)/* what the bundled map knows, even once every one of its doglegs is retraced */,mapped:M,features:F,holes:base.holes.map(h=>M.includes(h.n)&&mine.holes.find(x=>x.n===h.n)||h)}};
HT.holeFacts=function(course,tee,teeShot){
  /* holes traced in the app are known; the rest are judged only by what the rest of the map holds, so one traced hole does not make 17 generic ones "straight, no trouble" */
  const{bends,traced}=course.htKnown||known(course);
  return(course.holes||[]).map(h=>{const L=teeLine(h,tee),yds=Math.round(holeYds(h,tee)),par=h.par,deg=bend(L);
    return{n:h.n,par,yds,len:lenKey(par,yds),
      dog:par<4?'na':!(bends||isTraced(course,h.n))?null:Math.abs(deg)<BEND?'straight':deg>0?'left':'right',
      haz:(traced||isTraced(course,h.n))&&L.length>=2?trouble(course,h,L,par,yds,teeShot):null}})};
HT.pickTee=function(round,course,fallback){const T=(course.teeSets||[]).map(t=>t.name),cnt={};
  for(const d of round.drives||[]){const m=T.find(t=>t.toLowerCase()===String(d.tee||'').trim().toLowerCase());if(m)cnt[m]=(cnt[m]||0)+1}
  const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];if(top)return{tee:top[0],src:'round'};
  if(fallback&&T.includes(fallback))return{tee:fallback,src:'last'};
  return{tee:T[Math.min(1,T.length-1)]??null,src:'default'}};

/* ---------- TrackMan: the club a hole type asks for, and how it misses ---------- */
HT.clubMiss=function(c){if(!c)return null;const bias=+c.bias||0,wsd=+c.wsd||0,side=Math.abs(bias)>=Math.max(3,(+c.carry||0)*.025)?(bias>0?'right':'left'):null;
  const C=(c.shots||[]).map(s=>s.carry).filter(v=>v>0);let depth=null,sh=0,lg=0;
  if(C.length>=8){const m=median(C);sh=C.filter(v=>v<m*.93).length/C.length;lg=C.filter(v=>v>m*1.07).length/C.length;if(sh>=.18&&sh>=lg*1.8)depth='short';else if(lg>=.18&&lg>=sh*1.8)depth='long'}
  const w=[depth,side].filter(Boolean).join(' ');
  return{side,depth,bias,wsd,short:sh,long:lg,text:w?`misses ${w}`:`has no one-sided miss (${Math.round(wsd)} yds either way)`}};
HT.shotFor=function(par,yds,clubs){const B=(clubs||[]).filter(c=>c&&c.carry>0&&!c.partial).sort((a,b)=>b.total-a.total);if(!B.length||!(yds>0))return null;
  const drv=B.find(c=>/driver/i.test(c.id||c.name))||B[0],rest=B.filter(c=>c!==drv),pool=rest.length?rest:B;
  const near=d=>pool.reduce((b,c)=>Math.abs(c.carry-d)<Math.abs(b.carry-d)?c:b,pool[0]);
  const mk=(shot,d,club)=>{const lo=pool[pool.length-1],part=d<lo.carry*.8;return{shot,dist:Math.round(d),club:club.name,id:club.id,partial:part,miss:HT.clubMiss(club)}};
  if(par===3)return mk('tee shot',yds,yds>pool[0].carry+10?drv:near(yds));
  if(par===4){const d=yds-drv.total;return d<=10?mk('tee shot',yds,drv):mk('approach',d,near(d))}
  const d2=yds-drv.total,d3=d2-pool[0].total;
  return d3<=20?mk('second shot',Math.max(d2,0),near(d2)):mk('third shot',d3,near(d3))};
HT.teeClub=clubs=>{const B=(clubs||[]).filter(c=>c&&c.carry>0&&!c.partial).sort((a,b)=>b.total-a.total);return B.find(c=>/driver/i.test(c.id||c.name))||B[0]||null};

/* ---------- the analysis ---------- */
/* which way the golfer misses: 18Birdies left/right counts first (what happened on the course), TrackMan tee-club bias second */
function missSide(l,r,club){const t=l+r;if(t>=10&&Math.max(l,r)/t>=.55)return{side:l>r?'left':'right',src:'18Birdies',pct:Math.round(Math.max(l,r)/t*100),n:t};
  const m=HT.clubMiss(club);return m&&m.side?{side:m.side,src:'TrackMan',club:club.name,bias:Math.round(Math.abs(m.bias))}:{side:null,src:null}}
const hazKey=(hz,ms)=>{if(!hz)return null;const L=hz.L.length>0,R=hz.R.length>0;if(!L&&!R)return'none';if(!ms)return L&&R?'both':L?'leftonly':'rightonly';
  const mine=ms==='left'?L:R;return mine?'miss':'other'};
const ROWS={par:[[3,'Par 3s'],[4,'Par 4s'],[5,'Par 5s']],
  dog:[['left','Doglegs left'],['right','Doglegs right'],['straight','Straight par 4s and 5s']],
  haz:[['miss','Trouble on your miss side'],['other','Trouble only on the other side'],['both','Trouble both sides'],['leftonly','Trouble left only'],['rightonly','Trouble right only'],['none','No trouble mapped there']]};
/* rounds: stored 18Birdies rounds. resolve(round) -> {course, tee, off} (off = 9 for a back nine on its own), or null or {why, between} when no course map could be matched. clubs: TrackMan bag (may be empty). */
HT.analyse=function(rounds,resolve,clubs,opt){opt=opt||{};const minP=opt.minPlays||MINP,tc=HT.teeClub(clubs),teeShot=tc?tc.total:0;
  const plays=[],skip={},used=[],facts={},tees={};let fl=0,fr=0,gl=0,gr=0;
  const drop=(r,why,between)=>{const k=r.course+'|'+why;(skip[k]||(skip[k]={course:r.course,why,rounds:0,...(between?{between}:{})})).rounds++};
  for(const r of rounds||[]){if(!r||!Array.isArray(r.holes))continue;const sc=r.holes.map(x=>+x||0),played=sc.filter(x=>x>0).length;if(!played)continue;
    const m=resolve(r);if(!m||!m.course||!(m.course.holes||[]).length){drop(r,m&&m.why||'nomap',m&&m.between);continue}
    const c=m.course,nh=c.holes.length,idx=i=>nh===9?i%9:i+(m.off||0);
    if(nh!==9&&sc.some((x,i)=>x>0&&idx(i)>=nh)){drop(r,'holes');continue}
    /* check the map is the course that was played: par of the holes played must equal strokes minus the 18Birdies score to par */
    const parSum=sc.reduce((s,x,i)=>s+(x>0?c.holes[idx(i)].par:0),0),tot=sc.reduce((s,x)=>s+x,0);
    if(r.toPar!=null&&Math.abs(tot-r.toPar-parSum)>1){drop(r,'par');continue}
    const fk=c.id+'|'+m.tee,HF=facts[fk]||(facts[fk]=HT.holeFacts(c,m.tee,teeShot));
    (tees[c.id]||(tees[c.id]={})) [m.tee]=((tees[c.id][m.tee])||0)+1;
    used.push(r);const st=r.st||{};fl+=st.fl|0;fr+=st.fr|0;gl+=st.gl|0;gr+=st.gr|0;
    sc.forEach((x,i)=>{if(x>0){const f=HF[idx(i)];plays.push({cid:c.id,cname:c.name,f,over:x-f.par,ts:r.ts||0})}})}
  const miss={tee:missSide(fl,fr,tc),green:missSide(gl,gr,null)};
  for(const p of plays)p.hz=hazKey(p.f.haz,p.f.par===3?miss.green.side:miss.tee.side);
  const H=plays.length,sumOver=plays.reduce((s,p)=>s+p.over,0),avg=H?sumOver/H:0;
  function row(dim,k,label,P,all,av){if(!P.length)return null;const over=P.reduce((s,p)=>s+p.over,0),a=over/P.length,bl=P.filter(p=>p.over>=2);
    const yds=median(P.map(p=>p.f.yds)),pars=P.map(p=>p.f.par),par=dim==='dog'||dim==='haz'?null:pars[0];
    let shot=null;
    if(par)shot=HT.shotFor(par,yds,clubs);
    else if(tc&&dim==='dog')shot={shot:'tee shot',club:tc.name,id:tc.id,dist:Math.round(tc.total),miss:HT.clubMiss(tc)};
    else if(tc&&dim==='haz'&&P.some(p=>p.f.par>3))shot={shot:'tee shot',club:tc.name,id:tc.id,dist:Math.round(tc.total),miss:HT.clubMiss(tc)};
    return{dim,k,label,plays:P.length,holes:new Set(P.map(p=>p.cid+'#'+p.f.n)).size,avg:a,vs:a-av,per18:(a-av)*P.length/all*18,yds:Math.round(yds),
      blow:bl.length,blowRate:bl.length/P.length,thin:P.length<minP,shot}}
  function table(P){const all=P.length,av=all?P.reduce((s,p)=>s+p.over,0)/all:0,D={par:[],len:[],dog:[],haz:[]};
    for(const[k,l]of ROWS.par){const r=row('par',k,l,P.filter(p=>p.f.par===k),all,av);if(r)D.par.push(r)}
    for(const par of[3,4,5])for(const k of['short','mid','long']){const r=row('len',par+k,lenLabel(par,k),P.filter(p=>p.f.par===par&&p.f.len===k),all,av);if(r)D.len.push(r)}
    const P45=P.filter(p=>p.f.par>3),av45=P45.length?P45.reduce((s,p)=>s+p.over,0)/P45.length:0;/* doglegs are compared with the average par 4 or 5, since par 3s have none */
    for(const[k,l]of ROWS.dog){const r=row('dog',k,l,P.filter(p=>p.f.dog===k),all,av45);if(r)D.dog.push(r)}
    for(const[k,l]of ROWS.haz){const r=row('haz',k,l,P.filter(p=>p.hz===k),all,av);if(r)D.haz.push(r)}
    return{holes:all,avg:av,avg45:av45,per18:av*18,dims:D}}
  function blowups(P){const B=P.filter(p=>p.over>=2),all=P.length,over=P.reduce((s,p)=>s+p.over,0),bo=B.reduce((s,p)=>s+p.over,0),by={};
    for(const p of P){const k=p.cid+'#'+p.f.n,o=by[k]||(by[k]={course:p.cname,cid:p.cid,n:p.f.n,par:p.f.par,yds:p.f.yds,plays:0,blow:0});o.plays++;if(p.over>=2)o.blow++}
    return{n:B.length,per18:all?B.length/all*18:0,strokes:bo,share:over>0?bo/over:0,saveIfBogey:all?B.reduce((s,p)=>s+p.over-1,0)/all*18:0,
      holes:Object.values(by).filter(o=>o.blow>=2).sort((a,b)=>b.blow/b.plays-a.blow/a.plays||b.blow-a.blow).slice(0,5)}}
  const T=table(plays),flat=T2=>[...T2.dims.par,...T2.dims.len,...T2.dims.dog,...T2.dims.haz];
  const bl=blowups(plays);bl.types=flat(T).filter(r=>!r.thin&&r.blow>0&&r.dim!=='par').sort((a,b)=>b.blowRate-a.blowRate).slice(0,3);
  /* leaks: hole types that cost more than the golfer's average hole, ranked by strokes a round */
  const leaks=flat(T).filter(r=>!r.thin&&r.vs>=.1&&!(r.dim==='par'&&T.dims.len.some(l=>!l.thin&&l.vs>=.1&&String(l.k)[0]==r.k)))
    .sort((a,b)=>b.per18-a.per18).slice(0,4);
  const cby={};for(const p of plays)(cby[p.cid]||(cby[p.cid]={id:p.cid,name:p.cname,P:[]})).P.push(p);
  const nr={};for(const r of used){const m=resolve(r);nr[m.course.id]=(nr[m.course.id]||0)+1}
  const courses=Object.values(cby).map(c=>{const t=table(c.P),b=blowups(c.P),tt=Object.entries(tees[c.id]).sort((a,b)=>b[1]-a[1])[0][0];
    const byH={};for(const p of c.P){const o=byH[p.f.n]||(byH[p.f.n]={n:p.f.n,par:p.f.par,yds:p.f.yds,len:p.f.len,dog:p.f.dog,hz:p.hz,plays:0,over:0,blow:0});o.plays++;o.over+=p.over;if(p.over>=2)o.blow++}
    const worst=Object.values(byH).filter(h=>h.plays>=2).map(h=>({...h,avg:h.over/h.plays})).sort((a,b)=>b.avg-a.avg).slice(0,3);
    return{id:c.id,name:c.name,rounds:nr[c.id],tee:tt,...t,blow:b,worst}}).sort((a,b)=>b.holes-a.holes);
  const HFall=Object.entries(facts).flatMap(([k,v])=>v),sup={par:true,len:HFall.some(f=>f.len),dogKnown:HFall.filter(f=>f.par>3&&f.dog).length,dogAll:HFall.filter(f=>f.par>3).length,
    hazKnown:HFall.filter(f=>f.haz).length,hazAll:HFall.length};
  return{rounds:used.length,holes:H,avg,avg45:T.avg45,per18:avg*18,dims:T.dims,leaks,blow:bl,courses,miss,teeClub:tc?{name:tc.name,total:Math.round(tc.total)}:null,
    hasBag:!!tc,skipped:Object.values(skip).sort((a,b)=>b.rounds-a.rounds),support:sup}};

root.__ccHoleTypes=HT;
if(typeof document==='undefined')return;

/* ---------- the card ---------- */
const Q=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=x=>(Math.round(x*10)/10).toFixed(1),f2=x=>(Math.round(x*100)/100).toFixed(2),sg=(x,f)=>(x>0?'+':x<0?'−':'')+(f||f2)(Math.abs(x));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}};
const V={course:'',last:null};
document.head.insertAdjacentHTML('beforeend',`<style id="htCss">
#htCard .htTop{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between}
#htCard .htTop h3{margin:0}#htCard .htTop select{min-height:40px}
#htCard .htT{width:100%;margin-top:6px}#htCard .htT td,#htCard .htT th{vertical-align:top}
#htCard .htT .grp td{padding-top:14px;font-weight:600;color:var(--mute);font-size:13px;border-bottom:1px solid var(--line)}
#htCard .htT .thin td{color:var(--mute)}
#htCard .htT th:last-child,#htCard .htT td.sh{text-align:left}
#htCard .htT td.sh{min-width:200px;max-width:340px;white-space:normal;color:var(--mute);font-size:14px}
#htCard .htT td.bad b{color:var(--bad,#b3261e)}#htCard .htT td.ok b{color:var(--good,#1a7f4b)}
#htCard .htBlow{margin-top:18px;padding-top:14px;border-top:1px solid var(--line)}
#htCard .htBlow h4,#htCard .htLk h4{margin:0 0 6px;font-size:15px}
#htCard details{margin-top:14px}#htCard summary{cursor:pointer;color:var(--mute);min-height:32px}
#htCard .htScroll{overflow-x:auto}
/* phones: each type is its own block with labelled numbers, so nothing scrolls sideways out of sight */
@media(max-width:600px){#htCard .htT,#htCard .htT tbody{display:block}#htCard .htT thead{display:none}
#htCard .htT tr{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px 8px;padding:12px 0;border-top:1px solid var(--line)}#htCard .htT tr.grp{display:block;padding:18px 0 6px;border:0}#htCard .htT tr.grp+tr{border-top:0}
#htCard .htT td{display:block;padding:0;border:0;text-align:left;white-space:normal}#htCard .htT .grp td{border:0;padding:0;font-size:14px}
#htCard .htT tr:not(.grp) td:first-child,#htCard .htT td.sh{grid-column:1/-1;max-width:none;min-width:0}#htCard .htT tr:not(.grp) td:first-child{font-weight:500}
#htCard .htT td[data-l]::before{content:attr(data-l);display:block;font-size:12px;font-weight:400;color:var(--mute)}#htCard .htT td.sh{margin-top:4px}}
</style>`);
function ensure(){let c=Q('#htCard');if(c)return c;const body=Q('#gBody');if(!body)return null;
  const after=Q('#gPlan')?.closest('#gBody>*');const html='<div class="card" id="htCard"><div class="htTop"><h3>Where strokes go, by hole type <span class="pill">Estimate</span></h3><label>Course <select id="htSel"></select></label></div><div id="htBody"></div></div>';
  if(after)after.insertAdjacentHTML('afterend',html);else body.insertAdjacentHTML('beforeend',html);
  Q('#htSel').onchange=e=>{V.course=e.target.value;render()};return Q('#htCard')}
function rounds(){const all=LSg('b18',[]),B=typeof B18!=='undefined'?B18:null,w=Q('#gWin')?.value||'20';return B?B.window(all,w):all.filter(r=>r.n>=9)}
function resolver(){const cc=root.__cc||{},pos=LSg('pos',null),memo=new Map();
  return r=>{if(memo.has(r.id))return memo.get(r.id);const m=root.__ccRoundMatch.match(r,cc.S?.courses);let out=m;const b=m.course,c=b&&!b.user?HT.overlay(b,(cc.S?.userCourses||[]).find(u=>u.from===b.id)):b;
    if(c){const t=HT.pickTee(r,c,pos&&pos.c===c.id?pos.t:null);out={course:c,off:m.off,tee:t.tee,src:t.src}}memo.set(r.id,out);return out}}
const WHY={nomap:'no map of that course in the app',par:'the hole pars on the map do not add up to that round',holes:'more holes scored than the map has',unsure:'more than one course there fits the scores'};
const whyTxt=x=>x.between?`the scores fit ${x.between.map(esc).join(' and ')}`:WHY[x.why];
const shotTxt=r=>{const s=r.shot;if(!s)return'';const m=s.miss?.text||'';
  return`${s.shot[0].toUpperCase()+s.shot.slice(1)}${r.dim==='dog'||r.dim==='haz'?'':` of about ${s.dist} yds`}: ${esc(s.partial?'a part swing with your '+s.club:s.club)}${m?', which '+esc(m)+' on TrackMan':''}`};
function tableHtml(T,A,one){const grp=[['par','By par'],['len','By hole length'],['dog','By dogleg direction'],['haz',`By trouble beside the ${'landing zone or green'}`]];let o='';
  for(const[k,l]of grp){const R=T.dims[k];if(!R.length){o+=`<tr class="grp"><td colspan="6">${l}: not available${k==='dog'?' (no hole lines with bends on '+(one?'this course':'these courses')+')':k==='haz'?' (no traced hazards on '+(one?'this course':'these courses')+')':''}</td></tr>`;continue}
    o+=`<tr class="grp"><td colspan="6">${l}${k==='dog'?` (against your average par 4 or 5, ${sg(T.avg45)})`:''}${k==='haz'&&A.miss.tee.side?` (your tee shots miss ${A.miss.tee.side}${A.miss.green.side?', missed greens go '+A.miss.green.side:''})`:''}</td></tr>`;
    for(const r of R)o+=`<tr class="${r.thin?'thin':''}"><td>${esc(r.label)}</td><td class="num" data-l="Holes">${r.plays}</td><td class="num" data-l="To par">${sg(r.avg)}</td><td data-l="Vs average" class="num ${r.thin?'':r.vs>=.1?'bad':r.vs<=-.1?'ok':''}"><b>${sg(r.vs)}</b></td><td class="num" data-l="Doubles">${r.blow} <span class="muted">(${Math.round(r.blowRate*100)}%)</span></td><td class="sh">${r.thin?'Too few holes to read':shotTxt(r)}</td></tr>`}
  return`<div class="htScroll"><table class="t htT"><thead><tr><th>Hole type</th><th>Holes played</th><th>Avg to par</th><th>Against your average hole</th><th>Doubles or worse</th><th>The shot it asks for</th></tr></thead><tbody>${o}</tbody></table></div>`}
function leakLi(r){const s=r.shot,m=s?.miss;
  return`<li><div class="pt"><b>${esc(r.label.replace(/ \(.*/,''))} cost ${f1(r.vs)} a hole</b><span class="pill num">≈ ${f1(r.per18)} strokes a round</span></div><div class="muted">${sg(r.avg)} to par over ${r.plays} holes played, against ${sg(r.dim==='dog'?V.last.avg45:V.last.avg)} on your average ${r.dim==='dog'?'par 4 or 5':'hole'}.${s?` ${shotTxt(r)}.`:' Import TrackMan sessions to see which club that hole type asks for.'}${m&&(m.side||m.depth)&&r.dim!=='dog'&&r.dim!=='haz'?` Aim for the ${m.depth==='short'?'back half':m.depth==='long'?'front half':'middle'} of the green${m.side?', '+(m.side==='right'?'left':'right')+' of the flag':''}.`:''}${r.k==='miss'?' Pick the club that keeps that side out of reach, or aim further away from it.':''}${r.k==='4mid'&&root.__ccPar4?' <button type="button" class="lnk" data-p4all>See the plan for these holes</button>':''}</div></li>`}
function render(){const card=ensure();if(!card)return;const R=rounds(),res=resolver(),clubs=(root.__cc?.S?.clubs)||[],sample=!!root.__cc?.S?.sampleOn;
  const A=HT.analyse(R,res,sample?[]:clubs);V.last=A;const sel=Q('#htSel'),body=Q('#htBody');
  if(!A.courses.some(c=>c.id===V.course))V.course='';
  sel.innerHTML='<option value="">All mapped courses</option>'+A.courses.map(c=>`<option value="${esc(c.id)}">${esc(c.name)} (${c.rounds} round${c.rounds===1?'':'s'})</option>`).join('');sel.value=V.course;sel.parentElement.hidden=!A.courses.length;
  const skipped=A.skipped.reduce((s,x)=>s+x.rounds,0),skipTxt=skipped?` ${skipped} round${skipped===1?' is':'s are'} left out: ${A.skipped.slice(0,4).map(x=>`${esc(x.course)} (${x.rounds}, ${whyTxt(x)})`).join('; ')}${A.skipped.length>4?' and others':''}. Add a course on the Play tab's course picker to bring its rounds in.`:'';
  if(!A.holes){body.innerHTML=`<p class="empty-note" style="margin-top:8px">This needs rounds on a course the app has a map of, because 18Birdies does not export hole pars or yardages.${skipTxt}</p>`;return}
  const c=V.course?A.courses.find(x=>x.id===V.course):null,T=c||A,bl=c?c.blow:A.blow;
  let o=`<p class="muted" style="margin-top:8px">${c?`${esc(c.name)}: ${c.rounds} round${c.rounds===1?'':'s'}, ${c.holes} holes, lengths from the ${esc(c.tee)} tees.`:`${A.rounds} round${A.rounds===1?'':'s'} and ${A.holes} holes on ${A.courses.length} mapped course${A.courses.length===1?'':'s'}.`} Your average hole is ${sg(T.avg)} to par (${sg(T.per18,f1)} per 18).${c?'':skipTxt}</p>`;
  if(!c){o+=A.leaks.length?`<div class="htLk"><h4>Biggest leaks</h4><ol class="plan">${A.leaks.map(leakLi).join('')}</ol></div>`:`<p class="muted">No hole type with ${MINP} or more holes played costs clearly more than your average hole yet.</p>`}
  else if(c.worst.length)o+=`<div class="htLk"><h4>Holes that cost the most here</h4><ol class="plan">${c.worst.map(h=>{const s=HT.shotFor(h.par,h.yds,sample?[]:clubs),ga=root.__cc?.goAttr?.(c.id,h.n)||'';
    return`<li><div class="pt"><b>Hole ${h.n}: ${sg(h.avg)} to par</b><span class="pill num">${h.plays} plays, ${h.blow} double${h.blow===1?'':'s'}+</span></div><div class="muted">Par ${h.par}, ${h.yds} yds${h.dog==='left'||h.dog==='right'?', dogleg '+h.dog:''}${h.hz==='miss'?', trouble on your miss side':''}.${s?` ${shotTxt({shot:s,dim:'len'})}.`:''}${ga?` <button type="button" class="lnk"${ga}>Open on Play</button>`:''}</div></li>`}).join('')}</ol></div>`;
  o+=tableHtml(T,A,!!c);
  o+=`<div class="htBlow"><h4>Blow-up holes (double bogey or worse)</h4><p>${bl.n?`<b>${f1(bl.per18)} a round</b> (${bl.n} in ${T.holes} holes). They hold ${Math.round(bl.share*100)}% of your strokes over par; turning each into a bogey is worth about <b>${f1(bl.saveIfBogey)} strokes a round</b>.`:'None in these rounds.'}</p>`+
    (!c&&bl.types?.length?`<p class="muted">Most likely on: ${bl.types.map(r=>`${esc(r.label.replace(/ \(.*/,'').toLowerCase())} (${Math.round(r.blowRate*100)}% of ${r.plays})`).join(', ')}.</p>`:'')+
    (bl.holes.length?`<p class="muted">Repeat offenders: ${bl.holes.map(h=>`${c?'':esc(h.course)+' '}hole ${h.n} (${h.blow} of ${h.plays} plays)`).join(', ')}.</p>`:'')+'</div>';
  const S=A.support,ms=A.miss;
  o+=`<details><summary>What this is based on</summary><p class="muted">Estimates. 18Birdies exports one score per hole and no shots, so a hole type's cost is real but the shot that lost the stroke is inferred: the club is the one your TrackMan carries say that length asks for${A.teeClub?` after a ${esc(A.teeClub.name)} of ${A.teeClub.total} yds`:''}, and its miss is the range pattern, not what happened on that hole. Logged shots (Play tab) will replace the inference.</p>
  <p class="muted">Par and length come from the course map, since 18Birdies exports neither; a round is used only when the map's pars add up to its score to par. At a club with several courses, the one played is worked out from the scores: its pars must give the same number of pars, bogeys and doubles that 18Birdies counted, and no other course there may fit. 18Birdies does not store the tee you played either: lengths use the tee named on that round's measured drives, else the tee last picked for that course in this app, else the app's default tee${A.courses.length?` (${A.courses.slice(0,4).map(x=>esc(x.name.replace(/ Golf.*| \(.*/,''))+': '+esc(x.tee)).join(', ')})`:''}.</p>
  <p class="muted">Dogleg direction is read from the hole line (a turn of ${BEND}° or more): known for ${S.dogKnown} of ${S.dogAll} par 4s and 5s here. Trouble means traced water, bunkers or trees within 45 yds of the line where your tee shot lands (beside the green on par 3s): known for ${S.hazKnown} of ${S.hazAll} holes. Trees are only partly traced on most courses, and out of bounds is not mapped at all.</p>
  <p class="muted">Miss side: ${ms.tee.side?`tee shots ${ms.tee.side} (${ms.tee.src==='18Birdies'?`${ms.tee.pct}% of ${ms.tee.n} left or right fairway misses in 18Birdies`:`${esc(ms.tee.club)} averages ${ms.tee.bias} yds ${ms.tee.side} on TrackMan`})`:'tee shots have no clear side, so trouble is shown as left, right or both'}; ${ms.green.side?`missed greens ${ms.green.side} (${ms.green.pct}% of ${ms.green.n})`:'missed greens have no clear side'}. Rows in grey have under ${MINP} holes played. Every round in the Rounds filter above counts the same here.${sample?' The sample golfer\'s clubs are not used; import your TrackMan sessions for the club match.':''}</p></details>`;
  body.innerHTML=o}
HT.render=render;Object.defineProperty(HT,'last',{get:()=>V.last});
const safe=()=>{try{render()}catch(e){console.warn('hole types',e)}};
root.addEventListener('cc:plan',safe);
if(Q('#gBody')&&!Q('#gBody').hidden)safe();
})();
