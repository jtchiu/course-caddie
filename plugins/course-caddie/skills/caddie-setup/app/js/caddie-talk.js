/* Caddie talk: talk to your caddie hole by hole, and keep every word.
   1. Caddie brief: db data/users/<id>/lists/caddie/current (+ a copy at lists/caddie/<course id>) holds what a caddie needs
      for the course on the Play tab: holes, yardages, the game plan's clubs and aims (once worked out), plan notes, green
      reads, your bag, today's check-in and target, and which hole and round you're on now. Claude Duet (plugin skill
      caddie-talk) reads it, so it can caddie from your own numbers.
   2. Talk log: db data/users/<id>/lists/holetalk, one doc per exchange
      {date, course, courseName, tee, round, hole, t, said, reply, tags[], club, result, strokes, putts, read{slope,speed,grain}, src}
      written by Duet or by the Talk sheet here. round = the live round id (<date>_<course>) when one is running.
   3. Shown on the phone card (.mcTk) and the desktop side panel (#tkBox) for the hole on screen, in the Talk sheet
      (#tkDlg: the hole's conversation, what you said there last time, ask the caddie, or just save a note), and on My game
      (#tkCard, Last round). Strokes go into the live round's score if that hole has none; green reads go into green notes.
   Loaded as its own file (index.html adds only the <script> tag). */
(()=>{
const $=s=>document.querySelector(s),cc=()=>window.__cc||{};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=x=>String(x).padStart(2,'0'),today=()=>{const d=new Date();return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const md=d=>{const[y,m,dd]=String(d).split('-');return['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m-1]+' '+(+dd)+(y!==String(new Date().getFullYear())?' '+y:'')};
const r0=x=>x==null||!isFinite(x)?null:Math.round(x),r1=x=>x==null||!isFinite(x)?null:Math.round(x*10)/10;
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_tk_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const LSs=(k,v)=>{try{localStorage.setItem('cc_tk_'+k,JSON.stringify(v))}catch(e){}};
const T={db:null,uid:null,list:LSg('list',[]),sample:null,tts:null,dict:null,hole:null,busy:false,hist:{},briefKey:LSg('bk',''),briefAt:LSg('bat',0),planAt:LSg('pat',0),loaded:false};
const TAGS={shot:'Shot',read:'Green read',score:'Score',plan:'Plan',lie:'Lie',wind:'Wind',feel:'Feel',putt:'Putt',penalty:'Penalty',note:'Note'};
const col=n=>T.db.collection(`data/users/${T.uid}/lists/${n}`);

/* ---------- where we are ---------- */
function here(){const S=cc().S;if(!S||!S.course)return null;const c=S.course,cid=String(c.from||c.id||'');if(!cid)return null;
  const hole=S.typed?(parseInt($('#hNum')?.textContent)||S.hole):S.hole;
  return{cid,name:String(c.name||cid).replace(/\s*\(my map\)$/,''),tee:S.tee,hole,n:c.holes?.length||18,h:c.holes?.find(x=>x.n===hole)}}
function live(cid){const L=window.__ccRound?.live;return L&&L.date===today()&&L.course===cid&&!L.done?L:null}
function roundId(cid){return live(cid)?.id||today()+'_'+cid}
const tms=e=>typeof e.t==='number'?e.t:Date.parse(e.t||e.at||'')||0;
const ofHole=(cid,n)=>T.list.filter(e=>e.course===cid&&+e.hole===+n);
const ofRound=(cid,date)=>T.list.filter(e=>e.course===cid&&e.date===date);

/* ---------- styles + elements ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
.mcTk{margin-top:8px;border:1px solid var(--line);border-radius:14px;padding:8px 12px;font-size:13.5px;line-height:1.35;background:var(--panel)}
.mcTk .h{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--mute);font-size:12.5px}
.mcTk .h button{border:0;background:transparent;color:var(--acc);font-weight:600;font-size:13.5px;padding:4px 0;min-height:32px;cursor:pointer}
.mcTk p{margin:2px 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.mcTk p b{font-weight:600}
.tkTags{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.tkTags span{font-size:12px;border:1px solid var(--line);border-radius:99px;padding:0 8px;color:var(--mute);line-height:20px}
.tkOut{font-size:13.5px;line-height:1.45;margin:2px 0 4px;color:var(--ink)}.tkOut span+span:before{content:' · ';color:var(--mute)}.tkOut b{font-weight:600;font-size:15px}
.tkSum{position:sticky;top:-12px;background:var(--bg);padding:6px 2px 8px;margin:-12px -2px 0;border-bottom:1px solid var(--line);z-index:1}
.mcTk.new{border-color:var(--acc)}#mcTalk.tkNew{border-color:var(--acc);color:var(--acc)}
.tkTip{margin-top:6px;padding:7px 10px;border-radius:12px;background:var(--bg);border:1px dashed var(--acc);font-size:13.5px;line-height:1.4}.tkTip b{font-weight:600;color:var(--acc)}
.tkBox{border-top:1px solid var(--line);margin-top:14px;padding-top:12px;order:3}
.tkBox .tkh{display:flex;justify-content:space-between;align-items:center;gap:8px}.tkBox .tkh b{font-weight:600}
.tkBox p{margin:6px 0 0;font-size:14px;line-height:1.45}
@media(max-width:900px){body.mc-side .tkBox{order:9}}
#tkDlg{padding:0;border:0;outline:none;border-radius:22px;width:min(480px,100vw);max-width:100vw;height:min(760px,100dvh);max-height:100dvh;background:var(--bg);color:var(--ink);overflow:hidden}
#tkDlg[open]{display:flex;flex-direction:column}
#tkDlg::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:520px){#tkDlg{border-radius:0;width:100vw;height:100dvh}}
.tkTop{display:flex;align-items:center;gap:6px;padding:12px 12px 10px 16px;border-bottom:1px solid var(--line)}
.tkTop .t{flex:1;min-width:0}.tkTop .t b{display:block;font-size:17px;font-weight:600}.tkTop .t span{font-size:13px;color:var(--mute);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tkIc{width:44px;height:44px;border:1px solid var(--line);border-radius:50%;background:transparent;color:var(--ink);display:grid;place-items:center;cursor:pointer;flex:none;font-size:18px}
.tkIc[hidden],.tkOpts [hidden],.tkOpts label[hidden]{display:none}.tkIc:disabled{opacity:.35;cursor:default}.tkIc svg{width:20px;height:20px}
.tkLog{flex:1;overflow:auto;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.tkM{max-width:88%;padding:8px 12px;border-radius:16px;font-size:15px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}
.tkM.u{align-self:flex-end;background:var(--acc);color:var(--accInk);border-bottom-right-radius:6px}
.tkM.a{align-self:flex-start;background:var(--panel);border:1px solid var(--line);border-bottom-left-radius:6px}
.tkM.wait{color:var(--mute)}.tkM.err{align-self:center;color:var(--bad);font-size:14px;background:none}
.tkMeta{align-self:flex-end;font-size:12px;color:var(--mute);margin-top:-4px;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.tkSep{align-self:center;font-size:12.5px;color:var(--mute);margin-top:6px}
.tkPast{border:1px solid var(--line);border-radius:14px;padding:8px 12px;font-size:14px;line-height:1.4}
.tkPast summary{cursor:pointer;color:var(--mute);font-size:13px;min-height:32px;display:flex;align-items:center}.tkPast p{margin:4px 0}
.tkEmpty{color:var(--mute);font-size:14px;line-height:1.45;margin:4px 2px}
.tkBar{border-top:1px solid var(--line);padding:10px 12px calc(10px + env(safe-area-inset-bottom))}
.tkForm{display:flex;gap:8px;align-items:flex-end}
.tkForm textarea{flex:1;min-height:44px;max-height:120px;resize:none;font:inherit;font-size:16px;padding:10px 14px;border:1px solid var(--line);border-radius:22px;background:var(--panel);color:var(--ink)}
.tkMic[aria-pressed=true]{background:var(--bad);border-color:var(--bad);color:#fff}
.tkSend{min-height:44px;padding:0 16px;border-radius:22px;border:1px solid var(--acc);background:var(--acc);color:var(--accInk);font-weight:600;font-size:15px;cursor:pointer}
.tkSend:disabled{opacity:.5}
.tkOpts{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px;font-size:13px;color:var(--mute)}
.tkOpts label{display:flex;align-items:center;gap:6px;min-height:32px;cursor:pointer}.tkOpts input{width:18px;height:18px;accent-color:var(--acc)}
.tkOpts button{border:0;background:transparent;color:var(--acc);font-weight:600;font-size:13px;min-height:32px;cursor:pointer;padding:0}
.tkDuet{font-size:12.5px;color:var(--mute);margin-top:4px;line-height:1.4}
#tkCard .tkr{display:grid;grid-template-columns:52px minmax(0,1fr) 56px;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
#tkCard .tkr:last-child{border-bottom:0}#tkCard .tkr .n b{display:block;font-size:18px;font-weight:600}#tkCard .tkr .n span,#tkCard .tkr .s span{font-size:12.5px;color:var(--mute);display:block}
#tkCard .tkr p{margin:2px 0;font-size:14.5px;line-height:1.4}#tkCard .tkr p.c{color:var(--mute)}
#tkCard .tkr .s{text-align:right;font-weight:600;font-size:18px}
#tkCard .tkTop2{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:4px}
#tkCard select{min-height:40px;font-size:15px}
@media(min-width:901px){
 #tkDlg.dock{position:fixed;inset:0 0 0 auto;margin:0;height:100dvh;max-height:100dvh;width:min(440px,40vw);border-radius:0;border-left:1px solid var(--line);box-shadow:-12px 0 32px rgba(0,0,0,.12);z-index:60}
 .tkBox{border:1px solid var(--line);border-radius:18px;padding:16px 18px;margin:8px 0 18px;background:var(--panel)}
 .tkBox .tkh{margin-bottom:4px}.tkBox .tkh h3{margin:0;font-size:17px;font-weight:600}
 .tkLink{border:0;background:none;color:var(--acc);font-weight:600;font-size:14px;min-height:36px;padding:0;cursor:pointer}
 .tkPO{margin:4px 0 2px}
 .tkPx{margin-top:8px}.tkPx p{margin:0;font-size:15px;line-height:1.45}.tkPx p.u{font-weight:500}.tkPx p.a{color:var(--mute);margin-top:2px}.tkPx p.a.wait{font-style:italic}.tkPx p.err{color:var(--bad);margin-top:2px}
 .tkPF{margin-top:12px}.tkPF textarea{background:var(--bg)}
 .tkPH2{margin:8px 0 0;font-size:13px;color:var(--mute);line-height:1.4}.tkPH2:empty{display:none}
 .tkBox[hidden],.tkPx p[hidden]{display:none}
 body.rs.rs-hole .tkBox{order:0}
 #ask .akLog{min-height:calc(100dvh - 330px);justify-content:flex-end}
 #ask .akLog .akChips{margin-bottom:auto}
 #ask.akNoChat .akLog{min-height:0}
 #akMic{width:48px;height:48px}
}
@media(max-width:900px){.tkBox{display:none}}
.tkMonH{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.tkMonH select{min-height:40px;font-size:15px}.tkMonH select[hidden]{display:none}
.tkMonS{margin:8px 0 0;font-size:15px;line-height:1.45}.tkMonP{margin:10px 0 12px;padding-left:22px;display:grid;gap:8px}.tkMonP li{font-size:15px;line-height:1.45}
#tkSetup{padding:0;border:0;outline:none;border-radius:22px;width:min(540px,100vw);max-width:100vw;max-height:92dvh;background:var(--bg);color:var(--ink);overflow:auto}
#tkSetup::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:520px){#tkSetup{border-radius:0;width:100vw;height:100dvh;max-height:100dvh}}
.tsTop{display:flex;align-items:center;gap:8px;padding:calc(14px + env(safe-area-inset-top)) 14px 10px 20px;border-bottom:1px solid var(--line)}.tsTop b{flex:1;font-size:18px;font-weight:600}
.tsBody{padding:16px 20px calc(20px + env(safe-area-inset-bottom))}
.tsSeg{display:inline-flex;border:1px solid var(--line);border-radius:99px;padding:3px;margin-bottom:12px}
.tsSeg button{border:0;background:none;color:var(--ink);font:inherit;font-size:15px;font-weight:600;min-height:40px;padding:0 18px;border-radius:99px;cursor:pointer}
.tsSeg button[aria-checked=true]{background:var(--acc);color:var(--accInk)}
.tsSteps{margin:0;padding-left:22px;display:grid;gap:16px}.tsSteps li{font-size:15px;line-height:1.45;padding-left:4px}.tsSteps li b{font-weight:600;display:block}
.tsGo{display:block;margin-top:10px}
.tsSteps textarea{width:100%;box-sizing:border-box;margin-top:8px;font:inherit;font-size:15px;padding:10px 12px;border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--ink);resize:vertical}
.tsRow{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:8px}.tsRow label{font-size:13.5px;color:var(--mute);display:flex;gap:6px;align-items:center}
.tsRow input{font:inherit;font-size:14px;min-height:36px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--ink);padding:0 8px}
.tsMsg{display:block;font-size:13.5px;color:var(--mute);margin-top:6px}.tsMsg:empty{display:none}
#tkSetup .tkLink{margin-top:16px}
.tkLink{border:0;background:none;color:var(--acc);font-weight:600;font-size:14px;min-height:36px;padding:0;cursor:pointer}
#mcTalk{display:inline-flex;align-items:center;justify-content:center;gap:6px}#mcTalk svg{width:18px;height:18px;flex:none}
#tkQ{padding:0;border:0;outline:none;margin:0 auto auto;top:0;width:min(520px,100vw);max-width:100vw;max-height:70dvh;border-radius:0 0 22px 22px;background:var(--bg);color:var(--ink);box-shadow:0 8px 30px rgba(0,0,0,.25)}
#tkQ[open]{display:flex;flex-direction:column}#tkQ::backdrop{background:rgba(0,0,0,.35)}
.tqIn{padding:calc(10px + env(safe-area-inset-top)) 14px 12px;display:flex;flex-direction:column;gap:8px}
.tqTop{display:flex;align-items:center;gap:8px}.tqTop b{flex:1;font-size:16px;font-weight:600}
.tqDot{width:12px;height:12px;border-radius:50%;background:var(--bad);flex:none;animation:tqP 1.2s ease-in-out infinite}.tqDot.off{background:var(--line);animation:none}
@keyframes tqP{50%{opacity:.35}}
#tqTx{width:100%;min-height:84px;max-height:32dvh;resize:none;font:inherit;font-size:17px;line-height:1.4;padding:10px 12px;border:1px solid var(--line);border-radius:16px;background:var(--panel);color:var(--ink);box-sizing:border-box}
.tqHint{font-size:14px;color:var(--mute);line-height:1.4;margin:0}.tqHint b{color:var(--ink);font-weight:600}.tqKey{display:inline-flex;align-items:center;gap:3px;vertical-align:-3px;white-space:nowrap}.tqKey svg{width:16px;height:16px;flex:none}
.tqBar{height:3px;border-radius:2px;background:var(--line);overflow:hidden}.tqBar i{display:block;height:100%;width:0;background:var(--acc)}
.tqBar.run i{width:100%;transition:width var(--d,3s) linear}
.tqRow{display:flex;gap:8px;align-items:center;justify-content:space-between}
.tqRow .lk{border:0;background:none;color:var(--acc);font-weight:600;font-size:14px;min-height:40px;padding:0;cursor:pointer}
.tqRep{font-size:15.5px;line-height:1.45;padding:10px 12px;border-radius:16px;background:var(--panel);border:1px solid var(--line);white-space:pre-wrap}.tqRep.wait{color:var(--mute)}.tqRep.err{color:var(--bad)}
.tqSp{display:flex;align-items:center;gap:6px;font-size:13.5px;color:var(--mute);min-height:32px}.tqSp input{width:18px;height:18px;accent-color:var(--acc)}
.tqSc{display:flex;align-items:center;gap:10px;padding:8px 10px 8px 14px;border-radius:16px;border:1px solid var(--acc);font-size:14.5px}.tqSc span{flex:1}.tqSc b{font-size:22px;font-weight:600;min-width:28px;text-align:center}
.tqRow{flex-wrap:wrap;row-gap:2px;column-gap:14px}.tqRow .lk{font-size:13.5px}.tqRow .tkSend{white-space:nowrap;margin-left:auto}
.tqRep[hidden],#tkQ [hidden]{display:none}
</style>`);
const MIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
document.body.insertAdjacentHTML('beforeend',`<dialog id="tkQ" aria-labelledby="tqT"><div class="tqIn">
 <div class="tqTop"><span class="tqDot off" id="tqDot"></span><b id="tqT">Hole</b><button class="tkIc" id="tqX" type="button" aria-label="Close">✕</button></div>
 <textarea id="tqTx" rows="3" enterkeyhint="send" autocomplete="off" aria-label="What you say to your caddie" placeholder="Talk to your caddie"></textarea>
 <div class="tqBar" id="tqBar"><i></i></div>
 <p class="tqHint" id="tqHint"></p>
 <div class="tqRep" id="tqRep" hidden aria-live="polite"></div>
 <div class="tqSc" id="tqSc" hidden><span id="tqScT"></span><button class="tkIc" id="tqScM" type="button" aria-label="One less">−</button><b id="tqScV"></b><button class="tkIc" id="tqScP" type="button" aria-label="One more">+</button></div>
 <label class="tqSp" id="tqSpL" hidden><input type="checkbox" id="tqSp"> Read answers aloud</label>
 <div class="tqRow"><button class="lk" id="tqAll" type="button">See this hole's chat</button><button class="lk" type="button" data-tksetup>Claude or ChatGPT</button><button class="tkSend" id="tqGo" type="button">Send</button></div>
</div></dialog>`);
document.body.insertAdjacentHTML('beforeend',`<dialog id="tkDlg" aria-labelledby="tkTitle">
 <div class="tkTop"><button class="tkIc" id="tkPrev" type="button" aria-label="Previous hole">‹</button><div class="t"><b id="tkTitle">Caddie</b><span id="tkSub"></span></div><button class="tkIc" id="tkNext" type="button" aria-label="Next hole">›</button><button class="tkIc" id="tkClose" type="button" aria-label="Close">✕</button></div>
 <div class="tkLog" id="tkLog" aria-live="polite"></div>
 <div class="tkBar"><form class="tkForm" id="tkForm" autocomplete="off"><textarea id="tkIn" rows="1" placeholder="Tell your caddie about this hole" aria-label="Tell your caddie"></textarea><button class="tkIc tkMic" id="tkMic" type="button" aria-label="Talk" aria-pressed="false" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button><button class="tkSend" id="tkSend" type="submit">Send</button></form>
 <div class="tkOpts"><label id="tkSpeakL" hidden><input type="checkbox" id="tkSpeak"> Read answers aloud</label><button type="button" id="tkNote">Save as a note, no answer</button></div>
 <div class="tkDuet" id="tkDuet"></div><button class="tkLink" type="button" data-tksetup>Talk in Claude or ChatGPT instead</button></div>
</dialog>`);

/* ---------- caddie brief (what Duet and the Talk sheet read) ---------- */
function bag(){const S=cc().S;return(S?.clubs||[]).map(c=>({club:c.name,carry:r0(c.carry),total:r0(c.total),onCourseCarry:c.oc?r0(c.oc):null,carrySpread:r1(c.csd),sideBias:r1(c.bias),sideSpread:r1(c.wsd),shots:c.shots?.length??c.n??null}))}
function planNow(){const C=cc(),S=C.S,GP=C.GP;if(!GP||!GP.cache||!GP.cache.plan||!S?.course)return null;const k=String(GP.cache.key||'');return k.startsWith(S.course.id+'|'+S.tee+'|')?GP.cache.plan:null}
function greenTxt(cid,n){const G=window.__ccGreens;if(!G)return null;const d=G.get(String(cid+'_'+n).replace(/[^\w-]/g,'_'));const s=d&&G.summary(d);if(!s)return null;
  const p=[];if(s.slope)p.push('slope '+s.slope.v);if(s.grain&&s.grain.v!=='none')p.push('grain '+s.grain.v);if(s.speed)p.push('speed '+s.speed.v+'/4 on '+s.speed.date);
  const notes=s.notes.slice(0,2).map(r=>r.text);return[p.join(', '),...notes].filter(Boolean).join('. ')||null}
function brief(){const C=cc(),S=C.S,w=here();if(!w||!S)return null;const c=S.course,plan=planNow(),N=C.GP?.notes?.[c.id]||C.GP?.cur||null,L=live(w.cid);
  const P=new Map((plan||[]).map(p=>[p.n,p]));
  const holes=(c.holes||[]).map(h=>{const p=P.get(h.n),yds=C.teeLen?Math.round(C.teeLen(h,S.tee)):(h.tees?.[S.tee]??h.yds??null),past=ofHole(w.cid,h.n).filter(e=>e.date!==today()).sort((a,b)=>tms(b)-tms(a)).slice(0,3);
    return{n:h.n,par:h.par,hcp:h.hcp??null,yds,
      plan:p?p.shots.map(s=>({club:s.club,aim:s.aim,from:r0(s.D),fly:s.fly||null,partial:!!s.partial,leaves:s.leave!=null?r0(s.leave):null})):null,
      expected:p?.exp?r1(p.exp):null,target:L?.holes?.find(x=>x.n===h.n)?.t??null,score:L?.scores?.[h.n]??null,
      note:N?.holes?.[h.n]||null,green:greenTxt(w.cid,h.n),tipFromLastHole:null,lastTime:past.map(e=>`${e.date}: ${e.said}`)}});
  for(const h of holes)h.tipFromLastHole=nextTip(w.cid,h.n-1,holes)?.text||null;
  return{v:1,app:'Course Caddie',updated:new Date().toISOString(),date:today(),golfer:S.profile?.name||$('#pname')?.value||null,
    course:{id:w.cid,name:w.name,tee:S.tee,par:holes.reduce((a,h)=>a+(h.par||0),0),yds:holes.reduce((a,h)=>a+(h.yds||0),0),holes:holes.length},
    now:{hole:w.hole,round:roundId(w.cid),liveRound:!!L},
    round:L?{id:L.id,target:L.target??null,scores:L.scores||{}}:null,
    planReady:!!plan,keys:N?.keys||[],today:window.__ccDayTxt||null,swing:window.__ccFocus?.now?.()||null,focus:window.__ccFour?.brief?.()||null,routine:window.__ccRoutine?.brief?.()||null,lesson:window.__ccLesson?.brief?.()||null,doublesFrom:window.__ccDouble?.main?.()?.what||null,onCourseDistancePct:S.adj??null,
    bag:bag(),holes,
    howTo:'Yards. sideBias/sideSpread: + right, - left, one standard deviation. plan = the app\'s optimizer per shot (club, aim, from yards, leaves yards). Log every exchange to lists/holetalk (see the caddie-talk skill).'}}
window.addEventListener('cc:swing',()=>queueBrief(6000));/* new swing thoughts reach the chats without opening a hole */
let bT=null;
function queueBrief(ms=2500){clearTimeout(bT);bT=setTimeout(writeBrief,ms)}
async function writeBrief(force){if(!T.db||window.__ccVisitor)return;const b=brief();if(!b)return;
  const key=JSON.stringify({...b,updated:0});if(!force&&key===T.briefKey)return;
  T.briefKey=key;LSs('bk',key);T.briefAt=Date.now();LSs('bat',T.briefAt);if(b.planReady){T.planAt=Date.now();T.planFor=b.course.id+'|'+b.course.tee;LSs('pat',T.planAt)}
  const d=JSON.parse(JSON.stringify(b));
  try{await col('caddie').doc('current').set(d);await col('caddie').doc(String(b.course.id).replace(/[^\w-]/g,'_')).set(d)}catch(e){console.warn('caddie brief',e)}
  duetLine()}
function readyPlan(btn){const C=cc();if(!C.gpPlan||!C.S?.clubs?.length)return;if(btn){btn.disabled=true;btn.textContent='Working out the plan…'}
  setTimeout(()=>{try{C.gpPlan()}catch(e){console.warn(e)}writeBrief(true).then(()=>{if(btn){btn.disabled=false}duetLine()})},60)}
function duetLine(){const el=$('#tkDuet');if(!el)return;const w=here(),b=w&&planNow();
  if(!T.db){el.textContent='Notes stay on this device until your Claude storage is reachable.';return}
  el.innerHTML=`Talking in Claude Duet? Say “Caddie, I'm on ${w?.hole||1} at ${esc(w?.name||'the course')}”. Duet ${b?'has your full game plan for this course':'has your bag and this course'}${b?'':` <button type="button" id="tkReady" style="border:0;background:none;color:var(--acc);font-weight:600;font-size:12.5px;padding:0;cursor:pointer;min-height:28px">Add the game plan</button>`}.`}
document.addEventListener('click',e=>{if(e.target.id==='tkReady')readyPlan(e.target)});

/* ---------- saving entries ---------- */
function newEntry(w,said,src){const t=Date.now(),d=new Date(t);
  return{id:`${today()}_${w.cid}_${pad(w.hole)}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}${Math.random().toString(36).slice(2,4)}`.replace(/[^\w-]/g,'_'),
    date:today(),course:w.cid,courseName:w.name,tee:w.tee,round:roundId(w.cid),hole:w.hole,par:w.h?.par??null,t,said,reply:'',tags:[],src}}
async function put(e){const i=T.list.findIndex(x=>x.id===e.id);if(i>=0)T.list[i]=e;else T.list.push(e);LSs('list',T.list.slice(-600));
  if(T.db)try{await col('holetalk').doc(e.id).set(JSON.parse(JSON.stringify(e)))}catch(err){console.warn('hole talk',err)}
  apply();renderAll()}

/* strokes -> live round, green read -> green notes (each entry once) */
function applyScores(){const R=window.__ccRound;if(!R?.setScore)return;const src=LSg('scoreSrc',{});let ch=false;
  const by={};for(const e of T.list)if(e.strokes!=null&&e.date===today()&&live(e.course)){const k=live(e.course).id+'_'+e.hole;if(!by[k]||tms(e)>tms(by[k]))by[k]=e}
  for(const[k,e]of Object.entries(by)){const L=live(e.course),cur=L.scores?.[e.hole];if(src[k]===e.id&&cur===+e.strokes)continue;
    const ours=src[k]&&cur!=null&&cur===src[k+'_v'];/* the score there came from an earlier note, not a chip tap */
    if(cur==null||ours){if(R.setScore(+e.hole,+e.strokes,ours)){src[k]=e.id;src[k+'_v']=+e.strokes;ch=true}}}
  /* putts said out loud fill the card too, when the hole has a score and no putts yet */
  if(R.setHole)for(const e of T.list)if(e.putts!=null&&e.date===today()){const L=live(e.course),n=+e.hole,s=L?.scores?.[n];if(s!=null&&L.putts?.[n]==null&&+e.putts<s)R.setHole(n,{putts:+e.putts})}
  if(ch)LSs('scoreSrc',src)}
function apply(){applyScores();const done=new Set(LSg('applied',[]));let ch=false;
  for(const e of T.list){if(done.has(e.id))continue;
    if(e.read&&(e.read.slope||e.read.speed||e.read.grain)&&window.__ccGreens?.put){const G=window.__ccGreens,id=String(e.course+'_'+e.hole).replace(/[^\w-]/g,'_');
      const doc=JSON.parse(JSON.stringify(G.get(id)||{id,course:e.course,courseName:e.courseName,hole:+e.hole,reads:[]}));let r=doc.reads.find(x=>x.date===e.date);
      if(!r){r={date:e.date,zone:'all',text:''};doc.reads.push(r);doc.reads.sort((a,b)=>a.date.localeCompare(b.date))}
      const R=e.read;if(R.slope&&!r.slope)r.slope=R.slope;if(R.grain&&!r.grain)r.grain=R.grain;if(R.speed)r.speed=+R.speed||r.speed;
      const txt=(e.said||'').slice(0,160);if(txt&&!(r.text||'').includes(txt))r.text=r.text?r.text+' · '+txt:txt;
      G.put(doc);done.add(e.id);ch=true}
    if(!e.read)done.add(e.id)}
  if(ch||done.size)LSs('applied',[...done].slice(-1500))}

/* ---------- phone card + desktop panel ---------- */
const FW={hit:'fairway',left:'missed left',right:'missed right',short:'short',long:'long'};
function outcome(list,par){const L=[...list].sort((a,b)=>tms(a)-tms(b)),last=k=>[...L].reverse().find(e=>e[k]!=null&&e[k]!==''),p=[];
  const st=last('strokes'),pu=last('putts'),fw=last('fairway'),gi=last('gir'),rd=[...L].reverse().find(e=>e.read);par=par||L.find(e=>e.par)?.par;
  if(st){const d=+st.strokes-(par||0),w=!par?'':d<=-2?'eagle':d===-1?'birdie':d===0?'par':d===1?'bogey':d===2?'double':'+'+d;p.push(`<b>${st.strokes}</b>${w?' '+w:''}`)}
  if(pu)p.push(`${pu.putts} putt${pu.putts==1?'':'s'}`);if(fw&&FW[fw.fairway])p.push(FW[fw.fairway]);if(gi)p.push(gi.gir?'green in reg':'missed green');
  const pen=L.filter(e=>(e.tags||[]).includes('penalty')).length;if(pen)p.push(pen+' penalty');
  const sh=[...L].reverse().find(e=>e.club&&e.result);if(sh)p.push(esc(sh.club)+': '+esc(sh.result));
  if(rd&&rd.read){const r=rd.read,S={btf:'back to front',ftb:'front to back',ltr:'left to right',rtl:'right to left',flat:'flat'},V={1:'slow',2:'medium',3:'fast',4:'very fast'};const t=[S[r.slope],V[r.speed]].filter(Boolean).join(', ');if(t)p.push('green '+t)}
  return p.length?`<div class="tkOut">${p.map(x=>`<span>${x}</span>`).join('')}</div>`:''}
/* tip for the next hole from how this one went (shown once the hole has a score or a clear miss) */
function nextTip(cid,n,H){const S=cc().S,c=S?.course;if(!c)return null;const nx=c.holes?.find(h=>h.n===n+1);if(!nx)return null;
  const L=ofHole(cid,n).filter(e=>e.date===today()).sort((a,b)=>tms(a)-tms(b));if(!L.length)return null;
  const last=k=>[...L].reverse().find(e=>e[k]!=null&&e[k]!=='');const st=last('strokes'),pu=last('putts'),fw=last('fairway'),h=c.holes.find(x=>x.n===n),par=h?.par||L.find(e=>e.par)?.par;
  const res=L.map(e=>(e.result||'')+' '+(e.said||'')).join(' ').toLowerCase(),pen=L.some(e=>(e.tags||[]).includes('penalty'))||/\b(penalty|water|ob|out of bounds|lost ball|drop)\b/.test(res);
  if(!st&&!fw&&!pen)return null;
  let plan=null;try{const p=(H||brief()?.holes)?.find(x=>x.n===n+1)?.plan;if(p&&p[0])plan=`${p[0].club} ${p[0].aim}`}catch(e){}
  const tee=nx.par>3,dd=st&&par?+st.strokes-par:null,out=[];
  const missSide=fw&&(fw.fairway==='left'||fw.fairway==='right')?fw.fairway:/\b(push|pushed|slice|sliced|right)\b/.test(res)?'right':/\b(pull|pulled|hook|hooked|left)\b/.test(res)?'left':null;
  if(pen||(dd!=null&&dd>=2))out.push(`Don't chase it back. On ${n+1}, ${plan?'play the plan: '+plan:tee?'take the club that keeps trouble out of play':'aim at the fat part of the green'}; a bogey is fine.`);
  else if(dd!=null&&dd<=0)out.push(`Nice. Same routine on ${n+1}${plan?': '+plan:''}.`);
  if(missSide&&tee&&!(pen||(dd!=null&&dd>=2))){const club=(fw||[...L].reverse().find(e=>e.club))?.club,k=club&&S.clubs?.find(x=>x.name.toLowerCase()===String(club).toLowerCase()),b=k?Math.round(k.bias):0;
    const other=missSide==='right'?'left':'right';
    out.push(k&&Math.abs(b)>=4&&(b>0)===(missSide==='right')?`Your ${k.name} averages ${Math.abs(b)} yds ${missSide}: on ${n+1}, start it at the ${other} half and commit.`:`Missed ${missSide} off the tee on ${n}: on ${n+1}, pick a target on the ${other} side and commit to it.`)}
  else if(missSide&&!tee&&!out.length)out.push(`On the ${n+1} par 3, favour the ${missSide==='right'?'left':'right'} side of the green.`);
  if(pu&&pu.putts>=3)out.push(`3 putts on ${n}: on ${n+1}, lag to a 3-foot circle and leave it below the hole.`);
  if(/\bshort\b/.test(res)&&!out.some(t=>t.includes('club')))out.push(`Came up short on ${n}: take one more club into ${n+1}'s green.`);
  if(!out.length&&dd===1)out.push(`Bogey's fine. Reset on ${n+1}${plan?': '+plan:''}.`);
  return out.length?{n,next:n+1,text:out.slice(0,2).join(' ')}:null}
function tipHtml(t,lead){return t?`<div class="tkTip"><b>${esc(lead||'Next, hole '+t.next)}:</b> ${esc(t.text)}</div>`:''}
function lastLine(list){const e=list[list.length-1];return e?`<p><b>${e.src==='duet'?'You (Duet)':'You'}:</b> ${esc(e.said)}</p>`+(e.reply?`<p class="muted">${esc(e.reply)}</p>`:''):''}
function tagsHtml(list){const s=new Set();for(const e of list)for(const t of e.tags||[])s.add(t);for(const e of list){if(e.strokes!=null)s.add('score');if(e.read)s.add('read')}
  return s.size?`<div class="tkTags">${[...s].map(t=>`<span>${esc(TAGS[t]||t)}</span>`).join('')}</div>`:''}
function phone(){const body=$('#mcBody');if(!body)return;body.querySelector('.mcTk')?.remove();const w=here();
  const now=w?ofHole(w.cid,w.hole).filter(e=>e.date===today()):[],b=$('#mcTalk');
  if(b){const sp=b.querySelector('span');if(sp)sp.textContent=now.length?`Chat · ${now.length}`:'Chat';b.classList.toggle('tkNew',T.flashTill>Date.now())}
  /* notes stay in the Chat sheet (Justin, Dec 11): the card only carries the tip from the hole before */
  if(!w||!body.firstElementChild||body.querySelector('.mcMsg')||now.length)return;const prev=nextTip(w.cid,w.hole-1);if(!prev)return;
  const el=document.createElement('div');el.className='mcTk';el.innerHTML=tipHtml(prev,'After '+prev.n).replace('class="tkTip"','class="tkTip" style="margin:0;border:0;padding:0;background:none"');body.appendChild(el)}
function footBtn(){const f=$('.mcFoot');if(!f||$('#mcTalk'))return;const b=document.createElement('button');b.id='mcTalk';b.type='button';b.setAttribute('data-tkq','');b.setAttribute('aria-label','Chat: tap and talk');b.innerHTML=MIC+'<span>Chat</span>';
  const more=$('#mcMore');more?more.before(b):f.appendChild(b)}
/* desktop side panel: the hole's chat inline, with its own box to type (or dictate) into */
const PMIC=`<button class="tkIc tkMic" id="tkPMic" type="button" aria-label="Dictate" aria-pressed="false" hidden>${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>'}</button>`;
function panel(){const side=$('.side');if(!side)return;let box=$('#tkBox');const w=here();
  if(!box){box=document.createElement('section');box.className='tkBox';box.id='tkBox';box.setAttribute('aria-label','Caddie chat');
    box.innerHTML=`<div class="tkh"><h3 id="tkPH">Caddie chat</h3><button class="tkLink" type="button" data-tkopen id="tkPAll">Whole chat</button></div><div id="tkPB" aria-live="polite"></div>
    <form class="tkForm tkPF" id="tkPF" autocomplete="off"><textarea id="tkPIn" rows="1" placeholder="Tell your caddie about this hole" aria-label="Tell your caddie about this hole"></textarea>${PMIC}<button class="tkSend" id="tkPGo" type="submit">Ask</button></form>
    <p class="tkPH2" id="tkPH2"></p>`;
    box.querySelector('#tkPF').addEventListener('submit',e=>{e.preventDefault();pSend()});
    box.querySelector('#tkPIn').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();pSend()}});
    box.querySelector('#tkPIn').addEventListener('input',e=>{const t=e.target;t.style.height='auto';t.style.height=Math.min(140,t.scrollHeight)+'px'});
    box.querySelector('#tkPMic').onclick=()=>micTo($('#tkPIn'),$('#tkPMic'))}
  box.querySelector('#tkPMic').hidden=!T.dict;
  /* on the research workstation it sits right under the hole's plan, not at the bottom of the column */
  const top=$('#rsHole');const want=document.body.classList.contains('rs-hole')&&top?top:($('#gnote')||null);
  if(want){if(want.nextElementSibling!==box)want.after(box)}else if(box.parentElement!==side)side.appendChild(box);
  if(!w){$('#tkPB').innerHTML='';box.hidden=true;return}box.hidden=false;
  const H=cc().S.course.holes?.find(x=>x.n===w.hole),all=ofHole(w.cid,w.hole),now=all.filter(e=>e.date===today()).sort((a,b)=>tms(a)-tms(b)),past=all.filter(e=>e.date!==today());
  $('#tkPH').textContent=`Caddie chat, hole ${w.hole}`;$('#tkPAll').textContent=now.length>2?`Whole chat (${now.length})`:past.length?'Earlier rounds':'Open chat';
  if(T.pBusy)return;/* keep the streaming answer on screen */
  let h='';
  if(now.length){const o=outcome(now,H?.par);if(o)h+=`<div class="tkPO">${o}</div>`;
    for(const e of now.slice(-2))h+=`<div class="tkPx"><p class="u">${esc(e.said)}</p>${e.reply?`<p class="a">${esc(e.reply)}</p>`:''}</div>`;
    h+=tipHtml(nextTip(w.cid,w.hole))}
  else h+=tipHtml(nextTip(w.cid,w.hole-1),'After '+(w.hole-1));
  $('#tkPB').innerHTML=h;
  $('#tkPGo').textContent=T.sample?'Ask':'Save';$('#tkPIn').placeholder=T.sample?`Tell your caddie about hole ${w.hole}`:`Note for hole ${w.hole}`;
  $('#tkPH2').textContent=now.length?'':`${past.length?`You have ${past.length} note${past.length===1?'':'s'} here from earlier rounds. `:''}${matchMedia('(min-width:901px)').matches?`Saved with hole ${w.hole}. Your caddie reads it when you play the hole.`:`Saved to hole ${w.hole} of today's round. In Claude Duet, say "Caddie, I'm on ${w.hole}".`}`}
async function pSend(){const inp=$('#tkPIn'),v=inp.value.trim(),w=here();if(!v||!w||T.pBusy)return;micOff();inp.value='';inp.style.height='';
  T.pBusy=true;$('#tkPGo').disabled=true;const B=$('#tkPB');B.querySelectorAll('.tkPx,.tkTip').forEach(x=>x.remove());
  const x=document.createElement('div');x.className='tkPx';x.innerHTML=`<p class="u"></p><p class="a wait"></p>`;x.firstChild.textContent=v;B.appendChild(x);const a=x.lastChild;a.hidden=true;
  try{await talk(w,v,!!T.sample,{wait:()=>{a.hidden=false;a.textContent='Thinking…'},text:t=>{a.hidden=false;a.classList.remove('wait');a.textContent=t},done:out=>{a.classList.remove('wait');if(out){a.hidden=false;a.textContent=out}},err:m=>{a.hidden=false;a.className='a err';a.textContent=m}})}
  finally{T.pBusy=false;$('#tkPGo').disabled=false;if(!a.classList.contains('err'))panel()}}
/* one dictation target at a time (desktop app / Chromium): the side panel box or the Ask tab box */
const DT={el:null,btn:null,base:''};
function micOff(){if(DT.el&&T.dict){T.dict.stop().catch(()=>{})}if(DT.btn)DT.btn.setAttribute('aria-pressed','false');DT.el=null;DT.btn=null}
function micTo(el,btn){if(!T.dict||!el)return;if(DT.el===el){micOff();return}micOff();stopMic();DT.el=el;DT.btn=btn;DT.base=el.value?el.value.replace(/\s*$/,' '):'';btn.setAttribute('aria-pressed','true');
  T.dict.start().catch(err=>{micOff();if(err?.code==='not_granted'){T.dict=null;document.querySelectorAll('#tkPMic,#akMic,#tkMic').forEach(b=>b.hidden=true)}})}
let q=false;const later=()=>{if(q)return;q=true;requestAnimationFrame(()=>{q=false;footBtn();phone();panel();const w=here();if(w&&(w.hole!==T.lastHole||w.cid!==T.lastC)){T.lastHole=w.hole;T.lastC=w.cid;queueBrief(w.cid!==T.lastBC?1500:4000);T.lastBC=w.cid}})};
function renderAll(){later();try{mon()}catch(e){console.warn('chat recap',e)}const d=$('#tkDlg');if(d?.open){const w=here();if(d.classList.contains('dock')&&w&&w.hole!==T.dlgFollow){T.hole=T.dlgFollow=w.hole}dlgRender()}card()}

/* ---------- Talk sheet ---------- */
const DESK=()=>matchMedia('(min-width:901px)').matches;
function dlgOpen(){const w=here();if(!w)return;if(!LSg('setupSeen',0)&&$('#tkSetup')){T.afterSetup=dlgOpen;setupOpen();return}T.hole=w.hole;T.cid=w.cid;T.dlgFollow=w.hole;const d=$('#tkDlg');d.classList.toggle('dock',DESK());/* desktop: a drawer beside the map, not a box over it */
  if(!d.open)(DESK()?(d.show?d.show():d.setAttribute('open','')):(d.showModal?d.showModal():d.setAttribute('open','')));
  dlgRender();duetLine();if(matchMedia('(min-width:901px)').matches)setTimeout(()=>$('#tkIn')?.focus({preventScroll:true}),60)}
function dlgClose(){const d=$('#tkDlg');stopMic();try{T.tts?.stop?.()}catch(e){}d.close?d.close():d.removeAttribute('open')}
function dlgHere(){const w=here();if(!w)return null;const c=cc().S.course,h=c.holes?.find(x=>x.n===T.hole);return{...w,hole:T.hole,h}}
function dlgRender(){const w=dlgHere();if(!w)return;const C=cc(),yds=w.h&&C.teeLen?Math.round(C.teeLen(w.h,w.tee)):null,L=live(w.cid);
  $('#tkTitle').textContent=`Hole ${w.hole}`+(w.h?` · Par ${w.h.par}`+(yds?`, ${yds} yds`:''):'');
  $('#tkSub').textContent=`${w.name} · ${w.tee} tees · ${L?'live round '+md(L.date):md(today())}`;
  $('#tkPrev').disabled=w.hole<=1;$('#tkNext').disabled=w.hole>=w.n;
  const all=ofHole(w.cid,w.hole),now=all.filter(e=>e.date===today()).sort((a,b)=>tms(a)-tms(b)),past=all.filter(e=>e.date!==today()).sort((a,b)=>tms(b)-tms(a));
  const log=$('#tkLog');const keep=[...log.querySelectorAll('.tkM.wait,.tkM.err')];
  let h='';
  if(past.length){const by={};for(const e of past)(by[e.date]=by[e.date]||[]).push(e);
    h+=`<details class="tkPast"><summary>What you said here before (${Object.keys(by).length} round${Object.keys(by).length===1?'':'s'})</summary>${Object.entries(by).slice(0,4).map(([d,l])=>`<p><b>${md(d)}:</b> ${l.map(e=>esc(e.said)).join(' · ')}</p>`).join('')}</details>`}
  if(now.length)h=`<div class="tkSum">${outcome(now,w.h?.par)||'<div class="tkOut"><span>No score yet</span></div>'}</div>`+h;
  if(!now.length)h+=`<p class="tkEmpty">Say what you see and how it went: the lie, the wind, the shot you hit, the green. The caddie answers from your game plan and your own shots, and everything is saved to hole ${w.hole} of this round.</p>`;
  for(const e of now){h+=`<div class="tkM u">${esc(e.said)}</div>`;
    const meta=[new Date(tms(e)).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}),e.src==='duet'?'via Duet':'',...(e.tags||[]).filter(t=>!(t==='score'&&e.strokes!=null)).map(t=>TAGS[t]||t),e.strokes!=null?`Score ${e.strokes}`:'',e.club?esc(e.club):''].filter(Boolean);
    h+=`<div class="tkMeta">${meta.map(m=>`<span>${esc(m)}</span>`).join('·')}</div>`;if(e.reply)h+=`<div class="tkM a">${esc(e.reply)}</div>`}
  if(now.length)h+=tipHtml(nextTip(w.cid,w.hole));else h=tipHtml(nextTip(w.cid,w.hole-1),'After '+(w.hole-1))+h;
  log.innerHTML=h;keep.forEach(k=>log.appendChild(k));log.scrollTop=log.scrollHeight;
  $('#tkSend').textContent=T.sample?'Ask':'Save';$('#tkNote').hidden=!T.sample;
  $('#tkIn').placeholder=T.sample?`Tell your caddie about hole ${w.hole}`:`Note for hole ${w.hole}`}
/* in the desktop drawer the arrows move the whole screen to that hole */
const dlgGo=n=>{T.hole=n;T.dlgFollow=n;const C=cc();if($('#tkDlg').classList.contains('dock')&&C.setHole)try{C.setHole(n)}catch(e){}dlgRender();duetLine()};
$('#tkPrev').onclick=()=>dlgGo(Math.max(1,T.hole-1));
$('#tkNext').onclick=()=>{const w=dlgHere();dlgGo(Math.min(w?.n||18,T.hole+1))};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#tkDlg').open&&$('#tkDlg').classList.contains('dock')){dlgClose()}});
$('#tkClose').onclick=dlgClose;
$('#tkDlg').addEventListener('cancel',e=>{e.preventDefault();dlgClose()});
document.addEventListener('click',e=>{if(e.target.closest('[data-tkopen]'))dlgOpen()});
$('#tkForm').addEventListener('submit',e=>{e.preventDefault();send(!!T.sample)});
$('#tkNote').onclick=()=>send(false);
$('#tkIn').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#tkForm').requestSubmit()}});
$('#tkIn').addEventListener('input',e=>{const t=e.target;t.style.height='auto';t.style.height=Math.min(120,t.scrollHeight)+'px'});
$('#tkSpeak').checked=$('#tqSp').checked=LSg('speak',false);$('#tkSpeak').onchange=$('#tqSp').onchange=e=>{LSs('speak',e.target.checked);$('#tkSpeak').checked=$('#tqSp').checked=e.target.checked};

/* ask Claude (sample capability) with the hole's brief; tool save_details tags the entry */
const SYS=n=>`You are the golfer's caddie, walking hole ${n} with them. They tell you what they see, feel and hit. Answer like a good caddie: short (under 50 words, it may be read aloud), calm, concrete: a club, a target, a number, one reason from their own data. Start with "Hole ${n}:" only if they mention another hole. If they just report something (a result, a feeling, a score), acknowledge it in a few words and add one useful thought for the next shot or hole. Use get_hole for this hole's plan, yardage, notes and their bag; get_round for how the round is going. Never invent numbers. When they give their score for the hole, call save_details first, then call get_hole_outcome and end your answer with its next-hole tip in one sentence. Always call save_details once with what they said: tags, the club they hit, the result, strokes for the hole if they gave a score, putts, and any green read. Plain text, no markdown.`;
function holeCtx(n){const b=brief();if(!b)return{note:'No course on screen.'};const h=b.holes.find(x=>x.n===n);let screen=null;
  try{const o=window.__ccOnb?.hole?.();if(o&&o.hole===n)screen=o}catch(e){}
  return{course:b.course,hole:h,planReady:b.planReady,onScreenNow:screen,bag:b.bag,today:b.today,tipFromLastHole:nextTip(b.course.id,n-1)?.text||null,talkSoFarThisHole:ofHole(b.course.id,n).filter(e=>e.date===today()).map(e=>({said:e.said,reply:e.reply})),units:'yards; side + right, - left'}}
function roundCtx(){const b=brief();if(!b)return{};const R=ofRound(b.course.id,today());
  return{round:b.round,targetPerHole:b.holes.map(h=>({n:h.n,par:h.par,target:h.target,score:h.score})),talk:R.sort((a,c)=>tms(a)-tms(c)).map(e=>({hole:e.hole,said:e.said,strokes:e.strokes??null}))}}
/* One call, no page tools: the iPhone app can't run page tools (Dec 11: every ask failed there), and one round is
   also much faster on the course. The hole and round go in the prompt; Claude replies with JSON: the answer + details. */
const DETAILS=`{"reply": "what you say to the golfer", "tags": ["shot"|"read"|"score"|"plan"|"lie"|"wind"|"feel"|"putt"|"penalty"|"note"], "club": "club they hit or are about to hit, or null", "result": "what happened in a few words, or null", "strokes": their score on this hole as a number only if they said it else null, "putts": number or null, "fairway": "hit"|"left"|"right"|"short"|"long"|null (tee shot on a par 4/5), "gir": true|false|null, "read": {"slope": "btf"|"ftb"|"ltr"|"rtl"|"flat"|null, "speed": 1-4 or null, "grain": "tof"|"tob"|"tor"|"tol"|"none"|null} or null (relative to walking onto the green from the approach)}`;
function slim(o){return JSON.stringify(o,(k,v)=>v===null||(Array.isArray(v)&&!v.length)?undefined:v)}
function prompt(w,H){const h=holeCtx(w.hole),r=roundCtx(),b=brief();
  const hole=h.hole||{},bag=(h.bag||[]).map(c=>`${c.club} ${c.onCourseCarry??c.carry} carry/${c.total} total, spread ${c.carrySpread}, side ${c.sideBias>0?'+':''}${c.sideBias}±${c.sideSpread}`).join('; ');
  const ctx=[`Course: ${w.name}, ${w.tee} tees. Hole ${w.hole}: par ${hole.par}, ${hole.yds} yds${hole.hcp?`, stroke index ${hole.hcp}`:''}.`,
    hole.plan?`Game plan for this hole (from their own shots): ${hole.plan.map(x=>`${x.club} from ${x.from}: ${x.aim}${x.leaves!=null?`, leaves ${x.leaves}`:''}`).join(' | ')}. Expected ${hole.expected}.`:'No per-hole game plan worked out yet: use the bag.',
    hole.target!=null?`Target for this hole today: ${Math.round(hole.target*10)/10}.`:'',
    hole.note?`Their course notes: ${hole.note}`:'',hole.green?`Their green read here: ${hole.green}`:'',
    hole.lastTime?.length?`What they said here on earlier rounds: ${hole.lastTime.join(' / ')}`:'',
    h.tipFromLastHole?`Tip from how the last hole went: ${h.tipFromLastHole}`:'',
    h.onScreenNow?`On screen now: ${slim(h.onScreenNow)}`:'',
    `Bag (yards; side + = right, one standard deviation): ${bag||'no shots loaded'}.`,
    b?.swing?.thoughts.length?`Swing thoughts they are working on: ${b.swing.thoughts.map(t=>`"${t.say}" (${[t.when,t.clubs.join(', ')].filter(Boolean).join('; ')})`).join(' | ')}. Use at most one, only for those clubs or when they ask; no other swing advice on the course.`:'',
    b?.today?`Today: ${b.today}.`:'',
    r.round?`Round so far: ${slim((r.targetPerHole||[]).filter(x=>x.score!=null).map(x=>({hole:x.n,par:x.par,score:x.score})))}; target ${r.round.target??'none'}.`:''].filter(Boolean).join('\n');
  const talk=H.map(m=>(m.role==='user'?'Golfer: ':'Caddie: ')+m.content).join('\n');
  return`You are the golfer's caddie, walking hole ${w.hole} with them. Answer like a good caddie: short (under 50 words, it may be read aloud), calm and concrete: a club, a target, a number, one reason from their own numbers below. If they report something (a result, a feeling, a score), acknowledge it in a few words and add one useful thought for the next shot. If they give their score for the hole, end with one sentence for hole ${w.hole+1}: after a double or worse, don't chase, play the plan; after a tee miss, aim away from that miss; after 3 putts, lag. Plays-like yardage: into wind +1% per mph, helping -0.5% per mph, +1 yd per 3 ft uphill. Aim against their side bias. Never invent numbers. Plain words, no markdown.

${ctx}

Conversation on this hole:
${talk}

Reply with only this JSON (null where something wasn't said):
${DETAILS}`}
/* one exchange: log what was said, then (ask) get the caddie's answer. ui: {wait(), text(t), done(out), err(msg)} */
const ERR=c=>c==='not_granted'?'The caddie needs your OK to use Claude. Your note is saved.':c==='rate_limited'?'Claude is busy. Your note is saved; ask again in a minute.':c==='session_expired'?'Sign in to Claude again to get answers. Your note is saved.':c==='sampling_disabled'||c==='capability_disabled'?'Claude answers aren\'t available in this view. Your note is saved.':`No answer this time${c?` (${c})`:''}. Your note is saved.`;
/* score by voice (Justin, Dec 19): "5, two putts", "made bogey", "double, three-putt" fill the card at once, even with no answer from Claude */
const NUM={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
const REL={'hole in one':-99,ace:-99,albatross:-3,'double eagle':-3,eagle:-2,birdie:-1,par:0,bogey:1,'double bogey':2,double:2,'triple bogey':3,triple:3,quad:4,'quadruple bogey':4};
function localScore(t,par){t=' '+String(t||'').toLowerCase().replace(/[’']/g,'').replace(/-/g,' ')+' ';let strokes=null,putts=null;
  const n=x=>x==null?null:(/^\d+$/.test(x)?+x:NUM[x]??null),W='(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
  let m=new RegExp(W+'\\s*putt').exec(t)||/\b(one|two|three|four)\s*putted\b/.exec(t);if(m)putts=n(m[1]);
  if(putts==null&&/\b(holed|made) (it|the putt) from|\bone putt\b/.test(t))putts=putts??null;
  m=new RegExp('\\b(?:made|got|had|scored|shot|took|carded|wrote down|put down|mark(?:ed)?(?: me)?(?: down)?(?: for)?|thats|its|score(?: was| is)?)\\s+(?:a |an )?'+W+'(?!\\s*(?:iron|wood|hybrid|yds|yards|yard|feet|foot|ft|footer|putt|on|off|over|in|from|percent))\\b').exec(t);
  if(m)strokes=n(m[1]);
  if(strokes==null){m=new RegExp('^\\s*'+W+'(?=\\s*(?:,|\\.|$|\\s+(?:with|and|on (?:this|the) hole|today|for (?:the|this) hole)\\b|\\s+'+W+'\\s*putt))').exec(t);if(m)strokes=n(m[1])}
  if(strokes==null&&par){for(const k of Object.keys(REL).sort((a,b)=>b.length-a.length)){if(new RegExp('\\b(?:made|got|had|for|a|an|took|carded|its|thats|easy|tap in|tap in for|saved|scrambled for)\\s+'+k+'\\b(?!\\s*(?:putt|chance|look|try|attempt|hole|\\d))|^\\s*'+k+'\\b(?!\\s*(?:putt|chance|look|try|attempt|hole|\\d))').test(t)){strokes=REL[k]===-99?1:par+REL[k];break}}}
  if(strokes!=null&&(strokes<1||strokes>15))strokes=null;if(putts!=null&&(putts>6||(strokes!=null&&putts>=strokes)))putts=null;
  return strokes!=null||putts!=null?{strokes,putts}:null}
async function talk(w,v,ask,ui){const e=newEntry(w,v,'app');const ls=localScore(v,w.h?.par);
  if(ls){if(ls.strokes!=null){e.strokes=ls.strokes;e.tags=['score']}if(ls.putts!=null){e.putts=ls.putts;if(!e.tags.includes('putt'))e.tags.push('putt')}}
  /* one mic for the whole app: another module (shot entry, "152, right rough") can claim what was said */
  const ev=new CustomEvent('cc:said',{cancelable:true,detail:{text:v,hole:w.hole,course:w.cid,handled:false,reply:null,tags:null}});document.dispatchEvent(ev);
  if(ev.detail.handled||ev.defaultPrevented){if(ev.detail.reply)e.reply=String(ev.detail.reply).slice(0,600);e.tags=(ev.detail.tags||['shot']).filter(t=>TAGS[t]);await put(e);ui.done(e.reply||'Saved.');return}
  await put(e);if(!ask||!T.sample){ui.done(null,e);return}
  ui.wait();
  const key=w.cid+'_'+w.hole,H=(T.hist[key]=T.hist[key]||ofHole(w.cid,w.hole).filter(x=>x.date===today()&&x.id!==e.id).sort((p,q)=>tms(p)-tms(q)).flatMap(x=>[{role:'user',content:x.said},...(x.reply?[{role:'assistant',content:x.reply}]:[])]));
  H.push({role:'user',content:v});if(H.length>16)H.splice(0,H.length-16);
  try{const x=await T.sample.json(prompt(w,H),{cache:false,modelTier:'quick',onText:({text:t})=>{const m=/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(t);if(m&&m[1]){let r;try{r=JSON.parse('"'+m[1].replace(/\\$/,'')+'"')}catch(_){r=m[1]}ui.text(r)}}});
    const out=String(x&&typeof x==='object'?x.reply||'':typeof x==='string'?x:'').trim();
    if(x&&typeof x==='object'){if(Array.isArray(x.tags))e.tags=x.tags.filter(t=>TAGS[t]);for(const k of['club','result'])if(x[k])e[k]=String(x[k]).slice(0,80);
      for(const k of['strokes','putts'])if(Number.isInteger(+x[k])&&x[k]!==null&&x[k]!=='')e[k]=+x[k];if(FW[x.fairway])e.fairway=x.fairway;if(typeof x.gir==='boolean')e.gir=x.gir;
      if(x.read&&typeof x.read==='object'&&(x.read.slope||x.read.speed||x.read.grain))e.read={slope:x.read.slope||null,speed:+x.read.speed||null,grain:x.read.grain||null}}
    H.push({role:'assistant',content:out||'(no answer)'});
    if(ls?.strokes!=null&&e.strokes==null)e.strokes=ls.strokes;if(e.strokes!=null&&!e.tags.includes('score'))e.tags.push('score');if(ls?.putts!=null&&e.putts==null)e.putts=ls.putts;
    e.reply=out;await put(e);ui.done(out,e);
    if(out&&T.tts&&LSg('speak',false))T.tts.speak(out.slice(0,1900)).catch(()=>{})}
  catch(err){H.pop();const c=err&&err.code;
    if(c==='invalid_json'&&err.text&&!/^\s*[{[]/.test(err.text)){e.reply=err.text.trim().slice(0,600);await put(e);ui.done(e.reply,e)}/* it answered in plain words: keep that */
    else{ui.err(ERR(c),e);console.warn('caddie ask',err);if(['not_granted','sampling_disabled','capability_disabled','not_declared'].includes(c)){T.sample=null;if($('#tkDlg').open)dlgRender()}}}}
async function send(ask){if(T.busy)return;const v=$('#tkIn').value.trim();if(!v)return;const w=dlgHere();if(!w)return;
  $('#tkIn').value='';$('#tkIn').style.height='';stopMic();
  T.busy=true;$('#tkSend').disabled=true;const log=$('#tkLog');let a=null;
  const mk=()=>{if(!a){a=document.createElement('div');a.className='tkM a wait';a.textContent='Thinking…';log.appendChild(a);log.scrollTop=log.scrollHeight}return a};
  try{await talk(w,v,ask,{wait:mk,text:t=>{const x=mk();x.classList.remove('wait');x.textContent=t;log.scrollTop=log.scrollHeight},done:()=>{a?.remove()},err:m=>{const x=mk();x.className='tkM err';x.textContent=m.replace(/\.$/,'')+(m.startsWith('No answer')?'; tap Ask to try again.':'')}})}
  finally{T.busy=false;$('#tkSend').disabled=false}}

/* ---------- tap and talk (phone): one button, talk, it sends itself when you stop ----------
   The Claude iPhone app offers no page dictation and its web view has no working speech API, so on iPhone the
   button opens the keyboard on a big box: tap the keyboard's mic and talk, like dictating a message. Where the
   viewer offers dictation (Android Chrome, desktop app) the button starts listening straight away. */
const Q={on:false,t:null,last:'',w:null,sent:false,edited:false};
const IDLE=()=>T.dict?2200:3000;
function qHint(){const h=$('#tqHint');if(Q.sent)return;
  h.innerHTML=T.dict?(Q.on?'Listening. It sends when you stop talking.':'Tap the mic to talk again, or type.'):`Tap the <b class="tqKey">${MIC}microphone key</b> on your keyboard and talk, like dictating a message. It sends when you stop.`}
function qArm(){clearTimeout(Q.t);const bar=$('#tqBar');bar.classList.remove('run');void bar.offsetWidth;
  if(Q.edited||Q.sent||!$('#tqTx').value.trim())return;const d=IDLE();bar.style.setProperty('--d',d+'ms');bar.classList.add('run');Q.t=setTimeout(qSend,d)}
function qStop(){clearTimeout(Q.t);$('#tqBar').classList.remove('run');if(Q.on&&T.dict){Q.on=false;T.dict.stop().catch(()=>{})}$('#tqDot').classList.add('off')}
function qOpen(){const w=here();if(!w)return;if(!LSg('setupSeen',0)&&$('#tkSetup')){T.afterSetup=qOpen;setupOpen();return}const d=$('#tkQ'),tx=$('#tqTx');Q.w=w;Q.sent=false;Q.edited=false;Q.base='';
  const h=cc().S.course.holes?.find(x=>x.n===w.hole);$('#tqT').textContent=`Hole ${w.hole}`+(h?.par?` · Par ${h.par}`:'');
  tx.value='';tx.readOnly=false;$('#tqRep').hidden=true;$('#tqGo').textContent='Send';$('#tqGo').disabled=false;
  $('#tqDot').hidden=!T.dict;if(!d.open)(d.showModal?d.showModal():d.setAttribute('open',''));
  if(T.dict){/* start straight from the tap: nothing awaited before it */
    Q.on=true;$('#tqDot').classList.remove('off');
    T.dict.start().catch(err=>{Q.on=false;$('#tqDot').classList.add('off');if(err?.code==='not_granted'){T.dict=null}qHint();tx.focus()})}
  else{$('#tqDot').classList.add('off');tx.focus()}/* opens the keyboard: its mic is one more tap */
  qHint()}
function qClose(){qStop();const d=$('#tkQ');d.close?d.close():d.removeAttribute('open');later()}
async function qSend(){clearTimeout(Q.t);const tx=$('#tqTx'),v=tx.value.trim();if(!v||Q.sent)return;const w=Q.w&&here()?{...here(),hole:Q.w.hole}:here();if(!w)return;
  qStop();Q.sent=true;tx.blur();tx.readOnly=true;$('#tqGo').disabled=true;const r=$('#tqRep'),h=$('#tqHint');
  h.textContent=`Saved to hole ${w.hole} of this round.`;
  const show=(t,cls)=>{r.hidden=false;r.className='tqRep'+(cls?' '+cls:'');r.textContent=t};
  const sc=e=>{Q.e=e;const box=$('#tqSc');if(!e||e.strokes==null){box.hidden=true;return}box.hidden=false;$('#tqScV').textContent=e.strokes;
    $('#tqScT').textContent=`Hole ${e.hole} on your card`+(e.putts!=null?`, ${e.putts} putt${e.putts===1?'':'s'}`:'')+(live(e.course)?'':' (start a round to fill the card)');h.textContent=`Saved to hole ${w.hole} of this round.`};
  $('#tqSc').hidden=true;
  try{await talk(w,v,true,{wait:()=>{show('Your caddie is thinking…','wait');const e=T.list[T.list.length-1];if(e&&e.said===v)sc(e)},text:t=>show(t),done:(out,e)=>{if(out)show(out);else r.hidden=true;sc(e)},err:(m,e)=>{show(m,'err');sc(e)}})}
  catch(e){show('Saved. No answer this time.','err')}
  $('#tqGo').disabled=false;$('#tqGo').textContent='Talk again';later()}
$('#tqTx').addEventListener('input',()=>{if(Q.sent){Q.sent=false;$('#tqRep').hidden=true;$('#tqGo').textContent='Send';qHint()}qArm()});
$('#tqTx').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();qSend()}});
/* touching the words means you want to fix them: stop the timer until you send */
$('#tqTx').addEventListener('pointerdown',()=>{if(document.activeElement===$('#tqTx')&&$('#tqTx').value.trim()){Q.edited=true;qArm();$('#tqHint').textContent='Fix the words, then tap Send.'}});
$('#tqGo').onclick=()=>{if(Q.sent){Q.sent=false;$('#tqTx').value='';$('#tqTx').readOnly=false;$('#tqRep').hidden=true;$('#tqGo').textContent='Send';Q.edited=false;
    if(T.dict){Q.on=true;$('#tqDot').classList.remove('off');Q.base='';T.dict.start().catch(()=>{Q.on=false;$('#tqDot').classList.add('off');$('#tqTx').focus()})}else $('#tqTx').focus();qHint();return}
  qSend()};
const qAdj=d=>{const e=Q.e;if(!e||e.strokes==null)return;e.strokes=Math.max(1,Math.min(15,e.strokes+d));$('#tqScV').textContent=e.strokes;
  const R=window.__ccRound,L=live(e.course);if(R?.setScore&&L){R.setScore(+e.hole,+e.strokes,true);const src=LSg('scoreSrc',{}),k=L.id+'_'+e.hole;src[k]=e.id;src[k+'_v']=e.strokes;LSs('scoreSrc',src)}put(e)};
$('#tqScM').onclick=()=>qAdj(-1);$('#tqScP').onclick=()=>qAdj(1);
$('#tqX').onclick=qClose;$('#tqAll').onclick=()=>{qClose();dlgOpen()};
$('#tkQ').addEventListener('cancel',e=>{e.preventDefault();qClose()});
$('#tkQ').addEventListener('click',e=>{if(e.target===$('#tkQ'))qClose()});/* tap outside closes */
document.addEventListener('click',e=>{if(e.target.closest('[data-tkq]'))qOpen();if(e.target.closest('[data-tksetup]')){T.afterSetup=null;if($('#tkQ').open)qClose();if($('#tkDlg').open)dlgClose();setupOpen()}});
/* the workstation's tabs re-lay the side column: put the panel back under the hole */
document.addEventListener('click',e=>{if(e.target.closest('[data-rs]'))setTimeout(later,60)});addEventListener('cc:plan',()=>setTimeout(later,60));

/* dictation (desktop app / Chromium only; on a phone use the keyboard's mic) */
let micOn=false,base='';
function stopMic(){if(micOn&&T.dict){micOn=false;T.dict.stop().catch(()=>{})}}
$('#tkMic').onclick=()=>{if(!T.dict)return;if(micOn){stopMic();return}const inp=$('#tkIn');base=inp.value?inp.value.replace(/\s*$/,' '):'';
  T.dict.start().catch(err=>{micOn=false;$('#tkMic').setAttribute('aria-pressed','false');if(err?.code==='not_granted'){T.dict=null;$('#tkMic').hidden=true}});micOn=true;$('#tkMic').setAttribute('aria-pressed','true')};

function askSetup(){const o=$('.akOut');if(!o||$('#akSetup'))return;const b=document.createElement('button');b.type='button';b.className='btn';b.id='akSetup';b.setAttribute('data-tksetup','');b.textContent='Talk to your caddie in Claude or ChatGPT';o.prepend(b)}
function askMic(){const f=$('#akForm');if(!f||!T.dict||$('#akMic'))return;const b=document.createElement('button');b.type='button';b.id='akMic';b.className='tkIc tkMic';b.setAttribute('aria-label','Dictate');b.setAttribute('aria-pressed','false');b.innerHTML=MIC;
  $('#akSend')?.before(b);b.onclick=()=>micTo($('#akIn'),b);f.addEventListener('submit',micOff,true)}

/* ---------- monthly recap of what you told your caddie (Justin, Dec 19): patterns -> this week's practice ---------- */
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
function monList(){const m={};for(const e of T.list){if(!e.date||e.hidden)continue;(m[e.date.slice(0,7)]=m[e.date.slice(0,7)]||[]).push(e)}return m}
function monStats(L){const rounds=new Set(L.map(e=>e.round||e.date+'_'+e.course)),holes={};
  for(const e of[...L].sort((a,b)=>tms(a)-tms(b))){const k=(e.round||e.date+'_'+e.course)+'_'+e.hole;const h=holes[k]=holes[k]||{par:e.par,txt:[]};h.txt.push(String(e.said||'').toLowerCase()+' '+String(e.result||'').toLowerCase());
    for(const f of['strokes','putts','fairway','gir'])if(e[f]!=null&&e[f]!=='')h[f]=e[f];if((e.tags||[]).includes('penalty'))h.pen=true}
  const H=Object.values(holes),R=rounds.size,has=f=>H.filter(h=>h[f]!=null),sc=has('strokes').filter(h=>h.par),pu=has('putts'),fw=has('fairway');
  const t=h=>h.txt.join(' '),cnt=re=>H.filter(h=>re.test(t(h))).length;
  const S={rounds:R,holes:H.length,scored:sc.length,toPar:sc.length?sc.reduce((a,h)=>a+h.strokes-h.par,0)/sc.length:null,putts:pu.length?pu.reduce((a,h)=>a+ +h.putts,0)/pu.length:null,
    three:pu.filter(h=>h.putts>=3).length+H.filter(h=>h.putts==null&&/three putt|3 putt|3-putt|three-putt/.test(t(h))).length,
    dbl:sc.filter(h=>h.strokes-h.par>=2).length,right:fw.filter(h=>h.fairway==='right').length+H.filter(h=>h.fairway==null&&/(driver|tee shot|drive)[^.]{0,30}\b(right|push|slice|fade)/.test(t(h))).length,
    left:fw.filter(h=>h.fairway==='left').length+H.filter(h=>h.fairway==null&&/(driver|tee shot|drive)[^.]{0,30}\b(left|pull|hook|draw)/.test(t(h))).length,
    tees:fw.length+H.filter(h=>h.fairway==null&&/driver|tee shot|drive/.test(t(h))).length,
    pen:H.filter(h=>h.pen||/\b(water|ob|out of bounds|lost ball|penalty|drop)\b/.test(t(h))).length,
    short:cnt(/\b(short|came up short|left it short|under ?clubbed)\b/),chip:cnt(/\b(chip|pitch|bunker|sand|flop)\b[^.]{0,40}\b(bad|chunk|chunked|fat|thin|bladed|skull|duff|left it|didn.t get|failed|missed)\b|\b(chunked|bladed|skulled|duffed)\b/)};
  const P=[],per=n=>R?n/R:0;
  if(S.three>=2)P.push({drill:'lag',s:per(S.three)*1,why:`${S.three} three-putts`,txt:`${S.three} three-putt${S.three===1?'':'s'} over ${R} round${R===1?'':'s'}. Lag putting first: pace from 30 to 50 feet.`});
  const side=S.right>=S.left?'right':'left',miss=Math.max(S.right,S.left);
  if(miss>=3)P.push({drill:'gate',s:per(miss)*.4,why:`tee shots ${side}`,txt:`Tee shots missed ${side} ${miss} time${miss===1?'':'s'}${S.tees>=miss?` (of ${S.tees} you mentioned)`:''}. Start-line gate drill with the driver.`});
  if(S.pen>=2)P.push({drill:'bogey',s:per(S.pen)*1,why:`${S.pen} penalties`,txt:`${S.pen} penalty shot${S.pen===1?'':'s'} or lost balls. Play to the safe side: the plan's aim already allows for your miss.`});
  if(S.dbl>=3)P.push({drill:'bogey',s:per(S.dbl)*.5,why:`${S.dbl} doubles`,txt:`${S.dbl} double bogeys or worse. After a bad shot, take your medicine: bogey is fine.`});
  if(S.short>=3)P.push({drill:'ladder',s:per(S.short)*.3,why:`approaches short`,txt:`Came up short ${S.short} times. Distance ladder with your irons, and take one more club when in doubt.`});
  if(S.chip>=2)P.push({drill:'updn',s:per(S.chip)*.5,why:`chips and bunkers`,txt:`${S.chip} chips or bunker shots went wrong. Up-and-down game from mixed lies.`});
  P.sort((a,b)=>b.s-a.s);return{S,P:P.slice(0,4)}}
function chatRecapPublish(rc){window.__ccChatRecap=rc||null;LSs('chatRecap',rc||null);dispatchEvent(new CustomEvent('cc:recap',{detail:window.__ccRecap||null}))}
function mon(){const pp=$('#pp');if(!pp)return;let c=$('#tkMon');
  if(!c){c=document.createElement('div');c.className='card';c.id='tkMon';c.innerHTML='<div class="tkMonH"><h3 style="margin:0">What you told your caddie</h3><select id="tkMonSel" aria-label="Month"></select></div><div id="tkMonB"></div>';
    c.addEventListener('change',e=>{if(e.target.id==='tkMonSel'){LSs('monSel',e.target.value);mon()}});
    c.addEventListener('click',e=>{const id=e.target.id;
      if(id==='tkMonAdd'){const k=$('#tkMonSel').value,{P}=monStats(monList()[k]||[]);const [y,m]=k.split('-');chatRecapPublish({label:`${MON[+m-1]} chats`,items:P.map(p=>({drill:p.drill,s:p.s,why:p.why}))});mon();$('#pp')?.scrollIntoView({behavior:'smooth',block:'start'})}
      if(id==='tkMonOff'){chatRecapPublish(null);mon()}})}
  /* with no 18Birdies rounds the My game body is hidden: the card then sits on its own in the Practice section */
  const gb=$('#gBody'),wrap=$('#game .wrap');if(gb&&gb.hidden&&wrap){if(c.parentElement!==wrap){wrap.appendChild(c);c.style.marginTop='16px'}}else if(c.nextElementSibling!==pp)pp.before(c);
  const M=monList(),keys=Object.keys(M).sort().reverse(),sel=$('#tkMonSel'),B=$('#tkMonB');c.classList.toggle('is-empty',!keys.length);
  if(!keys.length){sel.hidden=true;B.innerHTML='<p class="empty-note">Each month, what you tell your caddie on the course turns into patterns here: three-putts, which way your tee shots miss, penalties. One tap puts them into this week\'s practice. Start by tapping Chat on a hole.</p>';return}
  const k=keys.includes(LSg('monSel',''))?LSg('monSel',''):keys[0];sel.hidden=false;sel.innerHTML=keys.map(x=>`<option value="${x}"${x===k?' selected':''}>${MON[+x.slice(5)-1]} ${x.slice(0,4)}</option>`).join('');
  const {S,P}=monStats(M[k]),cur=window.__ccChatRecap,on=cur&&cur.label===`${MON[+k.slice(5)-1]} chats`;
  const f1=x=>(x>0?'+':'')+(Math.round(x*10)/10);
  let h=`<p class="tkMonS">${S.rounds} round${S.rounds===1?'':'s'}, ${S.holes} hole${S.holes===1?'':'s'} talked about${S.scored?`, ${f1(S.toPar)} a hole against par on ${S.scored} scored`:''}${S.putts!=null?`, ${Math.round(S.putts*10)/10} putts a hole`:''}.</p>`;
  h+=P.length?`<ol class="tkMonP">${P.map(p=>`<li>${esc(p.txt)}</li>`).join('')}</ol>`+($('#gBody')?.hidden?`<p class="muted" style="margin:0">Import your 18Birdies rounds (Data tab) to get a weekly practice plan. These drills then go in with one tap.</p>`:on?`<p class="tkMonS">These are in this week's practice plan. <button class="tkLink" type="button" id="tkMonOff">Take them out</button></p>`:`<button class="btn pri" type="button" id="tkMonAdd">Put these in this week's practice</button>`)
    :`<p class="muted" style="margin:6px 0 0">No pattern yet. Say your score, putts and where your tee shot went on each hole ("5, two putts, drive right") and this fills in.</p>`;
  B.innerHTML=h}
window.__ccChatRecap=LSg('chatRecap',null);

/* ---------- My game: the round, hole by hole ---------- */
function card(){const p=$('#rvCard')||$('#pCard');if(!p)return;let c=$('#tkCard');
  if(!c){c=document.createElement('div');c.className='card';c.id='tkCard';c.style.marginTop='16px';c.innerHTML='<h3 style="margin:0">Caddie chat</h3><div id="tkBody"></div>';p.after(c)}
  const rounds={};for(const e of T.list){const k=e.round||e.date+'_'+e.course;(rounds[k]=rounds[k]||{k,date:e.date,course:e.course,name:e.courseName,tee:e.tee,list:[]}).list.push(e)}
  const R=Object.values(rounds).sort((a,b)=>b.date.localeCompare(a.date)||String(b.k).localeCompare(a.k)),body=$('#tkBody');c.classList.toggle('is-empty',!R.length);
  if(!R.length){body.innerHTML='<p class="empty-note">Nothing said yet. On the course, tap <b>Chat</b> on the hole card, or talk to Claude Duet, and tell the caddie what you see and how each shot went. Every note is saved to that hole and round and shows up here.</p>';return}
  let sel=T.cardRound&&R.find(r=>r.k===T.cardRound)||R[0];
  const byH={};for(const e of sel.list)(byH[e.hole]=byH[e.hole]||[]).push(e);
  const L=window.__ccRound?.live,sc=L&&L.id===sel.k?L.scores||{}:{};
  body.innerHTML=`<div class="tkTop2"><span class="muted">${esc(sel.name||sel.course)} · ${esc(sel.tee||'')} tees · ${md(sel.date)} · ${sel.list.length} note${sel.list.length===1?'':'s'}</span>${R.length>1?`<select id="tkRoundSel" aria-label="Round">${R.map(r=>`<option value="${esc(r.k)}"${r===sel?' selected':''}>${md(r.date)} · ${esc(r.name||r.course)}</option>`).join('')}</select>`:''}</div>`+
    Object.entries(byH).sort((a,b)=>a[0]-b[0]).map(([n,l])=>{l.sort((a,b)=>tms(a)-tms(b));const s=sc[n]??[...l].reverse().find(e=>e.strokes!=null)?.strokes,par=l.find(e=>e.par)?.par;
      return`<div class="tkr"><div class="n"><b>${n}</b>${par?`<span>Par ${par}</span>`:''}<button class="btn" data-go-c="${esc(sel.course)}" data-go-h="${n}" style="min-height:32px;padding:2px 10px;margin-top:4px;font-size:13px">Play</button></div><div>${outcome(l,par)}${l.map(e=>`<p>“${esc(e.said)}”</p>${e.reply?`<p class="c">${esc(e.reply)}</p>`:''}`).join('')}${tagsHtml(l)}</div><div class="s">${s??''}${s!=null&&par?`<span>${s-par===0?'par':(s-par>0?'+':'')+(s-par)}</span>`:''}</div></div>`}).join('')}
document.addEventListener('change',e=>{if(e.target.id==='tkRoundSel'){T.cardRound=e.target.value;card()}});

/* ---------- load + keep fresh (Duet writes while the app is open) ---------- */
function take(s){const L=s.docs.map(d=>({...d.data(),id:d.id})).filter(e=>e&&e.course&&e.hole!=null&&e.said&&e.id!=='zz_connector_test'&&!e.hidden);
  const mine=T.list.filter(e=>!L.some(x=>x.id===e.id)&&e.src==='app'&&Date.now()-tms(e)<36e5);/* written here, not synced yet */
  const sig=JSON.stringify(L.map(e=>e.id+(e.reply||'').length+(e.strokes??'')+(e.putts??'')+(e.hole))),changed=sig!==T.sig;
  const fresh=T.loaded?L.filter(e=>!T.list.some(x=>x.id===e.id)&&e.src!=='app'):[];
  T.sig=sig;T.list=L.concat(mine);LSs('list',T.list.slice(-600));T.loaded=true;
  if(changed){apply();renderAll();if(fresh.length)flash()}}
function flash(){T.flashTill=Date.now()+6000;later();setTimeout(later,6100)}
function listen(){if(T.unsub||!T.db)return;try{const c=col('holetalk');if(typeof c.onSnapshot!=='function')return;
  T.unsub=c.onSnapshot(s=>{T.snapAt=Date.now();if(!s.metadata?.fromCache||s.docs.length)take(s)},err=>{console.warn('hole talk live',err);T.unsub=null})}catch(e){console.warn(e)}}
async function pull(){if(!T.db)return;try{take(await col('holetalk').get())}
  catch(e){console.warn('hole talk',e)}}
setInterval(()=>{if(document.visibilityState!=='visible')return;const open=$('#tkDlg')?.open,play=$('#play')?.classList.contains('on');if(!open&&!play)return;
  T.tick=(T.tick||0)+1;if(open||T.tick%3===0)pull()},10000);/* the live listener normally gets Duet's notes first; this is the fallback */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')pull()});
new MutationObserver(later).observe($('#hNum')||document.createElement('i'),{childList:true,characterData:true,subtree:true});
new MutationObserver(()=>{const b=$('#mcBody');if(b&&b.firstElementChild&&!b.querySelector('.mcTk'))later()}).observe($('#mcBody')||document.createElement('i'),{childList:true});
$('#courseSel')?.addEventListener('change',()=>setTimeout(later,50));
/* the plan gets worked out when you open Game plan or start a round: pass it on */
setInterval(()=>{const p=planNow(),S=cc().S;if(p&&S?.course&&T.planFor!==S.course.id+'|'+S.tee)writeBrief()},8000);
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='game'){card();mon()}}));

/* ---------- first time: talk to your caddie in Claude or ChatGPT (Justin, Dec 19: "clear first time instructions", "easy for users")
   One screen: pick the app, one button copies the caddie's starting message (plan, bag, how to keep the log) and opens it,
   and after the round the chat's log is pasted back here and saved to that round, hole by hole. */
const APPS={claude:{name:'Claude',url:'https://claude.ai/new',q:'https://claude.ai/new?q='},chatgpt:{name:'ChatGPT',url:'https://chatgpt.com/',q:'https://chatgpt.com/?q='}};
function startMsg(){const b=brief();if(!b)return'';const c=b.course;
  const clubs=b.bag.filter(x=>x.carry).map(x=>`${x.club} ${x.carry}${x.sideBias&&Math.abs(x.sideBias)>=3?` (${Math.abs(r0(x.sideBias))} ${x.sideBias>0?'right':'left'})`:''}`).join(', ');
  const holes=b.holes.map(h=>{const pl=h.plan?h.plan.map((s,i)=>(i?`then ${s.club} from ${s.from}`:s.club)+(s.aim?`, ${s.aim}`:'')).join('; '):'';
    return`${h.n}: par ${h.par}, ${h.yds||'?'} yds${pl?`. ${pl}`:''}${h.target?`. Target ${Math.round(h.target)}`:''}${h.note?`. My note: ${h.note}`:''}`}).join('\n');
  return`You're my golf caddie for today's round at ${c.name}, ${c.tee} tees (par ${c.par}, ${c.yds} yds). Talk like a calm, experienced caddie: short answers I can hear out loud (under 40 words), with a club, a target and a number.

Rules:
- Start every answer with "Hole N:" for the hole we're on. If you don't know which hole, ask me.
- I'll tell you what I see and hit. Keep track of my score, putts and what I said on each hole.
- After a double bogey or worse, tell me to play the plan and not chase.
- When I say "round over", give me the log, one line per hole, in exactly this form:
Hole 1 | 5 | 2 putts | driver right into the pine straw, chipped to 6 ft

My carries in yards (usual miss):
${clubs}
${LSg('app','chatgpt')==='claude'&&b.swing?.thoughts.length?`\nMy swing thoughts (remind me of one at most, and only when I ask or keep missing the same way):\n${b.swing.thoughts.map(t=>`- "${t.say}"${t.when?` ${t.when}`:''} (${t.clubs.join(', ')})`).join('\n')}\nDrills I'm working on, for after the round: ${b.swing.drills.map(d=>d.name).join(', ')||'none yet'}.\n`:''}${b.round?.target?`\nMy target today: ${b.round.target}.\n`:''}
Plan for each hole:
${holes}

Say hi and ask which hole I'm starting on.`.slice(0,7000)}
function parseLog(txt){const out=[];for(const line of String(txt||'').split(/\n+/)){const m=/hole\s*(\d{1,2})\s*[|:\-–]\s*(.*)$/i.exec(line.replace(/[*_`]/g,''));if(!m)continue;
  const n=+m[1],parts=m[2].split('|').map(x=>x.trim());let strokes=null,putts=null;const notes=[];
  for(const p of parts){if(strokes==null&&/^\d{1,2}$/.test(p)){strokes=+p;continue}const pm=/^(\d)\s*putts?$/i.exec(p);if(pm&&putts==null){putts=+pm[1];continue}if(p&&!/^-+$/.test(p))notes.push(p)}
  if(n>=1&&n<=36&&(strokes!=null||notes.length))out.push({n,strokes,putts,said:notes.join(' · ')||`Scored ${strokes}`})}
  return out}
function setupHtml(){const w=here(),app=LSg('app','chatgpt'),A=APPS[app];
  return`<div class="tsTop"><b id="tsT">Talk to your caddie in ${A.name}</b><button class="tkIc" id="tsX" type="button" aria-label="Close">✕</button></div>
  <div class="tsBody">
   <div class="tsSeg" role="radiogroup" aria-label="Which app">${Object.entries(APPS).map(([k,v])=>`<button type="button" role="radio" aria-checked="${k===app}" data-tsapp="${k}">${v.name}</button>`).join('')}</div>
   <ol class="tsSteps">
    <li><b>Copy your caddie's first message.</b> It has ${w?esc(w.name):'your course'}, your plan for every hole and your club distances.
      <button class="tkSend tsGo" id="tsCopy" type="button">Copy and open ${A.name}</button><span class="tsMsg" id="tsMsg" aria-live="polite"></span></li>
    <li><b>Paste it as your first message in ${A.name}.</b> Then tap the voice button and talk, hole by hole: "On 3, hit 5 iron, short right."</li>
    <li><b>When you finish, say "round over".</b> Copy the list ${A.name} gives you and paste it here, so your scores and notes save to the round.
      <textarea id="tsIn" rows="4" placeholder="Hole 1 | 5 | 2 putts | driver right, chipped to 6 ft"></textarea>
      <div class="tsRow"><label>Round played <input type="date" id="tsDate" value="${today()}"></label><button class="tkSend" id="tsSave" type="button">Save to my round</button></div>
      <span class="tsMsg" id="tsMsg2" aria-live="polite"></span></li>
   </ol>
   <button class="tkLink" id="tsHere" type="button">Or talk to your caddie right here in the app</button>
  </div>`}
function setupOpen(){const d=$('#tkSetup');if(!planNow())try{readyPlan()}catch(e){}/* the plan takes a few seconds: start it now so the first message has it */d.innerHTML=setupHtml();LSs('setupSeen',1);if(!d.open)(d.showModal?d.showModal():d.setAttribute('open',''))}
function setupClose(){const d=$('#tkSetup');d.close?d.close():d.removeAttribute('open')}
document.body.insertAdjacentHTML('beforeend','<dialog id="tkSetup" aria-labelledby="tsT"></dialog>');
$('#tkSetup').addEventListener('click',async e=>{const t=e.target,d=$('#tkSetup');
  if(t===d||t.id==='tsX'){setupClose();return}
  if(t.dataset.tsapp){LSs('app',t.dataset.tsapp);const keep=$('#tsIn')?.value||'';d.innerHTML=setupHtml();$('#tsIn').value=keep;return}
  if(t.id==='tsHere'){setupClose();T.afterSetup?.();T.afterSetup=null;return}
  if(t.id==='tsCopy'){const A=APPS[LSg('app','chatgpt')],m=startMsg();if(!m){$('#tsMsg').textContent='Pick a course on Play first.';return}
    /* open in the same tap (pop-up rules), copy alongside it */
    const u=encodeURIComponent(m).length<6000?A.q+encodeURIComponent(m):A.url;let ok=false;
    /* copy synchronously, still inside the tap, then open: an await first would lose the tap on iPhone */
    try{const x=document.createElement('textarea');x.value=m;x.setAttribute('readonly','');x.style.cssText='position:fixed;opacity:0;top:0';document.body.appendChild(x);x.select();x.setSelectionRange(0,m.length);ok=document.execCommand('copy');x.remove()}catch(_){}
    if(!ok)try{navigator.clipboard.writeText(m).catch(()=>{});ok=true}catch(_){}
    window.open(u,'_blank','noopener');
    $('#tsMsg').textContent=ok?`Copied. In ${A.name}, paste it as your first message${u!==A.url?' (it may already be filled in)':''}.`:`Couldn't copy here. In ${A.name}, start a new chat and come back for step 3 after the round.`;return}
  if(t.id==='tsSave'){const rows=parseLog($('#tsIn').value),w=here(),date=$('#tsDate').value||today();
    if(!w){$('#tsMsg2').textContent='Pick the course you played on Play first.';return}
    if(!rows.length){$('#tsMsg2').textContent='No holes found. Each line should start with "Hole" and a number, like: Hole 1 | 5 | 2 putts | notes.';return}
    const src=LSg('app','chatgpt'),c=cc().S.course;let k=0;
    for(const r of rows){const h=c.holes?.find(x=>x.n===r.n);const id=`${date}_${w.cid}_${pad(r.n)}_${src}`.replace(/[^\w-]/g,'_');
      const e={id,date,course:w.cid,courseName:w.name,tee:w.tee,round:(date===today()?roundId(w.cid):date+'_'+w.cid),hole:r.n,par:h?.par??null,t:Date.now()+k++,said:r.said,reply:'',tags:r.strokes!=null?['score']:['note'],src};
      if(r.strokes!=null)e.strokes=r.strokes;if(r.putts!=null)e.putts=r.putts;await put(e)}
    apply();renderAll();$('#tsIn').value='';$('#tsMsg2').textContent=`Saved ${rows.length} hole${rows.length===1?'':'s'} to ${w.name}, ${md(date)}.`}});
$('#tkSetup').addEventListener('cancel',e=>{e.preventDefault();setupClose()});
askSetup();setTimeout(askSetup,3000);
window.__ccTalk={setup:setupOpen,get list(){return T.list},brief,writeBrief,pull,open:dlgOpen,talk:qOpen,put};

(async()=>{try{if(!window.claude?.use)return;const[db,user]=await Promise.all([claude.use('db'),claude.use('user')]);
  if(db&&user){const uid=await user.id();if(uid){T.db=db;T.uid=uid;await pull();listen();queueBrief(1500)}}}catch(e){console.warn('caddie talk db',e)}
  try{T.sample=await claude.use('sample')}catch(e){}
  try{T.tts=await claude.use('tts');if(T.tts){$('#tkSpeakL').hidden=false;$('#tqSpL').hidden=false;T.tts.onState?.(()=>{})}}catch(e){}
  try{T.dict=await claude.use('dictation');if(T.dict){$('#tkMic').hidden=false;if($('#tkPMic'))$('#tkPMic').hidden=false;askMic();
    T.dict.onPartial?.(({text})=>{if(Q.on){$('#tqTx').value=Q.base+text;qArm()}else if(DT.el){DT.el.value=DT.base+text;DT.el.dispatchEvent(new Event('input'))}else if(micOn)$('#tkIn').value=base+text});
    T.dict.onFinal?.(({text})=>{if(Q.on){Q.base=(Q.base+text).replace(/\s*$/,' ');$('#tqTx').value=Q.base;qArm()}else if(DT.el){DT.base=(DT.base+text).replace(/\s*$/,' ');DT.el.value=DT.base}else{base=(base+text).replace(/\s*$/,' ');$('#tkIn').value=base}});
    T.dict.onState?.(({state})=>{if(state!=='listening'){if(Q.on){Q.on=false;$('#tqDot').classList.add('off');qHint();if($('#tqTx').value.trim()&&!Q.edited)qSend()}if(DT.btn)DT.btn.setAttribute('aria-pressed','false');DT.el=null;DT.btn=null;micOn=false;$('#tkMic').setAttribute('aria-pressed','false')}})}}catch(e){}
  if($('#tkDlg').open)dlgRender();renderAll()})();
apply();renderAll();
})();
