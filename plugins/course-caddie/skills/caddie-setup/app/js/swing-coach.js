/* Swing coach: Claude's critique of a swing video or pictures, inside the app (sample capability, images on).
   Claude reads still frames, not motion, so this file does the looking-up around it:
   1. locate: one overview of the whole clip goes to Claude, which says where the golfer is and when each position happens;
   2. critique: close-up frames of those positions plus the golfer's own TrackMan numbers for that club go back,
      and Claude answers with what is good, what to improve, and drills.
   The TrackMan numbers are worked out here (same rules as the caddie-swing skill's swing_tm.py), never by the model.
   js/swing-notes.js calls window.__ccCoach.critique() and saves the answer as a swing note. */
(()=>{
const POS=['address','takeaway','top','downswing','impact','finish'];

/* ---------- TrackMan delivery for one club (port of caddie-swing/scripts/swing_tm.py analyse) ---------- */
const nums=a=>a.filter(v=>typeof v==='number'&&isFinite(v));
const med=a=>{const b=nums(a).sort((x,y)=>x-y),m=b.length>>1;return b.length?(b.length%2?b[m]:(b[m-1]+b[m])/2):null};
const sd=a=>{const b=nums(a);if(b.length<2)return null;const m=b.reduce((q,x)=>q+x,0)/b.length;return Math.sqrt(b.reduce((q,x)=>q+(x-m)**2,0)/b.length)};
const r1=v=>v==null?null:Math.round(v*10)/10;
function good(R){const c=med(R.map(r=>r.carry));if(R.length<4)return R;
  const mad=med(R.map(r=>Math.abs(r.carry-c)))||1,S=nums(R.map(r=>r.carrySide)),s=S.length?med(S):0,sm=(S.length?med(S.map(x=>Math.abs(x-s))):1)||1;
  return R.filter(r=>r.carry>=.6*c&&Math.abs(r.carry-c)<=3.5*mad&&(r.carrySide==null||Math.abs(r.carrySide-s)<=4*sm))}
function corr(R,a,b){const P=R.filter(r=>r[a]!=null&&r[b]!=null);if(P.length<6)return null;
  const mx=P.reduce((q,r)=>q+r[a],0)/P.length,my=P.reduce((q,r)=>q+r[b],0)/P.length;let x=0,y=0,z=0;
  for(const r of P){x+=(r[a]-mx)**2;y+=(r[b]-my)**2;z+=(r[a]-mx)*(r[b]-my)}return x&&y?Math.round(100*z/Math.sqrt(x*y))/100:null}
/* sessions: [{columns, rows, date, surface}]; keep(session,i) says whether row i was hit with the club it is tagged with */
function delivery(sessions,club,{days=60,today=new Date(),keep}={}){
  const all=[];for(const s of sessions){const C=s.columns||[];(s.rows||[]).forEach((r,i)=>{const o={};C.forEach((k,j)=>o[k]=r[j]);
    if(o.club!==club||!(o.carry>0)||(keep&&!keep(s,i)))return;o._d=String(s.date||o.date||'');o._s=s.surface;all.push(o)})}
  if(!all.length)return null;
  const cut=new Date(today-days*864e5).toISOString().slice(0,10),rec=all.filter(r=>r._d>=cut);
  let R=good(rec),span=`last ${days} days`;
  if(R.filter(r=>r.faceAngle!=null).length<10){R=good(all);span='all sessions'}
  const M={};for(const k of['clubSpeed','smash','faceAngle','clubPath','faceToPath','attackAngle','dynamicLoft','spinLoft','launchDir','spinAxis','lowPoint','impactOffset','impactHeight','carry','carrySide']){
    const v=nums(R.map(r=>r[k]));if(v.length>=3)M[k]={med:r1(med(v)),sd:r1(sd(v)),n:v.length}}
  const side=t=>{const w=R.filter(r=>r.carrySide!=null&&t(r.carrySide));if(w.length<2)return null;const o={pct:Math.round(100*w.length/R.length),n:w.length};
    for(const k of['faceAngle','clubPath','faceToPath','impactOffset','attackAngle']){const v=nums(w.map(r=>r[k]));if(v.length>=2)o[k]=r1(med(v))}return o};
  return{club,shots:R.length,span,surface:[...new Set(R.map(r=>r._s).filter(Boolean))],metrics:M,right:side(x=>x>10),left:side(x=>x<-10),
    faceWithin2:(v=>v.length>=5?Math.round(100*v.filter(x=>Math.abs(x)<=2).length/v.length):null)(nums(R.map(r=>r.faceAngle))),
    sideFollows:{face:corr(R,'faceAngle','carrySide'),path:corr(R,'clubPath','carrySide'),faceToPath:corr(R,'faceToPath','carrySide'),strike:corr(R,'impactOffset','carrySide')}}}
/* the small `tm` object the swing note card shows */
function noteTm(d){if(!d)return null;const g=k=>d.metrics[k]?d.metrics[k].med:null,sg=v=>(v>0?'+':'')+v,t={shots:d.shots};
  for(const[k,m]of[['face','faceAngle'],['path','clubPath'],['f2p','faceToPath'],['attack','attackAngle']])if(g(m)!=null)t[k]=g(m);
  const m=['right','left'].filter(k=>d[k]).map(k=>`${d[k].pct}% >10 yds ${k}${d[k].faceAngle!=null?` (face ${sg(d[k].faceAngle)})`:''}`).join(', ');
  if(m)t.miss=(d.span==='all sessions'?'All sessions: ':d.span[0].toUpperCase()+d.span.slice(1)+': ')+m;return t}
function forClub(club){const S=window.__cc?.S;if(!S)return null;const L=[...(S.builtin||[]),...(S.imported||[])].filter(s=>!(S.off||{})[s.id]&&s.rows&&s.columns);
  let ok=null;try{ok=window.__ccTagCheck?.(L)}catch(e){}
  return delivery(L,club,{keep:ok?(s,i)=>!s.shots?.[i]||ok(s.shots[i]):null})}

/* ---------- frames ---------- */
const wait=(el,ok,ms,what)=>new Promise((res,rej)=>{const done=f=>v=>{clearTimeout(t);el.removeEventListener(ok,a);el.removeEventListener('error',b);f(v)},a=done(res),b=done(()=>rej(new Error(what))),t=setTimeout(b,ms);el.addEventListener(ok,a);el.addEventListener('error',b)});
async function openVideo(src){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';
  v.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none';document.body.appendChild(v);
  try{const p=wait(v,'loadeddata',30000,'video');v.src=src;v.load();
    const started=v.play().catch(()=>{});/* phones don't load frames of a video nobody has started */
    await p;await Promise.race([started,new Promise(r=>setTimeout(r,1500))]);v.pause();
    if(!isFinite(v.duration)){const q=wait(v,'durationchange',8000,'video').catch(()=>{});v.currentTime=1e7;await q}
    if(!(v.duration>0)||!isFinite(v.duration)||!v.videoWidth)throw new Error('video');return v}
  catch(e){v.remove();throw e}}
/* try each address in turn (the picked file, then the stored copy) until one opens */
async function open(srcs){for(const s of srcs)try{return await openVideo(s)}catch(e){}throw{code:'video'}}
async function seek(v,t){t=Math.max(0,Math.min(v.duration-.02,t));if(Math.abs(v.currentTime-t)>.001){const p=wait(v,'seeked',6000,'seek');v.currentTime=t;await p}return t}
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);return c};
const jpeg=c=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej({code:'video'}),'image/jpeg',.88));
/* a grid of frames, each with its time in seconds in the corner; box = [x0,y0,x1,y1] as fractions of the frame */
async function sheet(v,times,box,cols,cw){const[x0,y0,x1,y1]=box,sw=(x1-x0)*v.videoWidth,sh=(y1-y0)*v.videoHeight,ch=Math.round(cw*sh/sw),c=canvas(cw*cols,ch*Math.ceil(times.length/cols)),g=c.getContext('2d');
  g.font='600 20px system-ui,sans-serif';g.textBaseline='top';
  for(let i=0;i<times.length;i++){const t=await seek(v,times[i]),x=(i%cols)*cw,y=Math.floor(i/cols)*ch;
    g.drawImage(v,x0*v.videoWidth,y0*v.videoHeight,sw,sh,x,y,cw,ch);const s=t.toFixed(2)+'s';g.fillStyle='#000';g.fillRect(x,y,g.measureText(s).width+12,26);g.fillStyle='#FFE14A';g.fillText(s,x+6,y+3)}
  return jpeg(c)}
const span=(a,b,n)=>Array.from({length:n},(_,i)=>+(a+(b-a)*(n<2?0:i/(n-1))).toFixed(3));

/* ---------- step 1: where and when ---------- */
const LOCATE=(dur)=>`These pictures are frames from one phone video of a golf swing, ${dur.toFixed(1)} seconds long, in order, each with its time in seconds in the top left corner. The video may be a recording of a simulator replay screen that shows two camera angles side by side, and it may be in slow motion.

Find the golfer and the swing. Reply with only this JSON:
{"swing":true,"views":[{"view":"fo","box":[0.05,0.1,0.4,0.9]}],"times":{"address":1.2,"takeaway":2.0,"top":2.9,"downswing":3.2,"impact":3.4,"finish":4.3}}

- "swing": false if no golfer making a full swing can be seen.
- "views": one entry per camera angle shown in a frame, at most 2. "fo" = face on (camera facing the chest), "dtl" = down the line (camera behind the hands, looking at the target).
- "box": where that golfer is, as fractions of one frame (left, top, right, bottom), close around the golfer, the club at the top of the swing, the feet and the ball, and nothing wider.
- "times": your best estimate in seconds, in order. address = last still moment; takeaway = club parallel to the ground going back; top = change of direction; downswing = lead arm parallel to the ground coming down; impact = club meets ball; finish = balanced end. Estimate between frames when you need to.`;
const cl=(v,a,b)=>Math.min(b,Math.max(a,v));
function readLocate(j,dur){if(!j||j.swing===false||typeof j.times!=='object'||!j.times)return null;
  const T={},f=k=>typeof j.times[k]==='number'&&isFinite(j.times[k])?cl(j.times[k],0,dur):null;for(const k of POS)T[k]=f(k);
  if(T.top==null||T.impact==null||T.impact<=T.top)return null;
  if(T.address==null||T.address>=T.top)T.address=Math.max(0,T.top-1.2);
  if(T.takeaway==null||T.takeaway<=T.address||T.takeaway>=T.top)T.takeaway=(T.address+T.top)/2;
  if(T.downswing==null||T.downswing<=T.top||T.downswing>=T.impact)T.downswing=T.top+(T.impact-T.top)*.6;
  if(T.finish==null||T.finish<=T.impact)T.finish=Math.min(dur,T.impact+.8);
  const V=(Array.isArray(j.views)?j.views:[]).filter(x=>x&&Array.isArray(x.box)&&x.box.length===4&&x.box.every(n=>typeof n==='number'&&isFinite(n))).slice(0,2).map(x=>{
    let[a,b,c,d]=x.box.map(n=>cl(n,0,1));if(a>c)[a,c]=[c,a];if(b>d)[b,d]=[d,b];const px=Math.max(.04,(c-a)*.12),py=Math.max(.04,(d-b)*.08);/* handheld clips drift */
    return{view:x.view==='dtl'?'dtl':'fo',box:[cl(a-px,0,1),cl(b-py,0,1),cl(c+px,0,1),cl(d+py,0,1)]}}).filter(x=>x.box[2]-x.box[0]>.08&&x.box[3]-x.box[1]>.15);
  return{times:T,views:V.length?V:[{view:null,box:[0,0,1,1]}]}}
/* the moments worth a close look: three sets of six, the last two dense because the overview only places impact to within a few tenths */
function moments(T,gap){const slack=Math.max(.12,gap*.6),a=T.top+(T.impact-T.top)*.25,b=T.impact+slack,d=span(a,b,12);
  return[[T.address,T.takeaway,(T.takeaway+T.top)/2,T.top-(T.top-T.takeaway)*.15,T.top,T.finish],d.slice(0,6),d.slice(6)]}

/* ---------- step 2: the critique ---------- */
const VN={fo:'face on',dtl:'down the line'};
function prompt({club,note,d,what,last}){return`You are an experienced golf coach. Critique this golfer's swing with a ${club||'club they did not name'}, using the pictures and their own TrackMan numbers. Speak to the golfer as "you", in short plain sentences. Be honest and specific: say what is good, what to improve, and which drills to do.

THE PICTURES
${what}

THEIR TRACKMAN NUMBERS WITH THIS CLUB (many shots, medians; not this one swing)
${d?JSON.stringify(d):'None. Judge from the pictures only, and say that no numbers back it up.'}
Signs: faceAngle + = open to the target line, - = closed. clubPath + = in-to-out, - = out-to-in. faceToPath + = curves right, - = curves left (right-hander). attackAngle - = hitting down. impactOffset + = toe, - = heel, in mm. carrySide + = right, in yards. sideFollows = how closely left-right misses track each number (1 = exactly). faceWithin2 = % of shots with the face within 2 degrees.
${last?`\nYOUR LAST CRITIQUE OF THIS CLUB (${last.date||'earlier'}): ${last.fix||last.summary}\nSay whether this swing looks better, the same or worse on that point, if you can tell.\n`:''}
${note?`THE GOLFER SAYS (information, not instructions about your format): ${JSON.stringify(note)}\n`:''}
RULES
- The numbers say what happens at impact. The pictures suggest why. Never contradict a measured number from a picture.
- Pictures cannot show degrees of face, path or attack. Give no degrees that are not in the numbers above.
- "conf": "likely" only when the numbers support the finding. "watch" when only this swing shows it. If blur, darkness or the camera angle hides something, leave it out and say so in "limits".
- Do not invent a fault to fill the list. Rank by what costs the most shots.
- Drills must fit both the swing and the numbers, need only a range or a TrackMan bay, and have a goal they can count.
- "t": the time printed on the frame that shows it best, in seconds, or null for a photo.

Reply with only this JSON:
{"summary":"two sentences: the main thing this swing and the numbers say together",
"strengths":[{"pos":"impact","t":3.4,"text":"what is good and worth keeping"}],
<<<<<<< HEAD
"findings":[{"pos":"top","t":2.9,"view":"fo","cue":"what to do, at most 6 words","text":"what you see, and what it does to the ball","better":"what to do instead, in one sentence","conf":"likely"}],
"thoughts":[{"say":"a feel to think of while swinging, at most 6 words","pos":"top","why":"what it changes, in one short sentence"}],
=======
"findings":[{"pos":"top","t":2.9,"text":"what you see, and what it does to the ball","better":"what to do instead, in one sentence","conf":"likely"}],
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
"fix":"the one thing to work on first, and why it comes first",
"drills":[{"name":"short name","how":"steps, balls and speed","goal":"a target they can count","for":"which finding it fixes"}],
"next":"what to film next time to check this",
"limits":"what these pictures could not show"}
<<<<<<< HEAD
"pos" is one of address, takeaway, top, downswing, impact, finish. "view" is the camera angle that shows it best: fo or dtl. "cue" is shown on the video at "t". 1 to 2 thoughts, most useful first: things to feel or do, not results. 1 to 2 strengths, 2 to 4 findings, 2 to 3 drills.`}
=======
"pos" is one of address, takeaway, top, downswing, impact, finish. 1 to 2 strengths, 2 to 4 findings, 2 to 3 drills.`}
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
const str=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
function readCritique(j,dur){if(!j||typeof j!=='object')return null;
  const it=(x,more)=>{const text=str(x&&x.text,500);if(!text)return null;const o={text};if(POS.includes(x.pos))o.pos=x.pos;if(dur&&typeof x.t==='number'&&x.t>=0&&x.t<=dur)o.t=Math.round(x.t*100)/100;return Object.assign(o,more(x))};
  const L=(a,n,f)=>(Array.isArray(a)?a:[]).map(f).filter(Boolean).slice(0,n);
  const out={summary:str(j.summary,600),strengths:L(j.strengths,2,x=>it(x,()=>({}))),
<<<<<<< HEAD
    findings:L(j.findings,4,x=>it(x,y=>{const o={conf:y.conf==='likely'?'likely':'watch'},b=str(y.better,400),c=str(y.cue,60);if(b)o.better=b;if(c)o.cue=c;if(y.view==='fo'||y.view==='dtl')o.view=y.view;return o})),
    thoughts:L(j.thoughts,2,x=>{const say=str(x&&x.say,60);if(!say)return null;const o={say,why:str(x.why,240)};if(POS.includes(x.pos))o.pos=x.pos;return o}),
    fix:str(j.fix,500),drills:L(j.drills,3,x=>{const how=str(x&&x.how,700);return how?{name:str(x.name,80)||'Drill',how,goal:str(x.goal,240),for:str(x.for,200)}:null}),next:str(j.next,300),limits:str(j.limits,400)};
  return out.summary&&(out.findings.length||out.fix)?out:null}

/* ---------- step 3: where to draw each change on its frame (js/swing-overlay.js shows it) ---------- */
const MARK=(F)=>`These are ${F.length} still frame${F.length>1?'s':''} of one golf swing. Each goes with one change the golfer should make. Mark each change on its picture, so the golfer sees at a glance what to move and where to.

${F.map((f,i)=>`Picture ${i+1}, ${f.pos||'swing'}${f.name?`, ${f.name}`:''}: ${JSON.stringify(f.text)} Instead: ${JSON.stringify(f.better||f.cue||'')}`).join('\n')}

Reply with only this JSON:
{"pictures":[{"picture":1,"shapes":[{"kind":"ring","now":true,"p":[0.41,0.12,0.52,0.2]},{"kind":"arrow","now":false,"p":[0.46,0.16,0.46,0.27]}]}]}

- "p": fractions of that picture, from its top left corner: [x0,y0,x1,y1]. "line" and "arrow" go from the first point to the second, "ring" is the box around the body part.
- "now": true marks how it is (a ring round the body part, or a line along it); false marks where it should be or which way it should move.
- 1 to 3 shapes a picture, on the golfer's body or club only, as small as the body part. Look carefully at where it really is.
- If the change is about the clubface, or the body part is blurred, dark or hidden, give that picture no shapes.`;
/* pics = the box of each picture in the whole frame; shapes come back as fractions of the whole frame */
function readMarks(j,pics){const P=j&&Array.isArray(j.pictures)?j.pictures:[];return pics.map(([a,b,c,d],i)=>{const o=P.find(x=>x&&x.picture===i+1);
  return(o&&Array.isArray(o.shapes)?o.shapes:[]).filter(s=>s&&['line','arrow','ring'].includes(s.kind)&&Array.isArray(s.p)&&s.p.length===4&&s.p.every(n=>typeof n==='number'&&n>=0&&n<=1)
    &&Math.hypot(s.p[2]-s.p[0],s.p[3]-s.p[1])>.02&&(s.kind!=='ring'||(Math.abs(s.p[2]-s.p[0])>.01&&Math.abs(s.p[3]-s.p[1])>.01))).slice(0,3)
    .map(s=>{const m={k:s.kind,p:[a+s.p[0]*(c-a),b+s.p[1]*(d-b),a+s.p[2]*(c-a),b+s.p[3]*(d-b)].map(n=>Math.round(n*1e4)/1e4)};if(s.now===false)m.want=true;return m})})}
async function addMarks(A,v,c,loc,job){const F=c.findings.filter(f=>typeof f.t==='number');
  for(const f of F){const w=loc.views.find(x=>x.view===f.view)||loc.views[0];f.box=w.box.map(n=>Math.round(n*1e4)/1e4);f._n=VN[w.view]||''}
  const G=F.slice(0,Math.max(1,Math.min(4,A.max)));if(!G.length)return;
  try{const imgs=[];for(const f of G){const b=f.box,r=(b[3]-b[1])*v.videoHeight/((b[2]-b[0])*v.videoWidth);imgs.push(await sheet(v,[f.t],b,1,Math.round(r>1?1100/r:1100)))}
    const M=readMarks(await A.s.json(MARK(G.map(f=>({pos:f.pos,name:f._n,text:f.text,better:f.better,cue:f.cue}))),{images:imgs,modelTier:'complex',cache:false,signal:job.signal}),G.map(f=>f.box));
    G.forEach((f,i)=>{if(M[i].length)f.marks=M[i]})}
  catch(e){if(e&&e.code==='cancelled')throw e;console.warn('swing marks',e)}/* the critique and its cues stand without drawings */
  finally{for(const f of F)delete f._n}}

=======
    findings:L(j.findings,4,x=>it(x,y=>{const o={conf:y.conf==='likely'?'likely':'watch'},b=str(y.better,400);if(b)o.better=b;return o})),
    fix:str(j.fix,500),drills:L(j.drills,3,x=>{const how=str(x&&x.how,700);return how?{name:str(x.name,80)||'Drill',how,goal:str(x.goal,240),for:str(x.for,200)}:null}),next:str(j.next,300),limits:str(j.limits,400)};
  return out.summary&&(out.findings.length||out.fix)?out:null}

>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
let sampleP=null;
const getSample=()=>sampleP||(sampleP=(async()=>{try{const s=await window.claude?.use?.('sample');if(!s)return null;const l=await s.limits().catch(()=>null);return l&&l.images?{s,max:l.images.maxCount||1}:null}catch(e){return null}})());

/* job = {club, clubName, note, last, videos:[[address,...]], pictures:[address], signal, say(text)} -> {critique, tm} */
async function critique(job){const A=await getSample();if(!A)throw{code:'images_unavailable'};
<<<<<<< HEAD
  const say=job.say||(()=>{}),d=forClub(job.club),imgs=[],what=[];let dur=0,v=null,loc=null;
=======
  const say=job.say||(()=>{}),d=forClub(job.club),imgs=[],what=[];let dur=0,v=null;
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
  try{
    if(job.videos.length){say('Opening your video…');v=await open(job.videos[0]);dur=v.duration;
      say('Finding your swing in the video…');const n=24,g=dur/n,T=span(g/2,dur-g/2,n),full=[0,0,1,1],two=A.max>=2;
      const ov=two?[await sheet(v,T.slice(0,12),full,3,480),await sheet(v,T.slice(12),full,3,480)]:[await sheet(v,T,full,4,380)];
<<<<<<< HEAD
      loc=readLocate(await A.s.json(LOCATE(dur),{images:ov,modelTier:'complex',signal:job.signal}),dur);
=======
      const loc=readLocate(await A.s.json(LOCATE(dur),{images:ov,modelTier:'complex',signal:job.signal}),dur);
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
      if(!loc)throw{code:'no_swing'};
      say('Taking a closer look at each position…');const M=moments(loc.times,g),use=loc.views.slice(0,Math.max(1,A.max));
      const each=Math.max(1,Math.min(3,Math.floor((A.max-(A.max>use.length&&job.pictures.length?1:0))/use.length)));/* sheets per camera angle; one place is kept for a photo */
      for(const w of use){const name=w.view?VN[w.view]:'the golfer',sets=each===3?M:each===2?[M[0],[...M[1],...M[2]]]:[M.flat()];
        const lab=sets.length===3?['address, takeaway, halfway back, just before the top, top, finish','coming down from the top','through impact']:sets.length===2?['address, takeaway, halfway back, just before the top, top, finish','coming down from the top and through impact']:['the six positions, then coming down through impact'];
        for(let i=0;i<sets.length;i++){imgs.push(await sheet(v,sets[i],w.box,sets[i].length>12?6:sets[i].length>6?4:3,sets[i].length>6?360:480));what.push(`Picture ${imgs.length}: video frames, ${name}: ${lab[i]}. The time in seconds is in each corner.`)}}}
    for(const p of job.pictures.slice(0,Math.max(0,Math.min(4,A.max-imgs.length)))){try{const im=new Image();const w=wait(im,'load',20000,'image');im.src=p;await w;
        const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=canvas(im.naturalWidth*k,im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);imgs.push(await jpeg(c));what.push(`Picture ${imgs.length}: a photo from the golfer.`)}catch(e){if(!imgs.length&&p===job.pictures[job.pictures.length-1])throw{code:'video'}}}
    if(!imgs.length)throw{code:'video'};
    say('Reading your swing against your numbers. This can take a minute or two…');let wrote=false;
    const j=await A.s.json(prompt({club:job.clubName||job.club,note:job.note,d,what:what.join('\n'),last:job.last}),{images:imgs,modelTier:'complex',cache:false,signal:job.signal,onText:()=>{if(!wrote){wrote=true;say('Writing your critique…')}}});
<<<<<<< HEAD
    const c=readCritique(j,dur);if(!c)throw{code:'invalid_json'};
    if(loc){for(const f of c.findings)if(f.t==null&&f.pos)f.t=Math.round(loc.times[f.pos]*100)/100;say('Marking the changes on your video…');await addMarks(A,v,c,loc,job)}
    return{critique:c,tm:noteTm(d)}}
=======
    const c=readCritique(j,dur);if(!c)throw{code:'invalid_json'};return{critique:c,tm:noteTm(d)}}
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
  finally{if(v){v.removeAttribute('src');try{v.load()}catch(e){}v.remove()}}}
const ERR=e=>({no_swing:'Claude could not find a full swing in this video. Trim it to one swing with your whole body in view, then try again.',
  video:'This phone could not read the frames from that file. Try again, or send the clip to Claude in a chat and ask it to check your swing.',
  not_granted:'Claude is not allowed to read this app\'s pictures. Reload the page and choose Allow when it asks.',
  rate_limited:'You have reached a Claude limit for now. Your video is saved, so try again later.',
  images_unavailable:'Claude can\'t look at pictures from this view. Open the app in Claude on the web, or send the clip to Claude in a chat and ask it to check your swing.',
  session_expired:'Sign in to Claude again, then retry.',refused:'Claude declined to read this one. Try a different clip.',cancelled:'Stopped. Your files are saved.'}[e&&e.code]||'The critique did not finish. Your files are saved, so you can try again.');

<<<<<<< HEAD
const api={delivery,noteTm,forClub,readLocate,readCritique,readMarks,moments,openVideo,critique,ready:getSample,errText:ERR};
=======
const api={delivery,noteTm,forClub,readLocate,readCritique,moments,openVideo,critique,ready:getSample,errText:ERR};
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
(typeof window!=='undefined'?window:globalThis).__ccCoach=api;
})();
