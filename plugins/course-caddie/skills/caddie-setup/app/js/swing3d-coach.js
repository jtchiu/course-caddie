/* The coaching steps shown on the 3D swing: what a swing note asks for, put on the golfer's own figure at the moment it matters.
   plan(swing, note, notes) = [{kind:'fix'|'keep', move, say, now, better, why, main, t, from, to, cam, mark, after, drill:{name,how,goal,club}}], in
   the order of the swing. move = a change of js/swing3d-core.js the green figure can show, or null when the video cannot show it (the
   clubface). t = where your swing and the changed one are furthest apart; from..to = the part to play around it; mark = the joint to
   point at. Every word comes from the note; with an empty note the biggest things in the video itself are used. Load after -core. */
(()=>{
const G=typeof window!=='undefined'?window:globalThis,C=G.__cc3Swing;if(!C)return;
/* where to look, and from which side it shows best */
const LOOK={head:['head','fo'],tall:['head','fo'],arms:['grip','fo'],hips:['pc','dtl'],sway:['pc','fo'],turn:['shL','dtl'],posture:['sc','dtl'],lead:['elL','fo'],shift:['pc','fo']},GOING_BACK=/^(arms|sway|turn|lead)$/;
const FACE=/\b(club ?)?face\b|start.?line|\bpath\b/i,short=x=>[x.say,x.cue,x.for,x.name].filter(Boolean).join(' ').replace(/-/g,' ');
/* what a thought, a finding or a drill is about: a change, the clubface, or its own words */
const topic=x=>x.move&&C.MOVES[x.move]?x.move:FACE.test(short(x))?'face':C.moveOf({say:short(x),text:x.text,why:x.why,better:x.better})||short(x).toLowerCase();
const drillsOf=n=>(n.drills&&n.drills.length?n.drills:n.drill?[n.drill]:[]).filter(d=>d&&d.how);
/* a drill for it from this note, else from the newest other swing that has one */
function drill(id,note,notes){for(const n of[note,...(notes||[]).filter(x=>x&&x.id!==note.id).sort((a,b)=>String(b.date).localeCompare(String(a.date)))]){const d=drillsOf(n).find(d=>topic({say:d.for||d.name,name:d.name})===id);if(d)return{name:String(d.name||'Drill'),how:String(d.how),goal:n.id===note.id||n.club===note.club?String(d.goal||''):'',club:n.id===note.id||n.club===note.club?null:n.club}}return null}
const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
/* the moment the two figures are furthest apart, up to `end` */
function moment(S,A,k,t,end){const P=S.times;if(end==null)end=P.impact;let m=.012,at=null;S.frames.forEach((f,i)=>{if(f.t<P.address||f.t>end+.001)return;const d=far(f[k],A.frames[i][k]);if(d>m){m=d;at=f.t}});return at??Math.max(P.address,Math.min(P.finish,typeof t==='number'?t:P.top))}
const POS={address:'address',takeaway:'address',top:'top',impact:'impact',finish:'finish'};
function plan(S,note,notes){const P=S.times,L=[],by=new Map(),put=x=>{const id=topic(x);let o=by.get(id);if(!o){o={kind:'fix',id,move:C.MOVES[id]&&C.ok(S,id)?id:null};by.set(id,o);L.push(o)}return o};
  for(const f of note.findings||[]){if(!f||!(f.cue||f.better))continue;const o=put(f);o.say=o.say||f.cue||f.better;o.now=o.now||f.text||'';o.better=o.better||(f.cue?f.better:'')||'';o.main=o.main||f.conf==='likely';o.pos=o.pos||f.pos;if(o.note==null&&typeof f.t==='number')o.note=f.t}
  for(const h of note.thoughts||[]){if(!h||!h.say)continue;const o=put(h);o.say=h.say;o.why=h.why||'';o.pos=o.pos||h.pos}
  if(!L.some(x=>x.move))for(const r of(S.putt?[]:C.rank(S)).slice(0,L.length?1:2)){const M=C.MOVES[r.id];if(!by.has(r.id))L.push({kind:'fix',id:r.id,move:r.id,say:M.t,why:M.why,video:true})}
  for(const o of L){const[k,cam]=LOOK[o.move]||[null,'fo'];o.mark=o.move?k:null;o.after=o.move?C.change(S,o.move):null;o.t=o.move?moment(S,o.after,k,o.note,GOING_BACK.test(o.move)?P.top:P.impact):o.id==='face'?P.impact:o.note??P[POS[o.pos]]??P.impact;o.t=Math.max(P.address,Math.min(P.finish,o.t));o.cam=S.cams&&!S.cams[cam]?S.view:cam;o.drill=drill(o.id,note,notes)}
  L.sort((a,b)=>a.t-b.t);
  const good=(note.strengths||[]).filter(x=>x&&x.text);if(L.length)L.push({kind:'keep',move:null,say:'Keep doing this',good:good.map(x=>String(x.text)),next:String(note.next||''),t:P.impact,cam:S.view});
  for(const o of L){o.from=o.kind==='keep'?P.address:Math.max(P.address,o.t-1.2);o.to=o.kind==='keep'?P.finish:Math.min(P.finish,o.t+.7)}
  return L}
G.__cc3Coach={plan,topic,moment,LOOK};
})();
