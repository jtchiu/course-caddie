/* One strokes-gained breakdown on My game, in place of three.
   Sources: 18Birdies round totals (estimate from fairways, greens and putts), TrackMan course rounds and shots logged in
   the app (true shot-by-shot). Everything is shown per 18 holes against one benchmark: a golfer of the chosen handicap.
   Shot-by-shot values are scored against the PGA Tour tables (Broadie, from js/course-rounds.js), then moved onto the
   handicap benchmark with that golfer's approximate loss to the Tour in each part of the game.
   The card is the old "Strokes gained per 18" card (#gSg), moved out of #gBody so it also shows without 18Birdies data.
   Reads: localStorage cc_b18 / cc_b18prefs, window.__ccCourseRounds (rounds, scoreRound, BASE.tour), window.__ccShots (rounds, sg).
   Exposes window.__ccSG() -> {bench, src:{b18,shot}, comb, areas}. */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=x=>(Math.round(x*10)/10).toFixed(1),sgn=x=>(x>0.05?'+':x<-0.05?'−':'')+f1(Math.abs(x));
const LSg=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const AK=['tee','app','arg','putt'],LAB={tee:'Off the tee',app:'Approach',arg:'Short game',putt:'Putting'};
/* a handicap golfer's approximate loss to the PGA Tour average, split by part of the game (Broadie: the long game is
   about two thirds of the gap). Tour average taken as 1 over par on the same benchmark scale (B18.BENCH, Shot Scope). */
const SHARE={tee:.28,app:.40,arg:.17,putt:.15},TOUR_TOPAR=-1;
const HC=[0,5,10,15,20,25];
const st={src:LSg('cc_sgsrc','comb')};

function bench(h){try{return B18.bench(h)}catch(e){return{h,toPar:17.6}}}
function prefs(){const p=LSg('cc_b18prefs',{});return{win:p.win||'20',cmp:p.cmp}}
function setPref(k,v){const p=LSg('cc_b18prefs',{});p[k]=v;try{localStorage.setItem('cc_b18prefs',JSON.stringify(p))}catch(e){}}
function cmpNow(){const s=$('#gCmp'),p=prefs();if(s&&!$('#gCmpL')?.hidden)return +s.value;if(p.cmp!=null)return +p.cmp;return 15}

/* ---------- 18Birdies estimate ---------- */
function fromB18(h,win){let R=LSg('cc_b18',[]);if(!Array.isArray(R)||typeof B18==='undefined')return null;
  const W=B18.window(R,win),A=B18.avg(W);if(!A)return null;const sg=B18.sg(A,bench(h));
  return{tee:sg.tee,app:sg.app,arg:sg.arg,putt:sg.putt,total:sg.total,rounds:A.rounds,holes:A.holes,w:A.holes/18,
    first:W[W.length-1]?.date,last:W[0]?.date}}

/* ---------- shot by shot (TrackMan course rounds + logged shots, the same round counted once) ---------- */
const tok=s=>String(s||'').toLowerCase().replace(/\(.*?\)|\b(golf|club|course|links|country|cc|the|cabot|citrus|resort)\b/g,' ').split(/[^a-z0-9]+/).filter(w=>w.length>2);
const sameCourse=(a,b)=>{const A=tok(a),B=new Set(tok(b));return A.some(w=>B.has(w))};
function shotRounds(){const out=[],CR=window.__ccCourseRounds,SH=window.__ccShots,B=CR?.BASE?.tour;if(!B)return out;
  for(const R of CR.rounds?.()||[]){let S;try{S=CR.scoreRound(R,B)}catch(e){continue}const nh=new Set(S.map(x=>x.h)).size;if(!nh)continue;
    /* TrackMan course play finishes each hole with auto putts, so they say nothing about putting: leave them out */
    const c={tee:0,app:0,arg:0,putt:0},n={tee:0,app:0,arg:0,putt:0};for(const x of S){if(x.cat==='putt')continue;c[x.cat]+=x.sg;n[x.cat]++}
    out.push({src:'tm',date:R.date,course:R.course,nh,c,n})}
  let LR=[];try{LR=SH?.rounds?.()||[]}catch(e){}
  for(const r of LR){const c={tee:0,app:0,arg:0,putt:0},n={tee:0,app:0,arg:0,putt:0};let nh=0;
    for(const h of r.holes){let any=false;for(const q of h.shots){const v=SH.sg(q.s,'tour');if(v==null||!isFinite(v))continue;const k=q.cat==='short'?'arg':q.cat;c[k]+=v;n[k]++;any=true}
      if(h.putt&&h.putt.n>0){c.putt+=B.E('green',h.putt.first/3)-h.putt.n;n.putt++;any=true}if(any)nh++}
    if(nh)out.push({src:'log',date:r.date,course:r.name||r.course,nh,c,n})}
  /* a round both logged in the app and imported from TrackMan counts once (the one with more holes) */
  const keep=out.filter(r=>!out.some(o=>o!==r&&o.src!==r.src&&o.date===r.date&&sameCourse(o.course,r.course)&&(o.nh>r.nh||o.nh===r.nh&&o.src==='tm')));
  return keep.sort((a,b)=>b.date.localeCompare(a.date))}
function fromShots(h,win){let R=shotRounds();
  if(win==='365'){const c=new Date(Date.now()-365*864e5).toISOString().slice(0,10);R=R.filter(r=>r.date>=c)}else if(win!=='all')R=R.slice(0,+win||20);
  if(!R.length)return null;
  const c={tee:0,app:0,arg:0,putt:0},n={tee:0,app:0,arg:0,putt:0},cw={tee:0,app:0,arg:0,putt:0},nw={tee:0,app:0,arg:0,putt:0};let nh=0,nhw=0;
  const L=R.map(r=>({r,d:r.date}));window.__ccRW?window.__ccRW.fit(L,'round',4):L.forEach(x=>x.w=1);/* recent rounds count more */
  for(const{r,w}of L){nh+=r.nh;nhw+=r.nh*w;for(const a of AK){c[a]+=r.c[a];n[a]+=r.n[a];cw[a]+=r.c[a]*w;nw[a]+=r.n[a]*w}}
  const k=18/nhw,loss=Math.max(0,bench(h).toPar-TOUR_TOPAR),o={rounds:R.length,holes:nh,w:nh/18,n,
    tm:R.filter(r=>r.src==='tm').length,log:R.filter(r=>r.src==='log').length,first:R[R.length-1].date,last:R[0].date};
  for(const a of AK)o[a]=cw[a]*k+loss*SHARE[a];
  /* holes with no putts logged would read as free putting: use only the holes that have them */
  if(n.putt<nh*0.6){o.putt=nw.putt?(cw.putt/nw.putt)*18+loss*SHARE.putt:0;o.puttsPartial=true}
  o.total=AK.reduce((s,a)=>s+o[a],0);return o}

function combine(b,s){if(!b&&!s)return null;if(!b||!s)return{...(b||s)};const wb=b.w,ws=s.w,o={};
  for(const a of AK){const sb=a==='putt'?(s.puttsPartial?s.n.putt/18:ws):ws;o[a]=(b[a]*wb+s[a]*sb)/(wb+sb)}
  o.total=AK.reduce((t,a)=>t+o[a],0);return o}

/* ---------- the card ---------- */
const CSS=`#sgCard .sgHd{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:10px}
#sgCard .sgHd h3{margin:0}#sgCard label[hidden]{display:none}#sgCard .sgCtl{display:flex;gap:10px;flex-wrap:wrap}
#sgCard .sgW{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:24px;align-items:start;margin-top:6px}
#sgCard .sgSrc{font-size:13px;color:var(--mute);margin:-6px 0 4px 140px;line-height:1.35}
#sgCard .sgSum{margin:6px 0 10px;font-size:15px;line-height:1.45}
#sgCard table.t td,#sgCard table.t th{text-align:right}#sgCard table.t td:first-child,#sgCard table.t th:first-child{text-align:left}
#sgCard td.neg{color:var(--bad)}#sgCard .sgLinks{display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:14px}
#gBody .grid2.sgOne{grid-template-columns:minmax(0,1fr)}
@media(max-width:900px){#sgCard .sgW{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){#sgCard .sgSrc{margin-left:106px}}`;
function mount(){if($('#sgCard'))return $('#sgCard');const old=$('#gSg')?.closest('.card'),gb=$('#gBody');if(!gb)return null;
  document.head.insertAdjacentHTML('beforeend',`<style id="sgCss">${CSS}</style>`);
  let card;if(old){const grid=old.parentElement;card=old;grid.classList.add('sgOne')}else{card=document.createElement('div');card.className='card';card.innerHTML='<div id="gSg" hidden></div><p id="gSgNote" hidden></p>'}
  /* keep #gSg and #gSgNote (index.html still writes them) but hidden; the card's content is ours */
  card.id='sgCard';card.querySelector('h3')?.remove();$('#gSg').hidden=true;$('#gSgNote').hidden=true;
  card.insertAdjacentHTML('afterbegin',`<div class="sgHd"><h3>Strokes gained per 18, by part of the game</h3><div class="sgCtl">
    <label class="flt">From <select id="sgSrcSel"><option value="comb">All my data</option><option value="b18">18Birdies rounds</option><option value="shot">Shot by shot</option></select></label>
    <label class="flt">Rounds <select id="sgWin"><option value="10">Last 10</option><option value="20">Last 20</option><option value="365">Last 12 months</option><option value="all">All</option></select></label>
    <label class="flt">Compare with <select id="sgCmp">${HC.map(h=>`<option value="${h}">${h?h+' handicap':'Scratch'}</option>`).join('')}</select></label></div></div><div id="sgBody"></div>`);
  card.style.marginTop='16px';gb.before(card);return card}

function bars(o,b,s,mode){const mx=Math.max(2,...AK.map(a=>Math.abs(o[a])),Math.abs(o.total));
  const bar=(l,v,tot)=>{const w=Math.abs(v)/mx*50;return`<div class="sgr${tot?' tot':''}"><span class="sgl">${l}</span><span class="sgt"><span class="sgz"></span><span class="sgb ${v<0?'neg':'pos'}" style="${v<0?'right:50%':'left:50%'};width:${w}%"></span></span><b class="num">${sgn(v)}</b></div>`};
  const src=a=>mode!=='comb'||!b||!s?'':`<div class="sgSrc">18Birdies ${sgn(b[a])} · shot by shot ${s.puttsPartial&&a==='putt'&&!s.n.putt?'not measured':sgn(s[a])}</div>`;
  const noPutt=o===s&&s.puttsPartial&&!s.n.putt;
  return AK.map(a=>(a==='putt'&&noPutt?`<div class="sgr"><span class="sgl">${LAB[a]}</span><span class="sgt"><span class="sgz"></span></span><b class="num muted" title="no putts measured">–</b></div>`:bar(LAB[a],o[a]))+src(a)).join('')+bar('Total',o.total,1)+src('total')}

function render(){const card=mount();if(!card)return;const body=$('#sgBody');
  /* the 18Birdies row at the top already has Rounds and Compare with: show ours only when that row is hidden */
  const top=!!$('#gCmpL')&&!$('#gCmpL').hidden;$('#sgWin').closest('label').hidden=top;$('#sgCmp').closest('label').hidden=top;
  const p=prefs(),win=$('#sgWin').value=String(p.win||'20'),h=cmpNow();$('#sgCmp').value=String(h);
  const b=fromB18(h,win),s=fromShots(h,win);
  $('#sgSrcSel').querySelectorAll('option').forEach(o=>o.disabled=o.value==='b18'?!b:o.value==='shot'?!s:false);
  let mode=st.src;if(mode==='b18'&&!b||mode==='shot'&&!s)mode='comb';$('#sgSrcSel').value=mode;
  /* with no rounds at all the 18Birdies card above already explains what to import */
  card.classList.toggle('is-empty',!b&&!s);card.style.display=!b&&!s&&$('#gEmpty')&&!$('#gEmpty').hidden?'none':'';
  if(!b&&!s){body.innerHTML='<p class="empty-note">No rounds yet. Import your 18Birdies archive (button above), import TrackMan course rounds or log shots on the Play tab. This card then shows, in one place, how many strokes you gain or lose per 18 off the tee, on approaches, around the green and putting, against a golfer of your chosen handicap.</p>';publish(null);return}
  const o=mode==='b18'?b:mode==='shot'?s:combine(b,s);
  const bn=h?`a ${h} handicap`:'a scratch golfer',worst=AK.slice().sort((x,y)=>o[x]-o[y])[0],best=AK.slice().sort((x,y)=>o[y]-o[x])[0];
  let sum=o[worst]<-0.3?`<b>${LAB[worst]} costs you the most: about ${f1(-o[worst])} strokes per 18</b> against ${bn}.`:`Nothing costs much against ${bn}: try a lower handicap.`;
  if(o[best]>0.3)sum+=` Your strength is ${LAB[best].toLowerCase()} (${sgn(o[best])}).`;
  if(mode==='comb'&&b&&s){const gap=s.total-b.total;
    sum+=Math.abs(gap)>=4?` Your shot-by-shot rounds come out about ${f1(Math.abs(gap))} strokes per 18 ${gap>0?'better':'worse'} than your 18Birdies rounds, so they look like different golf (other courses or conditions). The blend counts every round by holes played; pick a source above to see either one alone.`:' Both sources tell a similar story.'}
  const rowsT=[];if(b)rowsT.push(['18Birdies rounds',b,`${b.rounds} round${b.rounds===1?'':'s'}`]);if(s)rowsT.push(['Shot by shot',s,`${s.rounds} round${s.rounds===1?'':'s'} (${[s.tm?s.tm+' TrackMan':'',s.log?s.log+' logged':''].filter(Boolean).join(', ')})`]);
  const td=v=>`<td class="num${v<-0.05?' neg':''}">${sgn(v)}</td>`;
  const table=`<div class="scroll"><table class="t sgT"><thead><tr><th>Source</th><th>Tee</th><th>Approach</th><th>Short game</th><th>Putting</th><th>Total</th></tr></thead><tbody>${rowsT.map(([l,v,c])=>`<tr><td><b>${l}</b><br><span class="muted" style="font-size:13px">${c}</span></td>${td(v.tee)}${td(v.app)}${td(v.arg)}${s===v&&v.puttsPartial&&!v.n.putt?'<td class="muted" title="no putts measured">–</td>':td(v.putt)}${td(v.total)}</tr>`).join('')}</tbody></table></div>`;
  const wt=b&&s?Math.round(s.w/(b.w+s.w)*100):null;
  const links=[$('#trCard')?'<button type="button" class="lnk" data-sggo="trCard">TrackMan rounds, by club and distance</button>':'',$('#stCard')?'<button type="button" class="lnk" data-sggo="stCard">Logged shots and misses</button>':'',$('#pgCard')?'<button type="button" class="lnk" data-sggo="pgCard">Progress by month</button>':''].filter(Boolean).join('');
  body.innerHTML=`<p class="sgSum">${sum}</p><div class="sgW"><div>${bars(o,b,s,mode)}</div><div>${table}
    <p class="muted" style="font-size:14px">Plus means you gain strokes on ${bn}, minus means you lose them.${mode==='comb'&&wt!=null?` "All my data" blends the two, with shot by shot at ${wt}% of the weight (every round counts by holes played${s.puttsPartial?'; putting only from rounds with putts':''}).`:''}${window.__ccRW&&window.__ccRW.mode!=='off'?' '+window.__ccRW.txt('round'):''}</p>
    ${links?`<div class="sgLinks">${links}</div>`:''}</div></div>
    <details style="margin-top:10px;font-size:14px;color:var(--mute)"><summary style="cursor:pointer">How this is worked out</summary>
    <p>18Birdies exports scores, fairways, greens and putts per round but not each shot, so tee and approach are estimated at about 0.3 strokes per fairway and 0.65 per green in regulation, putting is the putt count, and short game is what is left over (so it also holds penalties). Shot by shot scores every TrackMan course-round shot and every shot logged on Play: strokes expected from where it started, minus one, minus penalties, minus strokes expected from where it finished, using Mark Broadie's PGA Tour tables. That is then set against ${bn} using that golfer's usual loss to the Tour (${Math.round(SHARE.tee*100)}% off the tee, ${Math.round(SHARE.app*100)}% approach, ${Math.round(SHARE.arg*100)}% short game, ${Math.round(SHARE.putt*100)}% putting). Benchmarks by handicap are approximate Shot Scope averages. A round in both TrackMan and the shot log counts once. TrackMan course play finishes holes with auto putts, so putting comes only from 18Birdies and holes in the putting log.${s?.puttsPartial?' Putts are missing on most logged holes, so shot-by-shot putting only uses holes from the putting log.':''}</p></details>`;
  publish({bench:h,src:{b18:b,shot:s},comb:o,mode})}
function publish(x){window.__ccSGData=x}
window.__ccSG=()=>window.__ccSGData;

/* ---------- controls: Rounds and Compare stay in step with the 18Birdies selectors at the top ---------- */
function syncTop(id,v){const el=$(id);if(el&&!el.closest('label')?.hidden){el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));return true}return false}
document.addEventListener('change',e=>{const id=e.target.id;
  if(id==='sgSrcSel'){st.src=e.target.value;try{localStorage.setItem('cc_sgsrc',JSON.stringify(st.src))}catch(err){}render()}
  else if(id==='sgWin'){setPref('win',e.target.value);if(!syncTop('#gWin',e.target.value))render()}
  else if(id==='sgCmp'){setPref('cmp',+e.target.value);if(!syncTop('#gCmp',e.target.value))render()}
  else if(id==='gWin'||id==='gCmp')setTimeout(render,0)});
document.addEventListener('click',e=>{const id=e.target.dataset?.sggo;if(!id)return;const c=document.getElementById(id);if(c){const k=c.dataset.g;const tab=k&&document.querySelector(`.gnav button[data-sec="${k}"]`);if(tab)tab.click();c.scrollIntoView({behavior:'smooth',block:'start'})}});

let t=null;const soon=()=>{clearTimeout(t);t=setTimeout(render,60)};
addEventListener('cc:plan',soon);addEventListener('cc:shots',soon);addEventListener('cc:recap',soon);
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='game')soon()}));
/* course rounds and the putting log load from the db after start-up without an event: re-read when their cards redraw */
for(const id of['#trBody','#pBody'])if($(id))new MutationObserver(soon).observe($(id),{childList:true});
render();
})();
