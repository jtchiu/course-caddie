/* Desktop research workstation (Justin, Dec 11): on a computer, Play is for planning, not playing.
   Three tabs above the map on desktop (min-width 901px). On phones the same three are a page of their own, #rx, opened from All tools
   (js/app-nav.js, __ccResearch.open(tab)); reading a hole there never moves the hole being played.
   - Round brief: how to play the course, the holes that decide it, where your strokes go, all 18 planned, target, simulated score.
   - Hole by hole: 18-hole list beside the map; the side panel shows the hole's plan, research, your tee club and note.
   - Simulate: thousands of rounds from your real shots, four strategies compared, per-hole differences, replay one round.
   Scores in the simulation blend 75% real rounds (18Birdies) with 25% your shots, like the target (W_REAL in round-plan.js).
   Needs window.__cc.optimize and condClubs (index.html). Notes, tee clubs and round notes: db lists/research/<courseId>, LS cc_rs_<courseId>. */
(()=>{
const Q=s=>document.querySelector(s),QA=s=>[...document.querySelectorAll(s)],DESK=matchMedia('(min-width:901px)');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const C=()=>window.__cc||{},S=()=>C().S;
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const f1=x=>(Math.round(x*10)/10).toFixed(1),sgn=x=>(x>0?'+':x<0?'−':'')+f1(Math.abs(x));
const W_REAL=.75;

const css=`
#rsBar,#rsHoles,#rsBrief,#rsSim,#rsHole,#rsNow,#rsMine{display:none}
.rsHd h2{font-size:34px;font-weight:600;letter-spacing:-.02em;line-height:1.1;margin:0}
.rsHd p{margin:6px 0 0;color:var(--mute);font-size:15px}
.rsKs{display:flex;flex-wrap:wrap;gap:6px 28px;margin:18px 0 0;padding:0}
.rsKs div{display:flex;flex-direction:column}.rsKs dt{font-size:13px;color:var(--mute)}.rsKs dd{margin:0;font-size:26px;font-weight:300;font-variant-numeric:tabular-nums;line-height:1.2}
.rsKs .tag{align-self:flex-end;font-size:13px;font-weight:600;padding:4px 10px;border-radius:99px;border:1px solid currentColor}
.rsKs .tag.d{color:var(--bad)}.rsKs .tag.g{color:var(--acc)}
.rsSec{margin-top:26px}
.rsSec h3,#rsNow h3,#rsMine h3{font-size:17px;font-weight:600;margin:0 0 10px;letter-spacing:-.01em}
.rsPlan{list-style:none;margin:0;padding:0;counter-reset:sh;display:flex;flex-direction:column;gap:12px}
.rsPlan li{counter-increment:sh;display:grid;grid-template-columns:30px 1fr;font-size:17px;line-height:1.5}
.rsPlan li::before{content:counter(sh);width:22px;height:22px;border-radius:50%;border:1.5px solid var(--acc);color:var(--acc);font-size:12px;font-weight:600;display:grid;place-items:center;margin-top:3px}
.rsPlan small{display:block;font-size:14px;color:var(--mute)}
.rsKnow{margin:0;padding-left:18px;font-size:15px;line-height:1.55;display:flex;flex-direction:column;gap:4px}
#rsNow{margin-top:28px;padding-top:22px;border-top:1px solid var(--line)}#rsNow p{margin:0;font-size:14px;color:var(--mute)}
#rsMine label{display:block;font-size:14px;color:var(--mute);margin:12px 0 6px}#rsMine select{width:100%}
#rsMine textarea{width:100%;min-height:84px;font:inherit;font-size:15px;line-height:1.5;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--bg);color:var(--ink);resize:vertical}
.rsHt{font-size:17px;font-weight:600;margin:0 8px 2px}.rsHs{font-size:13px;color:var(--mute);margin:0 8px 14px}
.rsH{display:flex;align-items:center;gap:10px;padding:8px 10px;min-height:40px;border-radius:10px;border:0;background:transparent;color:var(--ink);font:inherit;font-size:14px;text-align:left;cursor:pointer;width:100%}
.rsH:hover{background:var(--soft)}.rsH[aria-current=true]{background:var(--soft);box-shadow:inset 3px 0 0 var(--acc)}
.rsH b{width:22px;font-weight:600;font-size:16px;font-variant-numeric:tabular-nums}.rsH .p{flex:1;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rsH .e{font-variant-numeric:tabular-nums}.rsH i{width:8px;height:8px;border-radius:50%;flex:none;background:transparent;border:1.5px solid var(--line)}
.rsH i.k{background:var(--flag);border-color:var(--flag)}.rsH i.ok{background:var(--acc);border-color:var(--acc)}.rsH i.kc{background:var(--panel);border:2.5px solid var(--acc);width:10px;height:10px}
.rsHh{display:flex;justify-content:space-between;font-size:12px;color:var(--mute);padding:0 10px 6px}
.rsSub{display:flex;justify-content:space-between;font-size:13px;color:var(--mute);padding:6px 10px 10px;margin-bottom:6px;border-bottom:1px solid var(--line)}.rsSub b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}
.rsHf{margin-top:auto;font-size:12px;color:var(--mute);padding:10px 8px 0;line-height:1.45}
.rsC{background:var(--bg);border:1px solid var(--line);border-radius:16px;padding:14px 16px}
.rsC h3{font-size:16px;font-weight:600;margin:0 0 6px}
.rsC p,.rsC li{font-size:14px;line-height:1.45}.rsC p{margin:0 0 6px}.rsC ul{margin:0;padding-left:18px}
.rsC textarea{width:100%;min-height:64px;font:inherit;font-size:14px;border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--panel);color:var(--ink);resize:vertical}
.rsC select{min-height:38px;padding:4px 10px;font-size:14px}
.rsS{display:grid;grid-template-columns:22px 1fr;gap:2px 8px;font-size:14px;line-height:1.4;margin:6px 0}
.rsS b.n{font-weight:600;color:var(--mute)}
.rsM{font-size:13px;color:var(--mute)}
.rsG{display:grid;grid-template-columns:minmax(300px,1fr) minmax(420px,1.6fr) minmax(300px,1fr);gap:16px;align-items:start;max-width:1500px;margin:0 auto}
.rsCol{display:flex;flex-direction:column;gap:14px}
#rsBrief .rsC,#rsSim .rsC{background:var(--panel)}
.rsKey{display:grid;grid-template-columns:34px 1fr;gap:8px;padding:8px 0;border-top:1px solid var(--line);cursor:pointer;background:none;border-left:0;border-right:0;border-bottom:0;font:inherit;color:inherit;text-align:left;width:100%}
.rsKey:first-of-type{border-top:0}.rsKey b.n{font-size:22px;font-weight:600;line-height:1.1}
.rsKey .d{color:var(--bad);font-weight:600}.rsKey .g{color:var(--acc);font-weight:600}
.rsSg{display:grid;grid-template-columns:120px 1fr 48px;gap:8px;align-items:center;font-size:13px;margin:3px 0}
.rsSg .t{position:relative;height:10px;background:var(--soft);border-radius:5px}.rsSg .t span{position:absolute;top:0;bottom:0;border-radius:5px}
.rsSg .t::after{content:'';position:absolute;left:50%;top:-3px;bottom:-3px;border-left:1px solid var(--mute)}
.rsTbl{width:100%;border-collapse:collapse;font-size:13.5px}
.rsTbl th{font-weight:500;color:var(--mute);text-align:left;padding:4px 6px;font-size:12.5px}
.rsTbl td{padding:6px 6px;border-top:1px solid var(--line);vertical-align:top}
.rsTbl td.r,.rsTbl th.r{text-align:right;font-variant-numeric:tabular-nums}
.rsTbl tbody tr{cursor:pointer}.rsTbl tbody tr:hover{background:var(--soft)}
.rsTbl tr.dz td:first-child{box-shadow:inset 3px 0 0 var(--flag)}.rsTbl tr.bc td:first-child{box-shadow:inset 3px 0 0 var(--acc)}
.rsTbl tfoot td{font-weight:600;border-top:2px solid var(--ink)}
.rsTbl .nt{display:block;font-size:12.5px;color:var(--mute)}
.rsTgt{background:var(--acc);color:var(--accInk);border-radius:16px;padding:16px 18px}
.rsTgt .big{font-size:56px;font-weight:300;line-height:1}.rsTgt p{font-size:13.5px;line-height:1.45;margin:6px 0 0;opacity:.92}
.rsHist{display:flex;align-items:flex-end;gap:2px;height:90px;margin:8px 0 2px}
.rsHist span{flex:1;background:var(--fw);border-radius:2px 2px 0 0;min-height:1px}.rsHist span.u{background:var(--acc)}
.rsAx{display:flex;justify-content:space-between;font-size:11.5px;color:var(--mute);font-variant-numeric:tabular-nums}
.rsBtn{font:inherit;font-size:14px;font-weight:500;min-height:40px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--ink);cursor:pointer}
.rsBtn.pri{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
.rsChips{display:flex;gap:6px;flex-wrap:wrap}
.rsChips button{font:inherit;font-size:13.5px;min-height:36px;padding:0 12px;border-radius:99px;border:1px solid var(--line);background:transparent;color:var(--ink);cursor:pointer}
.rsChips button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
.rsCond{display:flex;align-items:center;gap:10px 18px;flex-wrap:wrap;max-width:1500px;margin:0 auto 14px;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:12px 16px;font-size:14px}
.rsCond>label,.rsCond span.l{font-weight:600}.rsWhat{margin:0!important}.rsWhat[open]{flex:1 1 100%;max-width:none}.rsWhatB{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:4px 0 8px;color:var(--ink)}
.rsSG{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
.rsSt{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:6px;cursor:pointer;text-align:left;font:inherit;color:inherit}
.rsSt[aria-pressed=true]{border:2px solid var(--acc);padding:13px}
.rsSt h4{margin:0;font-size:15px;font-weight:600;display:flex;justify-content:space-between;gap:8px}.rsSt h4 small{font-weight:400;color:var(--mute);font-size:12.5px}
.rsSt .k{display:flex;gap:14px;font-size:13.5px;flex-wrap:wrap}.rsSt .k b{font-variant-numeric:tabular-nums}
.rsSimG{display:grid;grid-template-columns:minmax(420px,1fr) minmax(460px,1.25fr);gap:16px;align-items:start;max-width:1500px;margin:0 auto}
.rsDiff{display:grid;grid-template-columns:repeat(18,minmax(0,1fr));gap:4px;height:150px;position:relative;margin:8px 0 2px}
.rsDiff::after{content:'';position:absolute;left:0;right:0;top:50%;border-top:1px dashed var(--mute)}
.rsDiff div{display:grid;grid-template-rows:1fr 1fr}.rsDiff div span{display:flex;flex-direction:column}
.rsDiff div span:first-child{justify-content:flex-end}.rsDiff i{display:block;width:70%;margin:0 auto}
.rsDiff i.up{background:var(--bad);border-radius:2px 2px 0 0}.rsDiff i.dn{background:var(--acc);border-radius:0 0 2px 2px}
.rsDn{display:grid;grid-template-columns:repeat(18,minmax(0,1fr));gap:4px;font-size:11.5px;color:var(--mute);text-align:center;font-variant-numeric:tabular-nums}
.rsRep{display:grid;grid-template-columns:repeat(18,minmax(0,1fr));gap:4px;margin:8px 0}
.rsRep button{display:flex;flex-direction:column;align-items:center;padding:5px 0;border-radius:8px;border:1px solid transparent;font:inherit;font-size:11.5px;color:var(--mute);cursor:pointer;background:var(--soft)}
.rsRep button b{font-size:16px;color:var(--ink);font-weight:600}
.rsRep button.bd{background:light-dark(#F6E1DA,#4A2A24)}.rsRep button.gd{background:light-dark(#D6E6D3,#244232)}
.rsRep button[aria-pressed=true]{border-color:var(--ink)}
.rsProg{height:4px;background:var(--soft);border-radius:2px;overflow:hidden;margin-top:8px}.rsProg span{display:block;height:100%;background:var(--acc);width:0}
/* phone: the same three tabs as a page of their own (opened from All tools), one column */
#rx{position:fixed;inset:0;z-index:61;background:var(--bg);color:var(--ink);overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
#rx[hidden]{display:none}
#rx .rxIn{padding:max(18px,env(safe-area-inset-top,0px)) 16px 28px}
#rx h2.rxT{margin:0 0 12px;font-size:28px;font-weight:500;letter-spacing:-.02em;line-height:1.15}
#rx .rxP{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:8px}#rx .rxP select{width:100%;min-height:44px}
#rx .rxTg{margin:10px 2px 0;font-size:14px;color:var(--mute)}
#rx .rxS{position:sticky;top:0;z-index:4;display:flex;margin:8px 0 16px;background:var(--bg);border-bottom:1px solid var(--line)}
#rx .rxS button{flex:1;min-height:48px;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;background:transparent;color:var(--mute);font:inherit;font-size:15px;font-weight:500;cursor:pointer;white-space:nowrap}
#rx .rxS button[aria-selected=true]{color:var(--ink);border-bottom-color:var(--acc)}
#rx button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
#rx.t-brief #rsBrief,#rx.t-sim #rsSim,#rx.t-hole #rsHole,#rx.t-hole #rsMine{display:block}
#rx .rsC{background:var(--panel)}
#rx .rsG{display:flex;flex-direction:column;align-items:stretch;gap:14px}#rx .rsG>.rsCol{display:contents}#rx .rsTgt{order:-2}#rx .rsKeyC{order:-1}
#rx .rsTbl .c2{display:none}#rx .rsTbl td{padding:11px 4px;font-size:14.5px}#rx .rsTbl th{padding:4px;white-space:nowrap}#rx .rsTbl .nt{font-size:13px}
#rx .rsKey{min-height:52px;font-size:15px;line-height:1.4}#rx .rsBtn,#rx .rsChips button{min-height:44px;font-size:15px}
#rx .rsC p,#rx .rsC li{font-size:15px}#rx .rsM{font-size:13.5px}#rx textarea{font-size:16px}
#rx .rsCond{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:14px 16px}#rx .rsCond>span.l:not(:first-child){margin-top:6px}#rx .rsCond select{min-height:44px}#rx .rsCond #rsRun{margin:6px 0 0!important}
#rx .rsSimG,#rx .rsSG{grid-template-columns:minmax(0,1fr)}
#rx .rsRep{grid-template-columns:repeat(9,minmax(0,1fr))!important}#rx .rsRep button{min-height:48px}
#rx .rsDn{font-size:10.5px;gap:1px}#rx .rsDiff{gap:1px}
.rxN{display:flex;align-items:center;gap:8px;margin:0 0 16px}.rxN .btn{min-width:48px;min-height:44px}.rxN .go{margin-left:auto}
#rx .rsHd h2{font-size:30px}
@media(min-width:901px){
 #rx{display:none!important}
 body.rs #play.on{display:grid;grid-template-columns:232px minmax(0,1fr) 420px;grid-template-rows:auto minmax(0,1fr);height:100%}
 body.rs #rsBar{display:flex;grid-column:1/-1;align-items:center;gap:14px;padding:10px 20px;border-bottom:1px solid var(--line);background:var(--panel);flex-wrap:wrap}
 #rsBar .rsT{display:flex;gap:6px}
 #rsBar .rsT button{font:inherit;font-size:15px;font-weight:500;min-height:40px;padding:0 16px;border-radius:99px;border:1px solid var(--line);background:transparent;color:var(--ink);cursor:pointer}
 #rsBar .rsT button[aria-selected=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
 #rsBar .rsK{font-size:13px;color:var(--mute)}
 #rsBar .rsP{margin-left:auto;display:flex;gap:8px;align-items:center}
 #rsBar .rsP select{min-height:40px;padding:6px 10px;max-width:240px}
 #rsBar .rsTg{font-size:14px;padding:8px 12px;border-radius:12px;background:var(--soft);white-space:nowrap}
 body.rs .mapwrap{grid-column:2;grid-row:2}
 body.rs .side{grid-column:3;grid-row:2}
 /* Hole by hole (Justin, Dec 11): reading 40% | map 40% | hole list 20% */
 body.rs.rs-hole #play.on{grid-template-columns:minmax(400px,2fr) minmax(0,2fr) minmax(210px,1fr)}
 body.rs.rs-hole .side{grid-column:1;grid-row:2;width:auto;padding:30px clamp(24px,2.8vw,48px) 48px;border-right:1px solid var(--line);gap:8px}
 body.rs.rs-hole .side>*{width:100%;max-width:720px}
 body.rs.rs-hole .mapwrap{grid-column:2;grid-row:2}
 body.rs.rs-hole #rsHoles{display:flex;grid-column:3;grid-row:2;flex-direction:column;padding:22px 14px 16px;border-left:1px solid var(--line);background:var(--panel);overflow:auto}
 body.rs.rs-hole #histNote,body.rs.rs-hole #rpStrip,body.rs.rs-hole #plog{display:none}
 body.rs.rs-hole #condBox{margin-top:14px}
 body.rs.rs-hole #rsNow,body.rs.rs-hole #rsMine{display:block}
 body.rs.rs-hole #rsMine{order:30;margin-top:18px;padding-top:20px;border-top:1px solid var(--line)}
 body.rs:not(.rs-hole) .mapwrap,body.rs:not(.rs-hole) .side{display:none}
 body.rs.rs-brief #rsBrief,body.rs.rs-sim #rsSim{display:block;grid-column:1/-1;grid-row:2;overflow:auto;padding:18px 20px 28px}
 body.rs.rs-hole .side .dist,body.rs.rs-hole .side .lab,body.rs.rs-hole #typedF,body.rs.rs-hole #gpsBtn,body.rs.rs-hole #rdyBtn,body.rs .side .picks,body.rs #planBtn2{display:none}
 body.rs.rs-hole #rsHole{display:block}
 body.rs.rs-hole .side .rec .club{font-size:30px}
 @media(max-width:1280px){.rsG{grid-template-columns:minmax(0,1fr) minmax(0,1.4fr)}.rsG>.rsCol:last-child{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}.rsSimG{grid-template-columns:1fr}body.rs #play.on{grid-template-columns:200px minmax(0,1fr) 380px}}
}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

const play=Q('#play');if(!play)return;
const TABS=[['brief','Round brief'],['hole','Hole by hole'],['sim','Simulate']];
play.insertAdjacentHTML('afterbegin',`<div id="rsBar"><div class="rsT" role="tablist" aria-label="Research">${TABS.map(t=>`<button role="tab" data-rs="${t[0]}" aria-selected="false">${t[1]}</button>`).join('')}</div><span class="rsK" title="On a computer, Play is for planning. Your phone is the on-course caddie.">Plan the round</span><div class="rsP"><select id="rsCourse" aria-label="Course"></select><select id="rsTee" aria-label="Tee box"></select><span class="rsTg" id="rsTg"></span></div></div><nav id="rsHoles" aria-label="Holes"></nav>`);
play.insertAdjacentHTML('beforeend','<div id="rsBrief" aria-live="polite"></div><div id="rsSim"></div>');
Q('.side')?.insertAdjacentHTML('afterbegin','<div id="rsHole"></div>');Q('.side')?.insertAdjacentHTML('beforeend','<div id="rsMine"></div>');Q('#rec')?.insertAdjacentHTML('beforebegin','<div id="rsNow"><h3>From where the ball sits</h3><p>Click the map to move the ball. Next shot plays the plan to its likely finish.</p></div>');

/* ---------- phone page ---------- */
document.body.insertAdjacentHTML('beforeend',`<div id="rx" role="region" aria-label="Plan a round" hidden><div class="rxIn"><h2 class="rxT">Plan a round</h2><div class="rxP"><select id="rxCourse" aria-label="Course"></select><select id="rxTee" aria-label="Tee box"></select></div><p class="rxTg" id="rxTg"></p><div class="rxS" role="tablist" aria-label="Plan a round">${TABS.map(t=>`<button type="button" role="tab" data-rs="${t[0]}" aria-selected="false">${t[1]}</button>`).join('')}</div><div id="rxB"></div></div></div>`);
const rx=Q('#rx'),PX=()=>!DESK.matches&&!rx.hidden;let RXH=1;/* RXH: the hole being read on the phone page. S.hole stays on the hole being played. */
const HOME=['#rsHole','#rsMine','#rsBrief','#rsSim'].map(id=>{const el=Q(id),m=document.createComment(id);el.before(m);return[el,m]});
function housePanels(){for(const[el,m]of HOME){if(DESK.matches){if(m.nextSibling!==el)m.after(el)}else if(el.parentNode!==Q('#rxB'))Q('#rxB').append(el)}}
const curHole=()=>DESK.matches?S().hole:Math.min(RXH,S().course.holes.length);

/* ---------- state ---------- */
let TAB=LSg('rsTab','brief');
const R={cid:null,doc:null};/* research doc for the course */
function docFor(cid){if(R.cid===cid&&R.doc)return R.doc;R.cid=cid;R.doc=LSg('rs_'+cid,null)||{notes:{},tee:{},seen:{},round:''};pullDoc(cid);return R.doc}
async function pullDoc(cid){const s=S();if(!s?.db)return;try{const d=await s.db.collection(`data/users/${s.uid}/lists/research`).doc(cid).get();if(d.exists&&R.cid===cid){const v=d.data();if((v.ts||0)>(R.doc.ts||0)){R.doc={notes:{},tee:{},seen:{},round:'',...v};LSs('rs_'+cid,R.doc);paint()}}}catch(e){console.warn('research',e)}}
let saveT=0;
function saveDoc(){const cid=R.cid,d=R.doc;if(!cid||!d)return;d.ts=Date.now();LSs('rs_'+cid,d);clearTimeout(saveT);saveT=setTimeout(async()=>{const s=S();if(!s?.db)return;try{await s.db.collection(`data/users/${s.uid}/lists/research`).doc(cid).set(JSON.parse(JSON.stringify(d)))}catch(e){console.warn('research save',e)}},600)}

const on=()=>((DESK.matches&&!(Q('#ws')&&!Q('#ws').hidden))||PX())&&!!S()?.course;/* nothing is worked out while Home covers Play: it took seconds at every launch */
function setTab(t){TAB=t;LSs('rsTab',t);paint();if(PX())rx.scrollTop=0}
function openPhone(t,n){if(DESK.matches){Q('nav [data-tab=play]')?.click();setTab(t||TAB);return}if(n)RXH=n;else if(rx.hidden)RXH=S()?.hole||1;rx.hidden=false;document.documentElement.style.overflow='hidden';setTab(t||TAB)}
function closePhone(){if(rx.hidden)return;rx.hidden=true;document.documentElement.style.overflow='';SIM.tok=(SIM.tok||0)+1/* stop a running simulation */}
function paint(){
  const b=document.body,ok=DESK.matches;b.classList.toggle('rs',ok);for(const[t]of TABS)b.classList.toggle('rs-'+t,ok&&TAB===t);
  housePanels();for(const[t]of TABS)rx.classList.toggle('t-'+t,TAB===t);
  QA('#rsBar [data-rs],#rx [data-rs]').forEach(x=>x.setAttribute('aria-selected',x.dataset.rs===TAB));
  const ab=Q('#autoBtn');if(ab)ab.textContent=ok?'Next shot':'Simulate';
  if(!on())return;picks();
  if(TAB==='hole'){if(ok)holes();holePanel()}
  else if(TAB==='brief')brief();
  else sim();
}

/* ---------- top bar: course and tee mirror the side panel's pickers ---------- */
function picks(){const cs=Q('#courseSel'),ts=Q('#teeSel'),ph=!DESK.matches,a=Q(ph?'#rxCourse':'#rsCourse'),t=Q(ph?'#rxTee':'#rsTee');
  if(a.innerHTML!==cs.innerHTML)a.innerHTML=cs.innerHTML;a.value=cs.value;if(t.innerHTML!==ts.innerHTML)t.innerHTML=ts.innerHTML;t.value=ts.value;
  const sh=sheet();Q(ph?'#rxTg':'#rsTg').textContent=sh?`Target ${sh.target}`+` · plan ${f1(sh.exp)}`+(sh.hist?` · real rounds ${Math.round(sh.hist.v)}`:''):'';}
Q('#rsCourse').onchange=Q('#rxCourse').onchange=e=>{const cs=Q('#courseSel');cs.value=e.target.value;cs.dispatchEvent(new Event('change',{bubbles:true}))};
Q('#rsTee').onchange=Q('#rxTee').onchange=e=>{const ts=Q('#teeSel');ts.value=e.target.value;ts.dispatchEvent(new Event('change',{bubbles:true}))};
Q('#rsBar .rsT').onclick=Q('#rx .rxS').onclick=e=>{const b=e.target.closest('[data-rs]');if(b)setTab(b.dataset.rs)};

/* ---------- shared data ---------- */
function plan(){try{return C().gpPlan?.()||[]}catch(e){console.warn(e);return[]}}
function sheet(){try{return window.__ccRound?.sheet?.()||null}catch(e){return null}}
const short=c=>String(c||'').replace('Driver','Dr').replace(/(\d) iron/,'$1i').replace(/(\d) hybrid/,'$1h').replace(/(\d) wood/,'$1w').replace(/Pitching wedge/,'PW').replace(/ wedge.*$/,'').replace(/,.*$/,'');
function keyMap(sh){const m={};for(const k of sh?.keys||[])m[k.n]=k.kind;return m}
function goHole(n){if(PX()){RXH=n;setTab('hole');return}C().setHole?.(n);if(TAB!=='hole')setTab('hole');else paint()}
function b18(n){const s=S();return window.__ccB18Hole?.(s.course.id,n)||null}

/* ---------- Hole by hole ---------- */
function holes(){const s=S(),P=plan(),sh=sheet(),K=keyMap(sh),D=docFor(s.course.id),box=Q('#rsHoles');
  const sum=L=>L.reduce((a,p)=>a+(p.exp||p.par),0),exp=sum(P),row=p=>`<button class="rsH" data-n="${p.n}" aria-current="${p.n===s.hole}"><b>${p.n}</b><span class="p">${esc(p.shots.map(x=>short(x.club)).join(' · ')||'–')}</span><span class="e">${p.exp?f1(p.exp):''}</span><i class="${K[p.n]==='chance'?'kc':K[p.n]?'k':D.seen[p.n]?'ok':''}" title="${K[p.n]==='danger'?'Danger hole':K[p.n]==='chance'?'Best chance':D.seen[p.n]?'Reviewed':'Not reviewed yet'}"></i></button>`;
  const nine=P.length===18,F=nine?P.slice(0,9):P,B=nine?P.slice(9):[],sub=(l,L)=>`<div class="rsSub"><span>${l}</span><span>par ${L.reduce((a,p)=>a+p.par,0)} · <b>${f1(sum(L))}</b></span></div>`;
  box.innerHTML=`<p class="rsHt">Holes</p><p class="rsHs">Plan ${f1(exp)}${sh?`, target ${sh.target}`:''}</p><div class="rsHh"><span>Hole and clubs</span><span>Plan</span></div>`+F.map(row).join('')+(nine?sub('Out',F)+B.map(row).join('')+sub('In',B):'')+
   `<div class="rsHf">Red dot: a hole that decides the round. Green: you've looked at it.</div>`}
Q('#rsHoles').onclick=e=>{const b=e.target.closest('[data-n]');if(b)goHole(+b.dataset.n)};
function holePanel(){const s=S(),n=curHole(),p=plan().find(x=>x.n===n),box=Q('#rsHole');if(!p||!box)return;const D=docFor(s.course.id),sh=sheet(),K=keyMap(sh),th=sh?.holes.find(h=>h.n===n);
  if(!D.seen[n]){D.seen[n]=1;saveDoc();const i=Q(`#rsHoles [data-n="${n}"] i`);if(i&&!i.classList.contains('k'))i.classList.add('ok')}
  const N=C().GP?.notes?.[s.course.id],note=N?.holes?.[n],h=b18(n),tees=teeOpts(n);
  const lv=x=>x<20?Math.round(x*3)+' ft':Math.round(x)+' yds';
  const steps=p.shots.map((x,i)=>`<li><span><b>${esc(x.club)}</b>${x.fly?`, fly it ${x.fly}`:''}${i?` from ${x.D}`:''}<small>${esc(x.aim.charAt(0).toUpperCase()+x.aim.slice(1))}${x.leave!=null&&i===p.shots.length-1?`. Leaves ${lv(x.leave)}.`:'.'}</small></span></li>`).join('');
  const res=[];if(note)res.push(esc(note));if(h)res.push(`In 18Birdies you average ${f1(h.avg)} on this hole${h.hot?', one of your three most up-and-down holes':''}.`);
  if(K[n]==='danger')res.push('One of the two hardest holes on your numbers. Bogey keeps you on target.');if(K[n]==='chance')res.push('Your best scoring chance on the plan. Commit to the club.');
  const tee=s.tee,tag=K[n]==='danger'?'<span class="tag d">Danger hole</span>':K[n]==='chance'?'<span class="tag g">Best chance</span>':'';
  const N9=s.course.holes.length,nav=PX()?`<div class="rxN"><button type="button" class="btn" data-rxh="${n>1?n-1:N9}" aria-label="Previous hole">‹</button><button type="button" class="btn" data-rxh="${n<N9?n+1:1}" aria-label="Next hole">›</button><button type="button" class="btn go" data-rxmap="${n}">See it on the map</button></div>`:'';
  box.innerHTML=nav+`<header class="rsHd"><h2>Hole ${n}</h2><p>Par ${p.par}, ${p.yds} yds from the ${esc(tee)} tees${p.pl&&Math.abs(p.pl-p.yds)>=3?`, plays like ${p.pl} with the hill, wind and temperature`:''}${p.hcp?`. Stroke index ${p.hcp}`:''}.</p>
   <dl class="rsKs"><div><dt>Plan</dt><dd>${p.exp?f1(p.exp):'–'}</dd></div>${th?`<div><dt>Target</dt><dd>${Math.round(th.t)}</dd></div>`:''}${h?`<div><dt>Your average</dt><dd>${f1(h.avg)}</dd></div>`:''}${tag}</dl></header>
   <section class="rsSec"><h3>The plan</h3>${steps?`<ol class="rsPlan">${steps}</ol>`:'<p class="rsM">Import your shots and the caddie plans every shot here.</p>'}</section>
   ${res.length?`<section class="rsSec"><h3>What you know about this hole</h3><ul class="rsKnow">${res.map(r=>`<li>${r}</li>`).join('')}</ul></section>`:''}`;
  const mine=Q('#rsMine');
  mine.innerHTML=`<h3>My plan for hole ${n}</h3>${tees.length>1?`<label for="rsTeeClub">Tee club when Simulate plays “My plan”</label><select id="rsTeeClub"><option value="">Caddie's pick${tees[0]?' ('+esc(tees[0].name)+')':''}</option>${tees.map(c=>`<option value="${esc(c.id)}"${D.tee[n]===c.id?' selected':''}>${esc(c.name)}, ${c.e.toFixed(2)} strokes</option>`).join('')}</select>`:''}<label for="rsNote">Note for the tee</label><textarea id="rsNote" placeholder="What you want to remember when you get here">${esc(D.notes[n]||'')}</textarea>`;
  Q('#rsNote').oninput=e=>{D.notes[n]=e.target.value.slice(0,600);if(!D.notes[n])delete D.notes[n];saveDoc()};
  const tc=Q('#rsTeeClub');if(tc)tc.onchange=e=>{if(e.target.value)D.tee[n]=e.target.value;else delete D.tee[n];saveDoc();SIM.res=null}}
Q('#rsHole').addEventListener('click',e=>{const a=e.target.closest('[data-rxh]'),m=e.target.closest('[data-rxmap]');if(a){RXH=+a.dataset.rxh;setTab('hole')}else if(m)C().goHole?.(S().course.id,+m.dataset.rxmap)});
const TO={};
function teeOpts(n){/* tee-shot options at this hole's tee, from the caddie's optimizer (cached per plan) */
  const s=S(),k=planKey()+'|'+n;if(TO[k])return TO[k];const h=s.course.holes[n-1];if(!h||h.par<4||!C().optimize)return TO[k]=[];
  const r=withHole(n,()=>C().optimize()).filter(x=>!x.putt).slice(0,6).map(x=>({id:x.club.id,name:x.club.name,e:x.e}));return TO[k]=r}
function planKey(){const s=S();return[s.course.id,window.__ccGround?.sig(s.course.id)||'',s.tee,(s.clubs||[]).length,(s.clubs||[]).map(c=>c.shots.length).join(','),JSON.stringify(window.__ccDay||0)].join('|')}
function withHole(n,fn){/* run fn with the ball on the tee of hole n, then put everything back (as gpPlan does) */
  const s=S(),keep={hole:s.hole,ball:s.ball,pin:s.pin,aimAt:s.aimAt,sel:s.sel,typed:s.typed},h=s.course.holes[n-1];
  try{s.typed=null;s.hole=n;s.cache=null;s.ball=[...(h.tees[s.tee]||Object.values(h.tees)[0])];s.pin=[...h.pin];s.aimAt=null;s.sel=null;return fn()}finally{Object.assign(s,keep);s.cache=null}}

/* ---------- Round brief ---------- */
const NQ={};
function brief(){const s=S(),c=s.course,P=plan(),sh=sheet(),K=keyMap(sh),box=Q('#rsBrief'),D=docFor(c.id),N=C().GP?.notes?.[c.id];
  if(!s.clubs?.length){box.innerHTML=`<div class="rsC" style="max-width:640px;margin:40px auto"><h3>Import your shots first</h3><p>The brief plans every hole from your own TrackMan shots. Add them on the Data tab, then come back.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn pri" data-act="import">Import your shots</button><button type="button" class="btn" data-act="sample">Try the sample golfer</button></div></div>`;return}
  /* ask for the saved notes once per course and connection; repaint only when notes came back (without a database the answer is never cached, and repainting on every answer looped forever) */
  const nk=c.id+'|'+(s.db?1:0);if(!N&&!(c.id in (C().GP?.notes||{}))&&!NQ[nk]&&C().gpLoadNotes){NQ[nk]=1;C().gpLoadNotes(c.id).then(v=>{if(v&&TAB==='brief'&&S().course.id===c.id)brief()}).catch(()=>{})}
  const keys=[...(N?.keys||[])],big=[...s.clubs].filter(k=>Math.abs(k.bias)>=5).sort((a,b)=>Math.abs(b.bias)-Math.abs(a.bias)).slice(0,3).map(k=>`${k.name} ${Math.round(Math.abs(k.bias))} ${k.bias<0?'L':'R'}`);
  if(big.length)keys.push(`Biggest average misses in your bag: ${big.join(', ')}. The aims already allow for them.`);
  if(!c.features)keys.push('No hazards mapped on this course yet: clubs come from yardages and your dispersion only.');
  const A=window.__ccPlan,sg=A?.sg,yds=P.reduce((a,p)=>a+p.yds,0),par=P.reduce((a,p)=>a+p.par,0),exp=P.reduce((a,p)=>a+(p.exp||p.par),0);
  const sgRows=sg?[['Off the tee',sg.tee],['Approach',sg.app],['Around the green',sg.arg],['Putting',sg.putt]]:[],mx=Math.max(2,...sgRows.map(r=>Math.abs(r[1])));
  const sgBar=(l,v)=>`<div class="rsSg"><span>${l}</span><span class="t"><span style="${v<0?'right:50%':'left:50%'};width:${Math.abs(v)/mx*50}%;background:${v<0?'var(--bad)':'var(--acc)'}"></span></span><b class="num" style="text-align:right;${v<0?'color:var(--bad)':''}">${sgn(v)}</b></div>`;
  const keyHtml=(sh?.keys||[]).map(k=>{const p=P.find(x=>x.n===k.n);return`<button class="rsKey" data-n="${k.n}"><b class="n">${k.n}</b><span><span class="${k.kind==='danger'?'d':'g'}">${k.kind==='danger'?'Danger':'Best chance'}</span> · par ${k.par}, ${k.yds}. ${esc(p?.shots.map(x=>x.club).join(', then ')||'')}. ${window.__ccGoals.word(Math.round(k.t-k.par))} is on target.</span></button>`}).join('');
  const T=sh?.holes||[],tOf=n=>T.find(h=>h.n===n);
  const hasAvg=P.some(p=>b18(p.n));
  const rows=P.map(p=>{const h=b18(p.n),t=tOf(p.n),nt=D.notes[p.n];return`<tr data-n="${p.n}" class="${K[p.n]==='danger'?'dz':K[p.n]==='chance'?'bc':''}"><td><b>${p.n}</b></td><td class="c2">${p.par}</td><td class="r">${p.yds}${p.pl&&Math.abs(p.pl-p.yds)>=3?`<div class="rsM" style="margin:0;font-size:12px">plays ${p.pl}</div>`:''}</td><td>${esc(p.shots.map(x=>short(x.club)+(x.fly?' ~'+x.fly:'')).join(' · ')||'–')}${nt?`<span class="nt">${esc(nt)}</span>`:''}</td><td class="r">${p.exp?f1(p.exp):''}</td>${hasAvg?`<td class="r">${h?f1(h.avg):'–'}</td>`:''}<td class="r">${t?Math.round(t.t):''}</td></tr>`}).join('');
  const real=sh?.hist;
  box.innerHTML=`<div class="rsG"><div class="rsCol">
   <div class="rsC"><h3>How to play ${esc(c.name.replace(/^.*?: /,''))}</h3>${keys.length?`<ul>${keys.map(k=>`<li>${esc(k)}</li>`).join('')}</ul>`:'<p class="rsM">No course notes yet. The plan table has every club and aim.</p>'}</div>
   ${keyHtml?`<div class="rsC rsKeyC"><h3>Holes that decide it</h3>${keyHtml}</div>`:''}
   ${sg?`<div class="rsC"><h3>Where your strokes go</h3><p class="rsM">Your last rounds in 18Birdies against a ${A.b.h===0?'scratch golfer':A.b.h+' handicap'}.</p>${sgRows.map(r=>sgBar(r[0],r[1])).join('')}<p style="margin-top:8px">Fairways ${Math.round(A.A.fir*100)}%, greens ${f1(A.A.gir)}, putts ${f1(A.A.putts)}, doubles ${f1(A.A.dbl)} a round.</p>${A.P?.[0]?`<p class="rsM">Biggest saving: ${esc(A.P[0].t)} (about ${f1(A.P[0].save)} strokes).</p>`:''}</div>`:`<div class="rsC"><h3>Where your strokes go</h3><p class="rsM">Import your 18Birdies rounds (Data tab) to see putting, chipping and approach losses here.</p></div>`}
  </div>
  <div class="rsC"><h3>Every shot, all ${P.length} holes</h3><p class="rsM">${esc(s.tee)} tees · ${yds.toLocaleString()} yds · par ${par}. ${DESK.matches?'Click a hole to plan it on the map.':'Tap a hole for its plan, your history there and your notes.'}</p>
   <table class="rsTbl"><thead><tr><th>Hole</th><th class="c2">Par</th><th class="r">Yds</th><th>Clubs</th><th class="r">Plan</th>${hasAvg?'<th class="r">Your avg</th>':''}<th class="r">Target</th></tr></thead><tbody>${rows}</tbody>
   <tfoot><tr><td>Total</td><td class="c2">${par}</td><td class="r">${yds.toLocaleString()}</td><td></td><td class="r">${f1(exp)}</td>${hasAvg?`<td class="r">${P.every(p=>b18(p.n))?f1(real.v):'–'}</td>`:''}<td class="r">${sh?sh.target:''}</td></tr></tfoot></table></div>
  <div class="rsCol">
   ${sh?`<div class="rsTgt"><div style="font-size:13px;opacity:.85">Target</div><div class="big">${sh.target}</div><p>${real?`${Math.round(W_REAL*100)}% how you really score (${f1(real.v)}, ${esc(real.src)}) and ${Math.round((1-W_REAL)*100)}% the plan from your shots (${f1(sh.exp)}). Real rounds count more: they carry course management and putting.`:`The plan from your shots (${f1(sh.exp)}). Import 18Birdies rounds and the target leans on how you really score.`}${real?.sim?` Your ${esc(real.sim.src.replace(/^your /,''))} show your ball-striking potential, ${f1(real.sim.v)}.`:''}</p></div>`:''}
   <div class="rsC" id="rsBSim"><h3>Simulated round</h3><p class="rsM">Working out 400 rounds from your shots…</p></div>
   <div class="rsC"><label for="rsRound" style="font-weight:600;font-size:16px;display:block;margin-bottom:6px">My notes for the round</label><textarea id="rsRound" placeholder="Your game plan in your own words">${esc(D.round||'')}</textarea><p class="rsM" style="margin:6px 0 0">Saved with this course. Hole notes show in the table.</p></div>
  </div></div>`;
  box.querySelectorAll('[data-n]').forEach(el=>el.onclick=()=>goHole(+el.dataset.n));
  Q('#rsRound').oninput=e=>{D.round=e.target.value.slice(0,2000);saveDoc()};
  briefSim();
}
function briefSim(){const box=Q('#rsBSim');if(!box)return;const sh=sheet();
  runSims({n:400,strats:['plan'],quiet:true},r=>{const b=Q('#rsBSim');if(!b)return;const x=r.plan;if(!x){b.innerHTML='<h3>Simulated round</h3><p class="rsM">Import your shots to simulate a round.</p>';return}
    b.innerHTML=`<h3>Simulated round</h3>${histHtml(x.tot,sh?.target)}<p style="margin:8px 0">${r.n} rounds playing the caddie's plan: middle ${x.mid}, 8 in 10 between ${x.lo} and ${x.hi}.${sh?` Beat ${sh.target}: ${x.pBeat}%.`:''}</p><button class="rsBtn pri" id="rsToSim">Open Simulate to compare strategies</button>`;
    Q('#rsToSim').onclick=()=>setTab('sim')})}
function histHtml(tot,tg){if(!tot.length)return'';const lo=Math.min(...tot),hi=Math.max(...tot),bins=[];for(let v=lo;v<=hi;v++)bins.push(0);for(const t of tot)bins[t-lo]++;const m=Math.max(...bins);
  return`<div class="rsHist" aria-hidden="true">${bins.map((b,i)=>`<span class="${tg!=null&&lo+i<=tg?'u':''}" style="height:${b/m*100}%" title="${lo+i}: ${b}"></span>`).join('')}</div><div class="rsAx"><span>${lo}</span>${tg!=null&&tg>lo&&tg<hi?`<span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:var(--acc);margin-right:5px"></i>${tg} or better</span>`:''}<span>${hi}</span></div>`}

/* ---------- simulation engine ---------- */
/* Each round: the tee shot is the strategy's club with the caddie's best aim; after that, the club whose usual total is closest
   to the distance (shorter and wider from rough, sand and trees), aimed so its average miss lands on the line; inside 35 yds the
   rest is drawn from your scoring curve (chips and putts). Every full shot is one of your real TrackMan shots, drawn at random. */
const SIM={res:null,key:'',feel:null,miss:null,n:1000,mode:'real',sel:'safe',rep:null,repH:null,busy:false};
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const LIE={fairway:[1,1],tee:[1,1],rough:[.94,1.15],sand:[.88,1.25],trees:[.75,1.4]};
const PREP={};
function prep(){/* per hole: map data and tee options for each strategy */
  const s=S(),cc=C();if(!s.clubs?.length||!cc.optimize||!cc.condClubs)return null;const D=docFor(s.course.id),CL=cc.condClubs();
  const pk=cc.GP?.cache?.plan,ck=JSON.stringify([D.tee,CL.full.map(c=>[c.id,c.carry,c.total])]);if(pk&&PREP.p===pk&&PREP.k===ck)return PREP.v;/* same plan, same clubs: reuse */
  const full=CL.full.filter(c=>c.id!=='Driver').slice().sort((a,b)=>b.total-a.total),part=(CL.part||[]).slice();
  const H=s.course.holes.map(h=>withHole(h.n,()=>{const HD=cc.holeData(),res=cc.optimize().filter(r=>!r.putt);const top=res[0];if(!top)return null;
    const drv=h.par>3&&res.find(r=>r.club.id==='Driver')||top;
    const near=res.filter(r=>r.e<=top.e+.25),safe=h.par>3?near.reduce((a,r)=>r.trouble+r.dbl<a.trouble+a.dbl-1e-9?r:a,top):top;
    const mine=res.find(r=>r.club.id===D.tee[h.n])||top;
    return{n:h.n,par:h.par,H:HD,H2:{...HD,noFly:true},tee:[...s.ball],pin:[...s.pin],opt:{plan:top,driver:drv,safe,mine}}}));
  if(H.some(h=>!h))return null;const v={H,full,part,E:cc.E,play:cc.play,lieAt:cc.lieAt,dist:cc.dist,rot:cc.rot,rise:cc.rise,slopeK:cc.slopeK,climb:cc.climb};Object.assign(PREP,{p:pk,k:ck,v});return v}
function drawShot(c,r,F,lie){const sm=c.sample;const s=sm[Math.floor(r()*sm.length)],ms=c.bias||0,k=LIE[lie]||LIE.rough,dk=F.dk||1,ds=F.ds||1;
  const ca=s.carry*dk,side=(ms+(s.side-ms)*ds+(F.dx||0)*ca/100)*k[1];return{carry:ca*k[0],total:(ca+Math.max(0,s.total-s.carry))*k[0],side,tside:side+(s.tside-s.side)*k[1]}}
function pickClub(G,d,lie){const k=(LIE[lie]||LIE.rough)[0];let best=null,bd=1e9;
  for(const c of G.full){const dd=Math.abs(c.total*k-d);if(dd<bd){bd=dd;best=c}}
  for(const c of G.part){const dd=Math.abs(c.total*k-d);if(dd<bd-3){bd=dd;best=c}}
  if(best&&best.total*k<d-15&&best!==G.full[0]){/* too short: never happens with nearest, kept for clarity */}
  if(best&&best.total*k>d+12){/* nothing short enough: a feel partial of the shortest club */const w=G.full[G.full.length-1],q=d/(w.total*k);
    return{...w,name:w.name+' partial',sample:w.sample.map(s=>({carry:s.carry*q,total:s.total*q,side:s.side*q,tside:s.tside*q})),bias:(w.bias||0)*q,total:w.total*q}}
  return best}
/* yards the climb or drop to the pin adds; trees stop only the tee shot here, because a simulated golfer who always aims at the pin would hit the same tree again */
const hill=(G,h,B,d)=>h.H.gz?G.climb(G.rise(B,h.pin,h.H),G.slopeK({carry:d})):0;
const intDraw=(e,r)=>{const f=Math.floor(e);return f+(r()<e-f?1:0)};
function simHole(G,h,strat,r,F,nar){const{E,play,lieAt,dist,rot}=G;let B=h.tee,lie='tee',n=0;const P=h.pin,o=h.opt[strat];
  for(let k=0;k<8&&n<h.par+6;k++){const d=dist(B,P);
    if(lie==='green'){const p=intDraw(E('green',d),r);n+=p;nar&&nar.push(`${p} putt${p===1?'':'s'} from ${Math.round(d*3)} ft`);return n}
    if(d<=35){const p=intDraw(E(lie,d),r);n+=p;nar&&nar.push(`${p} to get down from ${Math.round(d)} yds (${lie==='sand'?'bunker':lie})`);return n}
    let c,f;if(k===0){c=o.club;f=o.f}else{c=pickClub(G,d+hill(G,h,B,d),lie);const u=[(P[0]-B[0])/d,(P[1]-B[1])/d],ms=c.bias||0;f=rot(u,Math.atan2(ms,Math.max(30,c.total)))}
    const sh=drawShot(c,r,F,k===0?'tee':lie),res=play(c,B,f,k===0?h.H:h.H2,P,[sh]),ep=res.ends[0];
    if(res.pen>0){const L=dist(ep,P)+5,v=[B[0]-P[0],B[1]-P[1]],vl=Math.hypot(v[0],v[1])||1;B=[P[0]+v[0]/vl*L,P[1]+v[1]/vl*L];n+=2;lie='rough';nar&&nar.push(`${c.name}: in the water, drop ${Math.round(L)} yds out (+1)`);continue}
    n++;const nl=lieAt(ep,h.H);nar&&nar.push(`${c.name}${c.swing&&c.swing!=='full'?'':''}: ${nl==='tee'?'fairway':nl==='sand'?'bunker':nl}, ${nl==='green'?Math.round(dist(ep,P)*3)+' ft':Math.round(dist(ep,P))+' yds'} left`);
    B=ep;lie=nl==='tee'?'fairway':nl}
  return n}
/* the clubs already carry today's check-in; picking another feel here replaces it (it used to be added on top) */
const ckNow=()=>window.__ccRound?.checkin||{feel:'normal',miss:'none'};
function feelF(){const R=window.__ccRound,ck=ckNow(),fe=(R?.FEEL||[]).find(x=>x[0]===(SIM.feel||ck.feel)),mi=(R?.MISS||[]).find(x=>x[0]===(SIM.miss||ck.miss)),a=fe?.[2]||{},b=mi?.[2]||{},D=window.__ccDay||{};
  return{dk:(a.dk||1)*(b.dk||1)/(D.dk||1),ds:(a.ds||1)*(b.ds||1)/(D.ds||1),dx:(a.dx||0)+(b.dx||0)-(D.dx||0)}}
function gapFor(G,means){/* extra strokes per hole so the blended score leans 75% on real rounds */
  const s=S(),sh=sheet();if(SIM.mode!=='real'||!sh?.hist)return null;const hs=G.H.map(h=>b18(h.n));
  if(hs.every(h=>h?.avg>0))return G.H.map((h,i)=>W_REAL*(hs[i].avg-means[i]));
  const tot=means.reduce((a,b)=>a+b,0);return G.H.map((h,i)=>W_REAL*(sh.hist.v*means[i]/tot-means[i]))}
function runSims(o,done){const key=planKey()+'|'+SIM.feel+SIM.miss+SIM.mode+'|'+JSON.stringify(docFor(S().course.id).tee)+'|'+(window.__ccB18Hole?1:0)+'|'+(sheet()?.hist?.v||0);
  const want=o.strats,n=o.n;if(SIM.res&&SIM.key===key&&SIM.res.n>=n&&want.every(k=>SIM.res[k])){done(SIM.res);return}
  const G=prep();if(!G){done({n:0});return}const F=feelF(),strats=want,out={n};
  const tot={},hs={},dbl={};for(const k of strats){tot[k]=[];hs[k]=G.H.map(()=>0);dbl[k]=[]}
  let i=0;const tok=SIM.tok=(SIM.tok||0)+1;SIM.busy=true;const bar=Q('#rsProgBar');
  const step=()=>{if(tok!==SIM.tok)return;const t0=performance.now();
    while(i<n&&performance.now()-t0<30){for(const k of strats){if(k==='mine'&&!Object.keys(docFor(S().course.id).tee).length&&strats.includes('plan'))continue;let t=0,d=0;G.H.forEach((h,j)=>{const v=simHole(G,h,k,rng(20261213+i*7919+j*104729),F);hs[k][j]+=v;t+=v;if(v>=h.par+2)d++});tot[k].push(t);dbl[k].push(d)}i++}
    const pb=Q('#rsProgBar');if(pb)pb.style.width=Math.round(i/n*100)+'%';
    if(i<n){setTimeout(step,0);return}
    /* blend with real rounds, then summarise */
    const base=hs.plan?hs.plan.map(v=>v/n):hs[strats[0]].map(v=>v/n),gap=gapFor(G,base),sh=sheet();
    if(strats.includes('mine')&&!tot.mine.length){tot.mine=tot.plan;hs.mine=hs.plan;dbl.mine=dbl.plan}
    for(const k of strats){const r2=rng(7);const T=tot[k].map((t,ri)=>{if(!gap)return t;let x=t;for(const g of gap){const a=Math.abs(g),f=Math.floor(a)+(r2()<a-Math.floor(a)?1:0);x+=g>0?f:-f}return x});
      const sorted=[...T].sort((a,b)=>a-b),q=p=>sorted[Math.min(n-1,Math.max(0,Math.round(p*(n-1))))];
      out[k]={tot:T,mean:T.reduce((a,b)=>a+b,0)/n,mid:q(.5),lo:q(.1),hi:q(.9),pBeat:sh?Math.round(T.filter(x=>x<=sh.target).length/n*100):null,dbl:dbl[k].reduce((a,b)=>a+b,0)/n,hole:hs[k].map((v,j)=>v/n+(gap?gap[j]:0)),shot:hs[k].map(v=>v/n)}}
    out.gap=gap;out.G=G;SIM.res=Object.assign(SIM.key===key&&SIM.res?SIM.res:{},out);SIM.key=key;SIM.busy=false;done(SIM.res)};
  step()}

/* ---------- Simulate tab ---------- */
const STRAT=[['plan','Caddie plan','from your shots','Every tee club and aim the caddie picks, as in the brief.'],['driver','Driver everywhere','aggressive','Driver off every par 4 and par 5 tee.'],['safe','Safe off the tee','least trouble','On each par 4 and 5, the tee club with the least trouble and doubles that costs under a quarter of a stroke.'],['mine','My plan','your tee clubs','The tee clubs you chose in Hole by hole; the caddie\'s pick everywhere else.']];
function sim(){const s=S(),box=Q('#rsSim'),R=window.__ccRound,D=docFor(s.course.id),sh=sheet();
  if(!s.clubs?.length){box.innerHTML=`<div class="rsC" style="max-width:640px;margin:40px auto"><h3>Import your shots first</h3><p>Simulate plays thousands of rounds with your real TrackMan shots. Add them on the Data tab.</p></div>`;return}
  const mineN=Object.keys(D.tee).length,chip=(k,v,l,cur)=>`<button data-${k}="${v}" aria-pressed="${cur===v}">${esc(l)}</button>`;
  const ck=ckNow(),nameOf=(L,v)=>((L||[]).find(x=>x[0]===v)||['',''])[1],what=SIM.feel||SIM.miss?`What if: ${nameOf(R?.FEEL,SIM.feel||ck.feel)}, ${nameOf(R?.MISS,SIM.miss||ck.miss).toLowerCase()}`:`Today's check-in: ${R?.ckTxt?.()||'normal'}`;
  box.innerHTML=`<div class="rsCond"><details class="how rsWhat"${SIM.whatOpen?' open':''}><summary>${esc(what)}</summary><div class="rsWhatB"><span class="l">What if you feel</span><div class="rsChips">${(R?.FEEL||[]).map(f=>chip('feel',f[0],f[1],SIM.feel||ck.feel)).join('')}</div>
   <span class="l">What if you miss</span><div class="rsChips">${(R?.MISS||[]).map(f=>chip('miss',f[0],f[1],SIM.miss||ck.miss)).join('')}</div>${SIM.feel||SIM.miss?'<button type="button" class="btn" data-ckback>Use today\'s check-in</button>':''}</div></details>
   <span class="l">Score like</span><div class="rsChips">${chip('mode','real','My real rounds (75%)',SIM.mode)}${chip('mode','shots','My shots only',SIM.mode)}</div>
   <label for="rsN" class="rsM" style="font-weight:400">Rounds</label><select id="rsN">${[500,1000,2000].map(v=>`<option${SIM.n===v?' selected':''}>${v}</option>`).join('')}</select>
   <button class="rsBtn pri" id="rsRun" style="margin-left:auto">Run ${SIM.n.toLocaleString()} rounds</button></div>
   <div class="rsSimG"><div class="rsCol"><div class="rsSG" id="rsStrats">${STRAT.map(x=>`<button class="rsSt" data-st="${x[0]}" aria-pressed="${SIM.sel===x[0]}"><h4>${x[1]} <small>${x[0]==='mine'?(mineN?mineN+' hole'+(mineN>1?'s':'')+' changed':'same as caddie plan'):x[2]}</small></h4><span class="rsM">${esc(x[3])}</span><span class="rsSb">${'<p class="rsM">Running…</p>'}</span></button>`).join('')}</div>
    <div class="rsProg"><span id="rsProgBar"></span></div>
    <p class="rsM" style="margin-top:10px">How it works: every full shot is one of your real TrackMan shots, drawn at random; the tee club and aim are the strategy's, then the club that fits the distance, shorter and wider from rough, sand and trees. Inside 35 yds the rest comes from your scoring curve. Wind is left out, as in the game plan.${SIM.mode==='real'&&sh?.hist?` Scores add the strokes your real rounds lose to course management and putting, weighted 75% like the target.`:''}</p></div>
   <div class="rsCol"><div class="rsC"><h3 id="rsDiffT">Where the strategies differ</h3><p class="rsM" id="rsDiffS"></p><div class="rsDiff" id="rsDiff" aria-hidden="true" style="grid-template-columns:repeat(${s.course.holes.length},minmax(0,1fr))"></div><div class="rsDn" style="grid-template-columns:repeat(${s.course.holes.length},minmax(0,1fr))">${s.course.holes.map(h=>`<span>${h.n}</span>`).join('')}</div><p id="rsDiffN" style="margin:8px 0 0;font-size:14px;line-height:1.45"></p></div>
    <div class="rsC"><h3>Replay one simulated round</h3><p class="rsM" id="rsRepS"></p><div class="rsRep" id="rsRep" style="grid-template-columns:repeat(${Math.max(9,s.course.holes.length)},minmax(0,1fr))"></div><div id="rsRepN" style="font-size:14px;line-height:1.5;border-top:1px solid var(--line);padding-top:8px;min-height:44px"></div><button class="rsBtn" id="rsAgain" style="margin-top:8px">Another round</button></div></div></div>`;
  box.querySelector('.rsCond').onclick=e=>{if(e.target.closest('.rsWhat>summary')){SIM.whatOpen=!SIM.whatOpen;return}if(e.target.closest('[data-ckback]')){SIM.feel=SIM.miss=null;sim();return}const b=e.target.closest('button[data-feel],button[data-miss],button[data-mode]');if(!b)return;for(const k of['feel','miss','mode'])if(b.dataset[k]!=null)SIM[k]=b.dataset[k];sim()};
  Q('#rsN').onchange=e=>{SIM.n=+e.target.value;Q('#rsRun').textContent=`Run ${SIM.n.toLocaleString()} rounds`};
  Q('#rsRun').onclick=()=>{SIM.res=null;sim()};
  Q('#rsStrats').onclick=e=>{const b=e.target.closest('[data-st]');if(!b)return;SIM.sel=b.dataset.st;SIM.rep=null;QA('#rsStrats [data-st]').forEach(x=>x.setAttribute('aria-pressed',x===b));showRes(SIM.res)};
  Q('#rsAgain').onclick=()=>{SIM.rep=null;replay()};
  runSims({n:SIM.n,strats:STRAT.map(x=>x[0])},showRes);
}
function showRes(res){if(!res||!res.plan||TAB!=='sim'||!Q('#rsStrats'))return;const sh=sheet();
  const G=res.G;for(const[k]of['driver','safe','mine']){const m=G.H.filter(h=>h.opt[k]?.club?.id!==h.opt.plan?.club?.id).length,t=Q(`#rsStrats [data-st="${k}"] h4 small`);if(t)t.textContent=m?`${m} tee shot${m>1?'s':''} differ`:'same as caddie plan'}
  for(const[k]of STRAT){const x=res[k],el=Q(`#rsStrats [data-st="${k}"] .rsSb`);if(!x||!el)continue;
    el.innerHTML=histHtml(x.tot,sh?.target)+`<span class="k"><span>Middle <b>${x.mid}</b></span><span>8 in 10: <b>${x.lo}–${x.hi}</b></span>${x.pBeat!=null?`<span>Beat ${sh.target}: <b>${x.pBeat}%</b></span>`:''}<span>Doubles <b>${f1(x.dbl)}</b></span></span>`}
  const a=res[SIM.sel==='plan'?'safe':SIM.sel],b=res.plan,nm=STRAT.find(x=>x[0]===(SIM.sel==='plan'?'safe':SIM.sel))[1];
  const dv=a.hole.map((v,i)=>v-b.hole[i]),mx=Math.max(.2,...dv.map(Math.abs));
  Q('#rsDiffT').textContent='Where the strategies differ';Q('#rsDiffS').textContent=`${nm} against the caddie plan, average strokes per hole. Bars above the line cost strokes.`;
  Q('#rsDiff').innerHTML=dv.map((v,i)=>`<div title="Hole ${i+1}: ${v>=0?'+':''}${v.toFixed(2)}"><span>${v>0.005?`<i class="up" style="height:${v/mx*100}%"></i>`:''}</span><span>${v<-0.005?`<i class="dn" style="height:${-v/mx*100}%"></i>`:''}</span></div>`).join('');
  const worst=dv.map((v,i)=>[v,i+1]).filter(x=>x[0]>.04).sort((x,y)=>y[0]-x[0]).slice(0,3),best=dv.map((v,i)=>[v,i+1]).filter(x=>x[0]<-.04).sort((x,y)=>x[0]-y[0]).slice(0,3),tot=dv.reduce((x,y)=>x+y,0);
  Q('#rsDiffN').textContent=!G.H.some(h=>h.par>3)?'Every hole is a par 3, so the strategies only differ off par-4 and par-5 tees: they all play the same here.':Math.abs(tot)<.05&&!worst.length&&!best.length?`${nm} plays the same as the caddie plan.`:`${nm} ${tot>0?'costs':'saves'} about ${Math.abs(tot).toFixed(1)} a round.`+(best.length?` It helps on ${best.map(x=>x[1]).join(', ')}.`:'')+(worst.length?` It costs on ${worst.map(x=>x[1]).join(', ')}.`:'');
  replay()}
function replay(){const res=SIM.res;if(!res?.G||!Q('#rsRep'))return;const G=res.G,k=SIM.sel,F=feelF();
  if(!SIM.rep||SIM.rep.k!==k){const r=rng(Math.floor(Math.random()*1e9)),holes=G.H.map(h=>{const nar=[],v=simHole(G,h,k,r,F,nar);return{n:h.n,par:h.par,v,nar}});SIM.rep={k,holes};SIM.repH=holes.slice().sort((a,b)=>(b.v-b.par)-(a.v-a.par))[0].n}
  const H=SIM.rep.holes,tot=H.reduce((a,h)=>a+h.v,0),par=H.reduce((a,h)=>a+h.par,0);
  Q('#rsRepS').textContent=`${STRAT.find(x=>x[0]===k)[1]} · your shots only (no real-round strokes added) · ${tot}, ${tot-par>=0?'+':''}${tot-par}. ${DESK.matches?'Click':'Tap'} a hole to see the shots.`;
  Q('#rsRep').innerHTML=H.map(h=>`<button data-h="${h.n}" class="${h.v-h.par>=2?'bd':h.v<h.par?'gd':''}" aria-pressed="${h.n===SIM.repH}"><span>${h.n}</span><b>${h.v}</b></button>`).join('');
  const h=H.find(x=>x.n===SIM.repH);const sc=h.v-h.par,nm=sc<=-2?'eagle':sc===-1?'birdie':sc===0?'par':sc===1?'bogey':sc===2?'double bogey':`+${sc}`;
  Q('#rsRepN').innerHTML=`<b>Hole ${h.n}, ${nm}.</b> ${esc(h.nar.join('. '))}.`;
  Q('#rsRep').onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;SIM.repH=+b.dataset.h;replay()}}

/* ---------- hooks ---------- */
let ready=false;
function boot(){if(ready||!S()?.course)return;ready=true;paint();
  const rec=Q('#rec');if(rec)new MutationObserver(()=>{if(DESK.matches&&TAB==='hole'){holes();holePanel()}}).observe(rec,{childList:true});
  Q('#courseSel')?.addEventListener('change',()=>{SIM.res=null;if(on())setTimeout(paint,0)});Q('#teeSel')?.addEventListener('change',()=>{SIM.res=null;if(on())setTimeout(paint,0)});
  /* links to a hole (My game, round review) open Hole by hole; a course's Play button opens the brief */
  document.addEventListener('click',e=>{if(!DESK.matches)return;if(e.target.closest('[data-go-c]'))TAB='hole',LSs('rsTab','hole');else if(e.target.closest('[data-pc]'))TAB='brief',LSs('rsTab','brief')},true);
  Q('nav [data-tab=play]')?.addEventListener('click',()=>setTimeout(paint,0));
  DESK.addEventListener?.('change',()=>{if(DESK.matches)closePhone();paint()});
  if(Q('#ws'))new MutationObserver(()=>{if(Q('#ws').hidden&&DESK.matches)setTimeout(paint,0)}).observe(Q('#ws'),{attributes:true,attributeFilter:['hidden']});
  window.addEventListener('cc:plan',()=>{if(on()&&TAB==='brief')brief()});
}
const iv=setInterval(()=>{if(S()?.course&&S().clubs){clearInterval(iv);boot()}},300);
window.__ccResearch={open:openPhone,close:closePhone,tab:t=>t?setTab(t):TAB,paint,run:(o,cb)=>runSims(o,cb||(()=>{})),get sim(){return SIM}};
})();
