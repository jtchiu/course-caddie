/* TrackMan export: a bookmarklet the golfer runs on portal.trackmangolf.com while signed in.
   With the portal's own session it reads their completed TrackMan rounds (one shot-by-shot CSV: round, course, hole, par,
   shot, club, dist_yds, result_lie, to_hole_after, auto_finish, ball data) and, since Dec 11, every range/practice activity
   that has strokes with ball data (one CSV per session in TrackMan's own ShotData layout, found by reading the GraphQL schema).
   Several files come down as one stored zip that the Data tab import opens. Nothing is sent anywhere but TrackMan;
   the file lands in the golfer's Downloads. The range part is schema-guessed and untested on a real account until run once. */
(()=>{
/* ---------- the exporter: self-contained, serialised into the bookmarklet ---------- */
function tmExport(opts){return (async()=>{
  opts=opts||{};
  const doc=typeof document!=='undefined'?document:null;
  let box=null;
  const say=(m,done)=>{if(opts.log)opts.log(m);if(!doc)return;
    if(!box){box=doc.createElement('div');box.style.cssText='position:fixed;z-index:2147483647;top:16px;right:16px;max-width:360px;padding:14px 16px;border-radius:12px;background:#10241a;color:#fff;font:14px/1.45 -apple-system,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)';doc.body.appendChild(box)}
    box.textContent=m;if(done&&opts.diag){const c=doc.createElement('div');c.textContent='Copy details for Claude';c.style.cssText='margin-top:8px;text-decoration:underline;cursor:pointer';
      c.onclick=async()=>{const t='TrackMan export details (names only, no shot data):\n'+opts.diag;try{await navigator.clipboard.writeText(t);c.textContent='Copied. Paste it to Claude.'}catch(e){const ta=doc.createElement('textarea');ta.value=t;ta.style.cssText='width:100%;height:120px;margin-top:6px;color:#000';box.appendChild(ta);ta.select();c.textContent='Select all and copy this:'}};box.appendChild(c)}
    if(done){const x=doc.createElement('div');x.textContent='Close';x.style.cssText='margin-top:8px;text-decoration:underline;cursor:pointer';x.onclick=()=>box.remove();box.appendChild(x)}};
  /* ---------- range / practice sessions ---------- */
  async function tmRange(gql,say,opts){
    const K={};
    const ty=async n=>{if(!n)return null;if(K[n]!==undefined)return K[n];
      const j=await gql('query($n:String!){__type(name:$n){kind possibleTypes{name} fields{name args{name} type{kind name ofType{kind name ofType{kind name ofType{kind name}}}}}}}',{n});
      const t=j.data&&j.data.__type;if(!t){K[n]=null;return null}
      const f={};for(const x of t.fields||[]){let y=x.type,list=false;while(y.ofType){if(y.kind==='LIST')list=true;y=y.ofType}f[x.name]={kind:y.kind,name:y.name,list,args:(x.args||[]).map(a=>a.name)}}
      return K[n]={kind:t.kind,poss:(t.possibleTypes||[]).map(p=>p.name),f}};
    const sc=(F,names)=>F?names.filter(n=>F.f[n]&&(F.f[n].kind==='SCALAR'||F.f[n].kind==='ENUM')):[];
    const Qy=await ty('Query');const Me=Qy&&Qy.f.me&&await ty(Qy.f.me.name);
    const diag=['Query: '+(Qy?Object.keys(Qy.f).join(', '):'none'),'Me: '+(Me?Object.keys(Me.f).join(', '):'none')];
    /* argument literals: skip/take page; a required enum (or list of enums) such as activity kinds gets every value */
    const argInfo=async(owner,key)=>{const j=await gql('query($n:String!){__type(name:$n){fields{name args{name type{kind name ofType{kind name ofType{kind name ofType{kind name}}}}}}}}',{n:owner});
      const f=((j.data&&j.data.__type&&j.data.__type.fields)||[]).find(x=>x.name===key);return f?f.args:[]};
    const lits=async(args)=>{const out=[];let paged=false,ok=true;
      for(const a of args){let t=a.type,req=t.kind==='NON_NULL',list=false;while(t.ofType){if(t.kind==='LIST')list=true;t=t.ofType}
        if(a.name==='skip'||a.name==='take'){paged=true;continue}
        if(t.kind==='ENUM'&&(req||/kind|type/i.test(a.name))){const e=await gql('query($n:String!){__type(name:$n){enumValues{name}}}',{n:t.name});const v=((e.data&&e.data.__type&&e.data.__type.enumValues)||[]).map(x=>x.name);
          if(v.length){out.push(`${a.name}:${list?'['+v.join(',')+']':v[0]}`);diag.push(`  arg ${a.name}: ${v.join(', ')}`);continue}}
        if(req){ok=false;diag.push(`  needs ${a.name} (${t.kind} ${t.name})`)}}
      return{str:out.join(','),paged,ok}};
    const cands=[];
    const addC=(root,owner,F)=>{for(const k of Object.keys(F.f)){const x=F.f[k];if(/activit|session|practice|range/i.test(k)&&['OBJECT','INTERFACE','UNION'].includes(x.kind)&&(x.list||root))cands.push({root,owner,k,x})}};
    if(Me)addC('me',Qy.f.me.name,Me);
    if(Qy)for(const k of Object.keys(Qy.f)){const x=Qy.f[k];if(/^(my)?activit/i.test(k)&&['OBJECT','INTERFACE','UNION'].includes(x.kind))cands.push({root:'',owner:'Query',k,x})}
    /* Me fields with a skip/take segment count too: keep only candidates that turn out to be lists or segments */
    if(!cands.length){const e=new Error('no activity list on this account');e.diag=diag.join('\n');throw e}
    const MF=[['clubSpeed','Club Speed (mph)','v'],['ballSpeed','Ball Speed (mph)','v'],['smashFactor','Smash Factor',''],['attackAngle','Attack Angle (°)',''],['clubPath','Club Path (°)',''],['faceAngle','Face Angle (°)',''],['faceToPath','Face To Path (°)',''],['dynamicLoft','Dynamic Loft (°)',''],['launchAngle','Launch Angle (°)',''],['launchDirection','Launch Direction (°)',''],['spinRate','Spin Rate (rpm)',''],['spinAxis','Spin Axis',''],['spinLoft','Spin Loft',''],['carry','Carry (yds)','d'],['total','Total (yds)','d'],['carrySide','Carry Side (yds)','d'],['totalSide','Total Side (yds)','d'],['curve','Curve (yds)','d'],['maxHeight','Max Height (yds)','d'],['landingAngle','Landing Angle (°)',''],['hangTime','Hang Time (s)','']];
    const measOf=async S=>{if(S.f.carry)return{mk:null,M:S};
      for(const k of ['measurement','measurements','ballData','normalizedMeasurement',...Object.keys(S.f)]){const x=S.f[k];if(!x||x.kind!=='OBJECT'||x.list)continue;const M=await ty(x.name);if(M&&M.f.carry)return{mk:k,M}}
      return null};
    const clubSel=async F=>{if(!F||!F.f.club)return'';if(F.f.club.kind!=='OBJECT')return'club';const C=await ty(F.f.club.name);const c=sc(C,['clubType','kind','type','name','displayName']);return c.length?`club{${c.join(' ')}}`:''};
    const strokesOf=async(T,depth)=>{
      for(const k of Object.keys(T.f)){const x=T.f[k];if(!x.list||x.kind!=='OBJECT'||!/stroke|shot/i.test(k))continue;const S=await ty(x.name);if(!S)continue;const m=await measOf(S);if(m)return{path:[k],S,...m}}
      if(depth<1)for(const k of Object.keys(T.f)){const x=T.f[k];if(!x.list||x.kind!=='OBJECT')continue;const G=await ty(x.name);if(!G)continue;const r=await strokesOf(G,depth+1);if(r)return{...r,path:[k,...r.path],G}}
      return null};
    let C=null,frags=[],seg=false,A=null,L=null;
    for(const c of cands){
      let T=await ty(c.x.name),s=false,item=c.x.name;if(!T)continue;
      if(T.f&&T.f.items){s=true;item=T.f.items.name;T=await ty(item)}else if(!c.x.list)continue;
      if(!T)continue;
      const types=(T.poss.length?T.poss:[item]);
      diag.push(`${c.root?c.root+'.':''}${c.k} -> ${item} (${T.kind})${T.poss.length?': '+types.join(', '):''}`);
      const fr=[];
      for(const t of types.filter(t=>!/course|scorecard|round|hole/i.test(t))){const TT=await ty(t);if(!TT)continue;const st=await strokesOf(TT,0);
        if(!st){diag.push(`  ${t}: no strokes with carry (fields: ${Object.keys(TT.f).join(', ')})`);continue}
        const mq=sc(st.M,MF.map(m=>m[0]));
        const sq=[...sc(st.S,['time','timestamp','createdAt','strokeNumber','shotNumber','isDeleted','isValid']),await clubSel(st.S),st.mk?`${st.mk}{${mq.join(' ')}}`:mq.join(' ')].filter(Boolean).join(' ');
        /* each fragment's fields get their own alias: types can give the same field different types (time: DateTime! vs DateTime) */
        const P=T.poss.length?`f${fr.length}_`:'',al=n=>P?`${P}${n}:${n}`:n;
        const inner=st.path.length===2?`${al(st.path[0])}{${await clubSel(st.G)} ${st.path[1]}{${sq}}}`:`${al(st.path[0])}{${sq}}`;
        const af=[...sc(TT,['id','time','createdAt','startedAt','date','kind','hittingSurface','surface']).map(al),inner].join(' ');
        diag.push(`  ${t}: ${st.path.join('.')}${st.mk?'.'+st.mk:''}`);
        fr.push({t,q:T.poss.length?`... on ${t}{${af}}`:af,st})}
      if(fr.length){const l=await lits(await argInfo(c.owner,c.k));if(!l.ok)continue;C=c;frags=fr;seg=s;L=l;break}}
    if(!frags.length){const e=new Error('no practice activities with ball data were found');e.diag=diag.join('\n');throw e}
    const actK=C.k,paged=L.paged,args=[paged?'skip:$s,take:$t':'',L.str].filter(Boolean).join(',');
    const acts=[];
    for(let skip=0;skip<5000;skip+=25){
      const body=`__typename ${frags.map(f=>f.q).join(' ')}`;
      const inner=`${actK}${args?'('+args+')':''}{${seg?`items{${body}} totalCount`:body}}`;
      const q=`query${paged?'($s:Int,$t:Int)':''}{${C.root==='me'?`me{${inner}}`:inner}}`;
      const j=await gql(q,paged?{s:skip,t:25}:{});if(!j.data){const e=new Error((j.errors&&j.errors[0]&&j.errors[0].message)||'TrackMan refused the activity query');e.diag=diag.join('\n')+'\n'+q;throw e}
      const r=C.root==='me'?j.data.me[actK]:j.data[actK];const items=seg?r.items:r;
      for(const a of items||[])for(const k of Object.keys(a)){const m=k.match(/^f\d+_(.+)$/);if(m&&a[k]!=null)a[m[1]]=a[k]}
      acts.push(...(items||[]));say(`Reading your TrackMan practice sessions… ${acts.length}`);
      if(!paged||!items||items.length<25||(seg&&r.totalCount<=acts.length))break}
    /* units: the API is metric; ball speed decides */
    const fr=Object.fromEntries(frags.map(f=>[f.t,f.st]));const one=frags[0].st;
    const strokes=a=>{const st=fr[a.__typename]||one;const out=[];
      if(st.path.length===2){for(const g of a[st.path[0]]||[])for(const s of g[st.path[1]]||[])out.push({s,club:s.club||g.club})}
      else for(const s of a[st.path[0]]||[])out.push({s,club:s.club});
      return out.filter(x=>!x.s.isDeleted&&x.s.isValid!==false).map(x=>({club:x.club,m:st.mk?x.s[st.mk]||{}:x.s,time:x.s.time||x.s.timestamp||x.s.createdAt}))};
    let maxBs=0;for(const a of acts)for(const x of strokes(a))if(x.m.ballSpeed>maxBs)maxBs=x.m.ballSpeed;
    const metric=maxBs===0||maxBs<110;
    const cv={v:v=>metric?v*2.23694:v,d:v=>metric?v*1.09361:v,'':v=>v};
    const CN=c=>{if(c&&typeof c==='object')c=c.clubType||c.kind||c.type||c.name||c.displayName;const s=String(c||'').replace(/[\s_-]+/g,'').toLowerCase();let m;
      if(!s||s==='unknown'||s==='putter')return'';if(s==='driver')return'Driver';
      if(m=s.match(/^(?:fairway)?wood(\d)$|^(\d)wood$/))return(m[1]||m[2])+'Wood';
      if(m=s.match(/^hybrid(\d)$|^(\d)hybrid$/))return(m[1]||m[2])+'Hybrid';
      if(m=s.match(/^iron(\d)$|^(\d)iron$/))return(m[1]||m[2])+'Iron';
      if(m=s.match(/^wedge(\d\d)$|^(\d\d)(?:deg|degree|wedge)?$/))return(m[1]||m[2])+'Wedge';
      if(/pitch/.test(s))return'PitchingWedge';if(/gap|approach/.test(s))return'GapWedge';if(/sand/.test(s))return'SandWedge';if(/lob/.test(s))return'LobWedge';
      return String(c).replace(/\s+/g,'')};
    const day=t=>{const d=new Date(t||Date.now());return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
    const r1=v=>v==null||!isFinite(v)?'':String(Math.round(v*100)/100);
    const files=[];let shots=0;const used={};
    for(const a of acts){const ss=strokes(a).filter(x=>x.m.carry!=null&&CN(x.club));if(!ss.length)continue;
      const date=day(a.time||a.startedAt||a.createdAt||a.date||ss[0].time);
      const hdr=['Date','Club','Shot #','Type',...MF.filter(m=>ss.some(x=>x.m[m[0]]!=null)).map(m=>m[1])];
      const keys=MF.filter(m=>ss.some(x=>x.m[m[0]]!=null));
      const rowsR=ss.map((x,i)=>[date,CN(x.club),i+1,'Shot',...keys.map(m=>x.m[m[0]]==null?'':r1(cv[m[2]](x.m[m[0]])))]);
      const surf=a.hittingSurface||a.surface;
      const text=(surf?`Hitting Surface: ${String(surf).replace(/[^\w ]/g,'')}\n`:'')+[hdr,...rowsR].map(r=>r.join(',')).join('\n')+'\n';
      used[date]=(used[date]||0)+1;
      files.push({name:`TrackMan_range_${date}${used[date]>1?'_'+used[date]:''}.csv`,text});shots+=ss.length}
    return{files,shots,err:null,diag:diag.join('\n')}}

  /* ---------- a plain (stored) zip, so many files come down as one ---------- */
  function zipStore(files){
    const enc=new TextEncoder(),T=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0}
    const crc=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
    const parts=[],cen=[];let off=0;
    for(const f of files){const nm=enc.encode(f.name),d=enc.encode(f.text),c=crc(d);
      const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(8,0,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nm.length,true);
      parts.push(new Uint8Array(h.buffer),nm,d);
      const e=new DataView(new ArrayBuffer(46));e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint32(16,c,true);e.setUint32(20,d.length,true);e.setUint32(24,d.length,true);e.setUint16(28,nm.length,true);e.setUint32(42,off,true);
      cen.push(new Uint8Array(e.buffer),nm);off+=30+nm.length+d.length}
    const cl=cen.reduce((s,x)=>s+x.length,0),z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,files.length,true);z.setUint16(10,files.length,true);z.setUint32(12,cl,true);z.setUint32(16,off,true);
    return new Blob([...parts,...cen,new Uint8Array(z.buffer)],{type:'application/zip'})}

  try{
  const host=opts.host||(typeof location!=='undefined'?location.hostname:'');
  if(!opts.fetch&&!/(^|\.)trackmangolf\.com$/.test(host)){say('Open portal.trackmangolf.com, sign in, then tap this bookmark again.',1);return null}
  const F=opts.fetch||fetch.bind(globalThis);
  say('Reading your TrackMan activities (rounds and practice sessions)…');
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

  const Qt=await typeOf('Query');const me_=Qt&&Qt.me?await typeOf(Qt.me.name):await typeOf('Me');
  let cols=[],rows=[],nRounds=0,pinOK=false,roundsErr=null;
  if(me_&&me_.scorecards&&!opts.rangeOnly)try{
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
  cols=['round','course','tee','hole','par','hole_yds','shot','club','dist_yds','result_lie','to_hole_after','auto_finish','ball_speed','carry','carry_side_ft','launch_dir','smash','spin_axis'];
  const seen={};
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
  pinOK=!!pinQ||mDist.length>0}catch(e){roundsErr=e;rows=[];nRounds=0}
  /* range and practice sessions: same signed-in session, every activity that has strokes with ball data */
  let range={files:[],shots:0,err:null};
  if(!opts.roundsOnly)try{range=await tmRange(gql,say,opts)}catch(e){range={files:[],shots:0,err:e}}
  if(range.err||!range.files.length)opts.diag=(range.err&&range.err.diag)||range.diag||(range.err?String(range.err.message):'');
  if(!rows.length&&!range.files.length){say('Nothing to export: '+(roundsErr?'rounds: '+roundsErr.message+'. ':'no finished rounds with shot data. ')+(range.err?'Range: '+range.err.message+'.':'No range sessions with shot data.'),1);return null}
  const q=v=>{v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const now=new Date(),stamp=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  const files=[];
  let csv=null,name=null;
  if(rows.length){csv=[cols,...rows].map(r=>r.map(q).join(',')).join('\n')+'\n';name=`TrackMan_course_rounds_${stamp}.csv`;files.push({name,text:csv})}
  files.push(...range.files);
  /* no practice sessions: ship a names-only details file in the zip, so the import card can show why */
  if(!range.files.length)files.push({name:'TrackMan_export_details.txt',text:'TrackMan export details (names only, no shot data)\nversion: all-3\nresult: '+(range.err?range.err.message:'no practice sessions had ball data')+'\n'+(opts.diag||'')+'\n'});
  const out={name:`TrackMan_all_${stamp}.zip`,blob:zipStore(files)};
  if(doc&&!opts.noDownload){const a=doc.createElement('a');a.href=URL.createObjectURL(out.blob);a.download=out.name;doc.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}
  const parts=[];if(rows.length)parts.push(`${nRounds} round${nRounds>1?'s':''} (${rows.length} shots)`);else if(roundsErr)parts.push('no rounds ('+roundsErr.message+')');
  if(range.files.length)parts.push(`${range.files.length} practice session${range.files.length>1?'s':''} (${range.shots} shots)`);else parts.push('no practice sessions ('+(range.err?range.err.message:'none had ball data')+')');
  say(`Saved ${out.name}: ${parts.join(', ')}. Now open Course Caddie, Data tab, and drop this file on it.`,1);
  return{csv,name,file:out.name,files:files.map(f=>f.name),rounds:nRounds,rows:rows.length,pin:pinOK,range:range.files.length,rangeShots:range.shots,rangeErr:range.err&&range.err.message,roundsErr:roundsErr&&roundsErr.message}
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
  (out||card.lastElementChild).insertAdjacentHTML(out?'afterend':'beforebegin',`<details id="tmxBox"><summary><b>Get all your TrackMan data</b> <span class="muted">(range sessions and rounds, one tap)</span></summary>
    <p class="muted" style="margin:6px 0 0">A one-time bookmark pulls every range session and every finished course round from your TrackMan account into one file. Run it again any time; sessions and rounds you already imported are matched, not doubled.</p>
    <ol>
      <li><b>Computer:</b> drag <a id="tmxLink" href="#" title="Drag me to your bookmarks bar">All TrackMan → Caddie</a> to your bookmarks bar. <b>iPhone:</b> bookmark any page in Safari, then edit that bookmark and paste the link from <i>Copy bookmark</i> as its address.</li>
      <li>Open <b>portal.trackmangolf.com</b> and sign in (the same account as the TrackMan app).</li>
      <li>Tap the bookmark. It saves <i>TrackMan_all_&lt;date&gt;.zip</i> to Downloads. If you get a <i>TrackMan_course_rounds</i> .csv instead, that's an older bookmark: delete it and drag this one again.</li>
      <li>Drop that file here, or pick it with <i>Choose files</i>.</li>
    </ol>
    <div class="row"><button class="btn" id="tmxCopy" type="button">Copy bookmark</button><button class="btn" id="tmxCopySrc" type="button">Copy as script</button><span id="tmxMsg" class="muted" aria-live="polite"></span></div>
    <p class="muted" style="margin:8px 0 0;font-size:13px">It reads only your own data, through your signed-in TrackMan page, and saves the file on your device. Nothing goes to Claude or anyone else. <i>Copy as script</i> is for pasting into the browser console if your browser won't run bookmarks.</p>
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
