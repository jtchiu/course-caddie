/* Handicap path (roadmap 2, item 10). Card #hpCard at the top of My game > Summary; replaces round-review's "Handicap goal" card,
   whose rolling strokes-gained charts move to Trends (#goal, renamed, header and duplicate charts hidden).
   Index = best 8 of the last 20 differentials: 18Birdies rounds (LS cc_b18) + Course Caddie live rounds that have a rating and slope
   (lists/hcprounds/<liveround id> {id,date,ts,course,courseName,tee,n,score,par,rating,slope,diff}; LS cc_hcpr). A live round on the
   same date as an 18Birdies round counts once (18Birdies wins). TrackMan simulator rounds never count.
   Goal lives in the golfer profile (window.__ccProfile goal {target,by}); the card's inputs write it there.
   Rating and slope: asked on the finish screen (#frBody) and in the card's "Live rounds" list; remembered per course+tee (LS cc_teeRate).
   API: window.__ccHcp = {list(), index(list?), need(target,list?), render()}. */
(()=>{
const Q=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const f1=x=>(Math.round(x*10)/10).toFixed(1);
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const pad=x=>String(x).padStart(2,'0'),iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const H={live:LSg('hcpr',[]),db:null,uid:null,liveRounds:[]};

document.head.insertAdjacentHTML('beforeend',`<style id="hpCss">
#hpCard{margin-bottom:16px}
#hpCard .hpTop{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}
#hpCard .hpCtl{display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:15px;color:var(--mute)}
#hpCard .hpCtl input{width:84px}
.hpHero{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,2.2fr);gap:18px;margin:16px 0 6px;align-items:end}
@media(max-width:760px){.hpHero{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.hpHero .hpTake{grid-column:1/-1}}
.hpBig b{display:block;font-size:clamp(38px,6vw,60px);font-weight:300;line-height:.95;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.hpBig span{font-size:13px;color:var(--mute)}
.hpBig.hpG b{color:var(--acc)}
.hpTake{background:var(--acc);color:var(--accInk);border-radius:16px;padding:12px 16px;font-size:15px}
.hpTake b{font-weight:600}
.hpChart svg{width:100%;height:220px;display:block;margin-top:8px}
.hpChart text{font:12px Geist,system-ui,sans-serif;fill:var(--mute)}
#hpCard h4{font-size:15px;font-weight:600;margin:22px 0 8px}
.hpStrip{display:grid;grid-template-columns:repeat(20,minmax(0,1fr));gap:4px}
@media(max-width:700px){.hpStrip{grid-template-columns:repeat(10,minmax(0,1fr))}}
.hpChip{border:1px solid var(--line);border-radius:8px;padding:6px 0 4px;text-align:center;font-size:13px;line-height:1.2;font-variant-numeric:tabular-nums}
.hpChip small{display:block;font-size:11px;color:var(--mute)}
.hpChip.c{background:var(--soft);border-color:var(--acc);font-weight:600}
.hpChip.x{outline:2px dashed var(--bad);outline-offset:1px}
.hpChip.lv{border-style:dashed}
.hpLeg{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--mute);margin-top:8px}
.hpLeak{display:grid;grid-template-columns:28px minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);gap:6px 16px;padding:14px 0;border-top:1px solid var(--line);align-items:start}
.hpLeak:first-child{border-top:0}
@media(max-width:700px){.hpLeak{grid-template-columns:28px minmax(0,1fr)}.hpLeak>div:nth-child(n+3){grid-column:2}}
.hpLeak .n{font-size:22px;font-weight:300;color:var(--acc)}
.hpLeak .t{font-weight:600}
.hpLeak .d,.hpLeak .k{font-size:13px;color:var(--mute)}
.hpLeak .v{font-size:15px;font-variant-numeric:tabular-nums}
.hpTag{display:inline-block;font-size:13px;border-radius:99px;padding:2px 10px;background:var(--soft);margin-top:6px}
.hpTag.f{background:var(--acc);color:var(--accInk)}
.hpBar{height:8px;border-radius:99px;background:var(--line);margin-top:6px;overflow:hidden}
.hpBar span{display:block;height:100%;background:var(--bad)}
.hpMath{display:flex;min-height:40px;border-radius:12px;overflow:hidden;margin-top:6px;font-size:13px}
.hpMath div{display:flex;align-items:center;padding:6px 10px;line-height:1.2;min-width:0}
#hpCard a{color:var(--acc)}
.hpPlan{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
@media(max-width:760px){.hpPlan{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:420px){.hpPlan{grid-template-columns:minmax(0,1fr)}}
.hpMo{border:1px solid var(--line);border-radius:14px;padding:12px;font-size:14px}
.hpMo b{display:block;font-size:15px}
.hpMo p{margin:6px 0 0}.hpMo .ck{color:var(--acc);font-weight:500}
.hpSrc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
@media(max-width:760px){.hpSrc{grid-template-columns:minmax(0,1fr)}}
.hpSrc>div{border:1px solid var(--line);border-radius:14px;padding:12px;font-size:14px}
.hpSrc>div b{display:block;font-size:15px}
.hpNo{color:var(--bad)}
.hpLive{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 0;border-top:1px solid var(--line);font-size:14px}
.hpLive input{width:92px}
.hpLive .hpL{flex:1 1 200px}
.hpRate{border:1px solid var(--line);border-radius:14px;padding:12px;margin-top:12px}
.hpRate .row2{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}
.hpRate input{width:92px}
#goal .hpHide,#goal #glBody>p:first-child,#goal #glBody>.grid2{display:none}
</style>`);

/* ---------- data ---------- */
function b18(){return(LSg('b18',[])||[]).filter(r=>r&&r.hcp!=null&&r.n>=9&&r.strokes>0)}
function list(){const B=b18().map(r=>({id:r.id,ts:r.ts,date:r.date,course:r.course,n:r.n,diff:+r.hcp,toPar:r.toPar,strokes:r.strokes,src:'18b'}));
  const days=new Set(B.map(r=>r.date));
  const L=(H.live||[]).filter(r=>r&&r.diff!=null&&!days.has(r.date)).map(r=>({id:r.id,ts:r.ts||Date.parse(r.date+'T12:00'),date:r.date,course:r.courseName||r.course,n:r.n,diff:+r.diff,src:'live'}));
  return[...B,...L].sort((a,b)=>a.ts-b.ts)}
function index(L){L=L||list();const d=L.slice(-20).map(r=>r.diff).sort((a,b)=>a-b);if(d.length<3)return null;const k=Math.max(1,Math.round(d.length*8/20));return d.slice(0,k).reduce((s,x)=>s+x,0)/k}
/* the differential every one of the next k rounds needs for the index to reach T */
function needK(T,k,L){const ds=L.map(r=>r.diff);const ix=a=>{const d=a.slice(-20).sort((x,y)=>x-y),m=Math.max(1,Math.round(d.length*8/20));return d.slice(0,m).reduce((s,x)=>s+x,0)/m};
  let lo=-10,hi=60;if(ix(ds.concat(Array(k).fill(lo)))>T)return null;for(let i=0;i<40;i++){const m=(lo+hi)/2;ix(ds.concat(Array(k).fill(m)))<=T?lo=m:hi=m}return lo}
function need(T,L){L=L||list();let last=null;for(let k=1;k<=20;k++){const d=needK(T,k,L);if(d==null)continue;last={k,d};if(d>=T-0.1)return last}return last}
/* home course: score that gives a differential, from this golfer's own rounds there */
function home(){const B=b18().filter(r=>r.n===18);if(!B.length)return null;const by={};for(const r of B)(by[r.course]||(by[r.course]=[])).push(r);
  const [name,R]=Object.entries(by).sort((a,b)=>b[1].length-a[1].length)[0];if(R.length<3)return null;
  const off=R.map(r=>r.hcp-r.toPar).sort((a,b)=>a-b)[Math.floor(R.length/2)];const par=Math.round(R.map(r=>r.strokes-r.toPar).sort((a,b)=>a-b)[Math.floor(R.length/2)]);
  return{name,par,score:d=>Math.round(par+d-off)}}
function months(L){const out=[];for(let i=2;i<L.length;i++){const m=L[i].date.slice(0,7),v=index(L.slice(0,i+1));if(v==null)continue;if(out.length&&out[out.length-1][0]===m)out[out.length-1][1]=v;else out.push([m,v])}return out}
function defBy(){const n=new Date(),y=n.getMonth()>=5?n.getFullYear()+1:n.getFullYear();return`${y}-05-31`}
function goal(ix){const g=window.__ccProfile?.get()?.goal||LSg('goal',null)||{};const T=g.target!=null?+g.target:(ix!=null?Math.max(0,Math.floor(ix)-3):null);return{T,by:g.by||defBy(),set:g.target!=null}}
const fdate=s=>{const d=new Date(s+'T12:00');return`${MON[d.getMonth()]} ${d.getDate()}`};

/* ---------- leaks: what closes the gap fastest ---------- */
function leaks(T){if(typeof B18==='undefined')return null;const R=(LSg('b18',[])||[]).filter(B18.usable).sort((a,b)=>a.ts-b.ts).slice(-20);if(R.length<5)return null;
  const A=B18.avg(R,false),b=B18.bench(T),sg=B18.sg(A,b),withD=R.filter(r=>r.hcp!=null).sort((a,b)=>a.hcp-b.hcp),best=withD.slice(0,8),rest=withD.slice(8);
  const per=(rs,f)=>{let s=0,h=0;for(const r of rs){s+=f(r);h+=r.n}return h?s*18/h:null},fir=rs=>{let m=0,h=0;for(const r of rs){m+=r.st.fm;h+=r.st.fh}return h?m/h:null};
  const sp=(f)=>[per(best,f),rest.length?per(rest,f):null];
  const D=sp(r=>r.st.dbl),P=sp(r=>r.st.putts),G=sp(r=>r.st.gir),F=[fir(best),rest.length?fir(rest):null];
  const gm=A.gm,gT=gm.L+gm.R+gm.S+gm.Lg,shortP=gT?Math.round(gm.S/gT*100):0,fw=A.fw,rP=fw.miss?Math.round(fw.R/fw.miss*100):0,lP=fw.miss?Math.round(fw.L/fw.miss*100):0;
  const two=(x,f)=>x[0]==null?'':`${f(x[0])} in your best 8, ${x[1]==null?'–':f(x[1])} in the rest`;
  const L=[
    {k:'dbl',gap:Math.max(0,(A.dbl-b.dbl)*0.65),sp:10,t:'Doubles into bogeys',d:'Course management after a miss: back to the fairway, fat side of the green, play for bogey.',you:`${f1(A.dbl)} doubles or worse`,vs:`${f1(b.dbl)} for a ${f1(T)}`,best:two(D,f1),how:'No practice. The Today target and "Don\'t chase" nudges on the course.',tag:'Fastest: free',f:1,drill:'bogey'},
    {k:'putt',gap:Math.max(0,-sg.putt),sp:2,t:A.putts>36?'Three-putts':'Putting',d:A.putts>36?'At this many putts a round, lag speed is the likely cause.':'Lag speed and the 3 to 6 ft range.',you:`${f1(A.putts)} putts`,vs:`${f1(b.putts)} for a ${f1(T)}`,best:two(P,f1),how:'Putting mat at home, 3 × 20 min a week: lag ladder 30 to 50 ft, 4 ft circle.',tag:'Fast: at home',drill:'lag'},
    {k:'app',gap:Math.max(0,-sg.app),sp:1,t:'Approach distance',d:shortP>=30?`${shortP}% of your missed greens are short. Take one more club.`:'Greens in regulation against the target golfer.',you:`${f1(A.gir)} greens`,vs:`${f1(b.gir)} for a ${f1(T)}`,best:two(G,f1),how:'TrackMan 1 × 45 min a week: carry ladder 100 to 160 yds.',tag:'Steady: TrackMan',drill:'ladder'},
    {k:'tee',gap:Math.max(0,-sg.tee),sp:1,t:'Off the tee',d:`${Math.round(A.fir*100)}% fairways${fw.miss?`, misses go ${rP>=lP?'right':'left'} ${Math.max(rP,lP)}% of the time`:''}.`,you:`${Math.round(A.fir*100)}% fairways`,vs:`${Math.round(b.fir*100)}% for a ${f1(T)}`,best:two(F,x=>Math.round(x*100)+'%'),how:'Fairway gate in the warm-up.',tag:'Later',drill:'gate'}];
  L.sort((a,b)=>b.gap*b.sp-a.gap*a.sp);const top=L.filter(x=>x.gap>=0.3);
  return{A,b,L:top.length?top:L.slice(0,1),D,P,G}}

/* ---------- render ---------- */
function ensure(){let c=Q('#hpCard');if(c){const sg=Q('#sgCard');if(sg&&c.nextElementSibling!==sg&&sg.parentElement)sg.before(c);return c}const sg=Q('#sgCard'),t=Q('#gBody');if(!t)return null;
  (sg||t).insertAdjacentHTML(sg?'beforebegin':'afterbegin',`<div class="card" id="hpCard"><div class="hpTop"><h3>Handicap path</h3><div class="hpCtl"><label>Goal <input type="number" id="hpT" min="0" max="54" step="0.1" inputmode="decimal"></label><label>by <input type="date" id="hpBy" style="width:auto"></label></div></div><div id="hpBody"></div></div>`);
  c=Q('#hpCard');return c}
function render(){const card=ensure();if(!card)return;const body=Q('#hpBody'),L=list();
  if(L.length<3){card.classList.add('is-empty');body.innerHTML='<p class="empty-note" style="margin-top:8px">Your handicap path shows here once there are 3 rounds with a differential. Import your 18Birdies archive on the Data tab, or finish a live round and add the tee\'s rating and slope.</p>';return}
  card.classList.remove('is-empty');
  const est=index(L),P=window.__ccProfile,use=P?.hcp(est)??est,src=P?.source(est)??'estimate',{T,by,set}=goal(est);
  if(document.activeElement?.id!=='hpT')Q('#hpT').value=T!=null?f1(T):'';if(document.activeElement?.id!=='hpBy')Q('#hpBy').value=by;
  const gap=use-T,N=need(T,L),hm=home(),last20=L.slice(-20),cut=last20.map(r=>r.diff).sort((a,b)=>a-b)[Math.min(7,last20.length-1)];
  const have=N?last20.filter(r=>r.diff<=N.d+1e-9):[];
  const nowLab=src==='official'?'Official index':src==='trackman'?'TrackMan handicap':'Index now';
  let o=`<div class="hpHero"><div class="hpBig"><b>${f1(use)}</b><span>${nowLab}</span></div><div class="hpBig hpG"><b>${f1(T)}</b><span>Goal by ${esc(fdate(by))}</span></div><div class="hpBig"><b>${gap>0?f1(gap):'0.0'}</b><span>To go</span></div>`;
  o+=`<div class="hpTake">${gap<=0?'You are at your goal. Set a lower one.':N?`It takes <b>${N.k} round${N.k>1?'s':''} at a ${f1(N.d)} differential or better</b>${hm?`, about ${hm.score(N.d)} at ${esc(hm.name)}`:''}. You have ${have.length} in your last 20${have.length&&have.length<=3?` (${have.map(r=>esc(r.course.replace(/ Golf.*| Country.*| State.*/,''))+' '+f1(r.diff)).join(', ')})`:''}.`:'That goal is out of reach of 20 new rounds. Pick a higher one.'}</div></div>`;
  if(src!=='estimate'&&Math.abs(use-est)>=0.3)o+=`<p class="muted" style="margin:4px 0 0">Your rounds put your index at ${f1(est)}. The path below uses them, since that's what moves.</p>`;
  if(!set)o+=`<p class="muted" style="margin:4px 0 0">Goal suggested: three below your index. Change it above; it saves to your golfer profile.</p>`;
  o+=`<div class="hpChart"><svg id="hpSvg" role="img" aria-label="Index by month with a dashed path to the goal"></svg></div>`;
  const M=months(L),spring=springs(M);
  o+=`<p class="muted" style="margin:4px 0 0">Your index at the end of each month (best 8 of your last 20 differentials). Shaded: winter.${spring?` ${spring}`:''}</p>`;
  /* last 20 strip and what leaves next */
  const drop=[0,1].filter(i=>last20.length>=20&&last20[i]&&last20[i].diff<=cut);
  o+=`<h4>Your last ${last20.length} rounds, oldest first</h4><div class="hpStrip">${last20.map((r,i)=>`<div class="hpChip${r.diff<=cut?' c':''}${last20.length>=20&&i<2?' x':''}${r.src==='live'?' lv':''}" title="${esc(r.date+' '+r.course)}">${f1(r.diff)}<small>${MON[+r.date.slice(5,7)-1]}</small></div>`).join('')}</div>`;
  o+=`<div class="hpLeg"><span>Shaded: one of your best 8 (they set the index)</span>${last20.length>=20?'<span>Red dashes: leaves within your next 2 rounds</span>':''}${last20.some(r=>r.src==='live')?'<span>Dashed border: a Course Caddie live round</span>':''}</div>`;
  if(drop.length){const r=last20[drop[0]],after=index([...L,{diff:99},{diff:99}]);
    o+=`<p class="muted">Watch out: ${drop[0]===0?'your oldest round':'your second-oldest round'} (${esc(r.course)}, ${MON[+r.date.slice(5,7)-1]} ${r.date.slice(0,4)}, ${f1(r.diff)}) counts and leaves within ${drop[0]+1} round${drop[0]?'s':''}. Unless a new round beats <b>${f1(cut)}</b>, your index goes up to ${f1(after)} on its own.</p>`}
  else o+=`<p class="muted">Any new differential under <b>${f1(cut)}</b> replaces one of your best 8.</p>`;
  /* leaks */
  const K=leaks(T);
  if(K){const mx=Math.max(...K.L.map(l=>l.gap),0.1);
    o+=`<h4>Fastest way to close the gap</h4><p class="muted" style="margin-top:0">Strokes per 18 you lose to a ${f1(T)} handicap over your last 20 rounds, what separates your best 8 from the rest, and what it costs you. Ranked by strokes per hour of work.</p><div>${K.L.map((l,i)=>`<div class="hpLeak"><div class="n">${i+1}</div><div><div class="t">${esc(l.t)}</div><div class="d">${esc(l.d)}</div><span class="hpTag${l.f?' f':''}">${esc(l.tag)}</span></div><div><div class="k">Per 18</div><div class="v">${esc(l.you)}, ${esc(l.vs)}</div><div class="hpBar"><span style="width:${Math.round(l.gap/mx*100)}%"></span></div><div class="k" style="margin-top:4px">−${f1(l.gap)} strokes</div></div><div><div class="k">Your best rounds</div><div class="v">${esc(l.best)||'–'}</div><div class="k" style="margin-top:6px">${esc(l.how)}</div></div></div>`).join('')}</div>`;
    /* good-day math */
    const bestAvg=last20.map(r=>r.diff).sort((a,b)=>a-b).slice(0,8).reduce((s,x,_,a)=>s+x/a.length,0);
    if(N&&gap>0){const needS=Math.max(0,(bestAvg-N.d)*1.1),dblS=K.D[0]!=null?Math.max(0,Math.min(2,(K.D[0]-K.b.dbl)/2)):0,putS=K.P[0]!=null?Math.max(0,Math.min(3,(K.P[0]-K.b.putts)/2)):0,tot=dblS+putS;
      o+=`<h4>The math on a good day</h4><p class="muted" style="margin-top:0">Your best 8 average a ${f1(bestAvg)} differential. The goal needs ${f1(N.d)} or better, so about ${Math.max(1,Math.round(needS))} stroke${Math.round(needS)===1?'':'s'} better on the days that count. ${tot>=needS?'Halving your extra doubles and putts on those days covers it.':'Halving your extra doubles and putts gets part of the way; approach work has to do the rest.'}</p>`;
      const seg=[[dblS,`${f1(dblS)} fewer doubles`,'var(--acc)','var(--accInk)'],[putS,`${f1(putS)} fewer putts`,'var(--fw)','var(--ink)']].filter(s=>s[0]>=0.2);
      const rest=Math.max(0,needS-tot),spare=Math.max(0,tot-needS);
      if(seg.length)o+=`<div class="hpMath">${seg.map(s=>`<div style="flex:${s[0]};background:${s[2]};color:${s[3]}">${s[1]}</div>`).join('')}${spare>=0.2?`<div style="flex:${spare};background:var(--soft);color:var(--mute)">spare</div>`:''}${rest>=0.2?`<div style="flex:${rest};background:var(--line);color:var(--ink)">${f1(rest)} still to find</div>`:''}</div>`}
    o+=planHtml(K,by)}
  o+=sourcesHtml(L);
  body.innerHTML=o;draw(M,T,use,by)}
function springs(M){const s=[];for(const y of new Set(M.map(m=>m[0].slice(0,4)))){const a=M.filter(m=>m[0]<`${y}-03`).pop(),b=M.filter(m=>m[0]>=`${y}-03`&&m[0]<=`${y}-05`).pop();if(a&&b&&b[1]-a[1]>=1)s.push(`${f1(a[1])} to ${f1(b[1])} by ${MON[+b[0].slice(5)-1]} ${y}`)}
  return s.length?`It went up over ${s.length>1?'the last two springs':'last spring'}: ${s.slice(-2).join(', and ')}. The winter plan is built to stop that.`:''}
function planHtml(K,by){const top=K.L.map(l=>l.k),now=new Date(),end=new Date(by+'T12:00'),out=[];
  const putt=top.includes('putt'),app=top.includes('app');
  const wk=[putt?'Putting mat 3 × 20 min':'',app?'TrackMan 1 × 45 min':''].filter(Boolean).join(', ')||'Two practice sessions a week';
  for(let i=0;i<4;i++){const d=new Date(now.getFullYear(),now.getMonth()+i,15);if(d>end&&i)break;const m=d.getMonth(),outdoor=(m>=3&&m<=9)||(i===3&&m>=2);
    const what=i===0?`${putt?'Lag test (10 putts from 30 to 50 ft) to set your baseline. ':''}${wk} a week.`:outdoor?'Grass day to check carries. On the course: play for bogey after any miss.':i===1?`Same weekly plan.${putt?' Add 6 ft putts once the 4 ft circle is 20 in a row.':''}`:`${app?'TrackMan carry ladder: 5 balls each at 100, 120, 140, 160. ':''}${wk} a week.`;
    const ck=outdoor?'First 3 rounds: no triples, 5 doubles or fewer':i===0?`${MON[m]} ${new Date(d.getFullYear(),m+1,0).getDate()}: baseline${putt?' lag test':' session'} logged`:`${MON[m]} 15: ${putt?`lag ${i===1?6:8} of 10 inside 3 ft`:''}${app&&i>1?`${putt?'; ':''}carry within 5 yds half the time`:''}`;
    out.push(`<div class="hpMo"><b>${MON[m]}${outdoor&&m<3?' into spring':''}</b><p>${esc(what)}</p><p class="ck">${esc(ck)}</p></div>`)}
  return`<h4>Plan and checkpoints to ${esc(fdate(by))}</h4><div class="hpPlan">${out.join('')}</div><p class="muted">Checkpoints are a first guess: your first test sets the real baseline. <a href="#" data-hpgo="practice">Open the practice plan</a></p>`}
function sourcesHtml(L){const nB=L.filter(r=>r.src==='18b').length,nL=L.filter(r=>r.src==='live').length,todo=H.liveRounds.filter(r=>!H.live.some(x=>x.id===r.id));
  let o=`<h4>Rounds that count</h4><div class="hpSrc"><div><b>18Birdies</b>${nB} round${nB===1?'':'s'} with a differential. New rounds arrive when you import a newer archive.</div><div><b>Course Caddie live rounds</b>${nL?`${nL} counted. `:''}A finished 9 or 18 counts on its own when the course file has the tee's rating and slope; otherwise type them from the scorecard. A round on the same day as an 18Birdies one counts once.</div><div><b>TrackMan rounds</b><span class="hpNo">Don't count.</span> Simulator rounds aren't handicap rounds. They still feed strokes gained and practice.</div></div>`;
  if(todo.length)o+=`<div style="margin-top:10px">${todo.slice(-5).map(r=>rateRow(r)).join('')}</div>`;
  return o}
/* rating and slope: the course file's tee set first (9 holes = half the rating), then what was typed for this course and tee before */
function knownRate(r){const c=window.__cc?.S?.courses?.find(x=>x.id===r.course),t=c?.teeSets?.find(x=>x.name===r.tee);
  if(t?.rating&&t.slope){const n=stat(r).n;return{rating:n===9?Math.round(t.rating/2*10)/10:t.rating,slope:t.slope,file:true}}
  if(t?.unrated)return{unrated:true};return(LSg('teeRate',{})||{})[teeKey(r)]||{}}
async function autoCount(){for(const r of H.liveRounds){if(H.live.some(x=>x.id===r.id))continue;const k=knownRate(r),s=stat(r);if(k.file&&!s.par3)await saveRate(r,k.rating,k.slope,true)}}
function teeKey(r){return`${r.course}|${r.tee||''}|${r.nine||''}`}
function rateRow(r){const s=stat(r),tr=knownRate(r);
  if(s.par3||tr.unrated)return`<div class="hpLive"><span class="hpL">${esc(fdate(r.date))} ${esc(r.courseName||r.course)}: ${s.score} (${s.n} holes). ${s.par3?'A par-3 course':'No slope rating for these tees'}, so it doesn't count.</span></div>`;
  return`<div class="hpLive" data-hpid="${esc(r.id)}"><span class="hpL">${esc(fdate(r.date))} ${esc(r.courseName||r.course)}: <b>${s.score}</b> over ${s.n} holes. Add the rating and slope to count it.</span><input type="number" step="0.1" inputmode="decimal" placeholder="Rating" aria-label="Course rating" data-hp="r" value="${tr.rating??''}"><input type="number" step="1" inputmode="numeric" placeholder="Slope" aria-label="Slope" data-hp="s" value="${tr.slope??''}"><button class="btn" data-hpsave>Count it</button></div>`}
function stat(r){const done=(r.holes||[]).filter(h=>r.scores?.[h.n]!=null);const score=done.reduce((a,h)=>a+r.scores[h.n],0),par=done.reduce((a,h)=>a+h.par,0),n=done.length;return{score,par,n,par3:n>=9&&par<=n*3.3}}
function diffOf(r,rating,slope){const s=stat(r);if(s.n!==18&&s.n!==9)return null;const d=(s.score-rating)*113/slope;
  if(s.n===18)return Math.round(d*10)/10;const ix=index()??20;return Math.round((d+ix/2+0.5)*10)/10}/* 9 holes: plus the expected other nine (WHS 2024 idea, simplified) */
async function saveRate(r,rating,slope,quiet){const s=stat(r),diff=diffOf(r,rating,slope);if(diff==null)return'Only 9 or 18 finished holes can count.';
  if(!quiet){const tr=LSg('teeRate',{})||{};tr[teeKey(r)]={rating,slope};LSs('teeRate',tr)}
  const x={id:r.id,date:r.date,ts:r.ts||Date.parse(r.date+'T12:00'),course:r.course,courseName:r.courseName||r.course,tee:r.tee||null,n:s.n,score:s.score,par:s.par,rating,slope,diff};
  H.live=[...H.live.filter(y=>y.id!==r.id),x];LSs('hcpr',H.live);
  if(H.db)try{await H.db.collection(`data/users/${H.uid}/lists/hcprounds`).doc(r.id).set(x)}catch(e){console.warn('save hcp round',e)}
  if(!quiet)render();return`Counted: a ${f1(diff)} differential.`}

/* ---------- chart ---------- */
let last=null;
function draw(M,T,now,by){last=[M,T,now,by];const svg=Q('#hpSvg');if(!svg||!M.length)return;const w=svg.clientWidth||640,h=220,L=34,R=12,Tp=14,B=26;
  const mi=s=>{const[y,m]=s.split('-').map(Number);return y*12+m-1},a=mi(M[0][0]),z=Math.max(mi(by.slice(0,7)),mi(M[M.length-1][0])+1),x=s=>L+(mi(s)-a)/Math.max(1,z-a)*(w-L-R);
  const vs=[...M.map(m=>m[1]),T,now],lo=Math.floor(Math.min(...vs))-1,hi=Math.ceil(Math.max(...vs))+1,y=v=>Tp+(hi-v)/(hi-lo)*(h-Tp-B);
  const ms=k=>`${Math.floor(k/12)}-${pad(k%12+1)}`,step=Math.max(1,Math.ceil((hi-lo)/5));let s='';
  for(let v=Math.ceil(lo/step)*step;v<=hi;v+=step)s+=`<line x1="${L}" x2="${w-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
  for(let k=a;k<=z;k++)if(k%12===11){const x0=x(ms(k)),x1=x(ms(Math.min(z,k+3)));if(x1>x0)s+=`<rect x="${x0}" y="${Tp}" width="${x1-x0}" height="${h-Tp-B}" fill="var(--soft)"/>`}
  for(let k=a;k<=z;k++)if(k%12===0)s+=`<text x="${x(ms(k))}" y="${h-6}" text-anchor="middle">${Math.floor(k/12)}</text>`;
  s+=`<line x1="${L}" x2="${w-R}" y1="${y(T)}" y2="${y(T)}" stroke="var(--acc)" stroke-dasharray="5 5"/><text x="${L+6}" y="${y(T)-6}" style="fill:var(--acc)">goal ${f1(T)}</text>`;
  s+=`<path d="M${M.map(m=>x(m[0]).toFixed(1)+' '+y(m[1]).toFixed(1)).join('L')}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/>`;
  const lm=M[M.length-1][0],xe=x(by.slice(0,7));if(xe>x(lm))s+=`<path d="M${x(lm)} ${y(now)}L${xe} ${y(T)}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-dasharray="6 5"/><circle cx="${xe}" cy="${y(T)}" r="5" fill="var(--acc)"/>`;
  s+=`<circle cx="${x(lm)}" cy="${y(now)}" r="5" fill="var(--ink)"/>`;
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=s}
const ro=new ResizeObserver(()=>{if(last)draw(...last)});
const watch=()=>{const s=Q('#hpSvg');if(s&&!s.dataset.ro){s.dataset.ro=1;ro.observe(s)}};

/* ---------- old goal card moves to Trends ---------- */
function oldGoal(){const g=Q('#goal');if(!g)return;const h=g.querySelector('h3');if(h&&h.textContent!=='Strokes gained against your goal')h.textContent='Strokes gained against your goal';
  const l=g.querySelector('label');if(l&&!l.classList.contains('hpHide'))l.classList.add('hpHide');}

/* ---------- finish screen: rating and slope ---------- */
function finishHook(){const fb=Q('#frBody');if(!fb||fb.dataset.hp)return;fb.dataset.hp=1;
  new MutationObserver(()=>{if(fb.querySelector('.hpRate'))return;const L=window.__ccRound?.live&&!window.__ccRound.live.done?window.__ccRound.live:LSg('lastRound',null);if(!L?.holes)return;
    const s=stat(L);if(s.n!==18&&s.n!==9)return;const tr=knownRate(L);if(tr.file&&!s.par3&&!H.live.some(x=>x.id===L.id)&&Object.keys(L.scores||{}).length===L.holes.length)saveRate(L,tr.rating,tr.slope,true).then(()=>{render();const n=fb.querySelector('.hpRate .frNote'),d=H.live.find(x=>x.id===L.id);if(n&&d)n.textContent=`Counted: a ${f1(d.diff)} differential (rating ${tr.rating}, slope ${tr.slope} from the course file).`});const done=H.live.find(x=>x.id===L.id);
    fb.insertAdjacentHTML('beforeend',s.par3||tr.unrated?`<div class="hpRate"><b>Handicap</b><p class="frNote">${s.par3?'A par-3 course':'These tees have no slope rating'}, so this round doesn't count toward your index.</p></div>`:`<div class="hpRate" data-hpid="${esc(L.id)}"><b>Count it toward your handicap</b><p class="frNote" style="margin:4px 0 0">${done?`Counted: a ${f1(done.diff)} differential.`:tr.file?'Counting it with the rating and slope from the course file…':'Type the rating and slope for your tees from the scorecard.'}</p><div class="row2"><input type="number" step="0.1" inputmode="decimal" placeholder="Rating" aria-label="Course rating" data-hp="r" value="${tr.rating??''}"><input type="number" step="1" inputmode="numeric" placeholder="Slope" aria-label="Slope" data-hp="s" value="${tr.slope??''}"><button class="btn" data-hpsave>${done?'Update':'Count it'}</button></div></div>`)}).observe(fb,{childList:true})}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-hpsave]');if(b){const box=b.closest('[data-hpid]'),id=box.dataset.hpid;
    const r=H.liveRounds.find(x=>x.id===id)||[window.__ccRound?.live,LSg('lastRound',null)].find(x=>x&&x.id===id);if(!r)return;
    const rating=parseFloat(box.querySelector('[data-hp=r]').value),slope=parseInt(box.querySelector('[data-hp=s]').value,10);
    const note=box.querySelector('.frNote')||box.querySelector('.hpL');
    if(!(rating>=25&&rating<=80)||!(slope>=55&&slope<=155)){if(note)note.textContent='Rating is usually 60 to 78 for 18 holes (30 to 39 for 9), slope 55 to 155.';return}
    const msg=await saveRate(r,rating,slope);const n2=Q(`[data-hpid="${CSS.escape(id)}"] .frNote`);if(n2)n2.textContent=msg;return}
  const g=e.target.closest('[data-hpgo]');if(g){e.preventDefault();window.__ccSec?.(g.dataset.hpgo,true);const p=Q('#pp');p?.scrollIntoView({block:'start',behavior:'smooth'})}});
document.addEventListener('change',e=>{const t=e.target;if(t.id!=='hpT'&&t.id!=='hpBy')return;const v=parseFloat(Q('#hpT').value),by=Q('#hpBy').value||defBy();
  if(!(v>=0&&v<=54))return;const g={target:Math.round(v*10)/10,by};
  if(window.__ccProfile)window.__ccProfile.set({goal:g});else LSs('goal',{...g,set:iso(new Date())});
  if(window.__ccRR?.R)window.__ccRR.R.goal={...(window.__ccRR.R.goal||{}),...g};setTimeout(render,0)});

/* ---------- live rounds from the db ---------- */
async function load(){try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;H.db=db;H.uid=uid;
  const ss=await db.collection(`data/users/${uid}/lists/hcprounds`).get(),rem=ss.docs.map(d=>d.data()).filter(Boolean),ids=new Set(rem.map(x=>x.id));
  for(const x of H.live)if(!ids.has(x.id)){rem.push(x);try{await db.collection(`data/users/${uid}/lists/hcprounds`).doc(x.id).set(x)}catch(e){}}
  H.live=rem;LSs('hcpr',H.live);
  try{const lr=await db.collection(`data/users/${uid}/lists/liverounds`).get();H.liveRounds=lr.docs.map(d=>d.data()).filter(r=>r&&r.done&&r.holes&&[9,18].includes(stat(r).n)).sort((a,b)=>(a.ts||0)-(b.ts||0));await autoCount()}catch(e){}
  render()}catch(e){console.warn('handicap path db',e)}}
async function localLive(){const L=LSg('lastRound',null);if(L?.done&&L.holes&&[9,18].includes(stat(L).n)&&!H.liveRounds.some(x=>x.id===L.id))H.liveRounds.push(L);await autoCount()}

function all(){render();watch();oldGoal();finishHook();autoCount().then(n=>{})}
addEventListener('cc:plan',()=>setTimeout(all,0));addEventListener('cc:profile',()=>render());
addEventListener('cc:roundDone',()=>{localLive().then(render)});
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='game')setTimeout(all,0)}));
{const gb=Q('#gBody');if(gb)new MutationObserver(()=>{if(Q('#goal h3')?.textContent!=='Strokes gained against your goal')oldGoal()}).observe(gb,{childList:true,subtree:true})}
window.__ccHcp={list,index,need,render};
localLive();all();load();
})();
