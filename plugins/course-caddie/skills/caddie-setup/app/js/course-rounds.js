/* TrackMan course rounds: import shot-by-shot rounds, true strokes gained per shot, and on-course shots blended into each club's pattern. Saved privately to each viewer's Claude account. */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f1=x=>(Math.round(x*10)/10).toFixed(1),f2=x=>(Math.round(x*100)/100).toFixed(2),sgn=(x,d=1)=>(x>0.005?'+':x<-0.005?'−':'')+Math.abs(x).toFixed(d);
const lerp=(t,x)=>{if(x<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(x<=t[i][0]){const a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}const a=t[t.length-2],b=t[t.length-1];return b[1]+(b[1]-a[1])*(x-b[0])/(b[0]-a[0])};

/* ---------- baselines: expected strokes to hole out (yards; green in feet) ---------- */
/* PGA Tour, after Mark Broadie's published strokes-gained tables (approximate) */
const TOUR={
  tee:[[100,2.92],[120,2.99],[140,2.97],[160,2.99],[180,3.05],[200,3.12],[220,3.17],[240,3.25],[260,3.45],[280,3.65],[300,3.71],[320,3.79],[340,3.86],[360,3.92],[380,3.96],[400,3.99],[420,4.02],[440,4.08],[460,4.17],[480,4.28],[500,4.41],[520,4.54],[540,4.65],[560,4.74],[580,4.79],[600,4.82],[650,5.0]],
  fairway:[[0,2.0],[5,2.1],[10,2.18],[20,2.4],[30,2.52],[40,2.6],[60,2.7],[80,2.75],[100,2.8],[120,2.85],[140,2.91],[160,2.98],[180,3.08],[200,3.19],[220,3.32],[240,3.45],[260,3.58],[280,3.69],[300,3.78],[320,3.84],[340,3.88],[360,3.95],[380,4.03],[400,4.11],[450,4.25],[500,4.53],[550,4.8],[600,5.0]],
  rough:[[0,2.15],[5,2.25],[10,2.34],[20,2.59],[30,2.7],[40,2.78],[60,2.91],[80,2.96],[100,3.02],[120,3.08],[140,3.15],[160,3.23],[180,3.31],[200,3.42],[220,3.53],[240,3.64],[260,3.74],[280,3.83],[300,3.9],[350,4.05],[400,4.3],[500,4.7],[600,5.1]],
  sand:[[0,2.3],[5,2.35],[10,2.43],[20,2.53],[30,2.66],[40,2.82],[60,3.15],[80,3.24],[100,3.23],[120,3.21],[140,3.22],[160,3.28],[180,3.4],[200,3.55],[220,3.7],[240,3.84],[260,3.93],[300,4.04],[400,4.5],[600,5.3]],
  recovery:[[0,2.9],[50,3.3],[100,3.8],[120,3.78],[140,3.8],[160,3.81],[180,3.82],[200,3.87],[220,3.92],[240,3.97],[260,4.03],[280,4.1],[300,4.2],[400,4.6],[600,5.4]],
  green:[[0,1],[1,1.0],[2,1.01],[3,1.04],[4,1.13],[5,1.23],[6,1.34],[7,1.42],[8,1.5],[9,1.56],[10,1.61],[15,1.78],[20,1.87],[30,1.98],[40,2.06],[50,2.14],[60,2.21],[90,2.4],[150,2.6]]};
/* the average-amateur tables the caddie already uses on the Play tab */
const AFW=[[0,2.3],[10,2.4],[20,2.55],[40,2.75],[60,2.85],[80,2.95],[100,3.05],[125,3.15],[150,3.3],[175,3.45],[200,3.6],[225,3.75],[250,3.9],[300,4.15],[400,4.6],[500,5.1],[650,5.8]];
const APUTT=[[0,1],[2,1.01],[3,1.05],[5,1.25],[8,1.5],[10,1.6],[15,1.75],[20,1.85],[30,1.98],[40,2.06],[60,2.2],[90,2.35]];
const BASE={
  tour:{name:'PGA Tour',E(lie,d){if(lie==='green')return d<=0?0:lerp(TOUR.green,d*3);if(d<=0)return 0;return lerp(TOUR[lie]||TOUR.rough,d)}},
  amateur:{name:'average amateur',E(lie,d){if(lie==='green')return d<=0?0:lerp(APUTT,d*3);if(d<=0)return 0;const f=lerp(AFW,d);
    switch(lie){case'tee':case'fairway':return f;case'sand':return f+(d<60?0.45:0.35);case'recovery':return f+0.75;default:return f+(d<30?0.15:0.25)}}}};

/* ---------- reading the CSV ---------- */
function parseCSV(t){const rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'){if(t[i+1]=='"'){f+='"';i++}else q=false}else f+=ch}else if(ch=='"')q=true;else if(ch==','){row.push(f);f=''}else if(ch=='\n'||ch=='\r'){if(ch=='\r'&&t[i+1]=='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=ch}if(f||row.length){row.push(f);rows.push(row)}return rows}
const NEED=['round','course','hole','par','shot','club','dist_yds','result_lie','to_hole_after','auto_finish'];
function parseRounds(text){const rows=parseCSV(text.replace(/^﻿/,'')).filter(r=>r.some(c=>c.trim()));
  const h=rows[0].map(c=>c.trim().toLowerCase()),miss=NEED.filter(k=>!h.includes(k));
  if(miss.length)throw new Error('missing column'+(miss.length>1?'s':'')+' '+miss.join(', '));
  const by=new Map();
  for(const r of rows.slice(1)){const o={};h.forEach((k,i)=>o[k]=(r[i]??'').trim());if(!o.round||!o.hole)continue;
    const id=o.round.replace(/[^\w-]/g,'_')+'_'+o.course.replace(/[^\w]/g,'').slice(0,24);
    if(!by.has(id))by.set(id,{id,round:o.round,date:(o.round.match(/\d{4}-\d{2}-\d{2}/)||[o.round])[0],course:o.course,columns:h,rows:[]});
    by.get(id).rows.push(h.map(k=>o[k]))}
  return[...by.values()]}
const num=v=>{const x=parseFloat(v);return isFinite(x)?x:null};
const yds=v=>{if(v==null||v==='')return null;const x=parseFloat(v);if(!isFinite(x))return null;return /ft/i.test(v)?x/3:/m$/i.test(v)&&!/ym/i.test(v)?x*1.0936:x};
const LIE={fairway:'fairway',fringe:'fairway',tee:'tee',green:'green',rough:'rough','deep rough':'rough',pinestraw:'rough','pine straw':'rough',unknown:'rough',bare:'rough',sand:'sand',bunker:'sand',scrub:'recovery',trees:'recovery',woods:'recovery',native:'recovery',water:'water',hazard:'water'};
const lieOf=s=>LIE[(s||'').toLowerCase()]||'rough';
const CLUB=c=>{c=(c||'').trim();let m;if(/\?$/.test(c))return null;if(/^dr(iver)?$/i.test(c))return'Driver';
  if(m=c.match(/^(\d+)w$/i))return m[1]+'Wood';if(m=c.match(/^(\d+)h$/i))return m[1]+'Hybrid';if(m=c.match(/^(\d+)i$/i))return m[1]+'Iron';
  if(/^pw$/i.test(c))return'PitchingWedge';if(/^gw$/i.test(c))return'GapWedge';if(/^sw$/i.test(c))return'SandWedge';if(/^lw$/i.test(c))return'LobWedge';
  if(m=c.match(/^(\d{2})$/))return m[1]+'Wedge';return null};

/* ---------- one hole, shot by shot ---------- */
function holes(R){const c=R.columns,ix=k=>c.indexOf(k),g=(r,k)=>ix(k)<0?'':r[ix(k)],H=new Map();
  for(const r of R.rows){const n=+g(r,'hole');if(!H.has(n))H.set(n,[]);H.get(n).push(r)}
  return[...H.entries()].sort((a,b)=>a[0]-b[0]).map(([n,rs])=>{rs.sort((a,b)=>+g(a,'shot')-+g(b,'shot'));
    const par=+g(rs[0],'par')||4,hy=num(g(rs[0],'hole_yds'));
    const shots=rs.map(r=>({club:g(r,'club'),dist:num(g(r,'dist_yds')),lie:lieOf(g(r,'result_lie')),raw:g(r,'result_lie'),after:yds(g(r,'to_hole_after')),auto:num(g(r,'auto_finish')),
      ball:num(g(r,'ball_speed')),carry:num(g(r,'carry')),side:num(g(r,'carry_side_ft'))}));
    const s0=shots[0];let start=hy;if(!start&&s0)start=(s0.dist||0)+(s0.after||0);
    return{n,par,yds:hy,est:!hy,start,shots}})}
function scoreRound(R,B){const out=[];
  for(const h of holes(R)){let st={lie:'tee',d:h.start},strokes=0,last=null;
    for(const s of h.shots){const cl=s.club.toLowerCase();
      if(cl==='auto'){const n=s.auto||0,from=st.lie==='green'?st.d:0;if(n>0){const e=B.E('green',from);out.push({h,cat:'putt',from:from*3,lie:'green',club:'putts',n,sg:e-n,first:from*3});strokes+=n}st={lie:'green',d:0};continue}
      if(cl==='penalty'){const n=s.auto||1;strokes+=n;if(last){last.sg-=n;last.pen=(last.pen||0)+n}else out.push({h,cat:'tee',lie:'tee',from:st.d,club:'penalty',n,sg:-n,pen:n});if(st.lie==='water')st={lie:'rough',d:st.d};continue}
      const d0=st.d,l0=st.lie,cat=l0==='green'?'putt':l0==='tee'&&h.par>=4?'tee':d0>30?'app':'arg';
      let lie=s.lie,d1=s.after;if(d1==null)d1=lie==='green'?0:Math.max(0,d0-(s.dist||0));
      const holed=d1<=0.05;const e1=holed?0:B.E(lie==='water'?'rough':lie,d1);
      const o={h,cat,lie:l0,from:d0,club:s.club,to:lie,d1,sg:B.E(l0,d0)-e1-1,dist:s.dist,raw:s.raw};out.push(o);last=o;strokes++;
      st={lie:holed?'green':lie,d:holed?0:d1}}
    h.strokes=strokes}
  return out}

/* ---------- state and storage ---------- */
const T={list:[],db:null,uid:null,base:localStorage.getItem('cc_trbase')||'tour',blend:localStorage.getItem('cc_trblend')!=='off',win:'all'};
try{T.list=JSON.parse(localStorage.getItem('cc_trounds')||'[]')}catch(e){}
const saveLocal=()=>{try{localStorage.setItem('cc_trounds',JSON.stringify(T.list))}catch(e){}};
const col=()=>T.db.collection(`data/users/${T.uid}/lists/courserounds`);
async function put(r){T.list=T.list.filter(x=>x.id!==r.id);T.list.push(r);saveLocal();if(T.db)try{await col().doc(r.id).set(JSON.parse(JSON.stringify(r)))}catch(e){console.warn('save round',e)}}

/* ---------- blend into My bag: full swings only, with the club's real on-course carry, roll and side ---------- */
function courseShots(){const out=[];
  for(const R of T.list){const c=R.columns,ix=k=>c.indexOf(k);
    for(const r of R.rows){const id=CLUB(r[ix('club')]),carry=num(r[ix('carry')]),side=num(r[ix('carry_side_ft')]),tot=num(r[ix('dist_yds')]);
      if(!id||!(carry>20)||side==null||num(r[ix('ball_speed')])==null)continue;
      out.push({c:id,carry,total:tot>=carry*0.8?tot:carry,side:side/3,tside:side/3,date:R.date})}}
  return out}
function pushBlend(){window.__ccCourseShots=T.blend?courseShots():[];if(window.__ccRefresh)try{window.__ccRefresh()}catch(e){console.warn(e)}}

/* ---------- the card on My game ---------- */
{const st=document.createElement('style');st.textContent='.trk{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:8px}.trt{font-size:13px;color:var(--mute)}.trc td.neg{color:var(--flag)}';document.head.appendChild(st);
  const anchor=$('#pCard');if(anchor&&!$('#trCard'))anchor.insertAdjacentHTML('beforebegin',`<div class="card" id="trCard" style="margin-top:16px">
  <div class="row" style="justify-content:space-between;align-items:baseline;margin-top:0;flex-wrap:wrap;gap:10px"><h3 style="margin:0">TrackMan course rounds: strokes gained, shot by shot</h3>
  <div class="row" style="margin:0;gap:10px;flex-wrap:wrap"><label class="flt">Rounds <select id="trWin"><option value="all">All</option><option value="3">Last 3</option><option value="1">Last round</option></select></label><label class="flt">Compare with <select id="trBase"><option value="tour">PGA Tour</option><option value="amateur">Average amateur</option></select></label>
  <label class="btn pri" for="trIn" style="display:inline-flex;align-items:center">Import course rounds</label><input id="trIn" type="file" accept=".csv,text/csv" multiple hidden></div></div>
  <div id="trMsg"></div><div id="trBody"></div></div>`)}
function render(){const box=$('#trBody');if(!box)return;$('#trBase').value=T.base;$('#trWin').value=T.win;
  box.closest('.card')?.classList.toggle('is-empty',!T.list.length);if(!T.list.length){box.innerHTML='<p class="empty-note">No course rounds yet. Import the shot-by-shot CSV of your TrackMan course rounds (round, course, hole, par, shot, club, distance, lie and distance left per shot). Every shot is scored by where it started and finished, so you see the strokes you gain or lose off the tee, on approaches, around the green and putting. Full swings also feed each club\'s pattern in My bag.</p>';return}
  const B=BASE[T.base],R=[...T.list].sort((a,b)=>b.round.localeCompare(a.round)),use=T.win==='all'?R:R.slice(0,+T.win);
  const per=use.map(r=>{const S=scoreRound(r,B),hs=[...new Set(S.map(x=>x.h))];const c={tee:0,app:0,arg:0,putt:0};for(const x of S)c[x.cat]+=x.sg;
    return{r,S,hs,c,score:hs.reduce((a,h)=>a+h.strokes,0),par:hs.reduce((a,h)=>a+h.par,0),est:hs.filter(h=>h.est).length}});
  const all=per.flatMap(p=>p.S),nh=per.reduce((a,p)=>a+p.hs.length,0),k=18/nh,tot={tee:0,app:0,arg:0,putt:0};for(const x of all)tot[x.cat]+=x.sg;
  const T18=Object.fromEntries(Object.entries(tot).map(([a,v])=>[a,v*k])),sum=T18.tee+T18.app+T18.arg+T18.putt;
  const L={tee:'Off the tee',app:'Approach',arg:'Short game',putt:'Putting'};
  const mx=Math.max(2,...Object.values(T18).map(Math.abs),Math.abs(sum));
  const bar=(l,v,t)=>{const w=Math.abs(v)/mx*50;return`<div class="sgr${t?' tot':''}"><span class="sgl">${l}</span><span class="sgt"><span class="sgz"></span><span class="sgb ${v<0?'neg':'pos'}" style="${v<0?'right:50%':'left:50%'};width:${w}%"></span></span><b class="num">${sgn(v)}</b></div>`};
  const worst=Object.entries(T18).sort((a,b)=>a[1]-b[1])[0];
  /* details */
  const grp=(xs,key)=>{const m=new Map();for(const x of xs){const g=key(x);if(g==null)continue;if(!m.has(g))m.set(g,[]);m.get(g).push(x)}return m};
  const row=(l,xs)=>{const s=xs.reduce((a,x)=>a+x.sg,0);return`<tr><td><b>${esc(l)}</b></td><td>${xs.length}</td><td class="${s<0?'neg':''}">${sgn(s/xs.length,2)}</td><td class="${s<0?'neg':''}">${sgn(s*k)}</td></tr>`};
  const tbl=(title,m,order)=>{const ks=order?order.filter(x=>m.has(x)):[...m.keys()];if(!ks.length)return'';return`<div class="card scroll"><div class="trt" style="margin-bottom:4px">${title}</div><table class="t trc"><thead><tr><th></th><th>Shots</th><th>Per shot</th><th>Per 18</th></tr></thead><tbody>${ks.map(x=>row(x,m.get(x))).join('')}</tbody></table></div>`};
  const tee=all.filter(x=>x.cat==='tee'),app=all.filter(x=>x.cat==='app'),arg=all.filter(x=>x.cat==='arg'),pu=all.filter(x=>x.cat==='putt');
  const band=d=>d<100?'30–100 yds':d<150?'100–150 yds':d<200?'150–200 yds':'200+ yds',lieL={tee:'Tee (par 3)',fairway:'Fairway',rough:'Rough',sand:'Sand',recovery:'Trees / scrub'};
  const pb=ft=>ft<=5?'Inside 5 ft':ft<=10?'5–10 ft':ft<=20?'10–20 ft':ft<=35?'20–35 ft':'Over 35 ft';
  const fw=tee.filter(x=>x.club!=='penalty'),fwHit=fw.filter(x=>x.to==='fairway').length;
  const appEnd=app.filter(x=>x.dist),onG=app.filter(x=>x.to==='green').length,p3=pu.filter(x=>x.n>=3).length;
  const kp=(l,v,b)=>`<div class="kpi"><div class="kl">${l}</div><div class="kv num">${v}</div><div class="kb">${b}</div></div>`;
  let o=`<p class="muted">${per.length} round${per.length>1?'s':''}, ${nh} holes, ${all.filter(x=>x.cat!=='putt').length} full and short shots plus putts, each scored against the ${B.name} baseline: strokes expected from where the shot started, minus strokes expected from where it finished, minus one. Plus means strokes gained, per 18 holes.</p>
  <div class="grid2"><div>${Object.entries(L).map(([a,l])=>bar(l,T18[a])).join('')}${bar('Total',sum,1)}</div>
  <div class="trk">${kp('Fairways',fw.length?Math.round(fwHit/fw.length*100)+'%':'–',`${fwHit} of ${fw.length} tee shots`)}${kp('Approaches on green',app.length?Math.round(onG/app.length*100)+'%':'–',`from 30+ yds, ${onG} of ${app.length}`)}${kp('3-putts /18',f1(p3*k),`${pu.length} holes putted`)}${kp('Biggest loss',L[worst[0]],sgn(worst[1])+' per 18')}</div></div>`;
  o+=`<div class="grid2" style="margin-top:12px">${tbl('Off the tee, by club',grp(tee,x=>x.club==='penalty'?'Penalty':x.club))}${tbl('Approach, by distance',grp(app,x=>band(x.from)),['30–100 yds','100–150 yds','150–200 yds','200+ yds'])}${tbl('Approach, by lie',grp(app,x=>lieL[x.lie]||x.lie),Object.values(lieL))}${tbl('Short game (inside 30 yds), by lie',grp(arg,x=>lieL[x.lie]||x.lie),Object.values(lieL))}${tbl('Putting, by first putt',grp(pu,x=>pb(x.first)),['Inside 5 ft','5–10 ft','10–20 ft','20–35 ft','Over 35 ft'])}</div>`;
  const big=[...all].sort((a,b)=>a.sg-b.sg).slice(0,5);
  o+=`<div class="card scroll" style="margin-top:12px"><div class="trt" style="margin-bottom:4px">Costliest shots</div><table class="t trc"><thead><tr><th>Round, hole</th><th>Shot</th><th>From</th><th>Finished</th><th>Strokes</th></tr></thead><tbody>${big.map(x=>{const r=per.find(p=>p.S.includes(x)).r;return`<tr><td><b>${esc(r.date)}</b> ${esc(r.course)}, ${window.__cc?.goAttr?.(r.course,x.h.n)?`<button type="button" class="lnk"${window.__cc.goAttr(r.course,x.h.n)}>hole ${x.h.n}</button>`:x.h.n}</td><td>${esc(x.club)}</td><td>${x.cat==='putt'?Math.round(x.first)+' ft':Math.round(x.from)+' yds '+esc(x.lie)}</td><td>${x.cat==='putt'?x.n+' putts':esc(x.raw||x.to)+(x.d1>0?(x.to==='green'?' '+Math.round(x.d1*3)+' ft':' '+Math.round(x.d1)+' yds'):'')}${x.pen?' + penalty':''}</td><td class="neg">${sgn(x.sg,2)}</td></tr>`}).join('')}</tbody></table></div>`;
  o+=`<div class="card scroll" style="margin-top:12px"><div class="trt" style="margin-bottom:4px">Rounds</div><table class="t trc"><thead><tr><th>Round</th><th>Score</th><th>Tee</th><th>Approach</th><th>Short game</th><th>Putting</th><th>Total</th><th></th></tr></thead><tbody>${per.map(p=>{const s=p.c.tee+p.c.app+p.c.arg+p.c.putt,c=v=>`<td class="${v<0?'neg':''}">${sgn(v)}</td>`;return`<tr><td><b>${esc(p.r.date)}</b> ${esc(p.r.course)}${p.hs.length<18?` <span class="muted">(${p.hs.length} holes)</span>`:''}</td><td>${p.score} <span class="muted">(${p.score-p.par>0?'+':''}${p.score-p.par})</span></td>${c(p.c.tee)}${c(p.c.app)}${c(p.c.arg)}${c(p.c.putt)}${c(s)}<td><button class="btn" data-trdel="${esc(p.r.id)}">Remove</button></td></tr>`}).join('')}</tbody></table></div>`;
  const cs=courseShots(),bc=grp(cs,x=>x.c),est=per.reduce((a,p)=>a+p.est,0);
  o+=`<div class="row" style="justify-content:space-between;align-items:center;margin-top:12px"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="trBlend" ${T.blend?'checked':''} style="width:22px;height:22px"> Blend on-course full swings into My bag</label><span class="muted">${cs.length} shots with ball data: ${[...bc.entries()].map(([c,xs])=>esc(c.replace(/(Iron|Wood|Hybrid|Wedge)$/,m=>({Iron:'i',Wood:'W',Hybrid:'H',Wedge:'°'})[m]).replace('Driver','Dr').replace('Pitching°','PW'))+' '+xs.length).join(', ')}</span></div>`;
  o+=`<p class="muted" style="margin-bottom:0">Short game is every shot from inside 30 yds that is not on the green, so chips and bunker shots; approach is every other shot not from a par 4 or 5 tee, so par 3 tee shots count as approaches. Penalty strokes are charged to the shot that caused them. When the CSV has no hole length (${est} hole${est===1?'':'s'} here), the start is the drive plus what was left, which can be a few yards long on doglegs. In My bag, an on-course swing counts only when it carried within 15% of that club's usual carry (so partial wedges and mishits stay out), and course shots count up to three times each so a handful of them still move a club's pattern. The PGA Tour baseline follows Mark Broadie's published tables; the average amateur is the table the caddie uses on the Play tab.</p>`;
  box.innerHTML=o}

/* the same round imported twice (say, read by hand first, then from the TrackMan export) has the same day, holes and strokes,
   even if the name differs; keep the first one's name (it may have been corrected) and take the new shots */
const strokesOf=R=>{const c=R.columns,ix=k=>c.indexOf(k);let n=0;const hs=new Set();for(const r of R.rows){hs.add(r[ix('hole')]);const cl=(r[ix('club')]||'').toLowerCase(),a=parseFloat(r[ix('auto_finish')]);n+=cl==='auto'?(a||0):cl==='penalty'?(a||1):1}return{n,h:hs.size}};
const GENERIC=new Set(['golf','club','course','resort','links','farms','national','country','the','and']);
const words=s=>new Set(String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z]+/).filter(w=>w.length>3&&!GENERIC.has(w)));
function sameRound(r,done){const k=strokesOf(r),w=words(r.course);
  return T.list.find(x=>{if(x.date!==r.date||x.id===r.id||done?.has(x.id))return false;const o=strokesOf(x);if(o.h!==k.h)return false;
    const shared=[...words(x.course)].some(v=>w.has(v));
    return (o.n===k.n&&(shared||!T.list.some(y=>y!==x&&y.date===r.date)))||(shared&&Math.abs(o.n-k.n)<=1)})}
$('#trIn')?.addEventListener('change',async e=>{const msgs=[];
  for(const f of e.target.files){try{const rs=parseRounds(await f.text());let add=0,upd=0;
      const done=new Set();for(const r of rs){const same=T.list.find(x=>x.id===r.id)||sameRound(r,done);
        if(same){upd++;if(same.id!==r.id){r.id=same.id;r.course=same.course;r.round=same.round;
          const ci=r.columns.indexOf('course'),ri=r.columns.indexOf('round');r.rows.forEach(w=>{if(ci>=0)w[ci]=same.course;if(ri>=0)w[ri]=same.round})}}
        else add++;r.file=f.name;done.add(r.id);await put(r)}
      msgs.push(`${f.name}: ${add} round${add===1?'':'s'} added`+(upd?`, ${upd} updated`:''))}
    catch(err){msgs.push(`${f.name}: couldn't read (${err.message})`)}}
  e.target.value='';$('#trMsg').innerHTML=msgs.map(m=>`<div class="msg">${esc(m)}</div>`).join('');render();pushBlend()});
document.addEventListener('change',e=>{if(e.target.id==='trBase'){T.base=e.target.value;localStorage.setItem('cc_trbase',T.base);render()}
  if(e.target.id==='trWin'){T.win=e.target.value;render()}
  if(e.target.id==='trBlend'){T.blend=e.target.checked;localStorage.setItem('cc_trblend',T.blend?'on':'off');pushBlend()}});
document.addEventListener('click',async e=>{const id=e.target.dataset?.trdel;if(!id)return;T.list=T.list.filter(x=>x.id!==id);saveLocal();render();pushBlend();if(T.db)try{await col().doc(id).delete()}catch(err){}});

(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  T.db=db;T.uid=uid;const ss=await col().get(),remote=ss.docs.map(d=>d.data()),ids=new Set(remote.map(x=>x.id));
  for(const x of T.list)if(!ids.has(x.id)){remote.push(x);try{await col().doc(x.id).set(x)}catch(e){}}/* push browser-only rounds up */
  T.list=remote;saveLocal();render();pushBlend()}catch(e){console.warn('course rounds db unavailable',e)}})();
render();pushBlend();
window.__ccCourseRounds={parseRounds,scoreRound,BASE,courseShots,rounds:()=>T.list};
})();
