/* Putting and short game numbers (roadmap 3.3).
   Reads what the app already stores and compares it with a golfer of the same handicap:
     putts  (putting-log.js, LS cc_putts): {id,date,course,hole,first,putts,leave?,seq?:[{ft,sp,ln,in}],pre?}
     shots  (round-review.js, LS cc_shots): {hk,date,course,hole,n,lie,d (yards),end?:{lie,d,holed},pen}
   Shows: make rate by distance, three-putt rate by first-putt length, misses split into speed and line,
   up-and-down rate and proximity from 30 yards and in, strokes gained around the green measured shot by shot,
   and the putt distances that cost the most strokes (window.__ccShortGame.film(), for the putting stroke video, 1.6).

   One logging addition: pre ('chip'|'sand'|'app') on a putting record = what the first putt came after. It is one
   optional tap under the putting log on the Play tab, so a hole with putts logged but no shots still counts as an
   up-and-down try, with the first putt as its proximity.

   Benchmark sources
   - Putting: Mark Broadie, Every Shot Counts (2014), one-putt %, three-putt % and average putts by distance for
     PGA Tour players and for a golfer who averages 90, as reproduced by golfingfocus.com. The app's 18Birdies benchmark
     has a 15 handicap scoring about 90, so the 90 table is used at 15 and the Tour table at +5; other handicaps are a
     straight line through those two (held at +5 and 30). "Under 1%" in the source is taken as 0.5%.
   - Short game: Shot Scope averages by handicap (0 to 25) as published by MyGolfSpy, Oct 2025: up-and-down % from under
     25 yards and from 25 to 50 yards, and average proximity from inside 50 yards. */
(function(root){
'use strict';
/* feet: [one-putt, three-putt, average putts]; a tap-in (1 ft) is taken as holed by everyone */
const FT=[1,2,3,4,5,6,7,8,9,10,15,20,30,40,50,60];
const TOUR=[[1,0,1],[.99,0,1.01],[.96,.001,1.04],[.88,.003,1.13],[.77,.004,1.23],[.66,.004,1.34],[.58,.005,1.42],[.50,.006,1.50],[.45,.007,1.56],[.40,.007,1.65],[.23,.01,1.78],[.15,.02,1.87],[.07,.05,1.98],[.04,.10,2.06],[.03,.17,2.14],[.02,.23,2.21]];
const G90=[[1,0,1],[.95,.005,1.06],[.84,.005,1.17],[.65,.005,1.36],[.50,.005,1.51],[.39,.01,1.62],[.32,.01,1.69],[.27,.02,1.75],[.23,.02,1.79],[.20,.02,1.82],[.11,.05,1.94],[.06,.08,2.02],[.02,.18,2.16],[.005,.30,2.30],[.005,.41,2.41],[.005,.51,2.51]];
const H_TOUR=-5,H_90=15,H_MAX=30;
/* Shot Scope by handicap: up-and-down under 25 yd, 25 to 50 yd, proximity (ft) inside 50 yd */
const SS={h:[0,5,10,15,20,25],ud25:[.63,.56,.47,.43,.41,.35],ud50:[.32,.25,.20,.16,.14,.09],prox:[11,14,15,18,20,22]};
const BANDS=[[0,3,'3 ft and in'],[3,6,'4 to 6 ft'],[6,10,'7 to 10 ft'],[10,15,'11 to 15 ft'],[15,25,'16 to 25 ft'],[25,40,'26 to 40 ft'],[40,1e9,'Over 40 ft']];
const lerp=(X,Y,x)=>{if(x<=X[0])return Y[0];for(let i=1;i<X.length;i++)if(x<=X[i])return Y[i-1]+(Y[i]-Y[i-1])*(x-X[i-1])/(X[i]-X[i-1]);return Y[Y.length-1]};
const col=(T,k)=>T.map(r=>r[k]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const med=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const sum=a=>a.reduce((s,x)=>s+x,0);

/* benchmark for a handicap index (plus handicaps negative). No handicap: the 90 golfer. */
function bench(hcp){
  const known=hcp!=null&&isFinite(hcp),h=known?clamp(+hcp,H_TOUR,H_MAX):H_90,t=(h-H_TOUR)/(H_90-H_TOUR);
  const mix=k=>ft=>{const a=lerp(FT,col(TOUR,k),ft),b=lerp(FT,col(G90,k),ft);return a+(b-a)*t};
  const p1=ft=>clamp(mix(0)(ft),0,1),p3=ft=>clamp(mix(1)(ft),0,1),xp=ft=>ft<=0?0:Math.max(1,mix(2)(ft));
  const hs=clamp(h,0,25);
  return{hcp:known?h:null,label:known?`a ${h<0?'+'+(-h).toFixed(0):h.toFixed(0)} handicap`:'a golfer who shoots 90',p1,p3,xp,
    tour:ft=>ft<=0?0:lerp(FT,col(TOUR,2),ft),
    ud:yd=>lerp(SS.h,yd<25?SS.ud25:SS.ud50,hs),prox:lerp(SS.h,SS.prox,hs)};
}

/* every putt the log knows about: distance, holed or not, where it finished, strokes it took to finish from there */
function puttEvents(rec){
  const o=[];if(!rec||!(rec.first>0)||!(rec.putts>0))return o;
  const q=rec.seq;
  if(q&&q.length&&q[q.length-1].in){q.forEach((p,i)=>o.push({ft:+p.ft,in:!!p.in,sp:p.sp||null,ln:p.ln||null,next:p.in?0:+q[i+1].ft,rest:q.length-i,i,detail:true}));return o}
  const lv=rec.putts>1&&rec.leave>0?+rec.leave:null;
  o.push({ft:+rec.first,in:rec.putts===1,next:rec.putts===1?0:lv,rest:rec.putts,i:0});
  if(lv!=null)o.push({ft:lv,in:rec.putts===2,next:rec.putts===2?0:null,rest:rec.putts-1,i:1});
  return o;
}
/* strokes a putt lost against expected putts xp: by where it finished when known, else by the putts it took from there */
const puttLost=(e,xp)=>(e.next!=null?1+xp(e.next):e.rest)-xp(e.ft);
const hkOf=s=>s.hk||(s.date+'_'+s.course+'_'+s.hole).replace(/[^\w-]/g,'_');
const isShort=s=>s.lie!=='green'&&s.lie!=='tee'&&s.d>0&&s.d<=30;

function shortGame(shots,putts,B,sg){
  const PL=new Map((putts||[]).map(p=>[p.id,p])),H=new Map();
  for(const s of shots||[]){const k=hkOf(s);if(!H.has(k))H.set(k,[]);H.get(k).push(s)}
  const tries=[],prox=[],sgs=[],rounds=new Set(),sgRounds=new Set(),seen=new Set(),other=new Set();
  for(const[k,L0]of H){const L=L0.slice().sort((a,b)=>a.n-b.n),rec=PL.get(k),i0=L.findIndex(isShort);
    if(i0<0){/* shots logged, none inside 30 yd: the tag only counts if the last one is known to have missed the green */
      const e=L[L.length-1].end;if(!(e&&!e.holed&&e.lie&&e.lie!=='green'))other.add(k);continue}seen.add(k);rounds.add(L[i0].date+'|'+L[i0].course);
    L.forEach((s,i)=>{if(!isShort(s))return;const nx=L[i+1];
      /* finish in feet: its own finish, else where the next shot started, else the first putt in the putting log */
      const f=s.end&&s.end.holed?{lie:'green',ft:0}:s.end&&s.end.lie?{lie:s.end.lie,ft:s.end.d*3}:nx?{lie:nx.lie,ft:nx.d*3}:rec?{lie:'green',ft:+rec.first}:null;
      if(f)prox.push({ft:f.ft,green:f.lie==='green',lie:s.lie,d:s.d});
      const v=sg?sg(s):null;if(v!=null&&isFinite(v)){sgs.push(v);sgRounds.add(s.date+'|'+s.course)}});
    const rest=L.slice(i0),off=rest.filter(s=>s.lie!=='green'),grn=rest.filter(s=>s.lie==='green'),last=rest[rest.length-1];
    /* a last logged shot that finished off the green means at least one more stroke that was not logged */
    const stray=last.end&&!last.end.holed&&last.end.lie&&last.end.lie!=='green'?1:0;
    /* a finish in the water is a penalty stroke whether or not pen is set (js/shot-track.js scores it the same way) */
    const offN=sum(off.map(s=>1+(s.end&&s.end.lie==='water'?1:(s.pen||0))))+stray,chipIn=!!(off[off.length-1].end&&off[off.length-1].end.holed)&&!grn.length;
    const pt=chipIn?0:rec?+rec.putts:(grn.length&&last.end&&last.end.holed?grn.length:null);
    /* no putts logged: only strokes that were logged can rule it out, the next shot may still go in */
    const up=pt!=null?offN+pt<=2:offN-stray>=2?false:null;
    if(up!=null)tries.push({up,d:L[i0].d,lie:L[i0].lie,bench:B.ud(L[i0].d),src:'shots'})}
  /* holes with putts logged and tagged as coming after a chip or bunker shot, where the logged shots do not say otherwise */
  let tagged=0;
  for(const p of putts||[]){if(seen.has(p.id)||other.has(p.id)||(p.pre!=='chip'&&p.pre!=='sand')||!(p.first>0)||!(p.putts>0))continue;tagged++;rounds.add(p.date+'|'+p.course);
    tries.push({up:p.putts===1,d:null,lie:p.pre==='sand'?'sand':'rough',bench:B.ud(0),src:'putts'});prox.push({ft:+p.first,green:true,lie:p.pre==='sand'?'sand':'rough',d:null})}
  const n=tries.length,ups=tries.filter(t=>t.up).length,fts=prox.map(p=>p.ft);
  return{tries:n,ups,rate:n?ups/n:null,bench:n?sum(tries.map(t=>t.bench))/n:null,tagged,
    proxN:prox.length,proxAvg:prox.length?sum(fts)/prox.length:null,proxMed:med(fts),proxBench:B.prox,onGreen:prox.length?prox.filter(p=>p.green).length/prox.length:null,
    inside6:prox.length?prox.filter(p=>p.ft<=6).length/prox.length:null,
    sgN:sgs.length,sgTotal:sgs.length?sum(sgs):null,sgPerShot:sgs.length?sum(sgs)/sgs.length:null,rounds:rounds.size,sgRounds:sgRounds.size,sgPerRound:sgs.length?sum(sgs)/sgRounds.size:null};
}

/* input {putts, shots, hcp, sg: shot => strokes gained or null}; everything returned is plain data */
function compute(inp){
  inp=inp||{};const B=bench(inp.hcp),recs=(inp.putts||[]).filter(r=>r&&r.first>0&&r.putts>0),holes=recs.length;
  const EV=recs.flatMap(puttEvents),inB=(ft,[lo,hi])=>ft>lo&&ft<=hi;
  const make=BANDS.map(b=>{const E=EV.filter(e=>inB(e.ft,b));if(!E.length)return null;const made=E.filter(e=>e.in).length,bn=sum(E.map(e=>B.p1(e.ft)))/E.length;
    return{l:b[2],lo:b[0],hi:b[1],n:E.length,made,rate:made/E.length,bench:bn,diff:made/E.length-bn}}).filter(Boolean);
  const three=BANDS.map(b=>{const R=recs.filter(r=>inB(+r.first,b));if(!R.length)return null;const t=R.filter(r=>r.putts>=3).length,bn=sum(R.map(r=>B.p3(+r.first)))/R.length;
    return{l:b[2],lo:b[0],hi:b[1],n:R.length,three:t,rate:t/R.length,bench:bn,diff:t/R.length-bn}}).filter(Boolean);
  /* misses: speed = tagged short or long, line = tagged left or right; only putt-by-putt holes carry the tags */
  const cnt=E=>{const T=E.filter(e=>e.sp||e.ln);return{n:E.length,tagged:T.length,speed:T.filter(e=>e.sp&&!e.ln).length,line:T.filter(e=>e.ln&&!e.sp).length,both:T.filter(e=>e.sp&&e.ln).length,
    short:T.filter(e=>e.sp==='short').length,long:T.filter(e=>e.sp==='long').length,left:T.filter(e=>e.ln==='left').length,right:T.filter(e=>e.ln==='right').length}};
  const MS=EV.filter(e=>e.detail&&!e.in),miss={...cnt(MS),holes:recs.filter(r=>r.seq&&r.seq.length).length,
    groups:[[0,10,'10 ft and in'],[10,25,'11 to 25 ft'],[25,1e9,'Over 25 ft']].map(g=>({l:g[2],lo:g[0],hi:g[1],...cnt(MS.filter(e=>inB(e.ft,g)))})).filter(g=>g.n)};
  const cost=BANDS.map(b=>{const E=EV.filter(e=>inB(e.ft,b));if(!E.length)return null;const lost=sum(E.map(e=>puttLost(e,B.xp))),lt=sum(E.map(e=>puttLost(e,B.tour))),m=cnt(E.filter(e=>e.detail&&!e.in));
    return{l:b[2],lo:b[0],hi:b[1],n:E.length,ft:med(E.map(e=>e.ft)),lost,per18:lost/holes*18,lostTour:lt,tourPer18:lt/holes*18,
      miss:m.tagged<3?null:m.speed+m.both>m.line+m.both?'speed':m.line+m.both>m.speed+m.both?'line':'both',side:m.tagged<3?null:{short:m.short,long:m.long,left:m.left,right:m.right}}}).filter(Boolean);
  /* distances to work on: at least 5 putts and a real loss to the handicap benchmark; else the biggest loss to the Tour table */
  const ok=cost.filter(c=>c.n>=5);let film=ok.filter(c=>c.per18>=0.15).sort((a,b)=>b.per18-a.per18).slice(0,3).map(c=>({...c,basis:'handicap'}));
  if(!film.length)film=ok.filter(c=>c.tourPer18>0).sort((a,b)=>b.tourPer18-a.tourPer18).slice(0,1).map(c=>({...c,basis:'tour'}));
  const tot=sum(recs.map(r=>r.putts)),exp=sum(recs.map(r=>B.xp(+r.first)));
  return{hcp:B.hcp,benchLabel:B.label,holes,putts:tot,expected:exp,lost:tot-exp,lostPer18:holes?(tot-exp)/holes*18:null,make,three,miss,cost,film,short:shortGame(inp.shots,inp.putts,B,inp.sg)};
}
const API={compute,bench,puttEvents,BANDS,SOURCES:{putting:'Mark Broadie, Every Shot Counts (PGA Tour and 90-golfer putting tables, via golfingfocus.com)',short:'Shot Scope averages by handicap (via MyGolfSpy, Oct 2025)'}};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
if(typeof document==='undefined')return;

/* ---------- card on the My game tab, one tap on the Play tab ---------- */
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pc=x=>x==null?'–':Math.round(x*100)+'%',f1=x=>(Math.round(x*10)/10).toFixed(1),sg1=x=>(x>0.05?'+':x<-0.05?'−':'')+f1(Math.abs(x));
const LSg=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const st=document.createElement('style');st.textContent=`
#sgnCard h4{margin:18px 0 6px;font-size:16px}
#sgnCard .sgnWorse{color:var(--bad);font-weight:600}
#sgnCard .sgnFew td{color:var(--mute)}
#sgnCard .sgnFilm{margin:8px 0 0;padding-left:20px}
#sgnCard .sgnFilm li{margin:4px 0}
#sgnCard td,#sgnCard th{font-variant-numeric:tabular-nums}
.sgnPre .pk[aria-pressed=true]{background:var(--acc);color:var(--accInk);border-color:var(--acc)}
.sgnPre{grid-template-columns:repeat(auto-fill,minmax(110px,1fr))}`;document.head.appendChild(st);
const data=()=>{const S=window.__ccShots,P=window.__ccPutts;return{putts:P?P.P.list:LSg('cc_putts',[]),shots:S?S.list():LSg('cc_shots',[]),hcp:window.__ccProfile?window.__ccProfile.hcp():null,sg:S?s=>S.sg(s):null}};
function current(){return compute(data())}
const few=n=>n<5?' class="sgnFew"':'';
function html(A){
  if(!A.holes&&!A.short.tries&&!A.short.proxN)return'<p class="empty-note">Nothing to measure yet. Log putts on the Play tab (putt by putt gives the speed and line split) and log your shots from 30 yards and in. This card then compares your make rate, three-putts and up-and-downs with golfers of your handicap.</p>';
  let o=`<p class="muted" style="margin-top:6px">Compared with ${esc(A.benchLabel)}${A.hcp==null?'. Set your handicap in your profile for a closer comparison':''}.</p>`;
  if(A.holes){
    if(A.film.length)o+=`<div class="msg"><b>Putt distances costing you the most</b><ol class="sgnFilm">${A.film.map(c=>`<li><b>${c.l}</b>: about ${f1(c.basis==='tour'?c.tourPer18:c.per18)} strokes per 18 lost to ${c.basis==='tour'?'the PGA Tour table (you are level with your handicap here)':esc(A.benchLabel)}, ${c.n} putts${c.miss?`, misses are mostly ${c.miss==='both'?'speed and line equally':c.miss}`:''}.</li>`).join('')}</ol></div>`;
    else o+=`<div class="msg">No putt distance stands out yet: it takes at least 5 putts from a distance to name it.</div>`;
    o+=`<h4>Make rate by distance</h4><div class="scroll"><table class="t"><thead><tr><th>Putt length</th><th>Putts</th><th>Holed</th><th>Benchmark</th><th>Strokes per 18 vs benchmark</th></tr></thead><tbody>${A.make.map(r=>{const c=A.cost.find(x=>x.lo===r.lo);
      return`<tr${few(r.n)}><td><b>${r.l}</b></td><td>${r.n}</td><td${r.n>=5&&r.diff<-0.05?' class="sgnWorse"':''}>${pc(r.rate)}</td><td>${pc(r.bench)}</td><td>${sg1(-c.per18)}</td></tr>`}).join('')}</tbody></table></div>`;
    o+=`<h4>Three-putts by first-putt length</h4><div class="scroll"><table class="t"><thead><tr><th>First putt</th><th>Holes</th><th>Three-putts</th><th>Benchmark</th></tr></thead><tbody>${A.three.map(r=>`<tr${few(r.n)}><td><b>${r.l}</b></td><td>${r.n}</td><td${r.n>=5&&r.diff>0.05?' class="sgnWorse"':''}>${pc(r.rate)}</td><td>${pc(r.bench)}</td></tr>`).join('')}</tbody></table></div>`;
    const M=A.miss;o+=`<h4>Misses: speed or line</h4>`;
    if(M.tagged)o+=`<div class="scroll"><table class="t"><thead><tr><th>Putt length</th><th>Tagged misses</th><th>Speed only</th><th>Line only</th><th>Both</th><th>Short / long</th><th>Left / right</th></tr></thead><tbody>${[...M.groups,{l:'All',...M}].filter(g=>g.tagged).map(g=>`<tr><td><b>${g.l}</b></td><td>${g.tagged}</td><td>${pc(g.speed/g.tagged)}</td><td>${pc(g.line/g.tagged)}</td><td>${pc(g.both/g.tagged)}</td><td>${g.short} / ${g.long}</td><td>${g.left} / ${g.right}</td></tr>`).join('')}</tbody></table></div>`;
    o+=`<p class="muted">${M.tagged?`From ${M.holes} of ${A.holes} holes logged putt by putt.`:'No tagged misses yet.'} A miss counts as speed when you tap Short or Long, and line when you tap Left or Right. Quick entry holes do not record how a putt missed.</p>`}
  const S=A.short;o+=`<h4>30 yards and in</h4>`;
  if(S.tries||S.proxN){
    o+=`<div class="kpis"><div class="kpi"><div class="muted">Up and down</div><b>${S.tries?pc(S.rate):'–'}</b><div class="muted">${S.tries?`${S.ups} of ${S.tries} · benchmark ${pc(S.bench)}`:'needs the hole finished'}</div></div>
<div class="kpi"><div class="muted">Proximity</div><b>${S.proxN?f1(S.proxAvg)+' ft':'–'}</b><div class="muted">${S.proxN?`${S.proxN} shots · benchmark ${S.proxBench.toFixed(0)} ft`:'no finishes logged'}</div></div>
<div class="kpi"><div class="muted">On the green</div><b>${pc(S.onGreen)}</b><div class="muted">${S.proxN?`${pc(S.inside6)} inside 6 ft`:''}</div></div>
<div class="kpi"><div class="muted">Strokes gained</div><b>${S.sgN?sg1(S.sgPerRound)+' a round':'–'}</b><div class="muted">${S.sgN?`${sg1(S.sgPerShot)} a shot, ${S.sgN} shots, vs ${LSg('cc_stBase','tour')==='amateur'?'average amateur':'PGA Tour'}`:'needs logged shots'}</div></div></div>`;
    o+=`<p class="muted">Up and down is holing out in two or fewer from the first shot inside 30 yards. Strokes gained is measured from each logged shot's start and finish, not what is left over from the round total.${S.tagged?` ${S.tagged} hole${S.tagged===1?'':'s'} counted from the putting log's "came after" tap: there the first putt is the proximity and a second chip would not be seen.`:''}</p>`}
  else o+=`<p class="empty-note">No shots from 30 yards and in yet. Log them on the Play tab, or after logging putts tap what the first putt came after.</p>`;
  o+=`<p class="muted">Benchmarks. Putting: ${esc(API.SOURCES.putting)}; a 15 handicap is taken as the 90 golfer and +5 as the Tour, with a straight line between. Short game: ${esc(API.SOURCES.short)}; up-and-down from under 25 yards and 25 to 50 yards, proximity from inside 50 yards, so the proximity benchmark is a little generous for shots inside 30. Rows with fewer than 5 putts are greyed.</p>`;
  return o;
}
function card(){let c=$('#sgnCard');if(!c){const p=$('#pCard');if(!p)return null;c=document.createElement('div');c.className='card';c.id='sgnCard';c.style.marginTop='16px';c.style.order='4';/* after the putting log in the desktop Putting grid */c.innerHTML='<h3 style="margin:0">Putting and short game numbers</h3><div id="sgnBody"></div>';p.after(c)}return c}
let pend=0;
function render(){const c=card();if(!c)return;let A;try{A=current()}catch(e){console.warn('short game numbers',e);return}c.querySelector('#sgnBody').innerHTML=html(A)}
const later=()=>{clearTimeout(pend);pend=setTimeout(render,50)};
/* the one logging addition: what the first putt came after */
const PRE=[['app','Approach'],['chip','Chip or pitch'],['sand','Bunker']];
function preRow(){const box=$('#plog'),P=window.__ccPutts&&window.__ccPutts.P;if(!box||!P||!P.draft||box.querySelector('.sgnPre'))return;const d=P.draft;if(!(d.first>0)&&!(d.seq&&d.seq.length))return;
  const w=document.createElement('div');w.innerHTML=`<div class="pl">First putt came after (optional, for up-and-downs)</div><div class="plr sgnPre" role="group" aria-label="What the first putt came after">${PRE.map(([v,l])=>`<button class="pk" data-sgn-pre="${v}" aria-pressed="${d.pre===v}">${l}</button>`).join('')}</div>`;
  const a=box.querySelector('.pla');while(w.firstChild)a?box.insertBefore(w.firstChild,a):box.appendChild(w.firstChild)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-sgn-pre]');if(!b)return;const A=window.__ccPutts,d=A&&A.P.draft;if(!d)return;
  d.pre=d.pre===b.dataset.sgnPre?null:b.dataset.sgnPre;b.parentNode.querySelectorAll('.pk').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.sgnPre===d.pre)));
  const saved=A.P.list.find(x=>x.id===d.id);if(saved){await A.save({...saved,pre:d.pre});later()}});
function start(){render();const pb=$('#pBody'),pl=$('#plog');
  if(pb)new MutationObserver(later).observe(pb,{childList:true});
  if(pl){new MutationObserver(preRow).observe(pl,{childList:true});preRow()}
  addEventListener('cc:shots',later);
  document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='game')later()}))}
root.__ccShortGame={...API,current,film:()=>current().film,render};
if(document.readyState==='complete')start();else addEventListener('load',start);
})(typeof window!=='undefined'?window:globalThis);
