/* TrackMan rounds export: a bookmarklet the golfer runs on portal.trackmangolf.com while signed in.
   It reads their own completed TrackMan rounds with the portal's own session and saves one shot-by-shot CSV
   (round, course, hole, par, shot, club, dist_yds, result_lie, to_hole_after, auto_finish, ball data) that the
   Data tab import reads. Nothing is sent anywhere but TrackMan; the file lands in the golfer's Downloads. */
(()=>{
/* ---------- the exporter: self-contained, serialised into the bookmarklet ---------- */
function tmExport(opts){return (async()=>{
  opts=opts||{};
  const doc=typeof document!=='undefined'?document:null;
  let box=null;
  const say=(m,done)=>{if(opts.log)opts.log(m);if(!doc)return;
    if(!box){box=doc.createElement('div');box.style.cssText='position:fixed;z-index:2147483647;top:16px;right:16px;max-width:360px;padding:14px 16px;border-radius:12px;background:#10241a;color:#fff;font:14px/1.45 -apple-system,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)';doc.body.appendChild(box)}
    box.textContent=m;if(done){const x=doc.createElement('div');x.textContent='Close';x.style.cssText='margin-top:8px;text-decoration:underline;cursor:pointer';x.onclick=()=>box.remove();box.appendChild(x)}};
  try{
  const host=opts.host||(typeof location!=='undefined'?location.hostname:'');
  if(!opts.fetch&&!/(^|\.)trackmangolf\.com$/.test(host)){say('Open portal.trackmangolf.com, sign in, then tap this bookmark again.',1);return null}
  const F=opts.fetch||fetch.bind(globalThis);
  say('Reading your TrackMan rounds…');
  const me=await (await F('/api/account/me',{credentials:'include'})).json();
  if(!me||!me.accessToken){say('You are not signed in to the TrackMan portal. Sign in, then tap this bookmark again.',1);return null}
  const api=opts.api||'https://api.trackmangolf.com/graphql';
  const gql=async(query,variables)=>{const r=await F(api,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+me.accessToken},body:JSON.stringify({query,variables:variables||{}})});
    const j=await r.json();if(j.errors&&!j.data)throw new Error(j.errors[0].message);return j};

  /* learn the schema first, so the query only asks for fields TrackMan really has */
  const T={};
  const typeOf=async n=>{if(T[n]!==undefined)return T[n];
    const j=await gql('query($n:String!){__type(name:$n){fields{name type{kind name ofType{kind name ofType{kind name ofType{kind name}}}}}}}',{n});
    const fs=j.data&&j.data.__type&&j.data.__type.fields;
    T[n]=fs?Object.fromEntries(fs.map(f=>{let t=f.type,list=false;while(t.ofType){if(t.kind==='LIST')list=true;t=t.ofType}return[f.name,{kind:t.kind,name:t.name,list}]})):null;return T[n]};
  const pick=(fs,names)=>names.filter(n=>fs&&fs[n]&&(fs[n].kind==='SCALAR'||fs[n].kind==='ENUM'));
  const first=(fs,re,kind)=>fs&&Object.keys(fs).find(k=>re.test(k)&&(!kind||kind.includes(fs[k].kind)));

  const Qt=await typeOf('Query');const me_=Qt&&Qt.me?await typeOf(Qt.me.name):await typeOf('Me');if(!me_||!me_.scorecards)throw new Error('TrackMan changed its data: no scorecards on your account');
  const SC=await typeOf(me_.scorecards.name);
  const segment=SC&&SC.items;                       /* skip/take collection segment */
  const SCT=segment?await typeOf(SC.items.name):SC;
  const H=SCT.holes&&await typeOf(SCT.holes.name);
  const S=H&&H.shots&&await typeOf(H.shots.name);
  if(!H||!S)throw new Error('TrackMan changed its data: no hole-by-hole shots');
  const M=S.measurement&&await typeOf(S.measurement.name);
  const posQ=async(fs,k)=>{if(!fs||!k||!fs[k]||fs[k].kind!=='OBJECT')return'';const P=await typeOf(fs[k].name);
    const c=pick(P,['x','y','z','latitude','longitude','lat','lng','lon']);return c.length?`${k}{${c.join(' ')}}`:''};
  const courseQ=SCT.course&&SCT.course.kind==='OBJECT'?await(async()=>{const C=await typeOf(SCT.course.name);const c=pick(C,['displayName','name','courseName']);return c.length?`course{${c.join(' ')}}`:''})():pick(SCT,['course']).join('');
  const pinK=first(H,/^(pin|cup|flag|hole)(Position|Location)$|^pin$/i,['OBJECT']);
  const pinQ=await posQ(H,pinK);
  const clubQ=S.club&&S.club.kind==='OBJECT'?await(async()=>{const C=await typeOf(S.club.name);const c=pick(C,['clubType','kind','type','name','displayName']);return c.length?`club{${c.join(' ')}}`:''})():pick(S,['club']).join('');
  const mDist=pick(M,['distanceToPin','distanceFromPin','distanceToHole','distanceFromHole']);
  const mQ=M?pick(M,['ballSpeed','carry','total','carrySide','totalSide','launchDirection','smashFactor','spinAxis','spinRate','launchAngle']).concat(mDist):[];
  const shotQ=[...pick(S,['shotNumber','total','carry','launchLie','finalLie','lie','shotResult','shotsToAdd','penalty','isPenalty','penaltyStrokes','distanceToPin','distanceFromPin','distanceToHole']),clubQ,
    await posQ(S,'finalPosition'),await posQ(S,'launchPosition'),await posQ(S,'dropPosition'),mQ.length?`measurement{${mQ.join(' ')}}`:''].filter(Boolean).join(' ');
  const holeQ=[...pick(H,['holeNumber','par','distance','length','grossScore','putts']),pinQ,`shots{${shotQ}}`].filter(Boolean).join(' ');
  const scQ=[...pick(SCT,['id','startedAt','createdAt','finishedAt','teeName','grossScore','par','isCompleted','numberOfHolesPlayed']),courseQ,`holes{${holeQ}}`].filter(Boolean).join(' ');
  const args=me_.scorecards;
  /* page through every completed round */
  const cards=[];
  for(let skip=0;skip<2000;skip+=50){
    const q=segment?`query($s:Int,$t:Int){me{scorecards(skip:$s,take:$t){items{${scQ}} totalCount}}}`:`query($s:Int,$t:Int){me{scorecards(skip:$s,take:$t){${scQ}}}}`;
    const j=await gql(q,{s:skip,t:50});const seg=j.data.me.scorecards;const items=segment?seg.items:seg;
    cards.push(...(items||[]));say(`Reading your TrackMan rounds… ${cards.length}`);
    if(!items||items.length<50||(segment&&seg.totalCount<=cards.length))break}

  /* units: TrackMan's API is metric; ball speed tells us for sure */
  let maxBs=0;for(const c of cards)for(const h of c.holes||[])for(const s of h.shots||[]){const b=s.measurement&&s.measurement.ballSpeed;if(b>maxBs)maxBs=b}
  const metric=maxBs===0||maxBs<110;
  const Y=v=>v==null||!isFinite(v)?null:metric?v*1.09361:v;           /* to yards */
  const FT=v=>v==null||!isFinite(v)?null:metric?v*3.28084:v*3;        /* to feet */
  const MPH=v=>v==null||!isFinite(v)?null:metric?v*2.23694:v;
  const r1=v=>v==null?'':(Math.round(v*10)/10).toFixed(1);
  const dist=(a,b)=>{if(!a||!b)return null;
    if(a.latitude!=null||a.lat!=null){const la1=(a.latitude??a.lat)*Math.PI/180,la2=(b.latitude??b.lat)*Math.PI/180,dl=((b.longitude??b.lng??b.lon)-(a.longitude??a.lng??a.lon))*Math.PI/180;
      const m=2*6371000*Math.asin(Math.sqrt(Math.sin((la2-la1)/2)**2+Math.cos(la1)*Math.cos(la2)*Math.sin(dl/2)**2));return metric?m:m*1.09361}
    let s=0,n=0;for(const k of['x','y','z'])if(a[k]!=null&&b[k]!=null){s+=(a[k]-b[k])**2;n++}return n?Math.sqrt(s):null};
  const CL=c=>{if(c&&typeof c==='object')c=c.clubType||c.kind||c.type||c.name||c.displayName;c=String(c||'').toUpperCase().replace(/[\s-]+/g,'_');let m;
    if(!c||c==='UNKNOWN')return'';if(c==='DRIVER')return'Dr';if(c==='PUTTER')return'putter';
    if(m=c.match(/^(?:WOOD|FAIRWAY_?WOOD)_?(\d)$|^(\d)_?WOOD$/))return(m[1]||m[2])+'w';
    if(m=c.match(/^HYBRID_?(\d)$|^(\d)_?HYBRID$/))return(m[1]||m[2])+'h';
    if(m=c.match(/^IRON_?(\d)$|^(\d)_?IRON$/))return(m[1]||m[2])+'i';
    if(m=c.match(/^WEDGE_?(\d\d)$|^(\d\d)_?(?:DEG|WEDGE)?$/))return m[1]||m[2];
    if(/PITCH/.test(c))return'PW';if(/GAP|APPROACH/.test(c))return'GW';if(/SAND/.test(c))return'SW';if(/LOB/.test(c))return'LW';return c.toLowerCase()};
  const LIE=l=>String(l||'').toLowerCase().replace(/_/g,' ').replace(/^bunker$/,'sand').replace(/^pine ?straw$/,'pinestraw').replace(/^hole ?cup$/,'green').replace(/^deeprough$/,'deep rough').replace(/^semirough$/,'rough');
  const PEN=/water|hazard|out of bounds|^ob$|lost|penalty|unplayable/;

  /* one CSV row per shot; putts TrackMan finished for you become one "auto" row; penalties their own row */
  const cols=['round','course','tee','hole','par','hole_yds','shot','club','dist_yds','result_lie','to_hole_after','auto_finish','ball_speed','carry','carry_side_ft','launch_dir','smash','spin_axis'];
  const rows=[];const seen={};let nRounds=0;
  const sorted=cards.filter(c=>c&&(c.holes||[]).some(h=>(h.shots||[]).length)&&c.isCompleted!==false)
    .sort((a,b)=>String(a.startedAt||a.createdAt).localeCompare(String(b.startedAt||b.createdAt)));
  for(const c of sorted){
    const when=new Date(c.startedAt||c.createdAt||Date.now());
    const day=`${when.getFullYear()}-${String(when.getMonth()+1).padStart(2,'0')}-${String(when.getDate()).padStart(2,'0')}`;
    const course=String((c.course&&(c.course.displayName||c.course.name||c.course.courseName))||(typeof c.course==='string'?c.course:'')||'TrackMan course').replace(/\s+/g,' ').trim();
    seen[day]=(seen[day]||0)+1;const round=seen[day]>1?`${day} #${seen[day]}`:day;nRounds++;
    for(const h of (c.holes||[]).slice().sort((a,b)=>a.holeNumber-b.holeNumber)){
      const shots=(h.shots||[]).slice().sort((a,b)=>(a.shotNumber||0)-(b.shotNumber||0));if(!shots.length)continue;
      let pin=pinK&&h[pinK];
      const hy=Y(h.distance??h.length);let n=0,pen=0;
      /* penalty strokes: TrackMan's shotsToAdd on a shot that is played again (on the last shot it is the putts it gave),
         else a ball that finished in water or out of bounds before another shot. A drop alone can be free relief. */
      const penAt=shots.map((s,i)=>i<shots.length-1?(s.penaltyStrokes||s.shotsToAdd||(s.penalty===true||s.isPenalty===true?1:0)||(PEN.test(LIE(s.finalLie))?1:0)):0);
      /* TrackMan sometimes adds a penalty to the score with only a drop to show for it: strokes beyond the putts it gave go to the last drop */
      const given=shots[shots.length-1].shotsToAdd;
      if(given!=null&&h.grossScore!=null){const hidden=h.grossScore-shots.length-penAt.reduce((a,b)=>a+b,0)-given;
        if(hidden>0){let j=-1;shots.forEach((s,i)=>{if(i<shots.length-1&&s.dropPosition)j=i});
          if(j<0)j=shots.findIndex((s,i)=>i<shots.length-1&&/^(none|unknown|)$/.test(LIE(s.finalLie)));
          if(j>=0)penAt[j]+=hidden}}
      const penTot=penAt.reduce((a,b)=>a+b,0);
      const isPutt=s=>CL(s.club)==='putter'||/green/i.test(String(s.launchLie||''));
      shots.forEach((s,i)=>{
        const m=s.measurement||{};const lie=LIE(s.finalLie||s.lie||s.shotResult);
        const last=i===shots.length-1;
        let left=m.distanceToPin??m.distanceFromPin??m.distanceToHole??s.distanceToPin??s.distanceFromPin??s.distanceToHole;
        if(left==null&&pin&&s.finalPosition)left=dist(s.finalPosition,pin);
        const holed=last&&(h.grossScore==null||shots.length+penTot>=h.grossScore||/^hole ?cup$/i.test(String(s.finalLie)))&&!PEN.test(lie);
        if(holed&&(left==null||left<0.3))left=0;
        const onGreen=/green/.test(lie)||(holed&&left===0);
        const after=left==null?'':onGreen?r1(FT(left))+'ft':r1(Y(left))+'y';
        const dy=Y(s.total??m.total??(s.launchPosition&&s.finalPosition?dist(s.launchPosition,s.finalPosition):null));
        const ld=m.launchDirection;
        rows.push([round,course,c.teeName||'',h.holeNumber,h.par,hy==null?'':Math.round(hy),++n,CL(s.club),r1(dy),holed&&left===0?'green':lie,after,'',
          r1(MPH(m.ballSpeed)),r1(Y(m.carry)),m.carrySide==null?'':Math.round(FT(m.carrySide)),ld==null?'':(Math.abs(ld).toFixed(1)+(ld<0?'L':'R')),m.smashFactor==null?'':m.smashFactor.toFixed(2),m.spinAxis==null?'':m.spinAxis.toFixed(1)]);
        const p=penAt[i];
        if(p){rows.push([round,course,c.teeName||'',h.holeNumber,h.par,hy==null?'':Math.round(hy),++n,'penalty','','','',p,'','','','','','']);pen+=p}
      });
      const rest=h.grossScore!=null?h.grossScore-shots.length-pen:0;
      if(rest>0)rows.push([round,course,c.teeName||'',h.holeNumber,h.par,hy==null?'':Math.round(hy),++n,'auto','','','',rest,'','','','','',''])}}
  if(!rows.length){say('No finished TrackMan rounds with shot data were found on this account.',1);return null}
  const q=v=>{v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const csv=[cols,...rows].map(r=>r.map(q).join(',')).join('\n')+'\n';
  const now=new Date(),stamp=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  const name=`TrackMan_course_rounds_${stamp}.csv`;
  if(doc&&!opts.noDownload){const a=doc.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=name;doc.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
  say(`Saved ${name}: ${nRounds} round${nRounds>1?'s':''}, ${rows.length} shots. Now open Course Caddie, Data tab, and drop this file on it.`,1);
  return{csv,name,rounds:nRounds,rows:rows.length,pin:!!pinQ||mDist.length>0}
  }catch(e){say('TrackMan export stopped: '+(e&&e.message||e),1);if(opts.throw)throw e;return null}
})()}

if(typeof module!=='undefined'&&module.exports){module.exports={tmExport};return}
window.__ccTmExport=tmExport;

/* ---------- the helper in the Data tab's import card ---------- */
const Q=s=>document.querySelector(s);
const src='('+tmExport.toString()+')()';
const bookmarklet='javascript:'+encodeURIComponent(src.replace(/\n\s*/g,'\n'));
const css=`#tmxBox{margin-top:12px;padding:12px 14px;border:1px solid var(--line,#ccc);border-radius:12px}
#tmxBox h4{margin:0 0 6px;font-size:15px}
#tmxBox ol{margin:6px 0 8px;padding-left:20px}#tmxBox li{margin:4px 0}
#tmxBox .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px}
#tmxLink{display:inline-flex;align-items:center;padding:8px 14px;border-radius:999px;border:1px dashed var(--acc,#2a7);font-weight:600;text-decoration:none;color:inherit;cursor:grab}
#tmxMsg{font-size:13px}`;
function mount(){
  const card=Q('#dimCard');if(!card||Q('#tmxBox'))return!!card;
  document.head.insertAdjacentHTML('beforeend',`<style id="tmxCss">${css}</style>`);
  const out=Q('#dimOut');
  (out||card.lastElementChild).insertAdjacentHTML(out?'afterend':'beforebegin',`<details id="tmxBox"><summary><b>Get your TrackMan rounds</b> <span class="muted">(new rounds in one tap)</span></summary>
    <p class="muted" style="margin:6px 0 0">A one-time bookmark pulls every finished round from your TrackMan account into one shot-by-shot file. Run it again after new rounds; rounds you already imported are matched and updated, not doubled.</p>
    <ol>
      <li><b>Computer:</b> drag <a id="tmxLink" href="#" title="Drag me to your bookmarks bar">TrackMan → Caddie</a> to your bookmarks bar. <b>iPhone:</b> bookmark any page in Safari, then edit that bookmark and paste the link from <i>Copy bookmark</i> as its address.</li>
      <li>Open <b>portal.trackmangolf.com</b> and sign in (the same account as the TrackMan app).</li>
      <li>Tap the bookmark. It saves <i>TrackMan_course_rounds_&lt;date&gt;.csv</i> to Downloads.</li>
      <li>Drop that file here, or pick it with <i>Choose files</i>.</li>
    </ol>
    <div class="row"><button class="btn" id="tmxCopy" type="button">Copy bookmark</button><button class="btn" id="tmxCopySrc" type="button">Copy as script</button><span id="tmxMsg" class="muted" aria-live="polite"></span></div>
    <p class="muted" style="margin:8px 0 0;font-size:13px">It reads only your own rounds, through your signed-in TrackMan page, and saves the file on your device. Nothing goes to Claude or anyone else. <i>Copy as script</i> is for pasting into the browser console if your browser won't run bookmarks.</p>
  </details>`);
  const link=Q('#tmxLink');link.setAttribute('href',bookmarklet);
  link.addEventListener('click',e=>{e.preventDefault();Q('#tmxMsg').textContent='Drag this to your bookmarks bar instead of clicking it. It only works on the TrackMan portal.'});
  const copy=async(t,msg)=>{try{await navigator.clipboard.writeText(t);Q('#tmxMsg').textContent=msg}catch(e){const ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();Q('#tmxMsg').textContent=ok?msg:'Copy was blocked here. Drag the bookmark instead.'}};
  Q('#tmxCopy').onclick=()=>copy(bookmarklet,'Copied. Paste it as the address of a new bookmark.');
  Q('#tmxCopySrc').onclick=()=>copy(src,'Copied. On the TrackMan portal, open the console and paste it.');
  return true}
if(!mount()){let n=0;const t=setInterval(()=>{if(mount()||++n>40)clearInterval(t)},250)}
window.__ccTmExport.bookmarklet=bookmarklet;
})();
