/* Range versus course gap (roadmap 3.1): for each club, TrackMan range carry and spread against what the club does in rounds
   (TrackMan course rounds, grass days, shots logged on the Play tab), and what the gap points to.
   Tight on the range and loose on the course is club choice, aim or pressure; loose in both is the swing, so that club goes to video.
   Where the course carry is reliably shorter, club picks use it: this file wraps window.__ccOC (js/grass-day.js), which
   buildClubs in index.html reads for each club's on-course carry. A typed carry still wins.
   Range side: S.clubs[].raw, so the wrong-club check (js/club-check.js), the mishit filter and the recency weights are the
   app's own. Logged shots are measured by js/round-learn.js. Card #gapCard in My bag. Others read window.__ccGap. */
(()=>{
const K={minN:5,     /* course shots a club needs before it gets a read */
  minYds:3,z:2,      /* reliably shorter: at least 3 yds and 2 standard errors */
  looser:1.3,zs:1.645,/* looser on the course: spread 1.3x the range's and more than shot-count noise allows */
  sidePct:7,carryPct:6,/* loose on the range: side spread over 7% of carry (about 4 degrees) or carry spread over 6% */
  biasYds:3};
const sum=a=>a.reduce((s,v)=>s+v,0);
const med=a=>{if(!a.length)return 0;const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const wmean=(a,w)=>{const W=sum(w);return W>0?sum(a.map((v,i)=>v*w[i]))/W:0};
const wsd=(a,w)=>{const m=wmean(a,w),W=sum(w);return W>0?Math.sqrt(sum(a.map((v,i)=>w[i]*(v-m)**2))/W):0};
const wmed=(a,w)=>{const p=a.map((v,i)=>[v,w[i]]).sort((x,y)=>x[0]-y[0]),W=sum(w);let c=0;for(const q of p){c+=q[1];if(c>=W/2)return q[0]}return p.length?p[p.length-1][0]:0};
const ess=w=>{const s=sum(w),q=sum(w.map(v=>v*v));return q>0?s*s/q:0};
/* the mishit rule buildClubs uses on range shots, applied to course shots: under 60% of the median carry, or far outside the carry or side spread */
function clean(L){if(L.length<3)return{keep:L,bad:0};
  const mc=med(L.map(x=>x.carry)),madc=med(L.map(x=>Math.abs(x.carry-mc)))*1.4826;
  const S=L.filter(x=>x.side!=null),ms=med(S.map(x=>x.side)),mads=med(S.map(x=>Math.abs(x.side-ms)))*1.4826;
  const keep=L.filter(x=>x.carry>=mc*.6&&Math.abs(x.carry-mc)<=Math.max(3.5*madc,10)&&(x.side==null||Math.abs(x.side-ms)<=Math.max(4*mads,12)));
  return{keep,bad:L.length-keep.length}}
/* is spread b (n shots) wider or narrower than spread a (m shots) by more than chance: ratio of standard deviations on a log scale */
function cmp(a,m,b,n){if(!(a>0&&b>0&&m>1&&n>1))return{ratio:null,looser:false,tighter:false};
  const r=b/a,se=Math.sqrt(1/(2*(m-1))+1/(2*(n-1))),z=Math.log(r)/se;
  return{ratio:r,looser:r>=K.looser&&z>K.zs,tighter:r<=1/K.looser&&z<-K.zs}}
const r0=Math.round,pc=x=>r0(x*100);

/* one club. c = {id, name, range:{carry:[], side:[], w:[], bad, n}, course:{tm:[{carry,side}], grass:[carry], logged:[carry], bad}} */
function club(c){
  const R=c.range,w=R.w&&R.w.length===R.carry.length?R.w:R.carry.map(()=>1),nR=ess(w);
  const rc=wmed(R.carry,w),rg={carry:rc,sdC:wsd(R.carry,w),sdS:wsd(R.side,w),bias:wmean(R.side,w),n:nR,shots:R.carry.length,
    mis:R.n>0?(R.bad||0)/R.n:null};
  rg.pctC=rc>0?rg.sdC/rc*100:0;rg.pctS=rc>0?rg.sdS/rc*100:0;rg.loose=rg.pctS>K.sidePct||rg.pctC>K.carryPct;
  const C=c.course||{},all=[...(C.tm||[]).map(x=>({carry:x.carry,side:x.side,src:'tm'})),...(C.grass||[]).map(v=>({carry:v,side:null,src:'grass'})),...(C.logged||[]).map(v=>({carry:v,side:null,src:'logged'}))];
  const{keep,bad}=clean(all),cv=keep.map(x=>x.carry),sv=keep.filter(x=>x.side!=null).map(x=>x.side),one=a=>a.map(()=>1),tries=all.length+(C.bad||0);
  const cs={n:keep.length,nS:sv.length,carry:med(cv),sdC:wsd(cv,one(cv)),sdS:sv.length>1?wsd(sv,one(sv)):null,bias:sv.length?wmean(sv,one(sv)):null,
    src:{tm:keep.filter(x=>x.src==='tm').length,grass:keep.filter(x=>x.src==='grass').length,logged:keep.filter(x=>x.src==='logged').length},
    mis:tries>0?(bad+(C.bad||0))/tries:null,tries};
  cs.pctC=cs.carry>0?cs.sdC/cs.carry*100:0;cs.pctS=cs.carry>0&&cs.sdS!=null?cs.sdS/cs.carry*100:null;
  const o={id:c.id,name:c.name||c.id,range:rg,course:cs,gap:null,gapPct:null,se:null,shorter:false,longer:false,verdict:'more',points:[],say:[]};
  if(!cs.n){o.say.push('No course shots with this club yet.');return o}
  o.gap=cs.carry-rc;o.gapPct=rc>0?o.gap/rc*100:0;
  if(cs.n<K.minN){o.say.push(`${cs.n} course shot${cs.n===1?'':'s'} so far; ${K.minN-cs.n} more for a read.`);return o}
  o.se=Math.sqrt(cs.sdC**2/cs.n+(nR>0?rg.sdC**2/nR:0));
  o.shorter=o.gap<=-K.minYds&&o.gap+K.z*o.se<0;o.longer=o.gap>=K.minYds&&o.gap-K.z*o.se>0;
  /* spread: carry as a share of each carry (a shorter course carry is not a tighter one), side in yards where course rounds measured it */
  const dC=cmp(rg.pctC,nR,cs.pctC,cs.n),dS=cs.nS>=K.minN?cmp(rg.sdS,nR,cs.sdS,cs.nS):{ratio:null,looser:false,tighter:false};
  o.ratioC=dC.ratio;o.ratioS=dS.ratio;o.looser=dC.looser||dS.looser;o.tighter=!o.looser&&(dC.tighter||dS.tighter);
  const seB=cs.nS>=K.minN?Math.sqrt(cs.sdS**2/cs.nS+(nR>0?rg.sdS**2/nR:0)):null,sh=seB!=null?cs.bias-rg.bias:null;
  o.biasShift=sh!=null&&Math.abs(sh)>=K.biasYds&&Math.abs(sh)>K.z*seB?sh:null;
  o.moreMis=cs.mis!=null&&rg.mis!=null&&cs.tries>=8&&cs.mis-rg.mis>=.15&&cs.mis>=2*rg.mis;
  /* loose on the range only counts as a range problem when the course pattern is itself tight */
  const cLoose=cs.pctC>K.carryPct||(cs.nS>=K.minN&&cs.pctS>K.sidePct);
  /* loose on the range by side only, and no side numbers from the course: the course can neither confirm nor clear it */
  const seen=rg.pctC>K.carryPct||cs.nS>=K.minN;
  o.verdict=rg.loose?(cLoose?'swing':o.tighter?'range':seen?'swing':'open'):(o.looser?'course':'ok');
  const sp=x=>'±'+r0(x),side=cs.sdS!=null&&cs.nS>=K.minN,what=side&&(dS.looser||!dC.looser)?`side ${sp(rg.sdS)} on the range, ${sp(cs.sdS)} on the course`:`carry ${sp(rg.sdC)} on the range, ${sp(cs.sdC)} on the course`;
  if(o.shorter)o.say.push(`Carries ${r0(-o.gap)} yds shorter on the course (${r0(cs.carry)} against ${r0(rc)}). Club picks use the course number.`);
  else if(o.longer)o.say.push(`Carries ${r0(o.gap)} yds longer on the course (${r0(cs.carry)} against ${r0(rc)}).`);
  if(o.verdict==='course'){if(o.shorter)o.points.push('club');if(o.biasShift!=null)o.points.push('aim');if(!o.points.length)o.points.push('pressure');
    o.say.push(`Tight on the range, loose on the course (${what}). The swing is there, so this is ${o.points.map(p=>p==='club'?'club choice':p==='aim'?'aim':'pressure or routine').join(' and ')}, not a swing fix.`)}
  else if(o.verdict==='swing')o.say.push(`Loose on the range and on the course (${what}; range side spread is ${rg.pctS.toFixed(1)}% of carry). This is the swing: film this club.`);
  else if(o.verdict==='open')o.say.push(`Loose on the range (side ${sp(rg.sdS)}, ${rg.pctS.toFixed(1)}% of carry). The course shots for this club have no side numbers, so rounds cannot confirm it yet: a TrackMan course round would.`);
  else if(o.verdict==='range')o.say.push(`Looser on the range than on the course (${what}). Rounds are not where this club leaks.`);
  else if(!o.say.length)o.say.push('Holds up: the course matches the range.');
  if(o.biasShift!=null)o.say.push(`Finishes ${r0(Math.abs(o.biasShift))} yds further ${o.biasShift<0?'left':'right'} on the course than on the range: check your aim.`);
  if(o.moreMis)o.say.push(`Mishits: ${pc(cs.mis)}% on the course against ${pc(rg.mis)}% on the range. Mats hide fat contact.`);
  return o}
const analyze=clubs=>clubs.filter(c=>c.range&&c.range.carry.length>=3).map(club);
/* club picks: the course carry for every club where it is reliably shorter */
const feed=(rows,on=true)=>{const F={};if(on)for(const r of rows)if(r.shorter)F[r.id]={carry:Math.round(r.course.carry*10)/10,n:r.course.n,was:Math.round(r.range.carry*10)/10};return F};

const G={on:true,F:{},P:{},rows:[]};
try{G.on=localStorage.getItem('cc_gapfeed')!=='off'}catch(e){}
window.__ccGap={K,analyze,feed,clean,cmp,rows:()=>G.rows,feeds:()=>G.F,
  /* plain lines for Claude and the voice caddie */
  lines:()=>G.rows.filter(r=>r.verdict!=='more').map(r=>`${r.name}: ${r.say.join(' ')}`)};
if(typeof document==='undefined')return;

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const St=()=>window.__cc?.S||{};

/* ---------- club picks: wrap the on-course carry hook ---------- */
const base=window.__ccOC;
window.__ccOC=(c,mat,mtot)=>{const b=base?base(c,mat,mtot):St().oc?.[c],k=(St().adj||100)/100,car=+b?.carry||mat*k;sched();
  G.P[c]={carry:car,total:+b?.total||(mat>0?mtot*car/mat:car)};/* what the caddie would use without this file: logged shots are measured against it, so the feed cannot chase itself */
  const f=G.F[c];if(!f||b?.src==='typed')return b;
  const roll=b&&+b.total>0&&+b.carry>0?b.total-b.carry:null;
  return{carry:f.carry,total:roll!=null?f.carry+Math.max(0,roll):null,n:f.n,src:'gap',why:`Reliably shorter on the course: ${f.n} course shots carry ${Math.round(f.carry)}, your range carry is ${Math.round(f.was)}`}};

/* ---------- gather each club's range and course shots from the app ---------- */
function collect(){const S=St(),cl=S.clubs||[],tm=window.__ccCourseRounds?.courseShots?.()||[],GR=window.__ccGrass?.G,LN=window.__ccLearn;
  const gr={};if(GR)for(const own of[true,false])for(const d of GR.list||[]){if(d.src==='round'||(d.ball!=='range')!==own)continue;/* rounds added from the shot log are counted below as logged shots */
    for(const[c,carry]of d.shots||[]){if(!(carry>0))continue;const g=gr[c]||(gr[c]={own:[],range:[]});(own?g.own:g.range).push(carry*(own?1:1+(GR.rb||0)/100))}}
  const lg={},lb={};if(LN){const ref=cl.map(c=>({...c,...(G.P[c.id]||{})}));
    for(const m of LN.measure(window.__ccRR?.R?.shots||[],ref)){if(m.carry)(lg[m.id]||(lg[m.id]=[])).push(m.carry);else if(/^(fat|thin|top|shank)$/.test(m.why||''))lb[m.id]=(lb[m.id]||0)+1}}
  return cl.map(c=>{const raw=(c.raw||[]).filter(x=>!x.crs),kc=c.kc||1,g=gr[c.id],ref=G.P[c.id]?.carry||c.carry;/* full swings only: a course-round shot counts within 15% of the club's carry, as buildClubs does, so partial wedges stay out */
    return{id:c.id,name:c.name,range:{carry:raw.map(x=>x.carry/kc),side:raw.map(x=>x.side),w:raw.map(x=>x.w??1),bad:c.bad,n:c.n},
      course:{tm:tm.filter(x=>x.c===c.id&&Math.abs(x.carry-ref)<=ref*.15),grass:g?(g.own.length>=3?g.own:[...g.own,...g.range]):[],logged:lg[c.id]||[],bad:lb[c.id]||0}}})}

let pend=0,loops=0;
function sched(){if(pend)return;pend=setTimeout(()=>{pend=0;update()},0)}
function update(){let rows=[];try{rows=analyze(collect())}catch(e){console.warn('range gap',e)}
  G.rows=rows;const F=feed(rows,G.on),ch=JSON.stringify(F)!==JSON.stringify(G.F);G.F=F;
  if(ch&&loops<4&&window.__ccRefresh){loops++;setTimeout(()=>{loops=0},1500);try{window.__ccRefresh()}catch(e){console.warn(e)}}
  render()}

/* ---------- card ---------- */
const css=document.createElement('style');css.textContent='#gapCard .gpl{margin:10px 0 0;padding:0;list-style:none}#gapCard .gpl li{padding:10px 0;border-top:1px solid var(--line)}#gapCard .gpl li:first-child{border-top:0}#gapCard .t th:last-child{text-align:left}#gapCard .gpAll{margin:10px 0}#gapCard .gpAll summary{cursor:pointer;min-height:44px;display:flex;align-items:center}#gapCard .gpAll summary::before{content:"▸";margin-right:8px}#gapCard .gpAll[open] summary::before{content:"▾"}#gapCard td.neg{color:var(--bad)}#gapCard td.say{white-space:normal;text-align:left;min-width:220px}#gapCard .t th{vertical-align:bottom}#gapCard .gpM{display:none}@media(max-width:900px){#gapCard .gpW{display:none}#gapCard .gpM{display:block;margin-top:14px}#gapCard .gpK,#gapCard .gpM summary{display:grid;grid-template-columns:minmax(0,1fr) 44px 48px 92px;gap:6px;align-items:center}#gapCard .gpK{margin:0;padding:0 0 6px;font-size:13px;color:var(--mute)}#gapCard .gpK span:nth-child(2),#gapCard .gpK span:nth-child(3),#gapCard .gpM summary .num{text-align:right}#gapCard .gpK span:last-child{text-align:right}#gapCard .gpM details{margin:0;padding:0;border:0;border-top:1px solid var(--line)}#gapCard .gpM summary{min-height:46px;margin:0;padding:0;cursor:pointer;list-style:none}#gapCard .gpM summary::-webkit-details-marker{display:none}#gapCard .gpM summary .pill{justify-self:end;margin:0;white-space:nowrap}#gapCard .gpM summary .neg{color:var(--bad)}#gapCard .gpM summary:focus-visible{outline:2px solid var(--acc);outline-offset:2px;border-radius:8px}#gapCard .gpM b{font-weight:600}#gapCard .gpD{padding:0 0 14px;font-size:15px;line-height:1.45}#gapCard .gpD p{margin:0 0 6px}#gapCard .vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}';document.head.appendChild(css);
function ensure(){if($('#gapCard'))return $('#gapCard');const a=$('#rlCard')||$('#grCard'),wm=$('#wmCard');if(!(a||wm))return null;
  const d=document.createElement('div');d.className='card';d.id='gapCard';d.style.marginTop='16px';(a||wm).parentNode.insertBefore(d,a?a.nextSibling:wm);
  d.innerHTML=`<h3 style="margin:0 0 4px">Range versus course</h3><p class="muted" style="margin-top:0">What each club does on the TrackMan range against what it does in rounds: TrackMan course rounds, grass days and full swings you logged on the Play tab. A club that is tight on the range and loose on the course is a club choice, aim or pressure problem. A club that is loose in both is a swing problem, and the one to film.</p><div id="gapBody"></div>`;return d}
const TAG={course:'Course',swing:'Swing',range:'Range only',open:'Loose on range',ok:'Holds up',more:'More shots'};
/* phones: one line a club (range carry, course carry, the read); a tap opens the sentences and the rest of the numbers. Wider screens keep the list and the table. */
const opened=new Set();
document.addEventListener('toggle',e=>{const c=e.target.dataset?.gpm;if(c)e.target.open?opened.add(c):opened.delete(c)},true);
function phone(have,on){const pm=(a,b)=>`±${r0(a)} range, ${b!=null?'±'+r0(b)+' course':'no course number'}`;
  return`<div class="gpM"><p class="gpK" aria-hidden="true"><span>Club</span><span>Range</span><span>Course</span><span>Read</span></p>${have.map(r=>{const g=r.range,c=r.course;
    return`<details data-gpm="${esc(r.id)}"${on.has(r.id)?' open':''}><summary><b>${esc(r.name)}</b><span class="num"><i class="vh">range carry </i>${r0(g.carry)}</span><span class="num${r.shorter?' neg':''}"><i class="vh">course carry </i>${r0(c.carry)}</span><span class="pill">${TAG[r.verdict]}</span></summary><div class="gpD"><p>${esc(r.say.join(' '))}</p><p class="muted">Carry spread ${pm(g.sdC,c.n>1?c.sdC:null)}. Side spread ${pm(g.sdS,c.sdS!=null&&c.nS>=K.minN?c.sdS:null)}. Mishits ${g.mis!=null?pc(g.mis)+'%':'–'} range, ${r.verdict!=='more'&&c.mis!=null?pc(c.mis)+'%':'–'} course. From ${c.n} course shot${c.n===1?'':'s'}.${G.F[r.id]?' Club picks use the course carry.':''}</p></div></details>`}).join('')}</div>`}
function render(){const d=ensure();if(!d)return;const rows=G.rows,have=rows.filter(r=>r.course.n);
  if(!have.length){d.classList.add('is-empty');$('#gapBody').innerHTML=`<p class="empty-note" style="margin-top:12px">${rows.length?'No course shots to compare yet. Import a TrackMan course round, log a grass day, or tap Log this shot on the course and mark where full swings finish.':'Import your TrackMan sessions first.'} A club needs ${K.minN} course shots for a read.</p>`;return}
  d.classList.remove('is-empty');
  const hot=have.filter(r=>r.verdict==='swing'||r.verdict==='course'||r.verdict==='open'||r.shorter||r.biasShift!=null),src=k=>sum(have.map(r=>r.course.src[k]));
  /* when most of the bag reads "swing", the same sentence for every club hides which one to film: name the loosest, fold the rest */
  const li=r=>`<li><b>${esc(r.name)}</b> <span class="pill">${r.verdict==='ok'?(r.shorter?'Shorter':'Aim'):TAG[r.verdict]}</span><div>${esc(r.say.join(' '))}</div></li>`;
  const sw=hot.filter(r=>r.verdict==='swing'),fold=sw.length>=4,few=fold?hot.filter(r=>r.verdict!=='swing'||r.shorter||r.biasShift!=null):hot,top=fold?sw.slice().sort((a,b)=>b.range.pctS-a.range.pctS).slice(0,2):[];
  let o=hot.length?(fold?`<div class="msg">${sw.length} of ${have.length} clubs are loose on the range and on the course, so work on the swing, not one club. Film the widest first: ${top.map(r=>`${esc(r.name)} (side spread ${r.range.pctS.toFixed(1)}% of carry)`).join(', then ')}.</div>`:'')
    +(few.length?`<ul class="gpl gpW">${few.map(li).join('')}</ul>`:'')
    +(fold?`<details class="gpAll gpW"><summary>Every club's read</summary><ul class="gpl">${hot.map(li).join('')}</ul></details>`:'')
    :`<div class="msg">${have.some(r=>r.verdict!=='more')?'Every club with enough course shots holds up: the course matches the range.':`No club has ${K.minN} course shots yet.`}</div>`;
  o+=phone(have,opened);
  o+=`<div class="scroll gpW"><table class="t"><thead><tr><th>Club</th><th>Range carry</th><th>Course carry</th><th>Gap</th><th>Carry spread<br>range · course</th><th>Side spread<br>range · course</th><th>Mishits<br>range · course</th><th>Read</th></tr></thead><tbody>`;
  for(const r of have){const g=r.range,c=r.course,ok=r.verdict!=='more';
    o+=`<tr><td><b>${esc(r.name)}</b></td><td>${r0(g.carry)}</td><td>${r0(c.carry)} <span class="muted">(${c.n})</span></td><td class="${r.shorter?'neg':''}">${r.gap<=-.5?'−':r.gap>=.5?'+':''}${Math.abs(r0(r.gap))}</td><td>±${r0(g.sdC)} · ${c.n>1?'±'+r0(c.sdC):'–'}</td><td>±${r0(g.sdS)} · ${c.sdS!=null&&c.nS>=K.minN?'±'+r0(c.sdS):'–'}</td><td>${g.mis!=null?pc(g.mis)+'%':'–'} · ${ok&&c.mis!=null?pc(c.mis)+'%':'–'}</td><td class="say"><span class="pill">${TAG[r.verdict]}</span>${G.F[r.id]?' <span class="pill" title="Club picks use the course carry for this club">In picks</span>':''}</td></tr>`}
  o+=`</tbody></table></div>`;
  o+=`<div class="row"><label><input type="checkbox" id="gapOn"${G.on?' checked':''}> Use the course carry in club picks where it is reliably shorter</label></div>`;
  o+=`<details class="how"><summary>How it is worked out</summary><div class="howB">The range side is your TrackMan sessions after the wrong-club and mishit filters, with recent shots counting more. The course side pools ${src('tm')} course-round shots, ${src('grass')} grass-day carries and ${src('logged')} logged shots, with the same mishit filter. “Reliably shorter” means at least ${K.minYds} yds and twice the error the shot counts allow. “Loose on the course” means the spread is ${K.looser}× the range's or more, beyond what that few shots could show by chance. “Loose on the range” means the side spread is over ${K.sidePct}% of carry or the carry spread over ${K.carryPct}%. Side spread on the course comes from TrackMan course rounds only; logged shots are start-to-finish on the map with carry estimated from your usual roll, so a few yards of GPS error count. A carry you type under Distances still wins.</div></details>`;
  $('#gapBody').innerHTML=o}
document.addEventListener('change',e=>{if(e.target.id==='gapOn'){G.on=e.target.checked;try{localStorage.setItem('cc_gapfeed',G.on?'on':'off')}catch(x){}update()}});
document.querySelector('nav button[data-tab="bag"]')?.addEventListener('click',sched);
addEventListener('cc:shots',sched);addEventListener('cc:grass',sched);
sched();
})();
