/* Layout layer from the Dec 10 design audit. Loaded after every other module.
   My game: one long column of a dozen cards becomes five sections behind a sticky tab row
   (Summary, Last round, Practice, Trends, Putting). Cards are tagged by id, so modules keep inserting
   where they always did; a card this file does not know lands in Summary.
   Phone round view: while a logged shot waits for its finish tap, the "Or hit" row steps aside so the map keeps its room.
   Small fixes: the options-table explainer folds away, sentence-case labels, chip rows fade at the edge. */
(()=>{
const Q=s=>document.querySelector(s),QA=s=>[...document.querySelectorAll(s)];
const LSK='cc_gsec';
const css=`
.gnav{position:sticky;top:0;z-index:6;display:flex;gap:2px;margin:14px 0 18px;padding:6px 0 0;background:var(--bg);border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none}
.gnav::-webkit-scrollbar{display:none}
.gnav button{display:inline-flex;align-items:center;flex:none;min-height:44px;padding:0 14px;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;background:transparent;color:var(--mute);font:inherit;font-size:15px;font-weight:500;cursor:pointer;white-space:nowrap}
.gnav button:hover{color:var(--ink)}.gnav .gs{display:none}
.gnav button[aria-selected=true]{color:var(--ink);border-bottom-color:var(--acc)}
.gnav button:focus-visible{outline:2px solid var(--acc);outline-offset:-4px;border-radius:8px}
#game[data-sec] [data-g]{scroll-margin-top:64px}
#game[data-sec=sum] [data-g]:not([data-g=sum]),#game[data-sec=last] [data-g]:not([data-g=last]),#game[data-sec=practice] [data-g]:not([data-g=practice]),#game[data-sec=trends] [data-g]:not([data-g=trends]),#game[data-sec=putting] [data-g]:not([data-g=putting]){display:none!important}
#game[data-sec=last] #gWinL,#game[data-sec=last] #gCmpL,#game[data-sec=putting] #gWinL,#game[data-sec=putting] #gCmpL{display:none}
#game #gBody>[data-g]+[data-g],#game .wrap>[data-g]+[data-g]{margin-top:16px}
#game #gBody>[data-g]:first-child{margin-top:0}
#howBox{margin:4px 0 0;font-size:14px;color:var(--mute)}
#howBox summary{cursor:pointer;padding:6px 0;width:max-content}
#howBox summary:hover{color:var(--ink)}
#howBox #howNote{margin:4px 0 0}
@media(max-width:900px){#howBox{order:5}body.mc-side #howBox{order:7}}
.gpk,.rpK .w,.cpH{text-transform:none!important;letter-spacing:0!important;font-size:13px!important}
.rpBar .btn{white-space:nowrap}
#game .card select{max-width:100%}
@media(min-width:901px) and (max-width:1280px){.bag{grid-template-columns:minmax(0,1fr)}.bag .fig{min-height:420px}}
#bagRows .pill{display:block;width:max-content;margin:2px 0 0}
@media(max-width:380px){.gnav button{font-size:14px;padding:0 6px}}
@media(max-width:600px){.gnav{gap:0}.gnav button{padding:0 7px;font-size:14.5px}.gnav .gl{display:none}.gnav .gs{display:inline!important}.gnav button:first-child{padding-left:2px}.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.kpis>:last-child:nth-child(odd){grid-column:1/-1}}
@media(max-width:900px){
 .mcAlts,#stM .stTags{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent)}
 .mc.mcWait .mcAlts{display:none}
}
/* ---- design audit 2 (Dec 11) ---- */
@media(min-width:601px){.gnav .gl{display:inline;margin:0}}
input[type=checkbox],input[type=radio]{accent-color:var(--acc)}
.side:has(#alts:empty) .alts,.side:has(#alts:empty) #howBox{display:none}
#plog,#slog{scroll-margin-top:72px}
@media(max-width:900px){#planBtn{display:none!important}}
@media(min-width:901px) and (max-width:1700px){.tools{gap:6px}.tools .btn{padding:0 12px;min-height:40px;font-size:15px}}
#game .card p,#game .plan li,#game .wrap>p,#data .card>p,#ask .wrap>p{max-width:78ch}
#ppSplit{flex-wrap:wrap}#ppSplit span{min-width:fit-content}
#gnCard h3{margin:0 0 10px!important}
.akLog[hidden]~.akNote{margin-top:16px}
@media(max-width:520px){#pwDlg[open]{display:flex;flex-direction:column}#pwDlg .pw{flex:1 0 auto}}
@media(max-width:600px){.sgT thead{display:none}.sgT,.sgT tbody{display:block}.sgT tr{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));padding:10px 0;border-top:1px solid var(--line)}.sgT td{border:0!important;padding:2px 4px 2px 0!important;text-align:left!important;white-space:normal}.sgT td:first-child{grid-column:1/-1;padding-bottom:6px!important}.sgT td:nth-child(n+2)::before{display:block;font-size:12px;color:var(--mute);font-weight:400}.sgT td:nth-child(2)::before{content:'Tee'}.sgT td:nth-child(3)::before{content:'Approach'}.sgT td:nth-child(4)::before{content:'Short'}.sgT td:nth-child(5)::before{content:'Putting'}.sgT td:nth-child(6)::before{content:'Total'}}`;
document.head.insertAdjacentHTML('beforeend',`<style id="layoutCss">${css}</style>`);

/* ---------- My game sections ---------- */
const SECS=[['sum','Summary'],['last','Last round','Round'],['practice','Practice'],['trends','Trends'],['putting','Putting']];
const BY_ID={gEmpty:'sum',fcCard:'sum',dcCard:'sum',fcRest:'practice',cgCard:'practice',srCard:'practice',lsCard:'practice',hmCard:'putting',hpCard:'sum',goal:'trends',gKpi:'sum',rcCard:'last',dayCard:'last',rvCard:'last',stCard:'last',tkCard:'last',tkMon:'practice',trCard:'last',pp:'practice',sfCard:'practice',swCard:'practice',sdCard:'practice',pgCard:'trends',pCard:'putting',sgnCard:'putting',pwCard:'putting',gnCard:'putting'};
const BY_CHILD=[['#gSg','sum'],['#gPlan','sum'],['#gTrend','trends'],['#gMiss','trends'],['#gCourses','trends']];
function secOf(el){
  if(BY_ID[el.id])return BY_ID[el.id];
  for(const[s,g]of BY_CHILD)if(el.querySelector(s))return g;
  if(el.closest('#gBody'))return'sum';
  return el.matches('.card,[class*=card],[id$=Card]')?'sum':null}
function tag(){
  const wrap=Q('#game .wrap');if(!wrap)return;
  for(const el of wrap.children){
    if(el.id==='gBody'){for(const c of el.children){const g=secOf(c);if(g&&c.dataset.g!==g)c.dataset.g=g}continue}
    if(el.matches('h2,.row,.gnav,#gSub,#b18Msg')||el.tagName==='INPUT')continue;
    const g=secOf(el);if(g&&el.dataset.g!==g)el.dataset.g=g}}
function setSec(k,scroll){
  const game=Q('#game');if(!game||!SECS.some(s=>s[0]===k))return;
  game.dataset.sec=k;try{localStorage.setItem(LSK,k)}catch(e){}
  QA('#game .gnav button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.sec===k)));
  if(scroll){const nav=Q('#game .gnav'),r=nav.getBoundingClientRect();if(r.top<0||r.top>innerHeight)nav.scrollIntoView({block:'start'})}}
function navInit(){
  const wrap=Q('#game .wrap'),row=wrap&&(wrap.querySelector(':scope>#b18Msg')||wrap.querySelector(':scope>.row'));if(!row||Q('#game .gnav'))return;
  row.insertAdjacentHTML('afterend',`<div class="gnav" role="tablist" aria-label="My game sections">${SECS.map(([k,l,sh])=>`<button type="button" role="tab" data-sec="${k}" aria-selected="false"${sh?` aria-label="${l}"`:""}>${sh?`<span class="gl">${l}</span><span class="gs" aria-hidden="true">${sh}</span>`:l}</button>`).join('')}</div>`);
  const nav=Q('#game .gnav');
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-sec]');if(b)setSec(b.dataset.sec,true)});
  nav.addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;const B=QA('#game .gnav button'),i=B.indexOf(document.activeElement);if(i<0)return;const n=B[(i+(e.key==='ArrowRight'?1:B.length-1))%B.length];n.focus();setSec(n.dataset.sec,false);e.preventDefault()});
  let k='sum';try{k=localStorage.getItem(LSK)||'sum'}catch(e){}
  tag();setSec(k,false);
  new MutationObserver(tag).observe(wrap,{childList:true,subtree:false});
  const gb=Q('#gBody');if(gb)new MutationObserver(tag).observe(gb,{childList:true});
  window.__ccSec=setSec}

/* A link elsewhere that scrolls to a My game card opens that card's section first. */
const origSIV=Element.prototype.scrollIntoView;
Element.prototype.scrollIntoView=function(...a){const c=this.closest&&this.closest('#game [data-g]');if(c&&Q('#game')?.dataset.sec&&Q('#game').dataset.sec!==c.dataset.g)setSec(c.dataset.g,false);return origSIV.apply(this,a)};

/* ---------- Play panel: fold the options-table explainer ---------- */
function howInit(){
  const p=Q('#howNote');if(!p||Q('#howBox'))return;
  const d=document.createElement('details');d.id='howBox';d.innerHTML='<summary>How to read this table</summary>';
  p.before(d);d.append(p)}

/* ---------- Phone: hide "Or hit" while a logged shot waits for its finish ---------- */
function waitSync(){
  const mc=Q('#mc'),m=Q('#stM');if(!mc)return;
  const waiting=!!(m&&m.querySelector('.stTags')&&/ logged\./.test(m.querySelector('.sth')?.textContent||''));
  mc.classList.toggle('mcWait',waiting)}
function phoneInit(){
  const mc=Q('#mc');if(!mc||mc.dataset.lay)return;mc.dataset.lay='1';
  new MutationObserver(waitSync).observe(mc,{childList:true,subtree:true,characterData:true});waitSync()}

function init(){navInit();howInit();phoneInit()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
let tries=0;const t=setInterval(()=>{init();if(++tries>20||(Q('#game .gnav')&&Q('#howBox')&&Q('#mc')?.dataset.lay))clearInterval(t)},500);
})();

/* ---------- design audit 3 (Dec 12): on-course phone + desktop research ----------
   1. Touch: a dialog opens focused on itself, not on its first field (Partners and games
      put the cursor in the Index box, which pops the keyboard over the games).
   2. Phone menu: grouped by when you need it, round actions first; Trips/Practice/Home go
      to the bottom with the other pages. Re-sorted on every open, so late inserts land too.
   3. Desktop Hole by hole: "Today" leaves the
      map toolbar there (the brief and Simulate cover it), so the toolbar keeps one row. */
(()=>{
const Q=s=>document.querySelector(s);
if(matchMedia('(pointer:coarse)').matches&&window.HTMLDialogElement){
  const sm=HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal=function(...a){
    const r=sm.apply(this,a);
    if(!this.querySelector('[autofocus]')){const ae=document.activeElement;
      if(ae&&ae!==this&&this.contains(ae)){if(!this.hasAttribute('tabindex'))this.tabIndex=-1;this.classList.add('a3f');this.focus({preventScroll:true})}}
    return r};
  document.head.insertAdjacentHTML('beforeend','<style>dialog.a3f:focus{outline:none}</style>')}

const GROUPS=[
  ['This round',['[data-sc-open]','[data-rp]','[data-go=plan]','[data-pg]','[data-p3t]','[data-go=cond]','[data-go=course]','[data-go=tee]','[data-qpt]','[data-fr]']],
  ['Before you tee off',['[data-rc-open]','[data-pw-open]','[data-off]']],
  ['GPS and map fixes',['[data-go=gps]','[data-gpscheck]','[data-hfix=tee]','[data-hfix=green]']],
  ['Off the course',['[data-mt]','[data-onb]']]];
/* the tab bar and All tools (js/app-nav.js) hold every page, so this menu keeps to the round */
const IN_TABS='[data-ws],[data-go=bag],[data-go=game],[data-go=ask],[data-go=data]:not([data-onb]),[data-dc-add],[data-tv],[data-pm-menu],[data-pgj]';
function sortMenu(){
  const ul=Q('#mcMenu ul');if(!ul)return;
  for(const b of ul.querySelectorAll(IN_TABS))b.parentElement.remove();
  const used=new Set(),out=[];
  for(const [name,sels] of GROUPS){
    const lis=[];for(const s of sels)for(const b of ul.querySelectorAll(':scope>li>'+s)){const li=b.parentElement;if(!used.has(li)){used.add(li);lis.push(li)}}
    if(lis.length)out.push([name,lis])}
  /* anything no group names stays, in its old order, at the end of "This round" */
  const rest=[...ul.children].filter(li=>!used.has(li)&&!li.classList.contains('sep')&&!li.classList.contains('mcGh')&&li.querySelector('button,a'));
  if(out[0])out[0][1].push(...rest);
  const tail=[...ul.children].filter(li=>!used.has(li)&&!rest.includes(li)&&!li.classList.contains('sep')&&!li.classList.contains('mcGh'));
  ul.querySelectorAll(':scope>li.sep,:scope>li.mcGh').forEach(li=>li.remove());
  out.forEach(([name,lis],i)=>{const h=document.createElement('li');h.className='mcGh';h.setAttribute('aria-hidden','true');h.textContent=name;if(i)h.classList.add('mcGs');ul.append(h,...lis)});
  ul.append(...tail)}
document.head.insertAdjacentHTML('beforeend',`<style>
.mcMenu li.mcGh{font-size:13px;font-weight:600;color:var(--mute);padding:10px 14px 4px}
.mcMenu li.mcGh.mcGs{border-top:1px solid var(--line);margin-top:6px;padding-top:14px}
@media(min-width:901px){body.rs.rs-hole #rpBtn{display:none}}
/* ---- one navigation on phones: the tab bar stays on Play, Home and Trips too ---- */
@media(max-width:900px){
 :root{--safeB:env(safe-area-inset-bottom,0px);--tabH:calc(65px + var(--safeB))}
 /* the Claude app shows this page down to the glass without passing on the home bar's inset: keep the tabs above it */
 :root.homeBar{--safeB:max(20px,env(safe-area-inset-bottom,0px))}
 .rail{padding:4px 4px calc(4px + var(--safeB));gap:2px}
 .rail button{min-height:56px;padding:6px 0;gap:3px;min-width:0}
 main{padding-bottom:calc(var(--tabH) + 12px)}
 body.mc-play .rail{display:flex}
 body.mc-play #play.on{bottom:var(--tabH)}
 body.mc-play .mcFoot{padding-bottom:12px}
 body.mc-play .mc:has(>.mcFoot[hidden]),body.mc-play.mc-p3 .mc{padding-bottom:16px}
 #ws,#pm,#tv{bottom:var(--tabH)}
}
</style>`);
document.addEventListener('click',e=>{if(e.target.closest('#mcMenuBtn'))sortMenu()},true);
})();


/* ---------- UI/UX audit (Dec 18) ----------
   1. My bag on phones: one long page becomes five sections behind the same tab row My game uses
      (Distances, Vs course, Wedges, Grass, Curve). Wider screens keep the two-column page.
   2. Method paragraphs: the first sentence stays, the rest folds behind "How this works" (window.__ccFold(el)
      for modules that draw their own). The text is still the module's: it is moved, never rewritten.
   3. Tables wider than their card: the first column stays put and the right edge fades while there is more. */
(()=>{
const Q=s=>document.querySelector(s),QA=s=>[...document.querySelectorAll(s)];
document.head.insertAdjacentHTML('beforeend',`<style id="uxCss">
details.how{font-size:14px;color:var(--mute);margin:6px 0 0;max-width:78ch}
details.how>summary{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 2px;cursor:pointer;color:var(--acc);font-weight:500;list-style:none;border-radius:8px}
details.how>summary::-webkit-details-marker{display:none}
details.how>summary::after{content:"";width:7px;height:7px;border-right:1.8px solid currentColor;border-bottom:1.8px solid currentColor;transform:translateY(-2px) rotate(45deg)}
details.how[open]>summary::after{transform:translateY(2px) rotate(225deg)}
details.how>summary:hover{color:var(--ink)}
details.how>.howB{margin:0 0 8px;line-height:1.5}
details.how>.howB>:first-child{margin-top:0}
.howLead{margin-bottom:0!important}
/* native pickers wear the same field as text inputs */
input[type=date],input[type=time],input[type=month],input[type=datetime-local]{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:8px 12px;min-height:44px;color:var(--ink);box-sizing:border-box;-webkit-appearance:none;appearance:none}
input[type=date]::-webkit-date-and-time-value{text-align:left}
input[type=date]::-webkit-calendar-picker-indicator{opacity:.6;cursor:pointer;padding:4px;margin-right:-4px}
select{-webkit-appearance:none;appearance:none;padding-right:36px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8' fill='none' stroke='%237b7a70' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M1.5 1.5 6 6l4.5-4.5'/%3E%3C/svg%3E")!important;background-repeat:no-repeat!important;background-position:right 13px center!important;text-overflow:ellipsis;cursor:pointer}
select[multiple],select[size]:not([size="1"]){background-image:none!important;padding-right:12px}
select:focus-visible,input[type=date]:focus-visible,input[type=time]:focus-visible{outline:2px solid var(--acc);outline-offset:1px}
.bnav{display:none}
.gnav button[hidden]{display:none}
@media(max-width:900px){
 .bnav{display:flex}
 #bag[data-sec=dist] [data-b]:not([data-b=dist]),#bag[data-sec=gap] [data-b]:not([data-b=gap]),#bag[data-sec=wedges] [data-b]:not([data-b=wedges]),#bag[data-sec=grass] [data-b]:not([data-b=grass]),#bag[data-sec=curve] [data-b]:not([data-b=curve]){display:none!important}
 #bag[data-sec] .wrap>.card[data-b]{margin-top:0!important}
 #bag[data-sec] .wrap>.card[data-b]~.card[data-b]{margin-top:16px!important}
 #bag .row select{max-width:100%}
 #bag input[type=range]{min-height:44px}
 #ws button:not(.wsTodo):not([role=tab]):not(.wsHole),.crow .btn{min-height:44px!important}
 #tmxBox a{display:inline-flex;align-items:center;min-height:44px}
 .t.sess td:nth-child(3){padding:0!important;cursor:pointer}.t.sess td:nth-child(3) input{width:24px!important;height:24px!important;min-height:0;margin:10px;pointer-events:none}
 /* wide tables: the name column stays, the edge fades while there is more to the right */
 .scroll table.t th:first-child,.scroll table.t td:first-child{position:sticky;left:0;z-index:1;background:var(--panel);box-shadow:1px 0 0 var(--line)}
 .scroll table.t tr.sel td:first-child{background:var(--soft)}
 #bagRows input.oc{min-height:44px;width:64px}
 /* Dec 23: My bag was 4,700px on a phone. The numbers come first: with clubs loaded, the shot count and its method note go under the
    cards and only on Distances; a shorter chart; one line a club (the course-shot count is in the note under the table) */
 #bag:has(#bagRows tr) .wrap{display:flex;flex-direction:column}
 #bag:has(#bagRows tr) .wrap>*{flex:none;min-width:0}
 #bag:has(#bagRows tr) .wrap>h2{margin-bottom:0}
 #bag:has(#bagRows tr) #bagSub{order:8;margin:18px 0 0}#bag:has(#bagRows tr) #bagSub+details.how{order:9}
 #bag:has(#bagRows tr):not([data-sec=dist]) :is(#bagSub,#bagSub+details.how){display:none}
 #bag .fig{min-height:320px}
 #bagRows .pill{display:none}
 #bagRows td{padding-block:2px}
 #bag .bag .t :is(th,td){padding-inline:5px}#bag .bag .t :is(th:not(:first-child),td:first-child){white-space:normal}#bag .bag .t th{vertical-align:bottom}
 #wmCard .t{width:100%;table-layout:fixed}#wmCard .t :is(th,td){padding-inline:3px;white-space:normal}#wmCard .t td{font-size:15px}
 #wmPlan details.how{color:var(--ink);font-size:inherit}
 .scroll.ovf{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 36px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 36px),transparent)}
}
</style>`);

/* ---- fold: first sentence + "How this works" ---- */
function split(t){const m=t.match(/^[\s\S]{24,}?[.!?](?=\s+\S)/);return m?[m[0],t.slice(m[0].length).trim()]:null}
function fold(el,o={}){if(!el||el.__fold)return;el.__fold=1;
  const d=document.createElement('details');d.className='how';d.innerHTML=`<summary>${o.label||'How this works'}</summary><div class="howB"></div>`;
  const body=d.firstElementChild.nextElementSibling;let busy=false,lead=null;
  const run=()=>{if(busy)return;
    const kids=el.children.length>0,txt=el.textContent.trim(),parts=!o.all&&!kids?split(txt):null;
    if(lead!==null&&txt===lead){if(d.hidden!==el.hidden)d.hidden=el.hidden;return}
    busy=true;lead=null;
    if(o.all||kids){/* keep markup: the whole block goes inside */
      if(!d.contains(el)){el.before(d);body.append(el)}d.hidden=!txt}
    else if(parts&&parts[1].length>60){lead=parts[0];el.textContent=lead;el.classList.add('howLead');body.textContent=parts[1];if(d.previousElementSibling!==el)el.after(d);d.hidden=false}
    else{el.classList.remove('howLead');d.hidden=true;if(!d.isConnected)el.after(d)}
    if(el.hidden)d.hidden=true;
    queueMicrotask(()=>{mo.takeRecords();busy=false})};
  const mo=new MutationObserver(run);mo.observe(el,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['hidden']});run()}
window.__ccFold=fold;
const FOLDS=[['#bagSub'],['#gSub'],['#bag .bag .card>p.muted:not([id])'],['#grCard>p.muted'],['#grBody>p.muted',{all:1}],['#rlCard>p.muted'],['#gapCard>p.muted'],['#wmSub'],['#curveSub'],['#curveNote'],
  ['#rsSim p.rsM'],['#dimCard .dimMain>p.muted'],['#data .grid2 p.muted:not([id])'],['#gEmpty .empty-note'],['.mcCmp>p',{label:'How to read this'}]];
function foldAll(){for(const [sel,o] of FOLDS)for(const el of QA(sel))if(!el.closest('details.how')&&el.textContent.trim().length>150)fold(el,o)}

/* ---- My bag sections (phones) ---- */
const SECS=[['dist','Distances'],['gap','Vs course'],['wedges','Wedges'],['grass','Grass'],['curve','Curve']];
const BY={gapCard:'gap',wmCard:'wedges',grCard:'grass',rlCard:'grass',curveCard:'curve'};
function tagBag(){const w=Q('#bag .wrap');if(!w)return;
  for(const el of w.children){if(el.matches('h2,#bagSub,.bnav,details.how'))continue;const g=BY[el.id]||'dist';if(el.dataset.b!==g)el.dataset.b=g}
  const wm=Q('#wmCard'),tab=Q('.bnav [data-bsec=wedges]');if(tab){if(tab.hidden!==!!wm?.hidden)tab.hidden=!!wm?.hidden;if(tab.hidden&&Q('#bag').dataset.sec==='wedges')setBag('dist')}}
function setBag(k,scroll){const bag=Q('#bag');if(!bag||!SECS.some(s=>s[0]===k))return;bag.dataset.sec=k;try{localStorage.setItem('cc_bsec',k)}catch(e){}
  QA('.bnav button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.bsec===k)));
  if(scroll){const nav=Q('.bnav'),r=nav.getBoundingClientRect();if(r.top<0)nav.scrollIntoView({block:'start'})}
  requestAnimationFrame(hints)}
function bagNav(){const w=Q('#bag .wrap'),row=w?.querySelector(':scope>.row');if(!row||Q('.bnav'))return;
  (w.querySelector(':scope>#bagSub')||w.querySelector('h2')).insertAdjacentHTML('afterend',`<div class="gnav bnav" role="tablist" aria-label="My bag sections">${SECS.map(([k,l])=>`<button type="button" role="tab" data-bsec="${k}" aria-selected="false">${l}</button>`).join('')}</div>`);
  const nav=Q('.bnav');
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-bsec]');if(b)setBag(b.dataset.bsec,true)});
  nav.addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;const B=QA('.bnav button:not([hidden])'),i=B.indexOf(document.activeElement);if(i<0)return;const n=B[(i+(e.key==='ArrowRight'?1:B.length-1))%B.length];n.focus();setBag(n.dataset.bsec,false);e.preventDefault()});
  let k='dist';try{k=localStorage.getItem('cc_bsec')||'dist'}catch(e){}
  tagBag();setBag(k,false);
  new MutationObserver(tagBag).observe(w,{childList:true,attributes:true,attributeFilter:['hidden'],subtree:true})}

/* ---- sideways-scroll hint ---- */
function hint(el){el.classList.toggle('ovf',el.scrollWidth-el.clientWidth-el.scrollLeft>8)}
function hints(){for(const el of QA('.scroll')){if(!el.__hint){el.__hint=1;el.addEventListener('scroll',()=>hint(el),{passive:true})}hint(el)}}
addEventListener('resize',hints);
Q('nav.rail')?.addEventListener('click',()=>setTimeout(()=>{foldAll();hints()},80));

/* ---- Data: one import zone (picker, what is loaded per source, the session list), then Profile, then Courses ---- */
document.head.insertAdjacentHTML('beforeend',`<style id="uxData">
#dimCard #ldCard{margin:16px 0 0}
#dimCard #ldCard>h3,#dimCard #ldCard>.ldIntro{display:none}
#dimCard .dimSess{margin-top:18px}.dimSess .few:has(.dimAll:not([hidden])) tbody tr:nth-child(n+9){display:none}.dimAll{margin:10px 0 4px}.dimSess td b{white-space:nowrap}
#dimCard .dimSess h4{margin:0 0 8px;font-size:15px;font-weight:600}
#dimCard .dimSess .card{margin-top:0;box-shadow:none}
#dimCard .dimSess #saveNote{margin-bottom:0}
#data .ldN,#data .dimList .r,#data .pill,#data small,#data .t th,#data label,#data .muted{font-size:max(12px,.8125rem)}
#data .dimMore summary,#data #dimHelp summary,#data .ldList summary,#data details.card>summary{min-height:44px;display:flex;align-items:center;width:auto;padding-top:0;padding-bottom:0}
#data .ldList summary::before,#data #dimHelp summary::before,#data .dimMore summary::before{content:"";flex:none;width:7px;height:7px;margin:0 10px 0 3px;border-right:1.8px solid currentColor;border-bottom:1.8px solid currentColor;transform:rotate(-45deg)}
#data .ldList details[open]>summary::before,#data #dimHelp[open]>summary::before,#data .dimMore[open]>summary::before{transform:rotate(45deg)}
#data .ldList summary,#data #dimHelp summary,#data .dimMore summary{list-style:none}
#data .ldList summary::-webkit-details-marker,#data #dimHelp summary::-webkit-details-marker,#data .dimMore summary::-webkit-details-marker{display:none}
.dnav{display:none}
#tmxBox>summary{padding:6px 0;line-height:1.4}
@media(min-width:901px){#data .wrap>#dimCard{grid-column:1/-1!important}#dimCard.uxOne{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:28px;align-items:start}#dimCard .dimSess{margin-top:0}}
@media(max-width:900px){
 .dnav{display:flex;margin-top:0}
 #data[data-sec=import] [data-d]:not([data-d=import]),#data[data-sec=profile] [data-d]:not([data-d=profile]),#data[data-sec=courses] [data-d]:not([data-d=courses]){display:none!important}
 #data .grid2>div>h2:first-child{margin-top:0}
}
</style>`);
const DSEC=[['import','Import'],['profile','Profile'],['courses','Courses']];
function setData(k){const d=Q('#data');if(!d||!DSEC.some(s=>s[0]===k))return;d.dataset.sec=k;QA('.dnav button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.dsec===k)));requestAnimationFrame(hints)}
window.__ccDataSec=setData;
function dataOne(){const w=Q('#data .wrap'),dim=Q('#dimCard'),ld=Q('#ldCard'),g=Q('#data .grid2');if(!w||!dim||!g)return;
  let side=dim.querySelector('.dimSide');
  if(!side){const m=document.createElement('div');m.className='dimMain';m.append(...dim.childNodes);side=document.createElement('div');side.className='dimSide';dim.append(m,side);dim.classList.add('uxOne')}
  if(ld&&!dim.querySelector('.dimMain').contains(ld)){ld.classList.remove('card');dim.querySelector('.dimMain').append(ld)}/* what's loaded sits under the import zone, so the two columns are about even */
  if(!Q('.dimSess')){const t=Q('#sessRows')?.closest('.card'),csv=Q('#csvIn');if(t&&csv){
    const box=document.createElement('div');box.className='dimSess';box.innerHTML='<h4>Range sessions in your bag</h4>';
    const row=csv.closest('.row'),p=row.previousElementSibling;
    box.append(Q('#importMsg'),t,Q('#saveNote'));side.append(box);
    t.insertAdjacentHTML('beforeend','<button type="button" class="btn dimAll" hidden></button>');const tb=Q('#sessRows'),ab=t.querySelector('.dimAll');t.classList.add('few');
    const cnt=()=>{const n=tb.rows.length;ab.hidden=n<=9;ab.textContent=t.classList.contains('few')?`Show all ${n} sessions`:'Show the latest 8'};
    ab.onclick=()=>{t.classList.toggle('few');cnt()};new MutationObserver(cnt).observe(tb,{childList:true});cnt();
    if(p?.matches('p.muted'))p.remove();row.hidden=true;row.style.display='none'}}
  if(!Q('.dnav')){w.insertAdjacentHTML('afterbegin',`<div class="gnav dnav" role="tablist" aria-label="Data sections">${DSEC.map(([k,l])=>`<button type="button" role="tab" data-dsec="${k}" aria-selected="false">${l}</button>`).join('')}</div>`);
    Q('.dnav').addEventListener('click',e=>{const b=e.target.closest('[data-dsec]');if(b)setData(b.dataset.dsec)});
    Q('.dnav').addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;const B=QA('.dnav button'),i=B.indexOf(document.activeElement);if(i<0)return;const n=B[(i+(e.key==='ArrowRight'?1:B.length-1))%B.length];n.focus();setData(n.dataset.dsec);e.preventDefault()});
    setData('import')}
  for(const el of w.children){if(el.matches('.dnav,.grid2'))continue;if(!el.dataset.d)el.dataset.d='import'}
  const [a,b]=g.children;if(a&&!a.dataset.d)a.dataset.d='profile';if(b&&!b.dataset.d)b.dataset.d='courses'}
/* anything that scrolls to a card on Data shows that card's section first */
const _siv=Element.prototype.scrollIntoView;
Element.prototype.scrollIntoView=function(...a){const d=this.closest?.('#data [data-d]');if(d&&Q('#data').dataset.sec!==d.dataset.d)setData(d.dataset.d);return _siv.apply(this,a)};

/* ---- map bar (wide screens): what a tap on the map does is one segmented control, actions sit apart,
        and the note about where the map came from folds behind an info button ---- */
document.head.insertAdjacentHTML('beforeend',`<style id="uxMap">
.tools .tSeg{display:flex;align-items:center;background:var(--over);border-radius:99px;padding:3px;gap:0}
.tools .tSeg .tLab{font-size:13px;color:var(--mute);padding:0 6px 0 12px;white-space:nowrap}
.tools .tSeg .btn{background:transparent;border-color:transparent;box-shadow:none;min-height:38px}
.tools .tSeg .btn[aria-pressed=true]{background:var(--acc);color:var(--accInk)}
.tools .tSeg+.btn{margin-left:8px}
.mapRow{pointer-events:none}.mapRow .mapInfo{pointer-events:auto}
.mapInfo{position:relative;display:none}
@media(min-width:901px){.mapInfo:not([hidden]){display:inline-flex}.mapfoot{display:flex;flex-direction:column;align-items:flex-start;gap:6px}.mapfoot .mapRow{display:flex;align-items:center;gap:6px;max-width:100%}}
.mapInfo>button{width:32px;height:32px;border-radius:50%;border:0;background:var(--over);color:var(--ink);font:600 15px/1 inherit;cursor:pointer;display:grid;place-items:center;position:relative}
.mapInfo>button::after{content:"";position:absolute;inset:-6px}
.mapInfo>button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.mapInfo>div{position:absolute;left:0;bottom:calc(100% + 8px);z-index:5;width:max-content;max-width:min(380px,60vw);padding:10px 14px;border-radius:12px;background:var(--panel);border:1px solid var(--line);box-shadow:0 6px 20px rgba(0,0,0,.14);font-size:13px;line-height:1.45;color:var(--ink)}
.mapInfo>div[hidden]{display:none}
</style>`);
const wide=matchMedia('(min-width:901px)');
function mapBar(){const tools=Q('.mapfoot .tools'),note=Q('#mapNote');if(!tools||!note||tools.querySelector('.tSeg'))return;
  const seg=document.createElement('div');seg.className='tSeg';seg.setAttribute('role','group');seg.setAttribute('aria-label','A tap on the map moves');
  tools.prepend(seg);seg.append(Q('#modeBall'),Q('#modePin'),Q('#modeAim'));
  const row=document.createElement('div');row.className='mapRow';note.before(row);
  row.innerHTML='<span class="mapInfo" hidden><button type="button" aria-label="About this map" aria-expanded="false" aria-controls="mapInfoT">i</button><div id="mapInfoT" role="note" hidden></div></span>';row.append(note);
  const inf=row.firstElementChild,btn=inf.firstElementChild,tip=inf.lastElementChild;
  const show=on=>{tip.hidden=!on;btn.setAttribute('aria-expanded',String(on))};
  btn.onclick=()=>show(tip.hidden);
  document.addEventListener('click',e=>{if(!inf.contains(e.target))show(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!tip.hidden){show(false);btn.focus()}});
  const strip=()=>{const c=window.__cc?.S?.course,src=(c?.note||'').trim();
    if(wide.matches&&src&&note.textContent.includes(src)){const t=note.textContent.replace(src,'').replace(/\s+/g,' ').trim();if(t!==note.textContent)note.textContent=t}
    const has=!!src&&wide.matches;if(inf.hidden===has)inf.hidden=!has;if(tip.textContent!==src)tip.textContent=src;if(!has)show(false)};
  new MutationObserver(strip).observe(note,{childList:true,characterData:true,subtree:true});strip()}

/* the whole "Use" cell toggles its checkbox (a 22px box is too small a target for a thumb) */
document.addEventListener('click',e=>{const td=e.target.closest?.('.t.sess td:nth-child(3)');const cb=td?.querySelector('input[type=checkbox]');if(!cb||e.target===cb)return;cb.checked=!cb.checked;cb.dispatchEvent(new Event('change',{bubbles:true}))});
function init(){bagNav();dataOne();mapBar();foldAll();hints()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
let n=0;const t=setInterval(()=>{init();if(++n>12)clearInterval(t)},500);
addEventListener('cc:plan',()=>setTimeout(init,60));
})();
