/* Mobile round view (phones, under 900px wide).
   IDEA: on the course you need four things: how far, which club, where to aim, what's left after.
   The hole fills the screen, one card answers those four, everything else waits behind "Details" and the menu.
   Desktop is untouched: every rule below sits inside the 900px media query, and the elements it adds are hidden above it.
   Reads the main app through window.__cc.S and the Play panel's own elements, and drives it by clicking the panel's own
   controls, so index.html needs no changes beyond loading this file. */
(()=>{
const Q=s=>document.querySelector(s),mq=matchMedia('(max-width:900px)');
const css=`
.mc,.mcMenu,.mcTop,.mcTools,.mcBar,.mcAimBar,.mcCmp{display:none}
@media(max-width:900px){
 body.mc-play .rail{display:none}
 body.mc-play main{padding-bottom:0}
 body.mc-play #play.on{display:flex;flex-direction:column;height:100dvh}
 body.mc-play .mapwrap{flex:1;height:auto;min-height:0}
 body.mc-play .mapfoot .tools{display:none}
 body.mc-play .mapfoot{top:68px;bottom:auto;left:12px;right:12px}
 body.mc-play .mapnote{font-size:12.5px;line-height:1.35;padding:0 10px;border-block:5px solid transparent;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:min(100%,460px)}
 body.mc-play .holebar{left:10px;top:max(10px,env(safe-area-inset-top,0px));right:64px;width:max-content;max-width:calc(100% - 74px)}
 body.mc-play .hole{overflow:hidden;text-overflow:ellipsis}
 body.mc-play:not(.mc-side) .side{display:none}
 .mc [hidden],.mcTools [hidden]{display:none!important}
 body.mc-play .mapnote{opacity:0;transform:translateY(-4px);pointer-events:none}
 body.mc-play .mapnote.mcShow{opacity:1;transform:none}
 .mcBar{display:flex;position:absolute;right:10px;top:max(10px,env(safe-area-inset-top,0px))}
 .mcBar button{width:52px;height:52px;border:0;border-radius:99px;background:var(--over);display:grid;place-items:center;cursor:pointer;color:var(--ink)}
 .mcTools{display:flex;position:absolute;left:10px;right:10px;bottom:28px;gap:8px;align-items:center;justify-content:space-between;pointer-events:none}
 .mcTools>*{pointer-events:auto}
 .mcSeg{display:flex;background:var(--over);border-radius:99px;padding:3px}
 .mcSeg button,.mcTb{white-space:nowrap;min-height:44px;padding:0 14px;border:0;border-radius:99px;background:transparent;font-weight:500;font-size:15px;cursor:pointer;color:var(--ink)}
 .mcSeg button[aria-pressed=true]{background:var(--acc);color:var(--accInk)}
 .mcTb{background:var(--over)}
 .mcTb.go{background:var(--acc);color:var(--accInk)}.mcTb[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--acc)}.mcUndo{width:44px;padding:0!important;display:grid;place-items:center;margin-right:auto}
 .mcR{display:flex;gap:8px}
 .mcHead{display:flex;align-items:center;justify-content:space-between;gap:12px}
 .mcClubB{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0;border:0;background:transparent;font-size:clamp(28px,8.6vw,36px);font-weight:500;letter-spacing:-.02em;line-height:1;color:var(--acc);cursor:pointer;text-align:left}
 .mcClubB i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:99px;background:var(--soft)}
 .mcCredit{font-size:11.5px;color:var(--mute);padding:10px 16px 4px;line-height:1.35}
 .mcCarry{display:block}.mcRow1{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}.mcRow1 .mcClubB{min-width:0;flex:0 1 auto;padding-bottom:4px;white-space:nowrap}.mcAimBox{margin-top:10px;font-size:15px;line-height:1.3;min-height:calc(2em*1.3);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.mcAimBox .mcAim{display:inline;margin:0;-webkit-line-clamp:unset}.mcAimBox .mcNote{display:inline;margin:0;font-size:inherit}
 .mcB .mcClubB{display:flex;min-height:40px}.mcDist{display:flex;gap:22px;align-items:baseline;margin-top:2px}.mcDist div{display:flex;align-items:baseline;gap:5px;font-size:14px;color:var(--mute);white-space:nowrap}.mcDist b{font-size:clamp(40px,11.5vw,46px);line-height:1;letter-spacing:-.035em;font-variant-numeric:tabular-nums}.mcDist .c b{font-weight:600;color:var(--ink)}.mcDist .t b{font-weight:400;color:var(--mute)}
 .mcCarry .mcClubB{font-size:clamp(21px,6.2vw,28px);min-height:44px;line-height:1.05}
 .mcPin{border:0;background:transparent;padding:0;min-height:44px;margin-block:-12px;font:inherit;cursor:pointer;text-align:right;margin-left:auto;font-size:13px;color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums;align-self:center}.mcPin b{color:var(--ink);font-weight:600;font-size:16px;margin-left:3px}.mcPin .mcPl{display:block;text-align:right;font-size:12px;line-height:1.1}
 body.mc-aimmode .holebar,body.mc-aimmode .mcBar,body.mc-aimmode .mcTools,body.mc-aimmode .viewReset{display:none!important}
 .mcAimBar{display:none;position:absolute;left:10px;right:10px;top:max(10px,env(safe-area-inset-top,0px));align-items:center;gap:8px;background:var(--over);border-radius:99px;padding:4px 4px 4px 16px}
 body.mc-aimmode .mcAimBar{display:flex}
 .mcAimBar b{font-weight:600;font-size:16px;margin-right:auto;white-space:nowrap}
 .mcAimBar button{min-height:44px;padding:0 15px;border:1px solid var(--line);border-radius:99px;background:transparent;font-weight:500;font-size:15px;cursor:pointer;color:var(--ink);white-space:nowrap}
 .mcAimBar button.go{border-color:transparent;background:var(--acc);color:var(--accInk)}
 .mcCmp[open]{display:block;margin:auto 0 0;width:100%;max-width:100%;max-height:85dvh;border:0;border-radius:22px 22px 0 0;padding:10px 14px max(30px,calc(14px + env(safe-area-inset-bottom,0px)));background:var(--panel);color:var(--ink);overflow:auto}
 .mcCmp::backdrop{background:#0007}
 .mcCmpH{display:flex;align-items:center;justify-content:space-between;margin:4px 0 8px}.mcCmpH h2{margin:0;font-size:20px;font-weight:600}
 .mcCmpH button{min-height:44px;padding:0 16px;border:0;border-radius:99px;background:var(--soft);font-weight:500;font-size:15px;cursor:pointer;color:var(--ink)}
 .mcCmpK,.mcCmpL button{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,.65fr) minmax(0,1.2fr) minmax(0,.85fr);gap:8px;align-items:center}
 .mcCmpK{padding:0 12px 6px;font-size:13px;color:var(--mute)}
 .mcCmpL{display:flex;flex-direction:column;gap:6px}
 .mcCmpL button{width:100%;min-height:64px;padding:8px 12px;border:1px solid var(--line);border-radius:14px;background:transparent;text-align:left;cursor:pointer;color:var(--ink);font-size:15px}
 .mcCmpL button[aria-pressed=true]{border:1.5px solid var(--acc);background:var(--soft)}
 .mcCmpL b{display:block;font-weight:600;font-size:17px}.mcCmpL small{font-size:13px;color:var(--mute)}
 .mcCmpL .n{white-space:nowrap;font-size:18px;font-weight:500;font-variant-numeric:tabular-nums}.mcCmpL .sp{font-size:14px;line-height:1.3;font-variant-numeric:tabular-nums}
 .mcCmp p{margin:10px 4px 0;font-size:13px;line-height:1.4;color:var(--mute)}
 .mc{display:block;flex:none;position:relative;z-index:2;margin-top:-18px;background:var(--panel);border-radius:22px 22px 0 0;padding:16px 20px max(34px,calc(12px + env(safe-area-inset-bottom,0px)));box-shadow:0 -1px 0 var(--line)}
 .mcMain{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:18px;align-items:end}
 .mcY b{display:block;font-size:clamp(78px,25vw,108px);font-weight:300;line-height:.78;letter-spacing:-.055em;font-variant-numeric:tabular-nums;margin-left:-.04em}
 .mcFb{display:flex;gap:12px;font-size:13px;color:var(--mute);margin-top:10px;white-space:nowrap}
 .mcFb span{color:var(--ink);font-size:15px;font-variant-numeric:tabular-nums}
 .mcClub{font-size:clamp(26px,8vw,34px);font-weight:500;letter-spacing:-.02em;line-height:1.02;color:var(--acc)}
 .mcAim{font-size:15px;line-height:1.3;margin-top:6px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
 .mcNote{font-size:13px;color:var(--acc);margin-top:4px}
 .mcNext{display:flex;align-items:baseline;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line);font-size:15px}
 .mcNext .k{color:var(--mute);font-size:13px;flex:none;width:52px}
 .mcNext b{font-weight:600;font-size:20px;font-variant-numeric:tabular-nums}
 .mcNext i{font-style:normal;color:var(--mute);font-size:13px;font-variant-numeric:tabular-nums}
 .mcAlts{display:flex;gap:6px;overflow-x:auto;margin:10px -18px 0;padding:0 18px 2px;scrollbar-width:none}
 .mcAlts::-webkit-scrollbar{display:none}
 .mcAlts .k{color:var(--mute);font-size:13px;flex:none;width:46px;align-self:center}
 .mcAlts button{flex:none;min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:99px;background:transparent;font-size:15px;font-weight:500;cursor:pointer;white-space:nowrap;color:var(--ink)}
 .mcAlts button[aria-pressed=true]{border-color:var(--acc);background:var(--soft)}
 .mcAlts button small{font-size:12px;color:var(--mute);font-weight:400;margin-left:6px;font-variant-numeric:tabular-nums}
 .mcFoot{display:flex;gap:8px;margin-top:10px}
 /* pinned bottom bar (Dec 11): the card scrolls on its own, the button row stays at the bottom, clear of the rounded corners */
 body.mc-play #play.on{position:fixed;inset:0;height:auto;overflow:hidden}
 .mc{flex:0 1 auto;min-height:0;max-height:60%;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-bottom:0}
 .mc::-webkit-scrollbar{display:none}
 .mc:has(>.mcFoot[hidden]),body.mc-p3 .mc{padding-bottom:max(34px,calc(12px + env(safe-area-inset-bottom,0px)))}
 .mcFoot{position:sticky;bottom:0;z-index:3;margin:10px -20px 0;padding:10px 20px max(34px,calc(12px + env(safe-area-inset-bottom,0px)));background:var(--panel)}
 .mc.mcMore .mcFoot{box-shadow:0 -1px 0 var(--line),0 -10px 14px -10px #0006}
 .mcFoot button{flex:1;min-height:44px;border:1px solid var(--line);border-radius:14px;background:transparent;font-weight:500;font-size:15px;cursor:pointer;color:var(--ink)}
 .mcTy{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;margin-bottom:14px}
 .mcTy input,.mcTy select{width:100%;min-height:48px;font-size:18px;background:transparent}
 .mcTy .btn{min-height:48px}
 .mcMsg{font-size:15px;line-height:1.4}
 .mcMsg .club{font-size:28px;font-weight:500;color:var(--acc);line-height:1.1;margin-bottom:6px}
 body.mc-side .side{position:fixed;inset:0;z-index:30;width:auto;margin:0;border-radius:0;overflow:auto;padding:0 max(16px,4vw) max(34px,calc(24px + env(safe-area-inset-bottom,0px)))}
 body.mc-side{overflow:hidden}
 .mcTop{display:flex;position:sticky;top:0;z-index:2;order:-10;align-items:center;justify-content:space-between;gap:12px;margin:0 calc(-1 * max(16px,4vw)) 8px;padding:max(10px,env(safe-area-inset-top,0px)) max(16px,4vw) 10px;background:var(--panel);border-bottom:1px solid var(--line)}
 .mcTop b{font-weight:600;font-size:17px}
 body.mc-side .side>*{order:5}body.mc-side .side>.mcTop{order:-10}
 body.mc-side.mc-det .picks,body.mc-side.mc-det .typed{display:none}/* the menu has the course, the Yards button the yardage */
 body.mc-side .picks{order:0;margin:0}body.mc-side .typed{order:1;margin:0}body.mc-side .condbox{order:2;margin:0}body.mc-side #planBtn{order:3}
 body.mc-side .dist,body.mc-side .lab{order:4}body.mc-side .rec{order:5}body.mc-side .alts{order:6}body.mc-side #howNote{order:7}body.mc-side .slog,body.mc-side .plog{order:8}
 .mcMenu{display:block;padding:0;border:0;border-radius:22px 22px 0 0;margin:auto 0 0;width:100vw;max-width:100vw;background:var(--panel);color:var(--ink)}
 .mcMenu:not([open]){display:none}
 .mcMenu::backdrop{background:rgba(0,0,0,.4)}
 .mcMenu ul{list-style:none;margin:0;padding:8px 8px max(30px,calc(8px + env(safe-area-inset-bottom,0px)))}
 .mcMenu li.sep{border-top:1px solid var(--line);margin:6px 10px}
 .mcMenu button{display:flex;width:100%;align-items:baseline;justify-content:space-between;gap:12px;min-height:52px;padding:0 14px;border:0;border-radius:14px;background:transparent;font-size:17px;text-align:left;cursor:pointer;color:var(--ink)}
 .mcMenu button:hover{background:var(--soft)}
 .mcMenu button{align-items:center;white-space:nowrap}
 .mcMenu button span{flex:1 1 0;min-width:0;text-align:right;font-size:14px;color:var(--mute);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
}
@media(max-width:380px){.mcSeg button,.mcTb{padding:0 11px;font-size:14px}.mcTools{gap:6px}}
@media(max-width:900px) and (prefers-reduced-motion:no-preference){body.mc-play .mapnote{transition:opacity .3s,transform .3s}}
@media(max-width:900px) and (max-height:620px){.mcAlts{display:none}.mcY b{font-size:72px}}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

const play=Q('#play'),wrap=Q('.mapwrap'),side=Q('.side');if(!play||!wrap||!side)return;
const ico={menu:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'};
wrap.insertAdjacentHTML('beforeend',`<div class="mcAimBar" role="toolbar" aria-label="Aim"><b>Choose your aim</b><button id="mcAimBest">Best aim</button><button class="go" id="mcAimDone">Done</button></div><div class="mcBar"><button id="mcMenuBtn" aria-label="Menu" aria-haspopup="dialog">${ico.menu}</button></div>
<div class="mcTools"><div class="mcSeg" role="group" aria-label="Tap the map to place"><button data-m="Ball" aria-pressed="true">Ball</button><button data-m="Pin" aria-pressed="false">Pin</button><button data-m="Aim" aria-pressed="false">Aim</button></div>
<button class="mcTb mcUndo" id="mcUndo" aria-label="Undo the last move" hidden><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg></button>
<div class="mcR"><button class="mcTb" id="mcAuto" hidden>Best aim</button><button class="mcTb" id="mcYds">Yards</button><button class="mcTb go" id="mcNextBtn">Next shot</button></div></div>`);
wrap.insertAdjacentHTML('afterend',`<div class="mc" id="mc" aria-live="polite">
<form class="mcTy" id="mcTy" autocomplete="off" hidden><input type="number" id="mcTyD" inputmode="numeric" min="5" max="650" placeholder="Yards" aria-label="Yards to the pin"><select id="mcTyLie" aria-label="Lie"><option value="fairway">Fairway</option><option value="rough">Rough</option><option value="sand">Bunker</option><option value="trees">Trees</option><option value="tee">Tee</option></select><button class="btn pri">Go</button></form>
<div id="mcBody"></div>
<div class="mcFoot"><button id="mcLog">Log this shot</button><button id="mcMore">Details</button></div></div>`);
side.insertAdjacentHTML('afterbegin','<div class="mcTop"><b>Shot details</b><button class="btn" id="mcDone">Done</button></div>');
document.body.insertAdjacentHTML('beforeend',`<dialog class="mcCmp" id="mcCmp" aria-labelledby="mcCmpT"><div class="mcCmpH"><h2 id="mcCmpT">Compare clubs</h2><button id="mcCmpX">Done</button></div><div class="mcCmpK" aria-hidden="true"><span>Club</span><span>Aim</span><span>Spread</span><span>Then</span></div><div class="mcCmpL" id="mcCmpL"></div><p>Strokes are the extra shots you'd expect versus the best club, from your own shot pattern. Spread is where 2 of 3 shots finish. Tap a club to see it on the map.</p></dialog>`);
document.body.insertAdjacentHTML('beforeend',`<dialog class="mcMenu" id="mcMenu" aria-label="Menu"><ul>
<li><button data-go="course">Course and tees <span id="mcCourseNm"></span></button></li>
<li><button data-go="cond">Wind and conditions <span id="mcCondNm"></span></button></li>
<li><button data-go="plan">Game plan card</button></li>
<li><button data-go="tee">Back to the tee</button></li>
<li><button data-go="gps">Use GPS</button></li>
<li class="sep"></li>
<li><button data-go="bag">My bag</button></li>
<li><button data-go="game">My game</button></li>
<li><button data-go="data">Data and courses</button></li>
<li class="mcCredit">Map data © OpenStreetMap contributors (ODbL) where the course is mapped there</li>
</ul></dialog>`);

const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const lv=y=>y<20?Math.round(y*3)+' ft':Math.round(y)+' yds';
const rng=L=>{const a=Math.min(L.lo,L.hi),b=Math.max(L.lo,L.hi),A=lv(a),B=lv(b),u=x=>x.split(' ')[1];return u(A)===u(B)?A.split(' ')[0]+' to '+B:A+' to '+B};
const S=()=>window.__cc&&window.__cc.S;
const click=sel=>{const b=Q(sel);if(b)b.click()};

function openSide(target,title){document.body.classList.add('mc-side');document.body.classList.toggle('mc-det',title==='Shot details');Q('.mcTop b').textContent=title||'Shot details';side.scrollTop=0;
  if(target){const t=Q(target);if(t){if(t.tagName==='DETAILS')t.open=true;setTimeout(()=>t.scrollIntoView({block:'start'}),80)}}
  Q('#mcDone').focus({preventScroll:true})}
function closeSide(){document.body.classList.remove('mc-side');Q('#mcMore').focus({preventScroll:true});sync()}

function aimFor(r,D){return(window.__cc?.flyTxt?.(r.club)||'')+aimFor0(r,D)}
function aimFor0(r,D){if(!r.a)return(r.club.total||0)<D-15?'Aim down the flag line':'Aim at the pin';const yd=Math.round(Math.tan(Math.abs(r.a)*Math.PI/180)*Math.min(r.club.total||D,D));
  const ln=(r.club.total||0)<D-15?'the flag line':'the pin';return yd<2?'Aim at '+ln:`Aim ${yd} yds ${r.a>0?'right':'left'} of ${ln}`}

let busy=false;
function sync(){busy=false;if(!mq.matches)return;const s=S(),body=Q('#mcBody'),rec=Q('#rec');if(!body||!rec)return;
  ['Ball','Pin','Aim'].forEach(m=>{const b=Q('.mcSeg [data-m='+m+']'),o=Q('#mode'+m);if(b&&o)b.setAttribute('aria-pressed',o.getAttribute('aria-pressed'))});
  Q('#mcAuto').hidden=true;
  {const am=Q('#modeAim')?.getAttribute('aria-pressed')==='true';if(document.body.classList.contains('mc-aimmode')!==am){document.body.classList.toggle('mc-aimmode',am);if(s?.lastRes)window.__cc?.drawMap?.(s.lastRes)}}
  const cs=Q('#courseSel'),ts=Q('#teeSel');Q('#mcCourseNm').textContent=[cs?.selectedOptions[0]?.textContent,ts?.value].filter(Boolean).join(', ');
  Q('#mcCondNm').textContent=(Q('#condSum')?.textContent||'').replace(/^Conditions:\s*/,'');
  const R=s&&s.lastRes;
  if(!s||!s.clubs||!s.clubs.length||!R||!R.length){body.innerHTML=`<div class="mcMsg">${rec.innerHTML}</div>`;Q('.mcFoot').hidden=true;return}
  Q('.mcFoot').hidden=false;
  const D=+Q('#dPin').textContent||0,f=Q('#dFront').textContent,b=Q('#dBack').textContent,top=R[0];
  const yard=`<div class="mcY"><b>${esc(Q('#dPin').textContent)}</b><div class="mcFb">${f!=='–'?`<div><span>${esc(f)}</span> front</div>`:''}${b!=='–'?`<div><span>${esc(b)}</span> back</div>`:''}${f==='–'&&b==='–'?'<div>yards to the pin</div>':''}</div></div>`;
  if(top.putt){const ft=Math.round(D*3);body.innerHTML=`<div class="mcMain"><div class="mcY"><b>${ft}</b><div class="mcFb"><div>feet to the hole</div></div></div><div><div class="mcClub">Putter</div><div class="mcAim">${esc(rec.querySelector('.tips li b')?.textContent||'On the green.')}</div></div></div>`;{const L=window.__ccRound?.live;Q('#mcLog').textContent=L&&!L.done&&L.course===s.course?.id?'Score hole':'Log putts'}return}
  Q('#mcLog').textContent='Log this shot';
  const sel=R.find(r=>r.club.id===s.sel)||top,isTop=sel===top;
  const aim=isTop?(rec.querySelector('.aim')?.textContent||aimFor(top,D)):aimFor(sel,D);
  const note=isTop?(top.manual?(top.e-top.bestE>0.005?`Your own aim costs ${(top.e-top.bestE).toFixed(2)} strokes`:'Your own aim, same as the best'):''):sel.e-top.e<.01?`Scores about the same as ${esc(top.club.name)}`:`${esc(top.club.name)} is best by ${(sel.e-top.e).toFixed(2)} strokes`;
  const L=sel.leave;
  const next=L?`<div class="mcNext"><span class="k">Then</span><b>${lv(L.mid)}</b><i>${rng(L)}</i>PINSLOT</div>`:'<div class="mcNext">PINSLOT</div>';
  const pin=`<button type="button" class="mcPin" data-wind aria-label="Pin ${esc(Q('#dPin').textContent)} yards. Wind and conditions" title="${f!=='–'&&b!=='–'?esc(f)+' front, '+esc(b)+' back':''}">Pin<b>${esc(Q('#dPin').textContent)}</b>${(()=>{const F=window.__cc?.condF?.();if(!F)return'';const pl=top?.putt?D:Math.round(window.__cc.playsLike(window.__cc.dist(s.ball,s.pin)).pl);return Math.abs(pl-D)>=2?`<small class="mcPl">plays ${pl}</small>`:F.on?'':'<small class="mcPl">Set wind</small>'})()}</button>`;
  const cc=sel.club,carry=Math.round(cc.fly||cc.carry||0),tot=Math.round(cc.total||0);
  const many=R.filter(r=>!r.manual).length>1;
  const club=`<button class="mcClubB" id="mcClubB" ${many?'aria-haspopup="dialog" aria-label="'+esc(sel.club.name)+'. Compare clubs"':'disabled'}>${esc(sel.club.name)}${many?`<i>${CHEV}</i>`:''}</button>`;
  const dist=carry?`<div class="mcDist"><div class="c"><b>${carry}</b>carry</div>${tot?`<div class="t"><b>${tot}</b>total</div>`:''}</div>`:`<div class="mcDist"><div class="c"><b>${Math.round(D)}</b>to the pin</div></div>`;
  /* one fixed shape for every shot: club and numbers on one line, then a 3-line aim block, then Then. Keeps the drawer the same height. */
  body.innerHTML=`<div class="mcCarry mcB">${club}${dist}<div class="mcAimBox"><span class="mcAim">${esc(aim)}</span>${note?` <span class="mcNote">${note}</span>`:''}</div></div>${next.replace('PINSLOT',pin)}`;
  if(Q('#mcCmp').open)fillCmp();
}
/* compare clubs: the alternatives the "Or hit" row used to show, with aim distance, spread and what's left */
const CHEV='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const qv=(a,k)=>{const b=[...a].sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.max(0,Math.round(k*(b.length-1))))]};
const sdT=v=>{const r=Math.round(Math.abs(v));return r===0?'0':r+(v<0?' L':' R')};
function fillCmp(){const s=S(),R=s?.lastRes||[],D=+Q('#dPin').textContent||0,alts=R.filter(r=>!r.manual).slice(0,6);if(!alts.length)return;
  const best=Math.min(...alts.map(r=>r.e)),cur=(R.find(r=>r.club.id===s.sel)||R[0])?.club.id;
  Q('#mcCmpL').innerHTML=alts.map(r=>{const c=r.club,sh=(c.partial&&!c.flat?c.sample:c.shots)||[],T=sh.map(q=>q.total),X=sh.map(q=>q.tside);
    const aim=Math.round(c.total>=D-15?D:c.total),sp=T.length?`${Math.round(qv(T,1/6))} to ${Math.round(qv(T,5/6))}<br>${sdT(qv(X,1/6))} to ${sdT(qv(X,5/6))}`:'';
    const d=r.e-best;return`<button data-c="${esc(c.id)}" aria-pressed="${c.id===cur}"><span><b>${esc(c.name)}</b><small>${d<.005?'best':'+'+d.toFixed(2)+' strokes'}</small></span><span class="n">${aim}</span><span class="sp">${sp}</span><span class="n">${r.leave?lv(r.leave.mid):'–'}</span></button>`}).join('')}
const cmp=Q('#mcCmp');
Q('#mcBody').addEventListener('click',e=>{if(e.target.closest('[data-wind]')){openSide('#condBox','Wind and conditions');return}if(e.target.closest('#mcClubB:not([disabled])')){fillCmp();cmp.showModal()}});
Q('#mcCmpX').onclick=()=>cmp.close();
cmp.addEventListener('click',e=>{if(e.target===cmp){cmp.close();return}const b=e.target.closest('[data-c]');if(!b)return;const tr=[...document.querySelectorAll('#alts tr[data-c]')].find(t=>t.dataset.c===b.dataset.c);if(tr)tr.click();cmp.close()});
Q('#mcAimBest').onclick=()=>{click('#autoAimBtn');later()};
Q('#mcAimDone').onclick=()=>{click('#modeBall');later()};
const later=()=>{if(!busy){busy=true;requestAnimationFrame(sync)}};
new MutationObserver(later).observe(Q('#rec'),{childList:true,subtree:true,characterData:true});
new MutationObserver(later).observe(Q('#dPin'),{childList:true,subtree:true,characterData:true});
new MutationObserver(later).observe(Q('#alts'),{childList:true,subtree:true,attributes:true});
const setPlay=()=>{document.body.classList.toggle('mc-play',play.classList.contains('on'));later()};
new MutationObserver(setPlay).observe(play,{attributes:true,attributeFilter:['class']});setPlay();
mq.addEventListener('change',()=>{if(!mq.matches)document.body.classList.remove('mc-side');later()});

/* controls */
Q('.mcSeg').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b){click('#mode'+b.dataset.m);later()}});
Q('#mcAuto').onclick=()=>{click('#autoAimBtn');later()};
Q('#mcNextBtn').onclick=()=>click('#autoBtn');
Q('#mcYds').onclick=()=>{const f=Q('#mcTy');f.hidden=!f.hidden;Q('#mcYds').setAttribute('aria-pressed',!f.hidden);if(!f.hidden){const s=S();Q('#mcTyLie').value=s?.typed?.lie||Q('#tyLie').value;Q('#mcTyD').focus()}};
Q('#mcTy').onsubmit=e=>{e.preventDefault();const v=Q('#mcTyD').value;Q('#tyD').value=v;const lie=Q('#tyLie');lie.value=Q('#mcTyLie').value;
  const F=Q('#typedF');if(F.requestSubmit)F.requestSubmit();else F.dispatchEvent(new Event('submit',{cancelable:true}));
  if(S()?.typed){Q('#mcTy').hidden=true;Q('#mcYds').setAttribute('aria-pressed','false');Q('#mcTyD').blur()}};
Q('#mcBody').addEventListener('click',e=>{const b=e.target.closest('.mcAlts [data-c]');if(!b)return;const tr=[...document.querySelectorAll('#alts tr[data-c]')].find(t=>t.dataset.c===b.dataset.c);if(tr)tr.click()});
Q('#mcMore').onclick=()=>openSide(null,'Shot details');
Q('#mcLog').onclick=()=>{const s=S(),putt=s?.lastRes?.[0]?.putt;openSide(putt?'#plog':(Q('#slog')?'#slog':'#plog'),putt?'Log putts':'Log this shot')};
Q('#mcDone').onclick=closeSide;
{const u=Q('#undoBtn'),m=Q('#mcUndo');if(u&&m){const f=()=>{m.hidden=u.hidden};new MutationObserver(f).observe(u,{attributes:true,attributeFilter:['hidden']});f();m.onclick=()=>{click('#undoBtn');later()}}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('mc-side'))closeSide()});
const menu=Q('#mcMenu');
Q('#mcMenuBtn').onclick=()=>{sync();menu.showModal()};
menu.addEventListener('click',e=>{if(e.target===menu){menu.close();return}const b=e.target.closest('[data-go]');if(!b)return;menu.close();const g=b.dataset.go;
  if(g==='course')openSide('.picks','Course and tees');
  else if(g==='cond')openSide('#condBox','Wind and conditions');
  else if(g==='plan')click('#planBtn');
  else if(g==='tee')click('#resetBtn');
  else if(g==='gps')click('#gpsBtn');
  else{click(`nav [data-tab="${g}"]`);scrollTo(0,0)}});
/* when the course or tee changes inside the sheet, go straight back to the map */
['#courseSel','#teeSel'].forEach(s=>Q(s)?.addEventListener('change',()=>{if(mq.matches&&document.body.classList.contains('mc-side')&&Q('.mcTop b').textContent==='Course and tees')setTimeout(closeSide,50)}));
/* map note: show it as a short toast when it changes, so it doesn't sit over the green */
/* Justin: the note took too much room on the phone. Show it only for a GPS answer or a missing-data warning. */
const mn=Q('#mapNote');let mnLast='',mnT=0,gpsTap=0;
document.addEventListener('click',e=>{if(e.target.closest?.('#gpsBtn,[data-go="gps"]'))gpsTap=Date.now()},true);
new MutationObserver(()=>{if(!mq.matches)return;let t=mn.textContent;if(/Simulate/.test(t)){t=t.replace(/Press Simulate again/,'Tap Next shot again').replace(/Simulate/g,'Next shot');mn.textContent=t}if(t===mnLast)return;mnLast=t;if(!(Date.now()-gpsTap<20000||/^Import/.test(t)))return;mn.classList.add('mcShow');clearTimeout(mnT);mnT=setTimeout(()=>mn.classList.remove('mcShow'),t.length>90?6500:4000)}).observe(mn,{childList:true,characterData:true,subtree:true});
/* pinned bottom bar: shade the bar while more of the card sits under it; new hole starts at the top */
{const mc=Q('#mc');if(mc){const more=()=>mc.classList.toggle('mcMore',mc.scrollHeight-mc.scrollTop-mc.clientHeight>4);
 mc.addEventListener('scroll',more,{passive:true});new MutationObserver(()=>requestAnimationFrame(more)).observe(mc,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden']});
 if(window.ResizeObserver)new ResizeObserver(more).observe(mc);
 const hn=Q('#hNum');let hLast=hn&&hn.textContent;if(hn)new MutationObserver(()=>{if(hn.textContent===hLast)return;hLast=hn.textContent;mc.scrollTop=0;more()}).observe(hn,{childList:true,characterData:true,subtree:true});more()}}
later();
})();
