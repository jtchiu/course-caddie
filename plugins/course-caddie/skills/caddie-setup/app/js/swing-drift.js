/* Swing drift (roadmap 1.3): a saved swing analysis shown as a timeline. Body segments down the side, the swing left to
   right, each cell coloured by how far that segment is from the professional baseline (0 matches, 1 slight, 2 clear, 3 large).
   The analyses are written by the Course Caddie MCP server (plugins/course-caddie/mcp, save_swing_analysis) as .json files
   under ~/.course-caddie/analyses. They reach this app as documents in data/users/<id>/lists/swingdrift, unchanged:
   - the golfer picks the .json files here or in Data > Import your data (js/data-import.js hands them to importFiles), or
   - a chat session with the Claude Artifacts connector writes the same document there, as it does for swing notes.
   No video is stored or shown. The names and the summary below follow mcp/swing_model.py; tests/test_swing_drift.py
   checks that summary() gives the same answer as swing_model.drift_summary(). */
(()=>{
const SCHEMA='course-caddie/swing-analysis/1';
const PHASES=['address','takeaway','backswing','top','transition','downswing','impact','follow_through','finish'];
const SEGMENTS=['head','spine','shoulders','lead_arm','trail_arm','wrists','hips','knees','feet_pressure','club_shaft','club_face'];
const VIEWS={dtl:'Down the line',fo:'Face on'};
const DRIFT=['Matches','Slight','Clear','Large'];
const PH={address:'Address',takeaway:'Takeaway',backswing:'Backswing',top:'Top',transition:'Transition',downswing:'Downswing',impact:'Impact',follow_through:'Follow through',finish:'Finish'};
const PHIN={address:'at address',takeaway:'in the takeaway',backswing:'in the backswing',top:'at the top',transition:'in transition',downswing:'in the downswing',impact:'at impact',follow_through:'in the follow through',finish:'at the finish'};
const SG={head:'Head',spine:'Spine',shoulders:'Shoulders',lead_arm:'Lead arm',trail_arm:'Trail arm',wrists:'Wrists',hips:'Hips',knees:'Knees',feet_pressure:'Feet and pressure',club_shaft:'Club shaft',club_face:'Club face'};
const TM={faceAngle:['Face angle','°'],clubPath:['Club path','°'],faceToPath:['Face to path','°'],attackAngle:['Attack angle','°'],dynamicLoft:['Dynamic loft','°'],lowPoint:['Low point',''],impactOffset:['Strike toward toe or heel (impact offset)',' mm'],impactHeight:['Strike height (impact height)',' mm'],clubSpeed:['Club speed',' mph'],smash:['Smash factor','']};
const CONF={high:'High: clear in the video and backed by your TrackMan pattern',medium:'Medium: clear in the video only',low:'Low: camera, frame rate or something in the way limits it'};
const GROUPS=['driver','woods_hybrids','long_irons','mid_irons','short_irons','wedges_full','wedges_partial','putter'];

/* ---------- reading an analysis (no page needed; also run by the tests under node) ---------- */
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const grade=e=>[0,1,2,3].includes(e.drift)?e.drift:null;
const entries=d=>(Array.isArray(d&&d.segments)?d.segments:[]).filter(e=>isObj(e)&&SEGMENTS.includes(e.segment)&&PHASES.includes(e.phase));
const when=(a,b)=>PHASES.indexOf(a.phase)-PHASES.indexOf(b.phase)||(typeof a.t==='number'?a.t:1e9)-(typeof b.t==='number'?b.t:1e9);
/* worst drift per segment and per phase, and the earliest clear drift: same result as swing_model.drift_summary */
function summary(d){
  const g=entries(d).filter(e=>grade(e)!=null),bs={},bp={};
  for(const e of g){bs[e.segment]=Math.max(bs[e.segment]||0,e.drift);bp[e.phase]=Math.max(bp[e.phase]||0,e.drift)}
  const clear=g.filter(e=>e.drift>=2).sort(when),f=clear[0];
  return{graded:g.length,max:g.length?Math.max(...g.map(e=>e.drift)):null,
    by_segment:Object.fromEntries(SEGMENTS.filter(s=>s in bs).map(s=>[s,bs[s]])),
    by_phase:Object.fromEntries(PHASES.filter(p=>p in bp).map(p=>[p,bp[p]])),
    first_clear:f?{segment:f.segment,phase:f.phase,drift:f.drift,direction:f.direction??null}:null}}
/* every clear or large drift in the order it happens */
const clearOrder=d=>entries(d).filter(e=>grade(e)>=2).sort(when);
/* cells of the timeline: 'segment|phase' -> {g: worst grade or null when only described, list: the entries} */
function cells(d){const m={};for(const e of entries(d)){const k=e.segment+'|'+e.phase,c=m[k]||(m[k]={g:null,list:[]});c.list.push(e);const g=grade(e);if(g!=null&&(c.g==null||g>c.g))c.g=g}return m}
const slug=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const idOf=d=>slug(d.id)||[d.date,slug(d.club),d.view].join('-');
/* why a document cannot be shown, or '' when it can */
function problem(d){
  if(!isObj(d))return'not a swing analysis';
  if(d.schema!=null&&d.schema!==SCHEMA)return/putt/i.test(String(d.schema))?'a putting analysis: the app does not show those yet':'not a full-swing analysis ('+String(d.schema).slice(0,60)+')';
  if(!Array.isArray(d.segments))return d.drift_summary?'a summary without the segment entries: use the file from ~/.course-caddie/analyses (or get_swing_analysis)':'not a swing analysis';
  if(typeof d.club!=='string'||!d.club)return'no club named';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(d.date||'')))return'no date';
  if(!VIEWS[d.view])return'camera view is not dtl or fo';
  if(!entries(d).length)return'no segment and phase entries';
  return''}
/* What is in a parsed file: one analysis, a list of them, or a list_swing_analyses result ({analyses, putting}).
   Returns the analyses that can be shown and why the others were left out. Anything else gives both lists empty. */
function pick(j){
  const docs=[],skipped=[];
  const looks=x=>isObj(x)&&(Array.isArray(x.segments)||(typeof x.schema==='string'&&x.schema.startsWith('course-caddie/'))||isObj(x.drift_summary));
  const one=x=>{if(!looks(x))return;const p=problem(x);if(p)skipped.push([String(x.id||x.club||'entry').slice(0,80),p]);else docs.push(x)};
  if(Array.isArray(j))j.forEach(one);
  else if(isObj(j)&&Array.isArray(j.analyses)&&!Array.isArray(j.segments))j.analyses.forEach(one);/* a putting key beside it is left alone */
  else one(j);
  return{docs,skipped}}
const api={SCHEMA,PHASES,SEGMENTS,summary,clearOrder,cells,idOf,problem,pick};
(typeof window!=='undefined'?window:globalThis).__ccDrift=api;
if(typeof document==='undefined')return;

/* ---------- an invented swing, so the card can be read before the first real analysis ---------- */
const EX=(()=>{const e=(segment,phase,drift,observed,baseline,direction,confidence,x)=>Object.assign({segment,phase,observed,drift,confidence:confidence||'medium'},baseline?{baseline,direction}:{},x||{});
  return{id:'example',example:true,schema:SCHEMA,date:'2026-12-18',club:'7Iron',club_group:'mid_irons',view:'dtl',handed:'right',model:'example',saw_video:true,baseline_id:'mid-irons-dtl-example-pro',
  capture:{fps:240,slow_motion:true,camera_ok:true,issues:[]},tempo:{backswing_s:.84,downswing_s:.27,ratio:3.11},sequence:['torso','hips','arms','club'],
  segments:[
   e('spine','address',0,'Forward bend and distance from the ball like the baseline.'),
   e('knees','address',0,'Light flex, weight over the balls of the feet.'),
   e('club_shaft','address',0,'Shaft points at the belt buckle.'),
   e('club_shaft','takeaway',1,'Club head moves inside the hands by hip height.','Club head stays outside the hands until the shaft is level.','inside, earlier',null,{t:.22}),
   e('club_face','takeaway',0,'Toe up when the shaft is level.'),
   e('hips','takeaway',0,'Hips stay quiet while the club starts back.'),
   e('shoulders','backswing',0,'Full turn, back to the target.'),
   e('trail_arm','backswing',1,'Trail elbow lifts away from the ribs.','Trail elbow stays in front of the chest.','higher, further from the body',null,{t:.6}),
   e('knees','backswing',1,'Trail knee straightens late in the backswing.','Trail knee keeps most of its flex.','straighter','low'),
   e('head','top',0,'Head stays over the ball.'),
   e('lead_arm','top',0,'Lead arm across the shoulder line.'),
   e('club_shaft','top',1,'Shaft points a little right of the target.','Shaft points at the target.','across the line',null,{t:.84}),
   e('hips','transition',2,'Hips stop turning as the arms start down.','Hips start the downswing and keep turning.','later, stalled','high',{t:.88,tm_link:'clubPath'}),
   e('shoulders','transition',1,'Shoulders start down before the hips.','Shoulders follow the hips.','earlier',null,{t:.9}),
   e('spine','downswing',2,'Chest lifts and the hips move toward the ball.','Forward bend is kept to impact.','upright, toward the ball','high',{t:.98,tm_link:'impactOffset'}),
   e('hips','downswing',2,'Hips move toward the ball as the arms come down.','Hips stay back and keep turning.','toward the ball, earlier','high',{t:.95,tm_link:'impactOffset'}),
   e('trail_arm','downswing',1,'Trail elbow behind the hip.','Trail elbow in front of the hip.','behind, stuck',null,{t:1}),
   e('club_shaft','downswing',1,'Shaft under the address line.','Shaft on the address line.','shallower, from the inside',null,{t:1.02,tm_link:'clubPath'}),
   e('head','impact',2,'Head rises and backs away from the ball.','Head stays level.','up, away from the ball','medium',{t:1.11,tm_link:'impactHeight'}),
   e('wrists','impact',1,'Hands level with the ball, little shaft lean.','Hands ahead of the ball.','less lean, earlier release','low',{t:1.11,tm_link:'dynamicLoft'}),
   e('feet_pressure','impact',1,'Trail heel still down, pressure not fully on the lead foot.','Trail heel up, pressure on the lead foot.','later','low',{t:1.11}),
   e('lead_arm','follow_through',1,'Lead elbow bends and points at the target.','Lead arm stays long past impact.','bent, earlier',null,{t:1.2}),
   e('hips','follow_through',1,'Hips face right of the target when the arms are level.','Hips face the target.','less turned',null,{t:1.22}),
   e('spine','finish',1,'Finishes leaning back, weight between the feet.','Tall finish over the lead foot.','back, away from the target'),
   e('feet_pressure','finish',0,'Balanced, trail toe down.')],
  summary:'The hips stall in transition and move toward the ball in the downswing, so the chest lifts and the club arrives from the inside off the heel.',
  priority:{segment:'hips',phase:'transition',why:'The first clear drift; the lift of the chest and the heel strikes follow from it.'},
  fix:'Start the downswing with the hips and keep them turning, tailbone back.',
  drill:{name:'Chair drill',how:'Half shots with a chair touching your hips at address; keep contact with it until after impact.',goal:'Impact offset within 8 mm of centre on 7 of 10'},
  limits:'Invented example. One clip, one view; face and path come from TrackMan, not the video.'}})();

/* ---------- page ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const club=c=>String(c||'').replace(/PitchingWedge/,'Pitching wedge').replace(/(Gap|Sand|Lob)Wedge/,'$1 wedge').replace(/(\d+)\s*(Iron|Wedge|Wood|Hybrid)/i,(m,a,b)=>a+' '+b.toLowerCase());
const lc=s=>s.charAt(0).toLowerCase()+s.slice(1);
const W={docs:[],sel:null,cell:null,db:null,uid:null,del:null,ex:false,all:false,msgs:[],unsaved:{}};
try{W.docs=JSON.parse(localStorage.getItem('cc_swdrift')||'[]').filter(d=>!problem(d))}catch(e){}
try{W.unsaved=JSON.parse(localStorage.getItem('cc_swdrift_unsaved')||'{}')||{}}catch(e){}/* added here, not yet in the golfer's storage */
const cache=()=>{try{localStorage.setItem('cc_swdrift',JSON.stringify(W.docs));localStorage.setItem('cc_swdrift_unsaved',JSON.stringify(W.unsaved))}catch(e){}};
{const st=document.createElement('style');st.id='sdCss';st.textContent=`
#sdCard{--d0:light-dark(#CFDDAE,#2F4A38);--d1:light-dark(#EFDD9A,#6A5B2C);--d2:light-dark(#E8A566,#9A5A30);--d3:light-dark(#B5412D,#F08C7A);--d3ink:light-dark(#FFF8F0,#1A120E)}
#sdCard .sdTop{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between}
#sdCard .sdTop h3{margin:0}
#sdCard .sdTop .btn,#sdCard label.btn{display:inline-flex;align-items:center}
#sdCard.is-empty .sdTop .btn{display:none}
#sdCard .sdRow{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin-top:10px}
#sdCard details.sdHow{margin-top:10px;font-size:14px;color:var(--mute)}
#sdCard details.sdHow summary{cursor:pointer;padding:6px 0;width:max-content;color:var(--ink)}
#sdCard details.sdHow p{margin:4px 0}
#sdCard .sdCols{display:grid;gap:18px;margin-top:14px}
#sdCard .sdList{display:grid;gap:6px;align-content:start}
#sdCard .sdClub{font-size:13px;color:var(--mute);margin:6px 0 0}
#sdCard .sdClub:first-child{margin-top:0}
#sdCard .sdItem{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:center;width:100%;min-height:52px;padding:8px 12px;border:1px solid var(--line);border-radius:14px;background:transparent;text-align:left;cursor:pointer}
#sdCard .sdItem:hover{border-color:var(--mute)}
#sdCard .sdItem[aria-pressed=true]{background:var(--soft);border-color:var(--acc)}
#sdCard .sdItem .muted{grid-column:1}
#sdCard .sdStrip{grid-column:2;grid-row:1/span 2;display:flex;gap:2px}
#sdCard .sdStrip i{width:9px;height:22px;border-radius:3px;background:var(--line)}
#sdCard i.g0,#sdCard .sdC.g0,#sdCard .sdKey .g0{background:var(--d0)}
#sdCard i.g1,#sdCard .sdC.g1,#sdCard .sdKey .g1{background:var(--d1)}
#sdCard i.g2,#sdCard .sdC.g2,#sdCard .sdKey .g2{background:var(--d2)}
#sdCard i.g3,#sdCard .sdC.g3,#sdCard .sdKey .g3{background:var(--d3);color:var(--d3ink)}
#sdCard .sdHead{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}
#sdCard .sdHead b{font-size:17px}
#sdCard .sdSum{margin:6px 0 0;max-width:78ch}
#sdCard .sdFirst{margin:12px 0 0}
#sdCard .sdFirst .lnk,#sdCard .sdThen .lnk{background:none;border:0;padding:0;font:inherit;font-weight:600;color:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer;min-height:24px}
#sdCard .sdThen{margin:4px 0 0;font-size:14px;color:var(--mute)}
#sdCard .sdThen .lnk{font-weight:500}
#sdCard .sdGrid{width:100%;border-collapse:separate;border-spacing:3px;table-layout:fixed;margin:12px 0 0 -3px}
#sdCard .sdGrid th{font-size:13px;font-weight:500;color:var(--mute);text-align:left;padding:0 6px 0 0;line-height:1.2}
#sdCard .sdGrid thead th{text-align:center;padding:0 0 4px;vertical-align:bottom}
#sdCard .sdGrid th:first-child{width:128px}
#sdCard .sdGrid tbody th{color:var(--ink)}
#sdCard .sdGrid td{padding:0;height:40px}
#sdCard .sdGrid tfoot td{height:auto;text-align:center;font-size:12px;color:var(--mute)}
#sdCard .sdC{position:relative;display:grid;place-items:center;width:100%;height:40px;border:0;border-radius:8px;background:transparent;box-shadow:inset 0 0 0 1px var(--line);color:var(--ink);font-size:14px;font-weight:600;cursor:pointer}
#sdCard .sdC.g0,#sdCard .sdC.g1,#sdCard .sdC.g2,#sdCard .sdC.g3{box-shadow:none}
#sdCard .sdC.g0{font-weight:400}
#sdCard .sdC.first::before{content:"";position:absolute;left:0;top:0;border:7px solid transparent;border-left-color:var(--ink);border-top-color:var(--ink);border-top-left-radius:8px}
#sdCard .sdC.g3.first::before{border-left-color:var(--d3ink);border-top-color:var(--d3ink)}
#sdCard .sdC.pri{box-shadow:inset 0 0 0 2px var(--panel),0 0 0 2px var(--ink)}
#sdCard .sdC[aria-pressed=true]{outline:3px solid var(--acc);outline-offset:2px}
#sdCard .sdNone{display:block;height:40px;border-radius:8px;background:repeating-linear-gradient(135deg,transparent 0 5px,var(--line) 5px 6px);opacity:.5}
#sdCard .sdKey{display:flex;flex-wrap:wrap;gap:6px 14px;margin:10px 0 0;padding:0;list-style:none;font-size:13px;color:var(--mute)}
#sdCard .sdKey li{display:inline-flex;gap:6px;align-items:center}
#sdCard .sdKey i{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:5px;font-style:normal;font-size:12px;font-weight:600;color:var(--ink);position:relative}
#sdCard .sdKey i.k{box-shadow:inset 0 0 0 1px var(--line)}
#sdCard .sdKey i.first::before{content:"";position:absolute;left:0;top:0;border:5px solid transparent;border-left-color:var(--ink);border-top-color:var(--ink);border-top-left-radius:5px}
#sdCard .sdKey i.pri{box-shadow:inset 0 0 0 2px var(--panel),0 0 0 2px var(--ink);width:16px;height:16px;margin:0 2px}
#sdCard .sdSel{margin:14px 0 0;padding:12px 14px;border:1px solid var(--line);border-radius:14px}
#sdCard .sdSel h4{margin:0;font-size:16px;font-weight:600;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}
#sdCard .sdSel dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 12px;margin:10px 0 0}
#sdCard .sdSel dl+dl{padding-top:10px;border-top:1px solid var(--line)}
#sdCard .sdSel dt{color:var(--mute);font-size:14px}
#sdCard .sdSel dd{margin:0}
#sdCard .sdG{display:inline-block;font-size:12px;font-weight:600;padding:2px 9px;border-radius:99px;box-shadow:inset 0 0 0 1px var(--line)}
#sdCard .sdG.g0,#sdCard .sdG.g1,#sdCard .sdG.g2,#sdCard .sdG.g3{box-shadow:none}
#sdCard .sdG.g0{background:var(--d0)}#sdCard .sdG.g1{background:var(--d1)}#sdCard .sdG.g2{background:var(--d2)}#sdCard .sdG.g3{background:var(--d3);color:var(--d3ink)}
#sdCard .sdFix{margin:14px 0 0;padding:12px 14px;border-radius:14px;background:var(--soft)}
#sdCard .sdFix div+div{margin-top:6px}
#sdCard .sdLim{font-size:13px;color:var(--mute);margin:10px 0 0;max-width:78ch}
#sdCard .msg{margin:10px 0 0}
#sdCard [hidden]{display:none}
@media(min-width:1101px){#sdCard .sdCols{grid-template-columns:260px minmax(0,1fr);gap:24px}#sdCard .sdSide{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}#sdCard .sdSide>*{margin-top:14px}}
@media(max-width:600px){
 #sdCard .sdGrid{border-spacing:2px;margin-left:-2px}
 #sdCard .sdGrid th:first-child{width:74px}
 #sdCard .sdGrid tbody th{font-size:12.5px;padding-right:2px}
 #sdCard .sdGrid thead th span{display:inline-block;writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;font-size:12px}
 #sdCard .sdGrid tfoot{display:none}
 #sdCard .sdC,#sdCard .sdNone,#sdCard .sdGrid td{height:38px}
 #sdCard .sdC{border-radius:6px}
 #sdCard .sdSel dl{grid-template-columns:minmax(0,1fr);gap:0}#sdCard .sdSel dd{margin-bottom:8px}}`;document.head.appendChild(st)}

function ensure(){let c=$('#sdCard');if(c)return c;const after=$('#swCard')||$('#gBody');if(!after)return null;/* beside #gBody, which is hidden until 18Birdies rounds exist */
  c=document.createElement('div');c.className='card';c.id='sdCard';c.style.marginTop='16px';
  c.innerHTML=`<div class="sdTop"><h3>Swing drift</h3><label class="btn" for="sdIn">Add analysis</label></div>
    <input id="sdIn" type="file" accept=".json,application/json" multiple style="position:absolute;width:1px;height:1px;opacity:0">
    <div id="sdBody"></div>`;after.after(c);return c}
const HOW=`<details class="sdHow"><summary>Where the analysis files are</summary>
  <p>After a swing video is analyzed in a chat connected to the Course Caddie MCP server, the result is saved as a .json file in the folder <b>.course-caddie/analyses</b> in your home folder, on the computer where the server runs.</p>
  <p>Pick those files here (several at once is fine). The folder is hidden: in the file window on a Mac press Cmd+Shift+G and type <b>~/.course-caddie/analyses</b>; on Windows type <b>%USERPROFILE%\\.course-caddie\\analyses</b> in the address bar.</p>
  <p>In Claude with the Claude Artifacts connector on, you can instead ask it to copy your saved swing analyses into your Course Caddie.</p></details>`;

/* your own TrackMan median for the linked number, from the sessions already in the app */
function tmOwn(clubName,key){try{const S=window.__cc&&window.__cc.S;if(!S)return null;const L=(S.imported||[]).filter(s=>Array.isArray(s.rows)&&!(S.off&&S.off[s.id]));/* not the sessions switched off in Data */if(!L.length)return null;
  const ok=window.__ccTagCheck?window.__ccTagCheck(L):null,k=slug(clubName).replace(/-/g,''),v=[];
  for(const s of L){const c=s.columns||[],ci=c.indexOf('club'),ki=c.indexOf(key),ca=c.indexOf('carry');if(ci<0||ki<0)continue;
    s.rows.forEach((r,i)=>{if(slug(r[ci]).replace(/-/g,'')!==k||typeof r[ki]!=='number'||!isFinite(r[ki]))return;
      if(ca>=0&&!(r[ca]>0))return;if(ok&&s.shots&&s.shots[i]&&!ok(s.shots[i]))return;v.push(r[ki])})}
  if(v.length<5)return null;v.sort((a,b)=>a-b);const m=v.length>>1,med=v.length%2?v[m]:(v[m-1]+v[m])/2;
  return{med:Math.round(med*10)/10,n:v.length}}catch(e){return null}}

const list=()=>(W.docs.length?W.docs:W.ex?[EX]:[]).slice().sort((a,z)=>(GROUPS.indexOf(a.club_group)-GROUPS.indexOf(z.club_group))||String(a.club).localeCompare(String(z.club))||String(z.date).localeCompare(String(a.date))||String(z.id).localeCompare(String(a.id)));
const cur=L=>L.find(d=>idOf(d)===W.sel)||L.slice().sort((a,z)=>String(z.date).localeCompare(String(a.date)))[0];
const gCls=g=>g==null?'':' g'+g;
const pill=g=>`<span class="sdG${gCls(g)}">${g==null?'Not graded':g?DRIFT[g]+' drift':'Matches'}</span>`;
const where=e=>`${SG[e.segment]} ${PHIN[e.phase]}`;
const jump=(e,t)=>`<button type="button" class="lnk" data-sdcell="${e.segment}|${e.phase}">${esc(t)}</button>`;

function selHtml(d,key){const C=cells(d),c=C[key];if(!c)return'';const[s,p]=key.split('|');
  return`<div class="sdSel" id="sdSel" aria-live="polite"><h4>${SG[s]} ${PHIN[p]} ${pill(c.g)}</h4>${c.list.map(e=>{const tm=e.tm_link&&TM[e.tm_link],own=tm&&!d.example?tmOwn(d.club,e.tm_link):null,g=grade(e);
    const row=(k,v)=>v?`<dt>${k}</dt><dd>${v}</dd>`:'';
    return`<dl>${row('You',esc(e.observed))}${row('Baseline',esc(e.baseline)||(g===0?'The same, within what the video can show.':''))}
      ${row('Direction',esc(e.direction))}${c.list.length>1?row('Drift',pill(g)):''}
      ${row('When',typeof e.t==='number'?`<span class="num">${e.t.toFixed(2)} s</span> after the club starts back`:'')}
      ${row('Measured',typeof e.value==='number'&&e.unit?`<span class="num">${e.value}</span> ${esc(e.unit)}`:'')}
      ${row('Confidence',esc(CONF[e.confidence]||e.confidence))}
      ${row('TrackMan number',tm?esc(tm[0])+(own?`<br><span class="muted num">Your ${esc(lc(club(d.club)))}: ${own.med>0?'+':''}${own.med}${tm[1]} median over ${own.n} shots</span>`:''):'')}</dl>`}).join('')}</div>`}

function detail(d){const sum=summary(d),C=cells(d),order=clearOrder(d),first=order[0],pr=isObj(d.priority)&&SEGMENTS.includes(d.priority.segment)&&PHASES.includes(d.priority.phase)?d.priority:null;
  const fk=first?first.segment+'|'+first.phase:null,pk=pr?pr.segment+'|'+pr.phase:null;
  if(!W.cell||!C[W.cell])W.cell=(pk&&C[pk]?pk:null)||fk||Object.keys(C).find(k=>C[k].g!=null)||Object.keys(C)[0];
  const rows=SEGMENTS.filter(s=>PHASES.some(p=>C[s+'|'+p])),off=SEGMENTS.filter(s=>!rows.includes(s));
  const cap=d.capture||{},t=d.tempo,meta=[VIEWS[d.view],d.date,cap.fps?`${cap.fps} fps${cap.slow_motion?' slow motion':''}`:'',d.model&&!d.example?'read by '+d.model:''].filter(Boolean);
  const tAt=p=>{const v=entries(d).filter(e=>e.phase===p&&typeof e.t==='number').map(e=>e.t);return v.length?Math.min(...v).toFixed(2)+' s':''};
  const then=order.slice(1).filter((e,i,a)=>a.findIndex(x=>x.segment===e.segment&&x.phase===e.phase)===i&&e.segment+'|'+e.phase!==fk);
  const warn=[];
  if(d.example)warn.push('An invented example to show how this reads. It is not your swing. <button type="button" class="lnk" id="sdExOff" style="background:none;border:0;padding:0;font:inherit;color:inherit;text-decoration:underline;cursor:pointer">Hide the example</button>');
  if(d.saw_video===false)warn.push('This was read from still frames, not video, so treat the grades as a rough guide.');
  if(cap.camera_ok===false)warn.push('The camera was not set up well for this clip'+(Array.isArray(cap.issues)&&cap.issues.length?': '+esc(cap.issues.join('; ')):'')+'. Segments the angle could not show are not graded.');
  if(sum.max==null)warn.push('No baseline was used for this club and view, so the movement is described but not graded.');
  const grid=`<table class="sdGrid" id="sdGrid"><caption class="muted" style="text-align:left;caption-side:top;margin:0 0 6px 3px">Drift from the baseline through the swing. Tap a square to see what you do and what the baseline does.</caption>
    <thead><tr><th scope="col" aria-label="Body segment"></th>${PHASES.map(p=>`<th scope="col"><span>${PH[p]}</span></th>`).join('')}</tr></thead>
    <tbody>${rows.map((s,r)=>`<tr><th scope="row">${SG[s]}</th>${PHASES.map((p,i)=>{const k=s+'|'+p,c=C[k];if(!c)return'<td></td>';
      const lab=`${SG[s]}, ${lc(PH[p])}: ${c.g==null?'described, not graded':c.g?lc(DRIFT[c.g])+' drift':'matches the baseline'}${k===fk?', first clear drift':''}${k===pk?', fix first':''}`;
      return`<td><button type="button" class="sdC${gCls(c.g)}${k===fk?' first':''}${k===pk?' pri':''}" data-sdcell="${k}" data-r="${r}" data-c="${i}" aria-pressed="${k===W.cell}" aria-label="${lab}" title="${lab}">${c.g==null?'·':c.g}</button></td>`}).join('')}</tr>`).join('')}</tbody>
    ${PHASES.some(tAt)?`<tfoot><tr><th scope="row">Time</th>${PHASES.map(p=>`<td class="num">${tAt(p)}</td>`).join('')}</tr></tfoot>`:''}</table>
    <ul class="sdKey" aria-label="Key"><li><i class="g0">0</i>Matches</li><li><i class="g1">1</i>Slight</li><li><i class="g2">2</i>Clear</li><li><i class="g3">3</i>Large</li><li><i class="k">·</i>Described, not graded</li>${fk?'<li><i class="k first"></i>First clear drift</li>':''}${pk?'<li><i class="pri"></i>Fix first</li>':''}</ul>
    ${off.length?`<p class="sdLim">Not covered in this clip: ${off.map(s=>lc(SG[s])).join(', ')}.</p>`:''}`;
  const fix=pr||d.fix||d.drill?`<div class="sdFix">${pr?`<div><b>Fix first:</b> ${jump(pr,lc(where(pr)))}.${pr.why?' '+esc(pr.why):''}</div>`:''}
    ${d.fix?`<div><b>Fix:</b> ${esc(d.fix)}</div>`:''}
    ${isObj(d.drill)?`<div><b>${esc(d.drill.name||'Drill')}.</b> ${esc(d.drill.how||'')}${d.drill.goal?` <span class="muted">Goal: ${esc(d.drill.goal)}</span>`:''}</div>`:''}</div>`:'';
  return`<div class="sdDet"><div class="sdHead"><b>${esc(club(d.club))}</b>${meta.map(m=>`<span class="muted num">${esc(m)}</span>`).join('')}</div>
    ${warn.map(w=>`<div class="msg">${w}</div>`).join('')}
    ${d.summary?`<p class="sdSum">${esc(d.summary)}</p>`:''}
    ${t&&t.backswing_s>0&&t.downswing_s>0||Array.isArray(d.sequence)?`<p class="muted num" style="margin:6px 0 0">${[t&&t.backswing_s>0&&t.downswing_s>0?`Tempo ${t.backswing_s} s back, ${t.downswing_s} s down (${(t.backswing_s/t.downswing_s).toFixed(1)} to 1)`:'',Array.isArray(d.sequence)?'Downswing starts with '+esc(d.sequence.join(', then ')):''].filter(Boolean).join(' · ')}</p>`:''}
    ${first?`<p class="sdFirst">First clear drift: ${jump(first,where(first))}${typeof first.t==='number'?` <span class="num">at ${first.t.toFixed(2)} s</span>`:''}, ${lc(DRIFT[first.drift])}${first.direction?` (${esc(first.direction)})`:''}.</p>
      ${then.length?`<p class="sdThen">Then: ${then.map(e=>jump(e,lc(where(e)))+` (${lc(DRIFT[e.drift])})`).join(', ')}.</p>`:''}`
      :sum.max!=null?'<p class="sdFirst">No clear drift: this swing stays close to the baseline all the way through.</p>':''}
    ${grid}<div class="sdSide">${selHtml(d,W.cell)}${fix}</div>
    ${d.limits?`<p class="sdLim">${esc(d.limits)}</p>`:''}
    ${d.example?'':`<div class="sdRow"><button class="btn" type="button" data-sddel="${esc(idOf(d))}">${W.del===idOf(d)?'Tap again to delete':'Delete analysis'}</button></div>`}</div>`}

function render(keepFocus){const c=ensure();if(!c)return;const b=$('#sdBody'),L=list();
  c.classList.toggle('is-empty',!L.length);
  const msgs=W.msgs.length?`<div class="msg" role="status">${W.msgs.map(esc).join('<br>')}</div>`:'';
  if(!L.length){b.innerHTML=`<p class="empty-note" style="margin-top:8px">See where your swing leaves a professional's, body part by body part, from address to finish: which segment goes first, how far, and the one fix to work on. Analyze a swing video in a chat connected to the Course Caddie MCP server, then add the saved analysis here.</p>
    <div class="sdRow"><label class="btn pri" for="sdIn">Add analysis files</label><button type="button" class="btn" id="sdExOn">See an example</button></div>${msgs}${HOW}`;return}
  const d=cur(L);W.sel=idOf(d);
  const show=W.all||L.length<=6?L:L.filter((x,i)=>i<5||x===d);let last=null;
  const items=show.map(x=>{const s=summary(x),h=x.club!==last?`<div class="sdClub">${esc(club(x.club))}</div>`:'';last=x.club;
    return`${h}<button type="button" class="sdItem" data-sdsel="${esc(idOf(x))}" aria-pressed="${x===d}"><b class="num">${esc(x.date)}</b>
      <span class="sdStrip" aria-hidden="true">${PHASES.map(p=>`<i class="${p in s.by_phase?'g'+s.by_phase[p]:''}"></i>`).join('')}</span>
      <span class="muted">${esc(VIEWS[x.view])} · ${s.max==null?'not graded':s.max?'worst: '+lc(DRIFT[s.max]):'matches'}${x.example?' · example':''}</span></button>`}).join('');
  b.innerHTML=`${msgs}<div class="sdCols"><div class="sdList" role="group" aria-label="Swing analyses by club and date">${items}
    ${L.length>6?`<button class="btn" type="button" id="sdAll">${W.all?'Show fewer':`Show all ${L.length}`}</button>`:''}</div>${detail(d)}</div>${W.docs.length?HOW:''}`;
  if(keepFocus)b.querySelector(`.sdC[data-sdcell="${W.cell}"]`)?.focus({preventScroll:true})}

/* ---------- getting analyses in ---------- */
const put=async doc=>{if(!W.db)return false;try{await W.db.collection(`data/users/${W.uid}/lists/swingdrift`).doc(doc.id).set(doc);return true}catch(err){console.warn('swing drift save',err);return false}};
async function addDocs(docs){let add=0,upd=0,same=0,local=0;const names=[];
  for(const d of docs){const id=idOf(d),doc=JSON.parse(JSON.stringify(d));doc.id=id;delete doc.example;const i=W.docs.findIndex(x=>idOf(x)===id);
    if(i>=0&&JSON.stringify(W.docs[i])===JSON.stringify(doc)){same++;continue}
    if(i>=0){W.docs[i]=doc;upd++}else{W.docs.push(doc);add++}
    names.push(`${lc(club(doc.club))} ${doc.date}`);W.sel=id;W.cell=null;
    if(await put(doc))delete W.unsaved[id];else{local++;W.unsaved[id]=1}}
  cache();return{add,upd,same,local,names}}
/* each file -> one line "name: what happened", the form js/data-import.js lists */
async function importFiles(files){const out=[];
  for(const f of files){let j;
    try{if(f.size>2e6)throw 0;j=JSON.parse((await f.text()).replace(/^\uFEFF/,''))}catch(e){out.push(`${f.name}: not a swing analysis file`);continue}
    const{docs,skipped}=pick(j);
    if(!docs.length&&!skipped.length){out.push(`${f.name}: not a swing analysis file`);continue}
    const r=await addDocs(docs),n=r.add+r.upd,parts=[];
    if(n)parts.push(`${n} swing analys${n>1?'es':'is'} ${r.add?'added':'updated'} (${r.names.slice(0,3).join(', ')}${r.names.length>3?', …':''})`);
    if(r.local)parts.push('kept in this browser only, not in your Claude storage');
    if(r.same)parts.push(`${r.same} already here`);
    const by={};for(const[w,why]of skipped)(by[why]=by[why]||[]).push(w);
    for(const why in by)parts.push(`left out ${by[why].length>3?by[why].length+' entries':by[why].join(', ')}: ${why}`);
    out.push(`${f.name}: ${parts.join('; ')}`)}
  render();return out}
api.importFiles=importFiles;api.has=j=>{const r=pick(j);return r.docs.length+r.skipped.length>0};

document.addEventListener('change',async e=>{if(e.target.id!=='sdIn')return;const fs=[...e.target.files];e.target.value='';if(!fs.length)return;
  W.msgs=await importFiles(fs);render();$('#sdCard')?.scrollIntoView({block:'nearest'})});
document.addEventListener('click',async e=>{const t=e.target.closest?.('[data-sdcell],[data-sdsel],[data-sddel],#sdAll,#sdExOn,#sdExOff');if(!t||!t.closest('#sdCard'))return;
  if(t.id==='sdAll'){W.all=!W.all;render();return}
  if(t.id==='sdExOn'||t.id==='sdExOff'){W.ex=t.id==='sdExOn';W.sel=W.cell=null;W.msgs=[];render();return}
  if(t.dataset.sdsel){W.sel=t.dataset.sdsel;W.cell=null;W.msgs=[];render();return}
  if(t.dataset.sdcell){W.cell=t.dataset.sdcell;const grid=!!t.closest('#sdGrid');render(grid);if(!grid)$('#sdSel')?.scrollIntoView({block:'nearest',behavior:'smooth'});return}
  const id=t.dataset.sddel;if(W.del!==id){W.del=id;render();setTimeout(()=>{if(W.del===id){W.del=null;render()}},4000);return}
  W.del=null;W.docs=W.docs.filter(d=>idOf(d)!==id);delete W.unsaved[id];W.sel=W.cell=null;W.msgs=[];cache();render();
  if(W.db)try{await W.db.collection(`data/users/${W.uid}/lists/swingdrift`).doc(id).delete()}catch(err){console.warn('swing drift delete',err)}});
/* arrow keys move between squares of the timeline */
document.addEventListener('keydown',e=>{const t=e.target;if(!t.classList?.contains('sdC'))return;const mv={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(!mv)return;
  let r=+t.dataset.r,c=+t.dataset.c;for(let i=0;i<12;i++){r+=mv[0];c+=mv[1];const n=document.querySelector(`#sdGrid .sdC[data-r="${r}"][data-c="${c}"]`);if(n){n.focus();e.preventDefault();return}}});
render();
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  W.db=db;W.uid=uid;const ss=await db.collection(`data/users/${uid}/lists/swingdrift`).get();
  const late=W.docs.filter(d=>W.unsaved[idOf(d)]);/* added before the storage answered */
  W.docs=ss.docs.map(d=>({...(d.data()||{}),id:d.id})).filter(d=>!problem(d));
  for(const d of late){W.docs=W.docs.filter(x=>idOf(x)!==d.id).concat(d);if(await put(d))delete W.unsaved[d.id]}
  if(!Object.keys(W.unsaved).length)W.msgs=W.msgs.map(m=>m.replace('; kept in this browser only, not in your Claude storage',''));
  cache();render()}catch(e){console.warn('swing drift db unavailable',e)}})();
})();
