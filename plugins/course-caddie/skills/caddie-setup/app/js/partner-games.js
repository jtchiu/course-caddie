/* Playing partners and games (roadmap 2, item 9).
   Score up to three partners on the live round, with net skins and a Nassau, settled at the end.
   Rules Justin picked (Dec 12): skins + Nassau; net, strokes off the low player from each index; Nassau presses
   automatically at 2 down; skins still tied after the last hole go to nobody.
   Nassau: 4 players = two-man best ball (you pick your partner); 2 or 3 players = you against each partner.
   Strokes: course handicap = index x slope/113 x holes/18 when the tee has one (else x 1.1), off the low player;
   everyone on the same tees, so rating minus par cancels out,
   given on the holes with the lowest stroke index (courses.json hole.hcp) among the holes played.
   Never touches your own score, stats or round-plan.js: your strokes come from window.__ccRound.live.scores.
   Partner rows sit under the Today strip (#rpStrip) and stay on the earliest hole you've scored that still needs
   partners, so your own score chip can move you on to the next hole as it always has.
   Storage: db data/users/<id>/lists/partygames/<live round id>, LS cc_pgames (current), cc_partners (saved names
   and index, this phone only). Hooks: Today dialog block, phone menu item, finish screen (#frBody) block.
   API: window.__ccGames {open, get party, calc}. */
(()=>{
const Q=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{v==null?localStorage.removeItem('cc_'+k):localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const C=()=>window.__cc||{},S=()=>C().S,R=()=>window.__ccRound,LIVE=()=>{const L=R()?.live;return L&&!L.done?L:null};
const iso=d=>{const x=d||new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const money=v=>(v<0?'−':v>0?'+':'')+'$'+Math.abs(Math.round(v));
const MAXP=3;

/* ---------- state ---------- */
let PG=LSg('pgames',null);/* {id,date,course,courseName,players[{n,ix,me}],skins{on,amt},nassau{on,amt,mate},sc{name:{hole:g}},me{hole:g},holes[{n,par,si}],ts} */
if(PG&&PG.date!==iso()&&!PG.done)PG.done=true;
function blank(){const L=LIVE(),s=S();return{id:L?L.id:'next',date:iso(),course:L?.course||s?.course?.id||'',courseName:L?.courseName||s?.course?.name||'',
  players:[{n:'You',ix:myIx(),me:1}],skins:{on:true,amt:5},nassau:{on:true,amt:10,mate:1},sc:{},me:{},holes:null,ts:Date.now()}}
function myIx(){const L=LIVE(),v=L?.hcp??window.__ccProfile?.hcp?.()??window.__ccPlan?.ix;return v!=null&&isFinite(v)?Math.round(v*10)/10:18}
const partners=()=>PG?PG.players.filter(p=>!p.me):[];
const active=()=>!!(PG&&!PG.done&&partners().length);
/* the party belongs to today's live round; one set up before Start is adopted by the round */
function sync(){const L=LIVE();if(!PG||PG.done)return;
  if(L&&PG.id!==L.id&&(PG.id==='next'||PG.date!==L.date||PG.course!==L.course)){if(PG.id!=='next'&&PG.course!==L.course)return;PG.id=L.id;PG.course=L.course;PG.courseName=L.courseName;PG.holes=null}
  if(L&&PG.id===L.id){PG.me={...L.scores};if(!PG.holes)PG.holes=holesOf(L)}}
function rateOf(L){const c=S()?.course;if(!c||c.id!==L.course)return null;const t=(c.teeSets||[]).find(t=>t.name===L.tee);return t?.slope?{slope:t.slope,rating:t.rating,tee:t.name}:null}
function holesOf(L){const c=S()?.course,same=c&&c.id===L.course;if(PG&&!PG.rate)PG.rate=rateOf(L);
  return L.holes.map(h=>({n:h.n,par:h.par,si:same?c.holes[h.n-1]?.hcp??null:null,d:(h.exp||h.par)-h.par}))}
let saveT=0;
function save(){if(!PG)return;PG.ts=Date.now();LSs('pgames',PG);clearTimeout(saveT);const snap=JSON.parse(JSON.stringify(PG));
  if(snap.id==='next')return;saveT=setTimeout(async()=>{const s=S();if(!s?.db)return;try{await s.db.collection(`data/users/${s.uid}/lists/partygames`).doc(snap.id).set(snap)}catch(e){console.warn('partner games',e)}},snap.done?0:500)}
async function pull(){for(let i=0;i<20&&!S()?.db;i++)await new Promise(r=>setTimeout(r,500));const s=S(),L=LIVE();if(!s?.db||!L||(PG&&PG.id===L.id))return;
  try{const d=await s.db.collection(`data/users/${s.uid}/lists/partygames`).doc(L.id).get();if(d.exists&&(!PG||PG.id!==L.id||(d.data().ts||0)>(PG.ts||0))){PG=d.data();LSs('pgames',PG);draw()}}catch(e){}}

/* ---------- maths ---------- */
function calc(P=PG){if(!P?.holes?.length)return null;const H=P.holes,n=H.length,pl=P.players;
  const g=(i,h)=>pl[i].me?P.me?.[h.n]:P.sc?.[pl[i].n]?.[h.n];
  /* strokes off the low player, given by stroke index (else hardest on the plan) among the holes played */
  const f=P.rate?.slope?P.rate.slope/113:1.1,ch=pl.map(p=>Math.round((+p.ix||0)*f*n/18)),lo=Math.min(...ch),st=ch.map(x=>Math.max(0,x-lo));
  const ord=[...H].sort((a,b)=>a.si!=null&&b.si!=null?a.si-b.si:(b.d-a.d)||a.n-b.n),rank={};ord.forEach((h,i)=>rank[h.n]=i+1);
  const so=(i,h)=>Math.floor(st[i]/n)+(rank[h.n]<=st[i]%n?1:0);
  const net=(i,h)=>{const v=g(i,h);return v==null?null:v-so(i,h)};
  const has=(ix,h)=>ix.every(i=>g(i,h)!=null),all=pl.map((_,i)=>i);
  /* skins: in hole order, a tie carries; stop at the first hole not fully scored */
  const sk={won:pl.map(()=>0),per:{},carry:1,next:null,thru:0};
  if(P.skins?.on&&pl.length>1)for(const h of H){if(!has(all,h)){sk.next=h.n;break}const v=all.map(i=>net(i,h)),m=Math.min(...v),w=v.filter(x=>x===m).length;sk.thru++;
    if(w===1){const i=v.indexOf(m);sk.won[i]+=sk.carry;sk.per[h.n]={i,v:sk.carry};sk.carry=1}else{sk.per[h.n]={tie:1};sk.carry++}}
  sk.void=sk.next==null&&sk.thru===n&&sk.per[H[n-1].n]?.tie?sk.carry-1:0;
  /* Nassau matches */
  const M=[];if(P.nassau?.on&&pl.length>1){if(pl.length===4){const m=P.nassau.mate>0&&P.nassau.mate<4?P.nassau.mate:1;M.push({a:[0,m],b:all.filter(i=>i!==0&&i!==m)})}else for(let i=1;i<pl.length;i++)M.push({a:[0],b:[i]})}
  const nines=n>9?[H.slice(0,Math.ceil(n/2)),H.slice(Math.ceil(n/2))]:[H];
  for(const m of M){const ix=[...m.a,...m.b],best=(t,h)=>Math.min(...t.map(i=>net(i,h)));m.run={};m.bets=[];let ov=0,ovN=0,ovDone=true;
    nines.forEach((nh,k)=>{const lab=nines.length===1?'Match':k?'Back':'Front',bets=[{lab,from:nh[0].n,st:0,left:nh.length}];let played=0;
      for(const h of nh){if(!has(ix,h)){ovDone=false;break}const d=Math.sign(best(m.b,h)-best(m.a,h));played++;ov+=d;ovN++;m.run[h.n]=ov;
        for(const b of bets){b.st+=d;b.left--}const last=bets[bets.length-1],rest=nh.length-played;
        if(Math.abs(last.st)>=2&&rest>0)bets.push({lab:lab+' press',from:nh[played].n,st:0,left:rest,press:1})}
      for(const b of bets){b.fin=b.left===0||Math.abs(b.st)>b.left;m.bets.push(b)}});
    if(nines.length>1)m.bets.push({lab:'Overall',from:H[0].n,st:ov,left:n-ovN,fin:ovDone&&ovN===n||Math.abs(ov)>n-ovN});
    m.name=(t)=>t.map(i=>pl[i].n).join(' & ')}
  /* money */
  const bal=pl.map(()=>0),lines=[],amtS=+P.skins?.amt||0,amtN=+P.nassau?.amt||0;
  if(P.skins?.on)sk.won.forEach((w,i)=>{if(!w)return;bal[i]+=w*amtS*(pl.length-1);bal.forEach((_,j)=>{if(j!==i)bal[j]-=w*amtS});lines.push(`Skins: ${pl[i].n} won ${w} (${money(w*amtS*(pl.length-1))})`)});
  for(const m of M)for(const b of m.bets){if(!b.fin||!b.st)continue;const W=b.st>0?m.a:m.b,L=b.st>0?m.b:m.a;W.forEach(i=>bal[i]+=amtN);L.forEach(i=>bal[i]-=amtN);
    lines.push(`${b.lab}${b.press?' from '+b.from:''}: ${m.name(W)} beat ${m.name(L)} (${'$'+amtN}${W.length>1?' each':''})`)}
  const pays=[],cr=bal.map((v,i)=>({i,v})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v),db=bal.map((v,i)=>({i,v})).filter(x=>x.v<0).sort((a,b)=>a.v-b.v);
  while(cr.length&&db.length){const c=cr[0],d=db[0],x=Math.min(c.v,-d.v);pays.push({from:d.i,to:c.i,v:x});c.v-=x;d.v+=x;if(c.v<.005)cr.shift();if(d.v>-.005)db.shift()}
  const done=H.every(h=>has(all,h));
  return{g,so,st,ch,sk,M,bal,lines,pays,done,H}}
const status=st=>st===0?'all square':Math.abs(st)+(st>0?' up':' down');
function matchTxt(m,P,c,cur){/* "You & Sam 1 up on the front, press 1 down" from side a's view */
  const nine=c.H.length>9&&cur!=null&&c.H.findIndex(h=>h.n===cur)>=Math.ceil(c.H.length/2)?'Back':c.H.length>9?'Front':'Match';
  const bs=m.bets.filter(b=>b.lab.startsWith(nine)),ov=m.bets.find(b=>b.lab==='Overall');
  const cl=s=>s>0?'up':s<0?'dn':'';
  return`${esc(m.name(m.a))}${m.a.length===1?' vs '+esc(m.name(m.b)):''}: ${bs.map((b,i)=>`${i?'press ':''}<b class="${cl(b.st)}">${status(b.st)}</b>`).join(', ')}${nine==='Match'?'':' on the '+nine.toLowerCase()}${nine==='Back'&&ov?`, overall <b class="${cl(ov.st)}">${status(ov.st)}</b>`:''}`}

/* ---------- styles ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
#pgStrip{border:1px solid var(--line);border-radius:14px;padding:8px 10px 10px 12px;margin-top:8px;font-size:14px;line-height:1.35}
#pgStrip[hidden],.pgHide[hidden]{display:none}
@media(max-width:900px){.mc #pgStrip{margin:0 0 10px;border-radius:12px}}
.pgHd{display:flex;align-items:center;gap:8px}.pgHd .t{flex:1;min-width:0}.pgHd .t b{font-size:15px}
.pgHd button,.pgBtn{min-height:38px;padding:0 14px;border:1px solid var(--line);border-radius:99px;background:transparent;color:var(--ink);font:inherit;font-size:14px;cursor:pointer;white-space:nowrap}
.pgBtn.pri{background:var(--acc);color:var(--accInk);border-color:var(--acc)}
.pgG{margin-top:4px;font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums}.pgG div+div{margin-top:1px}.pgG b{color:var(--ink);font-weight:600}.pgG b.up{color:var(--acc)}.pgG b.dn{color:var(--bad)}
.pgRow{display:grid;grid-template-columns:64px minmax(0,1fr);align-items:center;gap:6px;padding-top:6px}
.pgNm{font-size:14px;font-weight:600;line-height:1.15;overflow:hidden;text-overflow:ellipsis}.pgNm small{display:block;font-weight:400;color:var(--mute);font-size:12px}
.pgCh{display:flex;gap:4px}.pgCh button{flex:1;min-width:0;min-height:44px;border:1px solid var(--line);border-radius:10px;background:transparent;color:var(--ink);font:inherit;font-size:17px;font-weight:500;cursor:pointer;font-variant-numeric:tabular-nums;padding:0}
.pgCh button.par{border-color:var(--acc)}.pgCh button[aria-pressed=true]{background:var(--acc);color:var(--accInk);border-color:var(--acc)}
.pgDot{color:var(--acc)}
#pgDlg{padding:0;border:0;outline:none;border-radius:22px;width:min(480px,100vw);max-width:100vw;max-height:100dvh;background:var(--bg);color:var(--ink);overflow:hidden;flex-direction:column}
#pgDlg[open]{display:flex}#pgDlg::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:520px){#pgDlg{border-radius:0;width:100vw;height:100dvh}}
.pg{flex:1;overflow:auto;padding:18px 18px 10px;padding-top:max(18px,env(safe-area-inset-top))}
.pg h3{font-size:17px;font-weight:600;margin:0 0 2px}.pg h4{font-size:14px;font-weight:600;margin:16px 0 6px}
.pg .m{color:var(--mute);font-size:13px;line-height:1.4;margin:4px 0}
.pgmBar{display:flex;gap:8px;justify-content:flex-end;padding:12px 18px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line);background:var(--bg)}.pgmBar .sp{margin-right:auto}
.pgPl{display:grid;grid-template-columns:minmax(0,1fr) 72px 44px 36px;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)}
.pgPl input{font:inherit;font-size:16px;width:100%;padding:7px 9px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--ink)}
.pgPl .s{text-align:right;font-size:12px;color:var(--mute);line-height:1.1}.pgPl .s b{display:block;font-size:16px;color:var(--ink);font-weight:600}
.pgPl .x{width:36px;height:36px;border-radius:50%;border:1px solid var(--line);background:transparent;color:var(--mute);font-size:18px;cursor:pointer}
.pgPl.hd{border:0;padding-bottom:0;font-size:12px;color:var(--mute)}
.pgRos{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.pgRos button{min-height:36px;padding:0 12px;border:1px dashed var(--line);border-radius:99px;background:transparent;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
.pgGame{border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-top:8px;background:var(--panel)}
.pgGame label.h{display:flex;align-items:center;justify-content:space-between;font-weight:600;gap:8px;cursor:pointer}
.pgGame input[type=checkbox]{width:22px;height:22px;accent-color:var(--acc)}
.pgOpt{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;font-size:14px}
.pgOpt input{font:inherit;font-size:16px;width:76px;text-align:right;padding:5px 8px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)}
.pgSeg{display:flex;gap:6px;flex-wrap:wrap}.pgSeg button{min-height:36px;padding:0 12px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
.pgSeg button[aria-pressed=true]{background:var(--acc);color:var(--accInk);border-color:var(--acc)}
.pgTw{overflow-x:auto;margin-top:6px}
.pgT{border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:13px;width:100%}
.pgT th,.pgT td{padding:4px 0;text-align:center;border-bottom:1px solid var(--line);min-width:24px}
.pgT th:first-child,.pgT td:first-child{text-align:left;padding-right:6px;min-width:54px;max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.pgT th{font-weight:500;color:var(--mute);font-size:12px}.pgT .tot{font-weight:600;padding-left:4px}.pgT .mt td{font-weight:400;color:var(--mute);font-size:12px}
.pgT td span{display:inline-block;min-width:22px;line-height:22px;border-radius:50%;position:relative}
.pgT td span.sk{background:var(--acc);color:var(--accInk);font-weight:600}
.pgT td span.so:after{content:"";position:absolute;top:1px;right:-1px;width:5px;height:5px;border-radius:50%;background:var(--flag)}
.pgLg{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--mute);margin-top:6px}.pgLg i{display:inline-block;width:12px;height:12px;border-radius:50%;background:var(--acc);vertical-align:-1px;margin-right:4px}.pgLg i.d{width:5px;height:5px;background:var(--flag);vertical-align:2px}
.pgBox{border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin-top:8px;background:var(--panel)}
.pgL{display:flex;justify-content:space-between;gap:8px;padding:3px 0;font-size:14px}.pgL span:last-child{font-variant-numeric:tabular-nums;font-weight:600;text-align:right}
.pgBal{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;font-size:15px}.pgBal .v{font-weight:650;font-size:20px;text-align:right;font-variant-numeric:tabular-nums}
.pgBal .v.up{color:var(--acc)}.pgBal .v.dn{color:var(--bad)}
.pgSec{margin-top:16px}.pgSec h3{font-size:16px;font-weight:600;margin:0 0 6px}
.pgFin .m{font-size:13px;color:var(--mute);line-height:1.45}.pgToday{margin-top:12px;border:1px solid var(--line);border-radius:14px;padding:10px 12px;display:flex;gap:10px;align-items:center}.pgToday .t{flex:1;min-width:0;font-size:14px}.pgToday .t b{display:block}
</style>`);

/* ---------- elements ---------- */
document.body.insertAdjacentHTML('beforeend','<dialog id="pgDlg" aria-labelledby="pgmTitle"><div class="pg" id="pgmBody"></div><div class="pgmBar" id="pgmBar"></div></dialog>');
const dlg=Q('#pgDlg'),strEl=document.createElement('div');strEl.id='pgStrip';strEl.hidden=true;strEl.setAttribute('aria-live','polite');
function place(){const r=Q('#rpStrip');if(r&&r.parentNode&&strEl.previousSibling!==r)r.after(strEl)}
{const li=Q('#mcMenu [data-rp]')?.closest('li');if(li)li.insertAdjacentHTML('afterend','<li><button data-pg="1">Partners and games</button></li>')}
Q('#mcMenu')?.addEventListener('click',e=>{if(!e.target.closest('[data-pg]'))return;Q('#mcMenu').close?.();open()});

/* ---------- partner score rows ---------- */
function targetHole(c){/* earliest hole you've scored that still needs a partner, else the hole you're on */
  const L=LIVE();if(!c)return null;const pi=PG.players.map((p,i)=>i).filter(i=>!PG.players[i].me);
  const miss=c.H.find(h=>PG.me?.[h.n]!=null&&pi.some(i=>c.g(i,h)==null));if(miss)return miss;
  const n=S()?.hole;return c.H.find(h=>h.n===n)||c.H.find(h=>pi.some(i=>c.g(i,h)==null))||null}
function rows(c,h){return PG.players.map((p,i)=>{if(p.me)return'';const so=c.so(i,h),v=c.g(i,h),lo=Math.max(1,h.par-1);
  return`<div class="pgRow"><div class="pgNm">${esc(p.n)}<small>${so?`<span class="pgDot">${'●'.repeat(so)}</span> ${so>1?so+' strokes':'stroke'}`:'no stroke'}</small></div><div class="pgCh" role="group" aria-label="${esc(p.n)} on hole ${h.n}">${Array.from({length:6},(_,j)=>lo+j).map((x,j)=>`<button type="button" data-pgp="${i}" data-pgh="${h.n}" data-pgv="${x}" class="${x===h.par?'par':''}" aria-pressed="${v===x}">${x}${j===5?'+':''}</button>`).join('')}</div></div>`}).join('')}
function gameLines(c,cur){let o='';const amt=+PG.skins.amt||0,np=PG.players.length;
  if(PG.skins.on){if(c.sk.next!=null||!c.done){const k=c.sk.carry;o+=`<div>Skins: <b>${k} skin${k>1?'s':''}</b> on ${c.sk.next??cur}${amt?`, worth ${'$'+k*amt*(np-1)}`:''}${k>1?` (${k-1} carried)`:''}</div>`}
    const w=PG.players.map((p,i)=>c.sk.won[i]?`${esc(p.n)} ${c.sk.won[i]}`:'').filter(Boolean);if(w.length)o+=`<div>Skins won: ${w.join(' · ')}</div>`}
  for(const m of c.M)o+=`<div>${matchTxt(m,PG,c,cur)}</div>`;return o}
function drawStrip(){place();const L=LIVE();sync();
  if(!L||!active()||PG.id!==L.id||S()?.course?.id!==L.course){strEl.hidden=true;return}
  const c=calc();if(!c){strEl.hidden=true;return}const h=targetHole(c);
  const cur=S()?.hole,back=h&&h.n!==cur;
  strEl.innerHTML=`<div class="pgHd"><div class="t">${h?`<b>${back?'Still to enter: hole '+h.n:'Partners on '+h.n}</b> · par ${h.par}`:'<b>Partners all in</b>'}</div><button type="button" id="pgOpen">Games</button></div><div class="pgG">${gameLines(c,h?.n??cur)}</div>${h?rows(c,h):''}`;
  strEl.hidden=false}
function setScore(i,n,v){const p=PG.players[i];if(!p||p.me)return;(PG.sc[p.n]??={})[n]=v;save();draw()}
strEl.addEventListener('click',e=>{const t=e.target;if(t.closest('#pgOpen'))return open();const b=t.closest('[data-pgv]');if(b)setScore(+b.dataset.pgp,+b.dataset.pgh,+b.dataset.pgv)});

/* ---------- Today dialog block ---------- */
function drawToday(){const body=Q('#rpBody');if(!body||!Q('#rpDlg')?.open||body.querySelector('.pgToday'))return;const anchor=body.querySelector('.rpEff');if(!anchor)return;
  const ps=PG&&!PG.done?partners():[];
  (anchor.closest('.rpCk')||anchor).insertAdjacentHTML('afterend',`<div class="pgToday"><div class="t"><b>${ps.length?'Playing with '+ps.map(p=>esc(p.n)).join(', '):'Playing partners'}</b><span class="muted">${ps.length?[PG.skins.on?'skins':'',PG.nassau.on?'Nassau':''].filter(Boolean).join(' and ')||'scores only':'Score up to three others, with skins and a Nassau'}</span></div><button type="button" class="pgBtn" data-pgopen="1">${ps.length?'Edit':'Add'}</button></div>`)}
document.addEventListener('click',e=>{if(!e.target.closest('[data-pgopen]'))return;const r=Q('#rpDlg');if(r?.open)r.close?r.close():r.removeAttribute('open');open()});

/* ---------- finish screen block ---------- */
function drawFinish(){const body=Q('#frBody');if(!body||!Q('#frDlg')?.open||body.querySelector('.pgFin'))return;const R0=window.__ccFinish?.round;if(!R0)return;sync();
  let P=PG&&(PG.id===R0.id||(PG.course===R0.course&&PG.date===R0.date))?PG:null;if(!P||!P.players.some(p=>!p.me))return;
  if(R0.scores&&P===PG){PG.me={...R0.scores};if(!PG.holes)PG.holes=holesOf(R0)}
  const c=calc(P);if(!c)return;const anchor=body.querySelector('.frVs');if(!anchor)return;
  const h=c.done?null:c.H.find(x=>P.me?.[x.n]!=null&&P.players.some((p,i)=>!p.me&&c.g(i,x)==null));
  anchor.insertAdjacentHTML('afterend',`<div class="frSec pgFin"><h3>Games</h3>${h?`<p class="frNote" style="margin:0 0 4px">Enter the others' scores on ${h.n} to settle up.</p>${rows(c,h)}`:''}${settleHtml(c,P)}</div>`)}
Q('#frBody')&&new MutationObserver(()=>drawFinish()).observe(Q('#frBody'),{childList:true});
Q('#frBody')?.addEventListener('click',e=>{const b=e.target.closest('[data-pgv]');if(b){setScore(+b.dataset.pgp,+b.dataset.pgh,+b.dataset.pgv);Q('.pgFin')?.remove();drawFinish();return}
  if(e.target.closest('[data-pgcopy]'))copy(e.target.closest('[data-pgcopy]'))});

/* ---------- dialog: card, settle up, setup ---------- */
function cardHtml(c,P){const H=c.H,halves=H.length>9?[H.slice(0,Math.ceil(H.length/2)),H.slice(Math.ceil(H.length/2))]:[H],cur=S()?.hole;
  return halves.map((nh,k)=>{let t=`<div class="pgTw"><table class="pgT"><tr><th>${halves.length>1?(k?'In':'Out'):'Hole'}</th>${nh.map(h=>`<th>${h.n}</th>`).join('')}<th>Tot</th></tr><tr class="mt"><td>Par</td>${nh.map(h=>`<td>${h.par}</td>`).join('')}<td class="tot">${nh.reduce((a,h)=>a+h.par,0)}</td></tr>`;
    P.players.forEach((p,i)=>{let tt=0;t+=`<tr><td>${esc(p.n)}</td>${nh.map(h=>{const v=c.g(i,h);if(v!=null)tt+=v;const w=c.sk.per[h.n]?.i===i;return`<td><span class="${w?'sk':''} ${c.so(i,h)?'so':''}">${v??''}</span></td>`}).join('')}<td class="tot">${tt||''}</td></tr>`});
    for(const m of c.M){t+=`<tr class="mt"><td>${esc(m.name(m.a).replace('You','You'))}</td>${nh.map(h=>{const r=m.run[h.n];return`<td>${r==null?'':r===0?'AS':(r>0?'+':'−')+Math.abs(r)}</td>`}).join('')}<td></td></tr>`}
    return t+'</table></div>'}).join('')+`<div class="pgLg"><span><i></i>won a skin</span><span><i class="d"></i>gets a stroke</span>${c.M.length?`<span>Grey rows: ${c.M.length>1?'your matches':'the match'} overall, + is ${c.M[0].a.length>1?'your side':'you'} up</span>`:''}</div>`}
function settleHtml(c,P){const fin=c.done;
  let o=`<div class="pgBox"><div class="m" style="margin:0 0 4px">${fin?'Final':'If it ended now (unfinished bets left out)'}</div><div class="pgBal">${P.players.map((p,i)=>`<span>${esc(p.n)}</span><span class="v ${c.bal[i]>0?'up':c.bal[i]<0?'dn':''}">${money(c.bal[i])}</span>`).join('')}</div></div>`;
  o+=`<div class="pgBox">${c.pays.length?c.pays.map(x=>`<div class="pgL"><span>${esc(P.players[x.from].n)} ${P.players[x.from].me?'pay':'pays'} ${esc(P.players[x.to].n)}</span><span>$${Math.round(x.v)}</span></div>`).join(''):'<div class="m">Nobody owes anything yet.</div>'}</div>`;
  if(c.lines.length||c.sk.void)o+=`<p class="m">${c.lines.map(esc).join('<br>')}${c.sk.void?`${c.lines.length?'<br>':''}${c.sk.void} skin${c.sk.void>1?'s':''} still tied after the last hole: nobody wins ${c.sk.void>1?'them':'it'}.`:''}</p>`;
  o+=`<button type="button" class="pgBtn" data-pgcopy="1" style="margin-top:8px">Copy for the group chat</button>`;return o}
function copyText(c,P){const tot=i=>c.H.reduce((a,h)=>a+(c.g(i,h)||0),0);
  return`${P.courseName||P.course}, ${P.date}\n`+P.players.map((p,i)=>`${p.n} ${tot(i)} (${money(c.bal[i])})`).join('\n')+(c.pays.length?'\n'+c.pays.map(x=>`${P.players[x.from].n} ${P.players[x.from].me?'pay':'pays'} ${P.players[x.to].n} $${Math.round(x.v)}`).join('\n'):'')}
function copy(btn){const R0=window.__ccFinish?.round;let P=PG;if(!P)return;sync();const c=calc(P);if(!c)return;const t=copyText(c,P);
  const ok=()=>{btn.textContent='Copied'},no=()=>{btn.insertAdjacentHTML('afterend',`<pre style="white-space:pre-wrap;font-size:13px">${esc(t)}</pre>`)};
  try{navigator.clipboard.writeText(t).then(ok,no)}catch(e){no()}}

let draft=null;/* setup edits before Save */
function curRate(){const L=LIVE();if(draft?.rate)return draft.rate;if(L)return rateOf(L);const s=S(),t=(s?.course?.teeSets||[]).find(t=>t.name===s?.tee);return t?.slope?{slope:t.slope,rating:t.rating,tee:t.name}:null}
const sf=()=>{const r=curRate();return r?r.slope/113:1.1};
const sfTxt=()=>{const r=curRate();return r?`Index × slope ${r.slope} ÷ 113 from the ${esc(r.tee)} tees (everyone on the same tees).`:'About 1.1 × index, as this course has no slope or rating.'};
function setupHtml(){const P=draft,np=P.players.length,ch=P.players.map(p=>Math.round((+p.ix||0)*sf())),lo=Math.min(...ch);
  const ros=LSg('partners',[]).filter(r=>!P.players.some(p=>p.n.toLowerCase()===r.n.toLowerCase())).slice(0,8);
  let o=`<h4>Who's playing</h4><div class="pgPl hd"><span>Name</span><span>Index</span><span style="text-align:right">Strokes</span><span></span></div>`+
    P.players.map((p,i)=>`<div class="pgPl"><span>${p.me?'<b>You</b>':`<input data-pgn="${i}" value="${esc(p.n)}" aria-label="Partner name" autocomplete="off">`}</span><input data-pgi="${i}" value="${p.ix}" inputmode="decimal" aria-label="${p.me?'Your':esc(p.n)+"'s"} index"><span class="s"><b>${ch[i]-lo}</b></span>${p.me?'<span></span>':`<button type="button" class="x" data-pgx="${i}" aria-label="Remove ${esc(p.n)}">×</button>`}</div>`).join('');
  o+=`<div class="pgRos">${np<=MAXP?'<button type="button" data-pgadd="">+ Add a player</button>':''}${np<=MAXP?ros.map(r=>`<button type="button" data-pgadd="${esc(r.n)}" data-pgaddix="${r.ix}">+ ${esc(r.n)} (${r.ix})</button>`).join(''):''}</div>`;
  o+=`<p class="m">Strokes for 18 holes, off the low player, given on the holes with the lowest stroke index. ${sfTxt()}</p>`;
  o+=`<h4>Games</h4><div class="pgGame"><label class="h">Skins, net <input type="checkbox" data-pgg="skins" ${P.skins.on?'checked':''}></label>${P.skins.on?`<div class="pgOpt"><span>Each skin, from every other player ($)</span><input data-pga="skins" value="${P.skins.amt}" inputmode="decimal"></div><p class="m">A tie carries to the next hole. Skins still tied after the last hole go to nobody.</p>`:''}</div>`;
  o+=`<div class="pgGame"><label class="h">Nassau, net <input type="checkbox" data-pgg="nassau" ${P.nassau.on?'checked':''}></label>${P.nassau.on?`<div class="pgOpt"><span>Front, back and overall, each ($)</span><input data-pga="nassau" value="${P.nassau.amt}" inputmode="decimal"></div>`+
    (np===4?`<div class="pgOpt"><span>Your partner (best ball)</span><span class="pgSeg">${P.players.map((p,i)=>i?`<button type="button" data-pgm="${i}" aria-pressed="${(P.nassau.mate||1)===i}">${esc(p.n)}</button>`:'').join('')}</span></div>`:`<p class="m">${np>2?'You against each partner, ':''}front 9, back 9 and overall.</p>`)+`<p class="m">A new bet (a press) starts automatically whenever a side goes 2 down on a nine.</p>`:''}</div>`;
  return o}
function render(){const P=PG&&!PG.done?PG:null;sync();const c=P&&partners().length?calc(P):null;
  let o=`<h3 id="pgmTitle">Partners and games</h3><div class="m">${esc(P?.courseName||S()?.course?.name||'')}${LIVE()?'':' · starts with your next round today'}</div>`;
  if(c&&Object.keys(P.me||{}).length){o+=`<div class="pgSec"><h3>Card</h3>${cardHtml(c,P)}</div><div class="pgSec"><h3>Games</h3><div class="pgG" style="font-size:14px">${gameLines(c,targetHole(c)?.n??S()?.hole)}</div></div><div class="pgSec"><h3>Settle up</h3>${settleHtml(c,P)}</div><details class="pgSec"${partners().length?'':' open'}><summary><b>Players and games</b></summary>${setupHtml()}</details>`}
  else o+=setupHtml();
  {o+=`<div class="pgSec"><h3>Friends' phones</h3>${PG&&!PG.done&&PG.code?`<p class="m">Game code <b style="font-size:22px;color:var(--ink);letter-spacing:.08em">${esc(PG.code)}</b>. Each friend opens Course Caddie, taps Join a friend's game in the menu and types it. Their scores land on your card while both phones have the app open, and your phone keeps them. They need to be invited to the app by name from its Share menu (the public link isn't enough).</p><button type="button" class="pgBtn" id="pgCodeOff">Stop sharing the game</button>`:`<p class="m">Let friends enter their own scores from their phones. You still keep the card and can fix any score.</p><button type="button" class="pgBtn" id="pgCodeOn">Get a game code</button>`}</div>`}
  Q('#pgmBody').innerHTML=o;
  Q('#pgmBar').innerHTML=`${PG&&!PG.done&&partners().length?'<button type="button" class="pgBtn sp" id="pgClear">Remove partners</button>':''}<button type="button" class="pgBtn" id="pgClose">Close</button><button type="button" class="pgBtn pri" id="pgSave">Save</button>`}
function open(){draft=JSON.parse(JSON.stringify(PG&&!PG.done?PG:blank()));if(draft.players[0]?.me&&draft.id==='next'&&!draft.players[0].ix)draft.players[0].ix=myIx();render();if(!dlg.open)dlg.showModal?dlg.showModal():dlg.setAttribute('open','');Q('#pgmBody').scrollTop=0}
const close=()=>{dlg.close?dlg.close():dlg.removeAttribute('open');draft=null;draw()};
function keep(){const ros=LSg('partners',[]);for(const p of draft.players){if(p.me)continue;const i=ros.findIndex(r=>r.n.toLowerCase()===p.n.toLowerCase());const r={n:p.n,ix:+p.ix||0,last:iso()};if(i>=0)ros.splice(i,1);ros.unshift(r)}LSs('partners',ros.slice(0,12))}
function commit(){/* names must be unique and non-empty; renamed partners keep their scores */
  const seen=new Set();draft.players=draft.players.filter(p=>p.me||String(p.n).trim()).map(p=>{let n=p.me?'You':String(p.n).trim().slice(0,16),k=2;while(seen.has(n.toLowerCase()))n=n.replace(/ \d+$/,'')+' '+k++;seen.add(n.toLowerCase());
    if(!p.me&&p.was&&p.was!==n&&draft.sc[p.was]){draft.sc[n]=draft.sc[p.was];delete draft.sc[p.was]}return{n,ix:Math.max(-10,Math.min(54,+p.ix||0)),...(p.me?{me:1}:{})}});
  if(draft.players.length!==4)draft.nassau.mate=1;else if(!(draft.nassau.mate>0))draft.nassau.mate=1;
  draft.skins.amt=Math.max(0,+draft.skins.amt||0);draft.nassau.amt=Math.max(0,+draft.nassau.amt||0);
  keep();PG=draft;const L=LIVE();if(L){PG.id=L.id;PG.course=L.course;PG.courseName=L.courseName;PG.date=L.date;PG.holes=PG.holes||holesOf(L)}else PG.id='next';
  save();close()}
dlg.addEventListener('click',async e=>{const t=e.target;if(t===dlg)return close();
  if(t.closest('#pgClose'))return close();
  if(t.closest('#pgSave')){if(!draft)return close();return commit()}
  if(t.closest('#pgClear')){if(PG){PG.players=PG.players.filter(p=>p.me);PG.done=true;save()}PG=null;LSs('pgames',null);return close()}
  if(t.closest('[data-pgcopy]'))return copy(t.closest('[data-pgcopy]'));
  if(t.closest('#pgCodeOn')||t.closest('#pgCodeOff')){const on=!!t.closest('#pgCodeOn');if(!PG||PG.done){PG=JSON.parse(JSON.stringify(draft||blank()));const L=LIVE();if(L){PG.id=L.id;PG.course=L.course;PG.courseName=L.courseName;PG.date=L.date;PG.holes=holesOf(L)}else PG.id='next'}PG.code=on?newCode():null;if(draft)draft.code=PG.code;save();if(!on&&RMjoin){try{await RMjoin.presence({cc:null,code:null,v:null,cn:null,d:null,h:null,pl:null,sk:null,gl:null,bal:null,pays:null,fin:null,t:null})}catch(e){}}render();hostSync();return}
  if(!draft)return;
  const a=t.closest('[data-pgadd]');if(a&&draft.players.length<=MAXP){const n=a.dataset.pgadd;draft.players.push({n:n||'Player '+(draft.players.length+1),ix:n?+a.dataset.pgaddix:18});render();if(!n){const ins=Q('#pgmBody').querySelectorAll('[data-pgn]');const el=ins[ins.length-1];el?.focus();el?.select()}return}
  const x=t.closest('[data-pgx]');if(x){draft.players.splice(+x.dataset.pgx,1);render();return}
  const m=t.closest('[data-pgm]');if(m){draft.nassau.mate=+m.dataset.pgm;render();return}
  const g=t.closest('[data-pgg]');if(g){draft[g.dataset.pgg].on=g.checked;render();return}});
dlg.addEventListener('change',e=>{const t=e.target;if(!draft)return;
  if(t.dataset.pgn!=null){const p=draft.players[+t.dataset.pgn];if(!p.was)p.was=p.n;p.n=t.value;return}
  if(t.dataset.pgi!=null){draft.players[+t.dataset.pgi].ix=parseFloat(t.value)||0;render();return}
  if(t.dataset.pga!=null){draft[t.dataset.pga].amt=parseFloat(t.value)||0}});
dlg.addEventListener('close',()=>{draft=null;draw()});

/* ---------- wiring ---------- */
function draw(){drawStrip();setTimeout(()=>hostSync(),0)}
const rs=Q('#rpStrip');if(rs)new MutationObserver(draw).observe(rs,{childList:true,attributes:true,attributeFilter:['hidden']});
{const b=Q('#rpBody');if(b)new MutationObserver(()=>drawToday()).observe(b,{childList:true})}
setInterval(()=>{if(!strEl.isConnected||(active()&&LIVE()&&strEl.hidden!==!!Q('#rpStrip')?.hidden))draw()},3000);
draw();pull();

/* ---------- friends' phones (game code over the room capability) ----------
   Host = the phone with the live round: joins named room "ccg-<code>" and publishes the card in presence (role h).
   A friend opens this app (invited to it by name: public-link viewers can't connect to rooms), Join a game, types
   the code and their name; their presence (role p) carries their own scores as absolute state, kept in LS cc_pgjoin.
   The host merges a friend's hole score only when the friend changes it (so a correction on the host sticks),
   adds a new name as a partner (up to 4 players), saves to its own db. Nothing persists in the room. */
let RM=null,RMcode=null,RMjoin=null;const seenF={};
const room=async()=>{try{return await window.claude?.use?.('room')}catch(e){return null}};
async function joinRoom(code){if(RMcode===code&&RMjoin)return RMjoin;const r=await room();if(!r)return null;
  if(RMjoin&&RMcode!==code){try{await RMjoin.leave()}catch(e){}RMjoin=null}
  try{RMjoin=await r.join('ccg-'+code);RMcode=code;return RMjoin}catch(e){console.warn('game room',e);RMjoin=null;return null}}
function summary(){const c=calc();if(!c)return null;const P=PG,pl=P.players;
  return{cc:'h',code:P.code,v:1,cn:String(P.courseName||'').slice(0,60),d:P.date,
    h:c.H.map(h=>[h.n,h.par]),pl:pl.map((p,i)=>({n:p.me?hostName():p.n,ix:p.ix,me:p.me?1:0,so:c.H.map(h=>c.so(i,h)).join(''),sc:c.H.map(h=>c.g(i,h)??0)})),
    sk:c.sk.per?Object.entries(c.sk.per).filter(([,x])=>x.i!=null).map(([n,x])=>[+n,x.i]):[],
    gl:gameLines(c,targetHole(c)?.n??S()?.hole).replace(/<\/div>/g,'\n').replace(/<[^>]+>/g,'').replace(/\bYou\b/g,hostName()).replace(/&amp;/g,'&').slice(0,900),
    bal:c.bal.map(Math.round),pays:c.pays.map(x=>[x.from,x.to,Math.round(x.v)]),fin:c.done?1:0,t:Date.now()}}
let hostR=null,pubT=0;
async function hostSync(){if(!PG||PG.done||!PG.code||!LIVE()||PG.id!==LIVE().id){if(hostR&&RMjoin){try{await RMjoin.presence({cc:null,code:null,v:null,cn:null,d:null,h:null,pl:null,sk:null,gl:null,bal:null,pays:null,fin:null,t:null})}catch(e){}}return}
  const r=await joinRoom(PG.code);if(!r)return;
  if(hostR!==r){hostR=r;r.onPeers(ch=>{for(const pe of ch.peers){const pr=pe.presence;if(pe.isMe||pr?.cc!=='p'||pr.code!==PG?.code)continue;fromFriend(pr)}})}
  clearTimeout(pubT);pubT=setTimeout(()=>{const sm=summary();if(sm)r.presence(sm).catch(e=>console.warn('game presence',e))},250)}
function fromFriend(pr){if(!PG||PG.done)return;const nm=String(pr.n||'').trim().slice(0,16);if(!nm||nm.toLowerCase()==='you')return;
  let p=PG.players.find(x=>!x.me&&x.n.toLowerCase()===nm.toLowerCase());let ch=false;
  if(!p){if(PG.players.length>MAXP)return;p={n:nm,ix:Math.max(-10,Math.min(54,+pr.ix||0))};PG.players.push(p);ch=true}
  const sc=pr.sc&&typeof pr.sc==='object'?pr.sc:{},seen=seenF[p.n.toLowerCase()]??={};
  for(const [k,v] of Object.entries(sc)){const n=+k,x=+v;if(!PG.holes?.some(h=>h.n===n)||!(x>=1&&x<=15))continue;if(seen[n]===x)continue;seen[n]=x;if(PG.sc[p.n]?.[n]!==x){(PG.sc[p.n]??={})[n]=x;ch=true}}
  if(ch){save();draw()}}
const hostName=()=>{const n=String(S()?.prefs?.name||window.__ccProfile?.get?.()?.name||'').trim().split(/\s+/)[0];return n?n.slice(0,16):'Card keeper'};
const newCode=()=>String(1000+Math.floor(Math.random()*9000));

/* friend side */
let JN=LSg('pgjoin',null);if(JN&&JN.date!==iso())JN=null;let jR=null,jHole=null,jHost=null;
document.body.insertAdjacentHTML('beforeend','<dialog id="pgjDlg" aria-labelledby="pgjTitle"><div class="pg" id="pgjBody"></div><div class="pgBar" id="pgjBar"></div></dialog>');
const jd=Q('#pgjDlg');document.head.insertAdjacentHTML('beforeend','<style>#pgjDlg{padding:0;border:0;outline:none;border-radius:22px;width:min(480px,100vw);max-width:100vw;max-height:100dvh;background:var(--bg);color:var(--ink);overflow:hidden;flex-direction:column}#pgjDlg[open]{display:flex}#pgjDlg::backdrop{background:rgba(0,0,0,.45)}@media(max-width:520px){#pgjDlg{border-radius:0;width:100vw;height:100dvh}}</style>');
{const li=Q('#mcMenu [data-pg]')?.closest('li')||Q('#mcMenu li');if(li)li.insertAdjacentHTML('afterend','<li><button data-pgj="1">Join a friend\'s game</button></li>')}
Q('#mcMenu')?.addEventListener('click',e=>{if(!e.target.closest('[data-pgj]'))return;Q('#mcMenu').close?.();jOpen()});
function jOpen(){if(!jd.open){jd.showModal?jd.showModal():jd.setAttribute('open','')}jDraw();if(JN?.code)jConnect()}
function jClose(){jd.close?jd.close():jd.removeAttribute('open')}
async function jConnect(){const r=await joinRoom(JN.code);if(!r){jHost=null;JN.err='no';jDraw();return}JN.err=null;
  if(jR!==r){jR=r;r.onPeers(ch=>{const h=ch.peers.filter(p=>p.presence?.cc==='h'&&p.presence.code===JN?.code).sort((a,b)=>(b.presence.t||0)-(a.presence.t||0))[0];jHost=h?h.presence:null;if(jd.open)jDraw()})}
  jPub()}
function jPub(){if(!jR||!JN)return;jR.presence({cc:'p',code:JN.code,n:JN.n,ix:JN.ix,sc:JN.sc||{},t:Date.now()}).catch(()=>{})}
function jSave(){LSs('pgjoin',JN);jPub()}
function jDraw(){const B=Q('#pgjBody');let o=`<h3 id="pgjTitle">Join a friend's game</h3>`;
  if(!JN?.code){o+=`<p class="m">Ask the friend keeping the card for the 4-digit game code. Your scores go to their phone while you both have the app open, and their phone keeps them.</p>
    <div class="pgPl hd"><span>Your name</span><span>Index</span><span></span><span></span></div><div class="pgPl"><input id="pgjN" maxlength="16" autocomplete="off" value="${esc(LSg('pgjme',{}).n||'')}"><input id="pgjI" inputmode="decimal" value="${esc(LSg('pgjme',{}).ix??'')}"><span></span><span></span></div>
    <div class="pgOpt"><span>Game code</span><input id="pgjC" inputmode="numeric" maxlength="4" style="width:96px"></div><p class="m" id="pgjE"></p>`;
    B.innerHTML=o;Q('#pgjBar').innerHTML='<button class="pgBtn" id="pgjX">Close</button><button class="pgBtn pri" id="pgjGo">Join</button>';return}
  const H=jHost;o+=`<div class="m">Game ${esc(JN.code)} · you are ${esc(JN.n)}${H?' · '+esc(H.cn):''}</div>`;
  if(JN.err)o+=`<p class="m">This phone can't reach the game room. Friends need to be invited to the app by name (a shared link isn't enough), and signed in to Claude.</p>`;
  else if(!H)o+=`<p class="m">Waiting for the card keeper's phone. Their app needs to be open. Keep entering your scores; they're saved on this phone and go across when you're both connected.</p>`;
  const holes=H?.h||Array.from({length:18},(_,i)=>[i+1,4]),idx=Math.max(0,holes.findIndex(h=>h[0]===jHole)),cur=holes[jHole==null?Math.max(0,holes.findIndex(h=>JN.sc?.[h[0]]==null)):idx]||holes[0];jHole=cur[0];
  const me=H?.pl?.findIndex(p=>p.n.toLowerCase()===JN.n.toLowerCase()),so=me>=0?+H.pl[me].so[holes.indexOf(cur)]||0:0,v=JN.sc?.[cur[0]],lo=Math.max(1,cur[1]-1);
  o+=`<div class="pgHd" style="margin-top:12px"><button type="button" data-pgjm="-1" aria-label="Previous hole">‹</button><div class="t" style="text-align:center"><b>Hole ${cur[0]}</b> · par ${cur[1]}${so?` · <span class="pgDot">${'●'.repeat(so)}</span> you get ${so>1?so+' strokes':'a stroke'}`:''}</div><button type="button" data-pgjm="1" aria-label="Next hole">›</button></div>
    <div class="pgCh" style="margin-top:8px">${Array.from({length:6},(_,j)=>lo+j).map((x,j)=>`<button type="button" data-pgjv="${x}" class="${x===cur[1]?'par':''}" aria-pressed="${v===x}">${x}${j===5?'+':''}</button>`).join('')}</div>`;
  if(H){const halves=holes.length>9?[holes.slice(0,Math.ceil(holes.length/2)),holes.slice(Math.ceil(holes.length/2))]:[holes],sk=new Map((H.sk||[]).map(x=>[x[0],x[1]]));
    o+=`<div class="pgSec"><h3>Card</h3>`+halves.map(nh=>`<div class="pgTw"><table class="pgT"><tr><th></th>${nh.map(h=>`<th>${h[0]}</th>`).join('')}</tr><tr class="mt"><td>Par</td>${nh.map(h=>`<td>${h[1]}</td>`).join('')}</tr>${(H.pl||[]).map((p,i)=>`<tr><td>${esc(p.n)}</td>${nh.map(h=>{const k=holes.indexOf(h),x=p.sc?.[k]||0;return`<td><span class="${sk.get(h[0])===i?'sk':''} ${+p.so?.[k]?'so':''}">${x||''}</span></td>`}).join('')}</tr>`).join('')}</table></div>`).join('')+`</div>`;
    o+=`<div class="pgSec"><h3>Games</h3><p class="m" style="white-space:pre-line">${esc((H.gl||'').trim())}</p><div class="pgBox"><div class="m" style="margin:0 0 4px">${H.fin?'Final':'If it ended now'}</div><div class="pgBal">${(H.pl||[]).map((p,i)=>`<span>${esc(p.n)}</span><span class="v ${H.bal?.[i]>0?'up':H.bal?.[i]<0?'dn':''}">${money(+H.bal?.[i]||0)}</span>`).join('')}</div></div>${(H.pays||[]).length?`<div class="pgBox">${H.pays.map(x=>`<div class="pgL"><span>${esc(H.pl[x[0]]?.n)} pays ${esc(H.pl[x[1]]?.n)}</span><span>$${+x[2]}</span></div>`).join('')}</div>`:''}</div>`}
  B.innerHTML=o;Q('#pgjBar').innerHTML='<button class="pgBtn sp" id="pgjLeave">Leave game</button><button class="pgBtn pri" id="pgjX">Close</button>'}
jd.addEventListener('click',async e=>{const t=e.target;if(t===jd)return jClose();
  if(t.closest('#pgjX'))return jClose();
  if(t.closest('#pgjLeave')){if(jR){try{await jR.presence({cc:null,code:null,n:null,ix:null,sc:null,t:null})}catch(e){}}JN=null;LSs('pgjoin',null);jHost=null;jHole=null;jDraw();return}
  if(t.closest('#pgjGo')){const n=Q('#pgjN').value.trim().slice(0,16),ix=parseFloat(Q('#pgjI').value),c=Q('#pgjC').value.trim();
    if(!n||n.toLowerCase()==='you'){Q('#pgjE').textContent='Type your name as the others know you.';return}
    if(!/^\d{4}$/.test(c)){Q('#pgjE').textContent='The game code is 4 digits.';return}
    LSs('pgjme',{n,ix:isFinite(ix)?ix:''});JN={code:c,n,ix:isFinite(ix)?ix:18,sc:{},date:iso()};jSave();jDraw();jConnect();return}
  const m=t.closest('[data-pgjm]');if(m){const hs=jHost?.h||Array.from({length:18},(_,i)=>[i+1,4]),i=hs.findIndex(h=>h[0]===jHole);jHole=hs[Math.max(0,Math.min(hs.length-1,i+ +m.dataset.pgjm))][0];jDraw();return}
  const b=t.closest('[data-pgjv]');if(b&&JN){(JN.sc??={})[jHole]=+b.dataset.pgjv;jSave();const hs=jHost?.h||Array.from({length:18},(_,i)=>[i+1,4]),i=hs.findIndex(h=>h[0]===jHole);if(i<hs.length-1)setTimeout(()=>{jHole=hs[i+1][0];jDraw()},350);jDraw()}});
if(location.hash==='#join')setTimeout(jOpen,600);
addEventListener('hashchange',()=>{if(location.hash==='#join')jOpen()});
if(JN?.code)jConnect();

window.__ccGames={open,join:jOpen,calc,get party(){return PG}};
})();
