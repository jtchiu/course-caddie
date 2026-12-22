/* Hole log (Dec 22, Justin: "logging a round should take fewer taps"). One sheet per hole, one tap for the score AND the putts.
   The grid: a column per score, a row per number of putts. Tapping a cell saves both, closes the sheet and moves to the next hole.
   Above it, optional and one tap each: tee shot, where a missed green went, first-putt distance, penalty and bunker. These save as
   they are tapped, so the tee shot can go in while walking. A green hit in regulation is worked out from score and putts, never asked.
   Opens from "Score hole N" (js/round-plan.js strip), "Score hole" on the green (phone) and the line about the hole before; the
   scorecard shows the same editor in the page. Everything lives on the live round doc: scores, putts{n}, miss{n:{f,g,b,x}} (same shape as
   a round read from a photo, so js/double-check.js reads it), fp{n: first putt ft}. A first-putt distance also writes lists/putts.
   API: window.__ccHole {open(n), html(n), click(e,n,after), mark(n), undo(n), line(n), reset(), calc}. Pure parts: tests/test_hole_log.py. */
(()=>{
/* ---------- pure parts ---------- */
const onIn=(s,p,par)=>s!=null&&p!=null&&s-p<=par-2;/* on the green in regulation */
/* a miss record after a change; null when nothing is left. hit/miss of the green follows score and putts when both are known */
function tidy(m,s,p,par){const o={...m};if(s!=null&&p!=null){if(onIn(s,p,par))o.g='hit';else if(o.g==='hit')delete o.g}
  if(par<4)delete o.f;for(const k of['f','g','b','x'])if(!o[k])delete o[k];return Object.keys(o).length?o:null}
/* what the first putt came after, for up-and-downs (js/short-game.js); only when the numbers leave no doubt */
const before=(s,p,par,m)=>onIn(s,p,par)?'app':s-p===par-1&&m?.g&&m.g!=='hit'&&!m.x?(m.b?'sand':'chip'):null;
const cols=par=>Array.from({length:6},(_,i)=>Math.max(1,par-1)+i);
function sum(L){const o={f:[0,0],g:[0,0],fm:{},gm:{},putts:0,pn:0,three:0,pen:0};
  for(const h of L?.holes||[]){const s=L.scores?.[h.n],p=L.putts?.[h.n],m=L.miss?.[h.n]||(L.green?.[h.n]?{g:L.green[h.n]}:{});if(s==null)continue;
    if(h.par>3&&m.f){o.f[1]++;if(m.f==='hit')o.f[0]++;else o.fm[m.f]=(o.fm[m.f]||0)+1}
    if(p!=null){o.putts+=p;o.pn++;if(p>2)o.three++;o.g[1]++;if(onIn(s,p,h.par))o.g[0]++}
    if(m.g&&m.g!=='hit')o.gm[m.g]=(o.gm[m.g]||0)+1;if(m.x)o.pen+=m.x}
  return o}
const calc={onIn,tidy,before,cols,sum};
if(typeof document==='undefined'){globalThis.__ccHoleCalc=calc;return}

const Q=s=>document.querySelector(s),W=window,R=()=>W.__ccRound,S=()=>W.__cc?.S;
const live=()=>{const L=R()?.live;return L&&!L.done?L:null},hole=(L,n)=>L?.holes.find(h=>h.n===n);
const FT=[3,5,8,12,20,30,45,60];
const key=(L,n)=>(L.date+'_'+L.course+'_'+n).replace(/[^\w-]/g,'_');
const putDoc=(L,n)=>W.__ccPutts?.P.list.find(x=>x.id===key(L,n))||null;
/* what a hole held before its last score, so the result banner's Undo (js/round-loop.js) puts back score, putts, misses and the putting log */
let last=null;
function mark(n){const L=live(),F=o=>L[o]?.[n]??null;if(L)last={id:L.id,n,at:S()?.hole??n,o:{score:F('scores'),putts:F('putts'),miss:F('miss')&&{...F('miss')},first:F('fp')},pd:putDoc(L,n)}}
function undo(n){const L=live(),z=last;last=null;if(!L||z?.n!==n||z.id!==L.id)return false;R().setHole(n,z.o);const A=W.__ccPutts,d=putDoc(L,n);
  if(A&&d!==z.pd){if(z.pd)A.save(z.pd);else A.remove(d.id);A.P.draft=null;A.entry();A.stats()}return z.at}
/* strokes that reached the green, from the shots logged on this hole: the cells that fit are ringed */
function reached(L,n){const X=(W.__ccShots?.list?.()||[]).filter(s=>s.hk===key(L,n)),z=X[X.length-1];
  if(!z||z.end?.lie!=='green'||X.some(s=>s.end?.lie==='water'))return null;return X.length+X.reduce((a,s)=>a+(s.pen||0),0)}

document.head.insertAdjacentHTML('beforeend',`<style id="holeLogCss">
#hlDlg{padding:0;border:0;outline:none;background:var(--bg);color:var(--ink);width:min(460px,100vw);max-width:100vw;max-height:94dvh;overflow:auto;border-radius:22px}
#hlDlg::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:900px){#hlDlg{margin:auto auto 0;border-radius:22px 22px 0 0;width:100vw}}
#hlDlg .in{padding:14px 16px max(26px,calc(12px + env(safe-area-inset-bottom,0px)))}
.hlH{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}.hlH h3{margin:0;font-size:20px;font-weight:600}.hlH h3 span{font-size:15px;font-weight:400;color:var(--mute)}
.hlX{min-height:44px;padding:0 16px;border:0;border-radius:99px;background:var(--soft);color:var(--ink);font:inherit;font-weight:500;cursor:pointer}
.hlR{display:grid;grid-template-columns:62px minmax(0,1fr);gap:8px;align-items:center;margin-top:6px;font-size:14px;color:var(--mute);line-height:1.2}
.hlC{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:5px}
.hl button.k{min-height:44px;padding:0;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:var(--ink);font:inherit;font-size:15px;font-weight:500;cursor:pointer;font-variant-numeric:tabular-nums}
.hl button.k[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
.hl button.k:focus-visible,.hlX:focus-visible,.hlL:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
.hlR.ft{grid-template-columns:1fr}.hlR.ft .hlC{gap:4px}
.hlG{margin-top:12px;padding-top:12px;border-top:1px solid var(--line);display:grid;gap:5px}
.hlG p{margin:0 0 3px;font-size:15px}.hlG .hlR{margin:0}.hlG button.k{font-size:18px;min-height:46px}
.hlG button.k.par{border-color:var(--acc)}.hlG button.k.fit{box-shadow:inset 0 0 0 2px var(--acc)}.hlG button.k:disabled{opacity:.22;cursor:default}
.hlG .hlO .hlC{grid-auto-flow:row;grid-auto-columns:auto;grid-template-columns:repeat(6,minmax(0,1fr))}
.hlS{display:flex;align-items:center;gap:12px;margin:2px 0 10px;font-size:14px;line-height:1.35}.hlS .btn{flex:none;min-height:46px}
.hlA{display:flex;justify-content:space-between;gap:12px}.hlL{min-height:44px;padding:0;border:0;background:transparent;color:var(--acc);font:inherit;font-size:15px;font-weight:500;cursor:pointer;text-align:left}
</style>`);
document.body.insertAdjacentHTML('beforeend','<dialog id="hlDlg" aria-labelledby="hlT"><div class="in"></div></dialog>');
const dlg=Q('#hlDlg');let at=null,oth=null;/* oth: {n,s,p} while "Another score" is open */

const k=(a,v,t,on,c='',x='')=>`<button type="button" class="k ${c}" data-hl="${a}" data-v="${v}" aria-pressed="${!!on}"${x}>${t}</button>`;
const row=(l,b,c='')=>`<div class="hlR ${c}"><span>${l}</span><div class="hlC" role="group" aria-label="${l}">${b}</div></div>`;
function html(n){const L=live(),h=hole(L,n);if(!h)return'';const m=L.miss?.[n]||(L.green?.[n]?{g:L.green[n]}:{}),s=L.scores[n],pd=putDoc(L,n),p=L.putts?.[n]??null,ft=L.fp?.[n]??pd?.first??null,fit=s==null?reached(L,n):null,par=h.par,C=cols(par);
  const line=(lab,pu)=>row(lab,C.map(v=>{const no=pu!=null&&pu>=v;return k('c',v+(pu==null?'':','+pu),v,s===v&&p===pu,(v===par?'par':'')+(fit!=null&&pu!=null&&v-pu===fit?' fit':''),(no?' disabled':'')+` aria-label="${v}${pu==null?', score only':`, ${pu} putt${pu===1?'':'s'}`}"`)}).join(''));
  const lg=s==null&&oth?.n!==n?W.__ccLoop?.logged?.(n):null;/* the shot and putting logs already know the score: one tap */
  let o='<div class="hl">';
  if(lg)o+=`<div class="hlS"><button type="button" class="btn pri" data-hl="c" data-v="${lg.score},${lg.putts}">Save ${lg.score}</button><span>Your log adds up to ${lg.score}: ${lg.shots} shot${lg.shots===1?'':'s'}${lg.pen?`, ${lg.pen} penalty`:''}${lg.putts?`, ${lg.putts} putt${lg.putts===1?'':'s'}`:', no putts'}.</span></div>`;
  if(par>3)o+=row('Tee shot',[['left','Left'],['hit','Fairway'],['right','Right']].map(([v,t])=>k('f',v,t,m.f===v)).join(''));
  o+=row('Missed green',[['short','Short'],['long','Long'],['left','Left'],['right','Right']].map(([v,t])=>k('g',v,t,m.g===v)).join(''));
  o+=row('Also',k('x',1,'Penalty',m.x)+k('b',1,'Bunker',m.b));
  o+=row('First putt, feet',FT.map(v=>k('ft',v,v===60?'60+':v,ft===v)).join(''),'ft');
  o+=`<div class="hlG"><p><b>Tap your score</b> in the row of your putts</p>`;
  if(oth?.n===n)o+=`<div class="hlO">${row('Score',Array.from({length:12},(_,i)=>k('os',i+1,i+1,oth.s===i+1)).join(''))}</div><div class="hlO">${row('Putts',[0,1,2,3,4,5].map(v=>k('op',v,v===5?'5+':v,oth.p===v,'',oth.s!=null&&v>=oth.s?' disabled':'')).join(''))}</div>`;
  else o+=line('1 putt',1)+line('2 putts',2)+line('3 putts',3)+line('Score only',null);
  o+=`<div class="hlA"><button type="button" class="hlL" data-hl="oth">${oth?.n===n?'Back to the grid':'Another score, chip-in or 4 putts'}</button>${s!=null?'<button type="button" class="hlL" data-hl="clr">Clear</button>':''}</div>`;
  return o+(s!=null&&oth?.n!==n&&!(C.includes(s)&&(p==null||(p>0&&p<4)))?`<p class="muted">Saved: ${s}${p!=null?`, ${p} putt${p===1?'':'s'}`:''}</p>`:'')+'</div></div>'}

/* the first-putt distance goes to the putting log too; a hole logged putt by putt keeps its putts while distance and count agree */
function syncPutts(L,n,clear){const A=W.__ccPutts,h=hole(L,n),p=L.putts?.[n],ft=L.fp?.[n],s=L.scores[n];if(!A)return;const old=putDoc(L,n);
  if(s==null||!(p>0)||!(ft>0)){if((clear||p===0)&&old&&!old.seq){A.remove(old.id);A.P.draft=null;A.entry();A.stats()}return}
  const same=old&&old.putts===Math.min(4,p)&&old.first===ft,pre=before(s,p,h.par,L.miss?.[n])||old?.pre||undefined;if(same&&old.pre===pre)return;
  A.save({id:key(L,n),date:L.date,course:L.course,courseName:L.courseName,hole:n,par:h.par,first:ft,putts:Math.min(4,p),leave:same?old.leave:null,seq:same?old.seq:null,pre});
  A.P.draft=null;A.entry();A.stats()}
function score(L,n,s,p){const h=hole(L,n);oth=null;R().setHole(n,{score:s,putts:p,miss:tidy(L.miss?.[n]||{},s,p,h.par),...(p===0?{first:null}:{})});syncPutts(L,n)}
/* a tap inside the editor; after(saved): saved is true once the score is in */
function click(e,n,after){const b=e.target.closest('[data-hl]'),L=live(),h=hole(L,n);if(!b||b.disabled||!h)return false;const a=b.dataset.hl,v=b.dataset.v,m={...(L.miss?.[n]||{})},s=L.scores[n],p=L.putts?.[n];
  if(a==='c'){const[x,y]=v.split(',');score(L,n,+x,y==null?null:+y);after(true);return true}
  if(a==='oth')oth=oth?.n===n?null:{n,s:null,p:null};
  else if(a==='os'||a==='op'){oth[a==='os'?'s':'p']=+v;if(oth.p!=null&&oth.s!=null&&oth.p>=oth.s)oth.p=null;if(oth.s!=null&&oth.p!=null){score(L,n,oth.s,oth.p);after(true);return true}}
  else if(a==='clr'){R().setHole(n,{score:null,putts:null,first:null});syncPutts(L,n,true)}
  else if(a==='ft'){const f=(L.fp?.[n]??putDoc(L,n)?.first)===+v?null:+v;R().setHole(n,{first:f});syncPutts(L,n,f==null)}
  else{const w=a==='x'||a==='b'?1:v;m[a]=m[a]===w?undefined:w;R().setHole(n,{miss:tidy(m,s,p,h.par)});if(s!=null)syncPutts(L,n)}
  after(false);return true}

/* ---------- the sheet ---------- */
function draw(){const L=live(),h=hole(L,at);if(!h)return close();
  const f=document.activeElement?.dataset?.hl?`[data-hl="${document.activeElement.dataset.hl}"][data-v="${document.activeElement.dataset.v}"]`:'';
  dlg.firstElementChild.innerHTML=`<div class="hlH"><h3 id="hlT">Hole ${h.n} <span>par ${h.par}${h.yds?`, ${Math.round(h.yds)} yds`:''}</span></h3><button type="button" class="hlX" id="hlX">Close</button></div>${html(at)}`;
  if(f)dlg.querySelector(f)?.focus({preventScroll:true})}
function open(n){const L=live();if(!L)return false;n=n??S()?.hole;if(!hole(L,n))return false;at=n;oth=null;draw();if(!dlg.open)dlg.showModal();dlg.scrollTop=0;return true}
function close(){if(dlg.open)dlg.close()}
dlg.addEventListener('click',e=>{if(e.target===dlg||e.target.closest('#hlX'))return close();const n=at,was=live()?.scores[n];if(e.target.closest('[data-hl=c],[data-hl=op],[data-hl=os]'))mark(n);
  click(e,n,saved=>{if(!saved)return draw();close();
    const L=live(),c=W.__cc;if(L.holes.every(h=>L.scores[h.n]!=null)){if(was==null)setTimeout(()=>W.__ccFinish?.open(L),350);else R().scored?.(n);return}
    const nx=L.holes[L.holes.findIndex(h=>h.n===n)+1];if(was==null&&S()?.hole===n&&nx&&L.scores[nx.n]==null)c.goHole?.(L.course,nx.n);R().scored?.(n)})});

/* phone, on the green: the big button logs the hole instead of opening the putting panel; putt by putt stays in Details */
{const b=Q('#mcLog'),old=b?.onclick;if(b)b.onclick=e=>{if(S()?.lastRes?.[0]?.putt&&live()?.course===S()?.course?.id&&open())return;return old?.call(b,e)}}

const w=(m,par)=>[m.x?'penalty':'',par>3&&m.f&&m.f!=='hit'?'tee shot '+m.f:'',m.g==='hit'?'green hit':m.g?'green missed '+m.g:''].filter(Boolean).join(', ');
W.__ccHole={open,html,click,calc,mark,undo,reset:()=>{oth=null},line(n){const L=live(),h=hole(L,n),s=L?.scores[n];if(s==null)return'';const p=L.putts?.[n],x=w(L.miss?.[n]||{},h.par);return`${s}${p!=null?`, ${p} putt${p===1?'':'s'}`:''}${x?', '+x:''}`}};
})();
