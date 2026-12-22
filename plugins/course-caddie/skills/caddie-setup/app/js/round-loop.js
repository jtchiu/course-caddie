/* The round as one clear loop (game design audit, Dec 22): plan the shot, log it, score the hole, see the result, go again.
   - One filled button at a time on the phone card. Off the green it is Log this shot; once the log knows the hole is over
     (holed, or putts saved) it is Score hole, and the hole sheet (js/hole-log.js) offers the logged score in one tap. Next shot stays, as the quiet way to look ahead.
   - Hole result: a score answers back for a few seconds (what it was, against the hole's target, what's next) with Undo,
     because the app has already moved to the next hole.
   - Three goals per round (js/round-goals.js) on Home, the scorecard and Finish round.
   Feedback is small on purpose: one short slide, none with reduced motion, words and shape as well as colour.
   window.__ccLoop={logged(n),goalsHtml(L,opt),goals(L)}. */
(()=>{
const Q=s=>document.querySelector(s),mq=matchMedia('(max-width:900px)'),G=window.__ccGoals;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=()=>window.__ccRound,C=()=>window.__cc,live=()=>{const L=R()?.live;return L&&!L.done?L:null};
document.head.insertAdjacentHTML('beforeend',`<style id="roundLoopCss">
.hr{position:absolute;z-index:4;left:50%;top:76px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;width:min(440px,calc(100% - 20px));padding:12px 8px 12px 16px;border-radius:18px;background:var(--panel);color:var(--ink);box-shadow:0 6px 24px #0003}
.hr[hidden]{display:none}
.hr>div{flex:1}.hr p{margin:0;font-size:14px;line-height:1.4;color:var(--mute)}.hr p.a{font-size:17px;line-height:1.3;color:var(--ink)}.hr p.a b{font-weight:600}
.hr .o{color:var(--bad)}.hr .u{color:var(--acc);font-weight:600}
.hr button{flex:none;min-height:44px;padding:0 16px;border:1px solid var(--line);border-radius:99px;background:transparent;color:var(--ink);font:inherit;font-weight:500;font-size:15px;cursor:pointer}
@media(prefers-reduced-motion:no-preference){.hr:not([hidden]){animation:hrIn .22s cubic-bezier(.2,.8,.3,1)}@keyframes hrIn{from{opacity:0;transform:translate(-50%,-8px)}}}
.gl3{margin-top:16px}.gl3 h4{margin:0 0 2px;font-size:14px;font-weight:600;color:var(--ink)}
.gl3 ul{list-style:none;margin:0;padding:0}.gl3 li{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:10px;align-items:center;min-height:44px;font-size:15px;line-height:1.35}
.gl3 li+li{border-top:1px solid var(--line)}
.gl3 svg{width:22px;height:22px;display:block}.gl3 .s{font-size:13px;color:var(--mute);white-space:nowrap}.gl3 .missed .s{color:var(--bad)}.gl3 .done .s{color:var(--acc);font-weight:600}
.gl3 .wsHole{margin:2px 0}
@media(max-width:900px){
 .mcTb.go{background:var(--over);color:var(--ink)}
 #mcLog{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
 #rpScore:not(.q){background:transparent;color:var(--ink);border:1px solid var(--line)}
 .rpRow button{min-height:44px}
 /* a ball waiting for OK is the next thing to do: Log goes quiet and the score strip makes room */
 #mc:has(#qpM .qpN) #mcLog{background:transparent;border-color:var(--line);color:var(--ink)}
 #mc:has(#qpM .qpN) #rpStrip{display:none}
 body.rlScore #rpScore:not(.q){background:var(--acc);border-color:var(--acc);color:var(--accInk)}
 body.rlScore #mcLog{background:transparent;border-color:var(--line);color:var(--ink)}
}
</style>`);

/* ---------- what the logs already know ---------- */
const putts=()=>{try{return JSON.parse(localStorage.getItem('cc_putts')||'[]')}catch(e){return[]}};
function logged(n){const L=live(),rr=window.__ccRR;if(!L||!rr)return null;const hk=(L.date+'_'+L.course+'_'+n).replace(/[^\w-]/g,'_');
  return G.logged(rr.holeShots(hk),putts().find(p=>p.id===hk))}

/* ---------- which button is the next thing to do ---------- */
let was='';
function next(){const L=live(),n=C()?.S?.hole,ok=!!L&&L.course===C()?.S?.course?.id&&L.scores[n]==null,g=ok?logged(n):null;
  document.body.classList.toggle('rlScore',!!g);
  /* the putting log's Next hole used to leave the hole without a score: it now saves the one the log adds up to */
  const nb=Q('#plog [data-k=next]');if(nb&&g){const t=`Score ${g.score}, next hole`;if(nb.textContent!==t){nb.textContent=t;nb.dataset.rl=g.score;nb.dataset.rp=g.putts}}
  const k=g?n+':'+g.score:'';if(k===was)return;was=k;
  if(g){/* the hole is over: back to the card, where Score hole is now the filled button. The putting sheet stays up (it has its own score button) */
    if(!g.putts&&mq.matches&&document.body.classList.contains('mc-side'))Q('#mcDone')?.click();const mc=Q('#mc');if(mc)mc.scrollTop=0}}
let t=0;const soon=()=>{clearTimeout(t);t=setTimeout(next,60)};
addEventListener('cc:shots',soon);addEventListener('cc:roundDone',soon);if(Q('#plog'))new MutationObserver(soon).observe(Q('#plog'),{childList:true});
document.addEventListener('click',e=>{const b=e.target.closest('#plog [data-rl]'),L=live(),n=C()?.S?.hole;if(!b||!L||L.scores[n]!=null)return;e.preventDefault();e.stopImmediatePropagation();
  if(mq.matches)Q('#mcDone')?.click();window.__ccHole?.mark(n);R().score(n,+b.dataset.rl,+b.dataset.rp);const M=live();if(M&&M.holes.every(h=>M.scores[h.n]!=null))setTimeout(()=>window.__ccFinish?.open(M),350)},true);
document.addEventListener('click',e=>{
  if(e.target.closest('#plog,#stM,#slog'))soon()},true);
if(Q('#hNum'))new MutationObserver(soon).observe(Q('#hNum'),{childList:true,characterData:true,subtree:true});

/* ---------- hole result ---------- */
Q('.mapwrap')?.insertAdjacentHTML('beforeend','<div class="hr" id="hr" role="status" hidden><div></div><button type="button">Undo</button></div>');
const hr=Q('#hr');let ht=0,of=null;
const hide=()=>{clearTimeout(ht);if(hr)hr.hidden=true;of=null};
const cap=s=>s[0].toUpperCase()+s.slice(1);
addEventListener('cc:holeScored',e=>{const L=live();if(!hr||!L)return;const{n,v,h}=e.detail,all=L.holes.every(x=>L.scores[x.n]!=null);if(all)return hide();/* Finish round opens instead */
  const d=v-Math.round(h.t),now=C()?.S?.hole,nx=now!==n?L.holes.find(x=>x.n===now):null,key=nx&&L.keys?.find(k=>k.n===nx.n),w=nx&&R().tgtWord(nx.t,nx.par);
  const A=G.goals(L),B=G.goals({...L,scores:{...L.scores,[n]:undefined}}),met=A.find((g,i)=>g.state==='done'&&B[i].state!=='done');
  hr.firstElementChild.innerHTML=`<p class="a"><b>Hole ${n}: ${v}, ${esc(R().nm(v,h.par))}.</b> <span class="${d>0?'o':d<0?'u':''}">${d===0?'On target':Math.abs(d)+(d>0?' over':' under')+' target'}</span></p>`+
    (met?`<p>Goal met: ${esc(met.text.replace(/^./,c=>c.toLowerCase()))}.</p>`:'')+
    (nx?`<p>${key?(key.kind==='danger'?`Next, hole ${nx.n}, a hard one: ${w} is fine.`:`Next, hole ${nx.n}: your best chance today.`):`Next, hole ${nx.n}: ${w} is on target.`}</p>`:'');
  hr.hidden=true;void hr.offsetWidth;hr.hidden=false;of=n;clearTimeout(ht);ht=setTimeout(hide,8000)});
hr?.lastElementChild.addEventListener('click',()=>{const L=live(),n=of;hide();if(!L||n==null)return;const at=window.__ccHole?.undo(n);if(at&&C().S.hole!==at)C().goHole?.(L.course,at)});/* back to where the score was tapped */
/* it steps aside as soon as you do something else on the map */
Q('#map')?.addEventListener('pointerdown',()=>{if(!hr?.hidden)hide()});
document.addEventListener('click',e=>{if(!hr?.hidden&&e.target.closest('#hPrev,#hNext,.holebar button,#mcLog,#mcNextBtn,#mcMenuBtn,nav.rail'))hide()});

/* ---------- goals ---------- */
const ICO={open:'<circle cx="11" cy="11" r="8.5" fill="none" stroke="var(--mute)" stroke-width="1.6"/>',
  done:'<circle cx="11" cy="11" r="9.5" fill="var(--acc)"/><path d="M6.8 11.4l2.8 2.8 5.4-6" fill="none" stroke="var(--accInk)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  missed:'<circle cx="11" cy="11" r="8.5" fill="none" stroke="var(--bad)" stroke-width="1.6"/><path d="M8 8l6 6M14 8l-6 6" stroke="var(--bad)" stroke-width="1.8" stroke-linecap="round"/>'};
function goalsHtml(L,o={}){const A=G.goals(L);if(!A.length)return'';const done=A.filter(g=>g.state==='done').length,fin=o.fin;
  /* o.link: hole numbers become buttons (Home) */
  const txt=g=>o.link&&g.holes.length?esc(g.pre)+g.holes.map(n=>`<button type="button" class="wsHole" data-ws-hole="${n}" aria-label="Hole ${n}">${n}</button>`).join(' and '):esc(g.text);
  return`<div class="gl3"><h4>${fin?`${done} of ${A.length} goals met`:'Goals for this round'}</h4><ul>${A.map(g=>{const st=fin&&g.state==='open'?'Not finished':g.state==='done'?'Met':g.state==='missed'?(g.kind==='doubles'?(fin?g.note.replace('so far','made'):g.note):'Missed'):g.note;
    return`<li class="${g.state}"><svg viewBox="0 0 22 22" aria-hidden="true">${ICO[g.state]}</svg><span>${txt(g)}</span><span class="s">${esc(st)}</span></li>`}).join('')}</ul></div>`}
window.__ccLoop={logged,goals:L=>G.goals(L),goalsHtml};
dispatchEvent(new Event('cc:plan'));/* Home may have drawn before this loaded */
soon()})();
