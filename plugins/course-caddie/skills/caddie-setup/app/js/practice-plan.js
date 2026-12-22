/* Weekly practice plan: drills ranked by strokes on the table, a time split, and weekly benchmarks */
(()=>{
{const st=document.createElement('style');st.textContent='.ppsess{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:14px}';document.head.appendChild(st);
  const t=document.querySelector('#gTrend')?.closest('.grid2');if(t&&!document.querySelector('#pp'))t.insertAdjacentHTML('beforebegin',"      <div class=\"card\" id=\"pp\" style=\"margin-top:16px\" hidden>\n        <div class=\"pt\" style=\"display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px\"><h3 style=\"margin:0\">Weekly practice plan</h3>\n          <label>Time per week <select id=\"ppMin\"><option value=\"90\">1.5 hours</option><option value=\"120\">2 hours</option><option value=\"180\">3 hours</option><option value=\"240\">4 hours</option></select></label></div>\n        <p class=\"muted\" id=\"ppSub\"></p>\n        <div class=\"stack\" id=\"ppSplit\"></div>\n        <div class=\"ppsess\" id=\"ppSess\"></div>\n        <h3 style=\"margin-top:18px\">Drills, ranked by strokes on the table</h3>\n        <ol class=\"plan\" id=\"ppList\"></ol>\n        <p class=\"muted\" style=\"margin-bottom:0\">Log one score per drill each week; the first one is your baseline. Strokes are this view's estimates split across the drills for that part of the game, so they move with the rounds and comparison you pick above. Scores save privately to your Claude account.</p>\n      </div>\n")}
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=x=>(Math.round(x*10)/10).toFixed(1);
const PP={d:null,min:+(localStorage.getItem('cc_ppmin')||120),log:{},db:null,uid:null};
try{PP.log=JSON.parse(localStorage.getItem('cc_pplog')||'{}')}catch(e){}
const week=(t=new Date())=>{const d=new Date(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())),n=d.getUTCDay()||7;d.setUTCDate(d.getUTCDate()+4-n);
  const y=new Date(Date.UTC(d.getUTCFullYear(),0,1));return d.getUTCFullYear()+'-W'+String(Math.ceil(((d-y)/864e5+1)/7)).padStart(2,'0')};
/* drills: area key matches B18.plan items; share splits that area's strokes; hi = higher score is better */
function drills(A,b){const f=A.fw||{},side=(f.R||0)>=(f.L||0)?'right':'left',other=side==='right'?'left':'right';
  const dblT=Math.max(1,Math.round((b.dbl+Math.max(0,A.dbl-b.dbl)/2)));
  return[
  {id:'lag',k:'putt',share:.45,min:1,t:'Lag ladder',how:'Ten putts each from 30, 40 and 50 feet, a new line every putt. Count the ones that stop within 3 feet (a putter length). This is where three-putts are won or lost.',unit:'inside 3 ft, of 30',goal:21,hi:1},
  {id:'po18',k:'putt',share:.3,min:1,t:'Putt-out 18',how:'Play 18 holes on the practice green with one ball: random putts from 10 to 60 feet, hole every one out. Count the strokes.',unit:'strokes for 18 holes',goal:36,hi:0},
  {id:'circ',k:'putt',share:.25,min:1,t:'Circle drill, 3 to 6 feet',how:'Five balls around the hole at 3, 4, 5 and 6 feet. Same routine every putt. Count the makes.',unit:'made, of 20',goal:15,hi:1},
  {id:'ladder',k:'app',share:.6,min:1,t:'Pin-high ladder, 110 to 160 yds',how:'On TrackMan, 5 shots each to 110, 130, 150 and 160 yards with the club you would play on the course. Count carries within 5 yards of the number. Your course approaches come up short, so when a club falls short, move up one and note which.',unit:'within 5 yds, of 20',goal:10,hi:1},
  {id:'wedge',k:'app',share:.4,min:1,t:'Wedge distances, 50 to 90 yds',how:'Five shots each to 50, 70 and 90 yards. Use the 50 or 54 for the longer ones instead of the 60 every time. Count carries within 5 yards.',unit:'within 5 yds, of 15',goal:8,hi:1},
  {id:'updn',k:'arg',share:1,min:1,t:'Up and down 9',how:'Nine balls around the practice green from 10 to 30 yards, mixed lies with one from a bunker. Chip or pitch, then putt out. Count the up-and-downs.',unit:'saved, of 9',goal:4,hi:1},
  {id:'gate',k:'tee',share:1,min:1,t:'Fairway gate',how:`Pick two range targets 30 yards apart. Hit 14 drives with your full routine, aiming down the ${other} half since your misses go ${side}. Count the ones that finish between.`,unit:'in the gate, of 14',goal:8,hi:1},
  {id:'bogey',k:'mgmt',share:1,min:0,t:'Bogey rule round',how:'Your next 9 or 18 on the course: after a missed fairway or green, the next shot only has to get back in play or onto the fat part of the green. Count doubles or worse.',unit:'doubles+ per 18',goal:dblT,hi:0}]}
const RCA={gate:'tee',ladder:'app',wedge:'app',updn:'arg',lag:'putt',circ:'putt',po18:'putt',bogey:'mgmt'};
function build(){const D=PP.d;if(!D||!D.P)return null;const save={};for(const i of D.P)save[i.k]=i.save;
  /* the after-round recap's costliest shots: their drills go first and their strokes add time to that part of the game */
  const RC=window.__ccRecap,rc={};/* the monthly recap of caddie chats (caddie-talk.js) adds its drills the same way */
  for(const it of [...(RC&&RC.items||[]),...(window.__ccChatRecap&&window.__ccChatRecap.items||[]),...(window.__ccDbl&&window.__ccDbl.items||[]).map(x=>({...x,dbl:1}))]){const k=RCA[it.drill];if(!k)continue;save[k]=(save[k]||0)+it.s;(rc[it.drill]=rc[it.drill]||{s:0,why:[],round:0}).s+=it.s;if(!it.dbl)rc[it.drill].round=1;rc[it.drill].why.push(it.why)}
  const L=drills(D.A,D.b).filter(x=>save[x.k]>0).map(x=>({...x,s:save[x.k]*x.share+(rc[x.id]?rc[x.id].s*(1-x.share):0),rc:rc[x.id]?rc[x.id].why:null,rcRound:!!(rc[x.id]&&rc[x.id].round)})).sort((a,b)=>(!!b.rc-!!a.rc)||b.s-a.s);
  const wt=x=>x.share+(x.rc?.5:0);
  const prac=Object.keys(save).filter(k=>k!=='mgmt'),B=PP.min,floor=B>=180?15:10,area={};
  /* time follows strokes, but no part takes more than 55% so the rest of the game keeps moving */
  let w={},left=prac.slice(),rest=1;for(let i=0;i<3;i++){const t=left.reduce((s,k)=>s+save[k],0);let capped=false;
    for(const k of left){w[k]=rest*save[k]/t;if(w[k]>.55){w[k]=.55;capped=true}}if(!capped)break;
    const c=left.filter(k=>w[k]>=.55);rest-=c.length*.55;left=left.filter(k=>w[k]<.55)}
  for(const k of prac)area[k]=Math.max(floor,Math.round(B*w[k]/5)*5);
  let over=prac.reduce((s,k)=>s+area[k],0)-B;const big=prac.slice().sort((a,b)=>save[b]-save[a]);
  for(let i=0;over!==0&&i<60;i++){const k=big[i%big.length];if(over>0&&area[k]>floor){area[k]-=5;over-=5}else if(over<0){area[k]+=5;over+=5}}
  const n=B<=120?2:B<=180?3:4,per=B/n,S=Array.from({length:n},()=>[]),tm=new Array(n).fill(0),chunks=[];
  for(const k of big){let ds=L.filter(x=>x.k===k&&x.min).sort((a,b)=>wt(b)-wt(a));while(ds.length>1&&area[k]*wt(ds[ds.length-1])/ds.reduce((s,x)=>s+wt(x),0)<10)ds.pop();
    const sh=ds.reduce((s,x)=>s+wt(x),0);
    for(const x of ds){const m=Math.max(10,Math.round(area[k]*wt(x)/sh/5)*5);
      const parts=Math.max(1,Math.round(m/20));for(let j=0;j<parts;j++){const c=Math.round(m/parts/5)*5;if(c>0)chunks.push([x,c])}}}
  chunks.sort((a,b)=>b[1]-a[1]);
  for(const c of chunks){let best=0,bs=1e9;for(let i=0;i<n;i++){const sc=tm[i]+(S[i].some(y=>y[0]===c[0])?1000:0)+(S[i].some(y=>y[0].k===c[0].k)?30:0);if(sc<bs){bs=sc;best=i}}
    S[best].push(c);tm[best]+=c[1]}
  for(const k of prac)area[k]=chunks.filter(c=>c[0].k===k).reduce((s,c)=>s+c[1],0);
  const order=x=>big.indexOf(x.k);for(const it of S)it.sort((a,b)=>order(b[0])-order(a[0]));/* warm up with the long game, finish on the green */
  const tot=prac.reduce((s,k)=>s+save[k],0);
  return{L,area,S,per,n,save,tot}}
const NAME={putt:'Putting',app:'Approach',arg:'Around the green',tee:'Off the tee',mgmt:'Course management'};
const met=(x,v)=>v==null||v===''?null:(x.hi?+v>=x.goal:+v<=x.goal);
function render(){const card=$('#pp');if(!card)return;const R=build();card.hidden=!R||!R.L.length;if(card.hidden)return;
  const D=PP.d,wk=week(),weeks=Object.keys(PP.log).filter(w=>w<wk).sort().slice(-4);$('#ppMin').value=String(PP.min);
  $('#ppSub').textContent=(window.__ccRecap&&R.L.some(x=>x.rcRound)?`Recap of ${window.__ccRecap.label} is folded in: its costliest shots' drills come first. `:'')+`About ${f1(R.L.reduce((s,x)=>s+x.s,0))} strokes per round are on the table against a ${D.b.h===0?'scratch golfer':Math.round(D.b.h)+' handicap'}. Time goes where the strokes are, at least 10 minutes for anything that counts. ${R.n} sessions of about ${Math.round(R.per)} minutes.`;
  $('#ppSplit').innerHTML=Object.entries(R.area).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).map(([k,m])=>`<span style="flex:${m}" title="${esc(NAME[k])}: ${m} min"><i>${esc(NAME[k])}</i> <b class="num">${m} min</b></span>`).join('');
  $('#ppSess').innerHTML=R.S.map((it,i)=>`<div class="card" style="padding:14px 16px"><div class="kl">Session ${i+1} · ${it.reduce((s,x)=>s+x[1],0)} min</div><ul class="plan" style="padding-left:18px;margin-top:8px">${it.map(([x,m])=>`<li style="margin-bottom:6px">${esc(x.t)} <span class="muted num">${m} min</span></li>`).join('')}</ul></div>`).join('')
    +(R.L.some(x=>x.k==='mgmt')?`<div class="card" style="padding:14px 16px"><div class="kl">On the course</div><ul class="plan" style="padding-left:18px;margin-top:8px"><li>Bogey rule round <span class="muted">next time you play</span></li></ul></div>`:'');
  $('#ppList').innerHTML=R.L.map(x=>{const v=(PP.log[wk]||{})[x.id],ok=met(x,v);
    const hist=weeks.map(w=>{const h=(PP.log[w]||{})[x.id];if(h==null)return'';const g=met(x,h);return`<span class="pill num" title="Week ${esc(w.slice(6))}${g?': goal met':''}">${esc(w.slice(6))}: ${esc(h)}${g?' ✓':''}</span>`}).filter(Boolean).join(' ');
    return`<li><div class="pt"><b>${esc(x.t)}</b><span class="pill num">≈ ${f1(x.s)} strokes</span>${x.rc?`<span class="pill">From your ${x.rcRound?'last round':'double check'}</span>`:''}<span class="muted">${esc(NAME[x.k])}</span></div>${x.rc?`<div style="font-size:14px;margin:2px 0">${x.rc.map(esc).join('. ')}.</div>`:''}<div class="muted">${esc(x.how)}</div>
    <div class="row" style="margin-top:6px;gap:10px;align-items:center;flex-wrap:wrap"><span>Goal <b class="num">${x.hi?'':'≤ '}${x.goal}</b> <span class="muted">${esc(x.unit)}</span></span>
    <label>This week <input type="number" inputmode="numeric" min="0" max="200" data-pp="${x.id}" value="${v==null?'':esc(v)}" style="width:90px;margin-left:6px"></label>${ok==null?'':ok?'<span class="pill">Goal met</span>':''}${hist?`<span class="muted">Before:</span> ${hist}`:''}</div></li>`}).join('');
}
async function save(wk){try{localStorage.setItem('cc_pplog',JSON.stringify(PP.log))}catch(e){}
  if(PP.db)try{await PP.db.collection(`data/users/${PP.uid}/lists/practice`).doc(wk).set({week:wk,scores:PP.log[wk]||{}})}catch(e){console.warn('practice save',e)}}
document.addEventListener('change',e=>{const id=e.target.dataset?.pp;if(id){const wk=week(),v=e.target.value.trim();PP.log[wk]=PP.log[wk]||{};
    if(v==='')delete PP.log[wk][id];else PP.log[wk][id]=Math.max(0,Math.min(200,+v));save(wk);render()}
  else if(e.target.id==='ppMin'){PP.min=+e.target.value;try{localStorage.setItem('cc_ppmin',PP.min)}catch(_){}render()}});
/* for js/practice-mode.js: the week's sessions and drills, and writing a drill score into this week's log */
window.__ccPP={build,week,NAME,met,get log(){return PP.log},set(wk,id,v){PP.log[wk]=PP.log[wk]||{};if(v==null)delete PP.log[wk][id];else PP.log[wk][id]=Math.max(0,Math.min(200,+v));save(wk);render()}};
window.addEventListener('cc:plan',e=>{PP.d=e.detail;render()});window.addEventListener('cc:recap',()=>render());
if(window.__ccPlan){PP.d=window.__ccPlan;render()}
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  PP.db=db;PP.uid=uid;const ss=await db.collection(`data/users/${uid}/lists/practice`).get();
  for(const d of ss.docs){const r=d.data();if(r&&r.week)PP.log[r.week]={...(r.scores||{}),...(PP.log[r.week]||{})}}
  try{localStorage.setItem('cc_pplog',JSON.stringify(PP.log))}catch(e){}render()}catch(e){console.warn('practice db unavailable',e)}})();
})();
