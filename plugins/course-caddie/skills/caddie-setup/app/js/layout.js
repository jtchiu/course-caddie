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
const BY_ID={gEmpty:'sum',hpCard:'sum',goal:'trends',gKpi:'sum',rcCard:'last',dayCard:'last',rvCard:'last',stCard:'last',tkCard:'last',tkMon:'practice',trCard:'last',pp:'practice',sfCard:'practice',swCard:'practice',sdCard:'practice',pgCard:'trends',pCard:'putting',sgnCard:'putting',pwCard:'putting',gnCard:'putting'};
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
  QA('.gnav button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.sec===k)));
  if(scroll){const nav=Q('.gnav'),r=nav.getBoundingClientRect();if(r.top<0||r.top>innerHeight)nav.scrollIntoView({block:'start'})}}
function navInit(){
  const wrap=Q('#game .wrap'),row=wrap&&(wrap.querySelector(':scope>#b18Msg')||wrap.querySelector(':scope>.row'));if(!row||Q('.gnav'))return;
  row.insertAdjacentHTML('afterend',`<div class="gnav" role="tablist" aria-label="My game sections">${SECS.map(([k,l,sh])=>`<button type="button" role="tab" data-sec="${k}" aria-selected="false"${sh?` aria-label="${l}"`:""}>${sh?`<span class="gl">${l}</span><span class="gs" aria-hidden="true">${sh}</span>`:l}</button>`).join('')}</div>`);
  const nav=Q('.gnav');
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-sec]');if(b)setSec(b.dataset.sec,true)});
  nav.addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;const B=QA('.gnav button'),i=B.indexOf(document.activeElement);if(i<0)return;const n=B[(i+(e.key==='ArrowRight'?1:B.length-1))%B.length];n.focus();setSec(n.dataset.sec,false);e.preventDefault()});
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
let tries=0;const t=setInterval(()=>{init();if(++tries>20||(Q('.gnav')&&Q('#howBox')&&Q('#mc')?.dataset.lay))clearInterval(t)},500);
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
  ['This round',['[data-fr]','[data-rp]','[data-go=plan]','[data-pg]','[data-pgj]','[data-p3t]','[data-go=cond]','[data-go=course]','[data-go=tee]','[data-qpt]']],
  ['Before you tee off',['[data-rc-open]','[data-pw-open]','[data-off]']],
  ['GPS and map fixes',['[data-go=gps]','[data-gpscheck]','[data-hfix=tee]','[data-hfix=green]']],
  ['Other pages',['[data-ws]','[data-tv]','[data-pm-menu]','[data-go=bag]','[data-go=game]','[data-go=ask]','[data-go=data]','[data-onb]']]];
function sortMenu(){
  const ul=Q('#mcMenu ul');if(!ul)return;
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
</style>`);
document.addEventListener('click',e=>{if(e.target.closest('#mcMenuBtn'))sortMenu()},true);
})();
