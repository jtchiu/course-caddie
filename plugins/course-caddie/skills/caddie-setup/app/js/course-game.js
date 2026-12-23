/* Play a course on the range or TrackMan: the shots a real course asks for, a new club and target every ball, one tap per ball.
   Practice in long runs with one club looks good on the day but carries over less than changing club and target each time.
   Shots: tee shot, lay-up when the green is out of reach, approach. A missed shot changes the next one (longer, or a punch out).
   Score = shots that did their job. Store: lists/coursegame/<id> {id,date,course,courseName,nine,v,of,shots[{h,k,club,y,r}],ts},
   LS cc_coursegame, the game in progress in LS cc_cgLive. API: window.__ccGame {open(), list(), calc}; event cc:coursegame. */
(()=>{
/* clubs [{id,name,carry,total}], longest first; the tee club is the longest one that leaves a full approach */
const sortC=B=>[...B].filter(c=>c.carry>20).sort((a,b)=>b.carry-a.carry);
const near=(B,y,x)=>B.filter(c=>!x||!x.test(c.id)).reduce((a,c)=>!a||Math.abs(c.carry-y)<Math.abs(a.carry-y)?c:a,null);
/* the next shot on a hole: d = yards left, k = shots hit so far, last = result of the one before */
function next(B,h,d,k,last){const L=sortC(B),long=(h.par===3&&k===0?null:L.find(c=>!/driver/i.test(c.id)))||L[0];if(!L.length)return null;
  if(k===0&&h.par>3){const t=L.find(c=>d-c.total>=60)||L[Math.floor(L.length/2)];return{k:'tee',club:t.id,name:t.name,y:Math.round(t.carry),side:15,left:Math.max(40,d-t.total)}}
  if(last==='L'||last==='R'){if(k===1&&h.par>3&&d>120){const y=Math.min(110,Math.max(60,Math.round((d-90)/10)*10)),c=near(L,y,/driver/i);return{k:'out',club:c.id,name:c.name,y,side:12,left:Math.max(40,d-y)}}}
  if(d>long.carry+8){const y=Math.min(long.carry,Math.max(60,d-95)),c=near(L,y,/driver/i);return{k:'lay',club:c.id,name:c.name,y:Math.round(c.carry),side:18,left:Math.max(40,d-c.total)}}
  const y=Math.round(d),c=near(L,y,h.par===3&&k===0?null:/driver/i);return{k:'app',club:c.id,name:c.name,y,side:12,left:0}}
/* carry window that counts: 7% of the distance, never tighter than 6 yards; tee shots only need the line and 85% of the carry */
const win=s=>s.k==='tee'||s.k==='lay'?[Math.round(s.y*.85),null]:(w=>[s.y-w,s.y+w])(Math.max(6,Math.round(s.y*.07)));
/* where the ball is after a result, for the next shot */
const after=(s,r)=>s.k==='app'?0:Math.round(s.left+(r==='S'?s.y*.2:r==='L'||r==='R'?12:0));
function report(shots){const T={tee:[0,0],mid:[0,0],app:[0,0]},miss={};for(const s of shots){const g=s.k==='app'||s.k==='tee'?s.k:'mid';T[g][1]++;if(s.r==='ok')T[g][0]++;else if(s.k==='app')miss[s.r]=(miss[s.r]||0)+1}
  const m=Object.entries(miss).sort((a,b)=>b[1]-a[1])[0],bad=T.app[1]-T.app[0];return{v:shots.filter(s=>s.r==='ok').length,of:shots.length,tee:T.tee,mid:T.mid,app:T.app,lean:m&&m[1]>=3&&m[1]>=bad*.55?{r:m[0],n:m[1],of:bad}:null}}
const calc={next,win,after,report};
if(typeof document==='undefined'){globalThis.__ccGameCalc=calc;return}
const K=window.__ccKit,{esc,btn}=K,DB=K.store('coursegame');let G=K.LSg('cgLive',null);
const S=()=>window.__cc?.S,NM={tee:'Tee shot',out:'Back to the fairway',lay:'Second shot',app:'Approach'},RT={S:'short',G:'long',L:'left',R:'right'};
const bag=()=>(S()?.clubs||[]).filter(c=>c.mat>0&&!/putter/i.test(c.id)).map(c=>({id:c.id,name:c.name.replace(/, .*$/,''),carry:c.mat,total:c.mat+Math.max(0,(c.total||0)-(c.carry||0))}));
const courses=()=>(S()?.courses||[]).filter(c=>!c.demo&&c.holes.length>=9&&c.holes.some(h=>h.par>3)&&c.holes.every(h=>Object.keys(h.yds||{}).length));
const list=()=>[...DB.list].sort((a,b)=>b.date.localeCompare(a.date)||(b.ts||0)-(a.ts||0));
const keep=()=>K.LSs('cgLive',G);
function holes(c,tee,back){const H=c.holes.length>=18&&back?c.holes.slice(9,18):c.holes.slice(0,9);return H.map(h=>({n:h.n,par:h.par,y:Math.round(h.yds[tee]||Object.values(h.yds)[0])}))}
const D=K.dialog('cgDlg',(k,b)=>{
  if(k==='start'){const f=n=>D.body.querySelector(`[data-f=${n}]`)?.value,c=courses().find(x=>x.id===f('c'));if(!c)return;const tee=teeFor(c);
    G={id:'cg-'+Date.now().toString(36),date:K.iso(),course:c.id,courseName:c.name,tee,nine:f('n')==='back'?'back':'front',H:holes(c,tee,f('n')==='back'),i:0,k:0,last:null,shots:[]};G.d=G.H[0].y;keep();return play()}
  if(k==='r'){const s=cur(),h=G.H[G.i],r=b.dataset.r;G.shots.push({h:h.n,k:s.k,club:s.club,y:s.y,r,d:G.d,last:G.last});if(s.k==='app'||G.k>=4){G.i++;G.k=0;G.last=null;G.d=G.H[G.i]?.y}else{G.d=after(s,r);G.k++;G.last=r}keep();return G.i>=G.H.length?done():play()}
  if(k==='undo'){const s=G.shots.pop();if(!s)return;G.i=G.H.findIndex(h=>h.n===s.h);G.d=s.d;G.last=s.last;G.k=G.shots.filter(x=>x.h===s.h).length;keep();return play()}
  if(k==='resume')return play();if(k==='new'){G=null;keep();return intro()}if(k==='end')return G.shots.length>=6?done():(G=null,keep(),D.close())});
/* tees closest to 25 times the driver, the same rule the home screen uses */
function pickTee(c){const T=(c.teeSets||[]).filter(t=>t.total>0&&!t.women),dr=bag().find(x=>/driver/i.test(x.id));if(!T.length)return c.teeSets?.[0]?.name;const w=(dr?dr.total:215)*25*c.holes.length/18;return T.reduce((a,t)=>Math.abs(t.total-w)<Math.abs(a.total-w)?t:a).name}
const teeFor=c=>c.teeSets?.some(t=>t.name===S().tee)&&c.id===S().course?.id?S().tee:pickTee(c);
function cur(){return next(bag(),G.H[G.i],G.d,G.k,G.last)}
function intro(){const C=courses().sort((a,b)=>a.name.localeCompare(b.name)),was=list()[0],id=C.some(c=>c.id===was?.course)?was.course:S()?.course?.id;
  if(bag().length<4)return D.show('<h2 id="cgDlgT">Play a course</h2><p>This picks a club for every shot from your TrackMan distances. Import your TrackMan sessions first.</p>',btn('close','Close',1));
  if(G?.shots?.length&&G.i<G.H.length)return D.show(`<h2 id="cgDlgT">Play a course</h2><p>You’re on hole ${G.H[G.i].n} at ${esc(G.courseName)}, ${G.shots.length} balls in.</p>`,btn('new','Start over')+btn('resume','Carry on',1));
  D.show(`<h2 id="cgDlgT">Play a course</h2><p>Nine holes on TrackMan or the range, about 20 balls. Every ball is a different club and target, like on the course. Go through your full routine and tap how each one did.</p><div class="dcF"><label>Course<select data-f="c">${C.map(c=>`<option value="${esc(c.id)}"${c.id===id?' selected':''}>${esc(c.name)}</option>`).join('')}</select></label><label>Holes<select data-f="n"><option value="front">Front 9</option><option value="back"${was?.nine==='back'?' selected':''}>Back 9</option></select></label></div><p class="muted">Play the same nine each time if you want to compare scores.</p>`,btn('close','Not now')+btn('start','Start',1))}
function play(){const s=cur(),h=G.H[G.i];if(!s)return intro();const[a,b]=win(s),ok=G.shots.filter(x=>x.r==='ok').length;
  D.show(`<h2 id="cgDlgT">Hole ${h.n}, par ${h.par}</h2><p class="muted">${h.y} yards. ${NM[s.k]}${s.k==='out'?' from trouble':''}${G.k?`, ${G.d} yards to the pin`:''}.</p><div class="dcBig">${s.k==='app'||s.k==='out'?s.y+'<small> yards</small>':esc(s.name)}</div><p>${s.k==='app'||s.k==='out'?`<b>${esc(s.name)}</b>`:`Your usual carry is ${s.y}`}</p>
  <div class="dcRule"><b>It counts if</b><p>${b?`it carries ${a} to ${b}`:`it carries ${a} or more`}, and finishes within ${s.side} yards of your line.</p></div>
  <div class="dcCh" style="grid-template-columns:1fr 1fr;margin-top:16px" role="group" aria-label="How did it do?"><button type="button" data-k="r" data-r="ok" style="grid-column:1/-1;min-height:58px;font-size:17px;font-weight:600">It counts</button>${[['S','Short'],...(b?[['G','Long']]:[]),['L','Left'],['R','Right']].map(([r,t])=>`<button type="button" data-k="r" data-r="${r}"${!b&&r==='S'?' style="grid-column:1/-1"':''}>${t}</button>`).join('')}</div>
  <p class="muted" style="margin-top:16px">${G.shots.length?`${ok} of ${G.shots.length} so far.`:'First ball.'} Step off the mat between shots.</p>`,btn('end','Stop')+(G.shots.length?btn('undo','Undo'):''),0)}
function done(){const r=report(G.shots),was=list().filter(x=>x.course===G.course&&x.nine===G.nine)[0],d={id:G.id,date:G.date,course:G.course,courseName:G.courseName,nine:G.nine,v:r.v,of:r.of,shots:G.shots.map(({h,k,club,y,r})=>({h,k,club,y,r}))};
  G=null;keep();DB.put(d);dispatchEvent(new CustomEvent('cc:coursegame',{detail:d}));
  D.show(`<h2 id="cgDlgT">${esc(d.courseName)}, ${d.nine} 9</h2><div class="dcBig">${r.v}<small> of ${r.of} shots counted</small></div>${was?`<p>Last time here: ${was.v} of ${was.of}.</p>`:''}<div class="dcB">${[['Tee shots',r.tee],['In between',r.mid],['Approaches',r.app]].filter(x=>x[1][1]).map(([t,[a,b]])=>`<div style="grid-template-columns:104px minmax(0,1fr) 44px"><span>${t}</span><i style="width:${Math.max(4,a/b*100)}%"></i><b>${a}/${b}</b></div>`).join('')}</div>${r.lean?`<p>${r.lean.n} of ${r.lean.of} missed approaches were <b>${RT[r.lean.r]}</b>.${r.lean.r==='S'?' Take one more club on the course.':''}</p>`:''}`,btn('close','Done',1))}
function open(){intro()}
function card(){const c=K.card('cgCard','#gBody','after');if(!c)return;const L=list();
  c.innerHTML=`<h3 style="margin:0">Practice like you play</h3><p class="muted" style="margin:6px 0 0">A different club and target every ball. Long runs with one club feel better, but mixing them is closer to what a round asks of you.</p><div id="rmSlot"></div><p style="margin:16px 0 0"><b style="font-weight:600">Play nine holes.</b> <span class="muted">Shot by shot, and a miss changes the next one. One tap per ball.</span></p>${L.length?`<p style="margin:10px 0 0">${L.slice(0,3).map(x=>`<span class="pill num">${esc(K.dayT(x.date))}: ${x.v} of ${x.of}</span>`).join(' ')}</p>`:''}<div class="dcBtns"><button type="button" class="btn" data-cg-open>${G?.shots?.length?'Carry on':'Play nine holes'}</button></div>`;dispatchEvent(new Event('cc:gamecard'))/* js/range-mix.js fills #rmSlot */}
document.addEventListener('click',e=>{if(!e.target.closest('[data-cg-open]'))return;const m=document.querySelector('#mcMenu');if(m?.open)m.close();if(document.querySelector('#pm')&&!document.querySelector('#pm').hidden)window.__ccPractice?.close?.();open()});
D.el.addEventListener('close',card);
/* practice mode's first screen offers it too */
const pm=document.querySelector('#pmIn');if(pm)new MutationObserver(()=>{const g=pm.querySelector('.pmGo');if(!g||!pm.querySelector('[data-pm-score]')||pm.querySelector('[data-cg-open]'))return;g.insertAdjacentHTML('beforebegin','<button class="pmSec" type="button" data-cg-open>Or play nine holes of a real course</button>')}).observe(pm,{childList:true});
DB.on(card);card();addEventListener('load',card);setTimeout(card,1500);
window.__ccGame={open,list,calc,bag,courses,holes,teeFor};
})();
