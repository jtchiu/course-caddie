/* Offline round mode. Loaded first, in <head>, before every other script.
   1. Wraps claude.use('db') and claude.use('user') so every module (index.html and js/*.js) gets, unchanged:
      - reads that fall back to a copy on this phone (IndexedDB, else localStorage) when the signal is weak or gone;
      - writes (set/update/delete) saved on the phone first, then sent in order; a queue retries until they reach the account.
      Only get/set/update/delete/doc/collection are wrapped; where/orderBy/limit/onSnapshot go straight to the real db.
   2. window.__ccOff.json(url): fetch a page file (courses.json, sample.json) with a phone copy as fallback.
   3. "Play without signal" dialog (phone menu + desktop toolbar): what is saved, a Save-for-offline button, sync status,
      and what still needs a signal. A pill on the phone map shows Offline / N waiting to sync.
   The page itself (claude.ai and this artifact's files) still has to load once with a signal: the viewer allows no service worker. */
(()=>{
const T_READ=7000,T_WRITE=12000,T_USE=8000,PFX='ccm:';
const LISTS=['sessions','courses','rounds18b','courserounds','putts','shots','greens','plans','liverounds','practice','grass','swing','swingdone','swingdrift','holeimg','puttwarm','holetalk','caddie','geofix','partygames','dblcheck','homeputt','rangemix','coursegame','focus','focuscheck','routine','lessons'];
const DOCS=['prefs','oncourse','goal'];
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TO=Symbol('timeout');
const race=(p,ms)=>Promise.race([p,sleep(ms).then(()=>TO)]);
const parent=p=>p.slice(0,p.lastIndexOf('/')),leaf=p=>p.slice(p.lastIndexOf('/')+1);

/* ---------- storage: IndexedDB stores m (mirror path->{d}), c (collection->ids), q (outbox), f (files); localStorage fallback ---------- */
const kv=(()=>{let dbp=null;
  const open=()=>dbp||(dbp=new Promise((res,rej)=>{try{const r=indexedDB.open('cc-offline',1);
    r.onupgradeneeded=()=>{for(const s of['m','c','q','f'])r.result.createObjectStore(s)};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
  const tx=async(s,mode,fn)=>{const db=await open();return new Promise((res,rej)=>{const t=db.transaction(s,mode),st=t.objectStore(s);const r=fn(st);t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error)})};
  const lsk=(s,k)=>PFX+s+':'+k;
  return{
    async get(s,k){try{return await tx(s,'readonly',st=>st.get(k))}catch(e){try{const v=localStorage.getItem(lsk(s,k));return v==null?undefined:JSON.parse(v)}catch(_){return undefined}}},
    async set(s,k,v){try{await tx(s,'readwrite',st=>st.put(v,k))}catch(e){try{localStorage.setItem(lsk(s,k),JSON.stringify(v))}catch(_){}}},
    async del(s,k){try{await tx(s,'readwrite',st=>st.delete(k))}catch(e){try{localStorage.removeItem(lsk(s,k))}catch(_){}}},
    async all(s){try{const db=await open();return await new Promise((res,rej)=>{const out=[],t=db.transaction(s,'readonly'),c=t.objectStore(s).openCursor();
        c.onsuccess=()=>{const x=c.result;if(x){out.push([x.key,x.value]);x.continue()}};t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error)})}
      catch(e){const out=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(PFX+s+':'))out.push([k.slice(PFX.length+s.length+1),JSON.parse(localStorage.getItem(k))])}}catch(_){}return out}}
  }})();
const LS={get(k,d){try{const v=localStorage.getItem('cc_off_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('cc_off_'+k,JSON.stringify(v))}catch(e){}}};

/* ---------- state ---------- */
const st={real:null,q:[],seq:LS.get('seq',0),flushing:false,netOk:true,lastSync:LS.get('lastSync',null),failed:LS.get('failed',[]),warmed:LS.get('warmed',null),subs:new Set()};
const ready=(async()=>{const all=await kv.all('q');st.q=all.map(([k,v])=>({...v,k:+k})).sort((a,b)=>a.k-b.k);if(st.q.length)st.seq=Math.max(st.seq,st.q[st.q.length-1].k)})();
const notify=()=>{for(const f of st.subs)try{f()}catch(e){}};
const online=()=>navigator.onLine!==false;
const isTO=v=>v===TO;

/* mirror */
const mGet=p=>kv.get('m',p);
const mPut=(p,d)=>kv.set('m',p,{d:clone(d),t:Date.now()});
async function cIndex(cp,id,add){const ids=(await kv.get('c',cp))||[];const i=ids.indexOf(id);if(add&&i<0)ids.push(id);if(!add&&i>=0)ids.splice(i,1);await kv.set('c',cp,ids)}
/* the newest local value of a path from the outbox, applied over `base` (undefined = nothing pending) */
function pending(p,base){let v=base,hit=false;for(const o of st.q)if(o.p===p){hit=true;v=o.op==='delete'?null:o.op==='set'?clone(o.d):{...(v||{}),...clone(o.d)}}return hit?{v}:null}

/* snapshots shaped like the real ones the modules use: exists, id, data(), docs, size, empty, forEach, metadata */
const dSnap=(id,d,cache)=>({exists:d!=null,id,data:()=>d==null?undefined:clone(d),metadata:{fromCache:!!cache,hasPendingWrites:st.q.some(o=>leaf(o.p)===id)}});
const cSnap=(docs,cache)=>({docs,size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f),metadata:{fromCache:!!cache}});

/* ---------- reads ---------- */
const rDoc=p=>{const db=st.real,i=p.lastIndexOf('/');return db.collection(p.slice(0,i)).doc(p.slice(i+1))};
function seen(ok){if(st.netOk!==ok){st.netOk=ok;notify()}if(ok&&st.q.length)flush()}
async function docGet(p){await ready;let err=null;
  if(st.real&&online()){const r=rDoc(p).get();
    try{const s=await race(r,T_READ);
      if(!isTO(s)){const d=s.exists?s.data():null;mPut(p,d);if(d!=null)cIndex(parent(p),leaf(p),true);seen(true);const pe=pending(p,d);return pe?dSnap(leaf(p),pe.v,false):s}
      r.then(s=>{mPut(p,s.exists?s.data():null);seen(true)}).catch(()=>{});err=new Error('timeout');seen(false)}
    catch(e){err=e}}
  const m=await mGet(p),pe=pending(p,m?m.d:undefined);
  if(!m&&!pe)throw err||new Error('offline: no copy of '+leaf(p)+' on this device');
  return dSnap(leaf(p),pe?pe.v:m.d,true)}
async function colGet(cp){await ready;let err=null,docs=null;
  if(st.real&&online()){const r=st.real.collection(cp).get();
    const store=s=>{const ids=[];for(const d of s.docs){ids.push(d.id);mPut(cp+'/'+d.id,d.data())}kv.set('c',cp,ids);return ids};
    try{const s=await race(r,T_READ);
      if(!isTO(s)){store(s);seen(true);docs=s.docs.map(d=>({id:d.id,d:d.data()}))}
      else{r.then(s=>{store(s);seen(true)}).catch(()=>{});err=new Error('timeout');seen(false)}}
    catch(e){err=e}}
  let cache=false;
  if(!docs){const ids=await kv.get('c',cp);if(!ids&&!st.q.some(o=>parent(o.p)===cp))throw err||new Error('offline: no copy of '+cp+' on this device');
    cache=true;docs=[];for(const id of ids||[]){const m=await mGet(cp+'/'+id);if(m&&m.d!=null)docs.push({id,d:m.d})}}
  /* lay local writes that have not reached the account yet over what came back */
  const by=new Map(docs.map(x=>[x.id,x.d]));
  for(const o of st.q)if(parent(o.p)===cp){const id=leaf(o.p),pe=pending(o.p,by.get(id));if(pe.v==null)by.delete(id);else by.set(id,pe.v)}
  return cSnap([...by].map(([id,d])=>dSnap(id,d,cache)),cache)}

/* ---------- writes: phone first, then the outbox ---------- */
async function write(p,op,d){await ready;d=clone(d);
  const m=await mGet(p),cur=pending(p,m?m.d:undefined),base=cur?cur.v:(m?m.d:null);
  const nv=op==='delete'?null:op==='set'?d:{...(base||{}),...d};
  await mPut(p,nv);await cIndex(parent(p),leaf(p),nv!=null);
  const o={k:++st.seq,p,op,d,t:Date.now(),n:0};LS.set('seq',st.seq);
  /* a set or delete replaces anything older for the same path still waiting */
  if(op!=='update')for(const x of st.q.filter(x=>x.p===p)){st.q.splice(st.q.indexOf(x),1);kv.del('q',x.k)}
  st.q.push(o);await kv.set('q',o.k,o);notify();flush();}
let retryT=null,backoff=5000;
async function flush(){if(st.flushing||!st.real||!st.q.length)return;if(!online()){notify();return}
  st.flushing=true;notify();let stop=false;
  try{while(st.q.length&&!stop){const o=st.q[0],ref=rDoc(o.p);
      let r;try{r=await race(o.op==='delete'?ref.delete():o.op==='update'&&ref.update?ref.update(o.d):ref.set(o.d),T_WRITE)}catch(e){r=e}
      if(r===TO||r instanceof Error){o.n++;
        if(r instanceof Error&&online()&&o.n>=6){/* the account keeps refusing this one: park it, don't block the rest */
          st.failed.push({p:o.p,op:o.op,t:o.t,e:String(r.message||r).slice(0,140)});st.failed=st.failed.slice(-20);LS.set('failed',st.failed);
          st.q.shift();kv.del('q',o.k);continue}
        kv.set('q',o.k,o);seen(false);stop=true;break}
      if(st.q[0]===o){st.q.shift();kv.del('q',o.k)}
      st.lastSync=Date.now();LS.set('lastSync',st.lastSync);st.netOk=true;backoff=5000}}
  finally{st.flushing=false;notify()}
  if(st.q.length){clearTimeout(retryT);retryT=setTimeout(flush,backoff);backoff=Math.min(backoff*2,120000)}}
addEventListener('online',()=>{backoff=5000;flush();notify()});addEventListener('offline',notify);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)flush()});
setInterval(()=>{if(st.q.length)flush()},45000);

/* web font without blocking the first paint on a weak signal (was a <link> in index.html) */
try{const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&display=swap';document.head.appendChild(l)}catch(e){}

/* ---------- wrapped namespaces ---------- */
function docRef(p){return{id:leaf(p),path:p,get:()=>docGet(p),set:d=>write(p,'set',d),update:d=>write(p,'update',d),delete:()=>write(p,'delete'),
  onSnapshot:(...a)=>st.real?rDoc(p).onSnapshot(...a):()=>{}}}
function colRef(cp){const real=()=>st.real&&st.real.collection(cp);const q=m=>(...a)=>{const r=real();if(!r)throw new Error('offline');return r[m](...a)};
  return{id:leaf(cp),path:cp,doc:id=>docRef(cp+'/'+id),get:()=>colGet(cp),where:q('where'),orderBy:q('orderBy'),limit:q('limit'),
    onSnapshot:(...a)=>real()?real().onSnapshot(...a):()=>{}}}
const wdb=Object.freeze({collection:colRef,doc:docRef,offline:true});
function attach(real){if(!real||st.real)return;st.real=real;notify();flush()}

let wrapped=null;
function wrap(orig){if(!orig||typeof orig.use!=='function'||orig.__ccOff)return orig;const use=orig.use.bind(orig);let dbP=null,userP=null;
  const w={use(name){
    if(name==='db')return dbP||(dbP=(async()=>{const p=use('db');p.then(attach,()=>{});
      const r=await race(p,T_USE);if(r&&!isTO(r)){attach(r);return wdb}
      /* no answer in time (or null): go on from the phone copy if this device has one, and attach the real db when it answers */
      if(LS.get('uid',null)&&(await kv.get('c',`data/users/${LS.get('uid')}/lists/sessions`)))return wdb;
      const r2=isTO(r)?await p:r;if(r2){attach(r2);return wdb}return r2})());
    if(name==='user')return userP||(userP=(async()=>{const p=use('user');const r=await race(p,T_USE);const real=isTO(r)?null:r;
      if(!real&&!LS.get('uid',null))return isTO(r)?await p:r;
      const u={};if(real)for(const k in real){const v=real[k];u[k]=typeof v==='function'?v.bind(real):v}
      u.id=async()=>{if(real){const id=await race(Promise.resolve().then(()=>real.id()),T_USE).catch(()=>TO);if(id&&!isTO(id)){LS.set('uid',id);return id}}return LS.get('uid',null)};
      if(real)p.then(()=>{},()=>{});return Object.freeze(u)})());
    return use(name)}};
  /* window.claude is a fixed property in the viewer, but its use member can be replaced: patch it in place (the namespaces it returns stay untouched) */
  try{orig.use=w.use;if(orig.use===w.use){try{Object.defineProperty(orig,'__ccOff',{value:true})}catch(e){}return wrapped=orig}}catch(e){}
  return wrapped=Object.freeze({...w,__ccOff:true})}
try{const c=window.claude;if(c){const w=wrap(c);if(w!==c)try{window.claude=w}catch(e){}}
  else{let v;Object.defineProperty(window,'claude',{configurable:true,enumerable:true,get:()=>v,set:x=>{v=wrap(x)}})}}
catch(e){console.warn('offline wrap unavailable',e)}
/* ---------- page files with a phone copy ---------- */
async function json(url){let err=null;
  if(online()){try{const r=await race(fetch(url),15000);if(!isTO(r)&&r.ok){const t=await r.text();kv.set('f',url,{t,at:Date.now()});return JSON.parse(t)}err=new Error(isTO(r)?'timeout':'HTTP '+r.status)}catch(e){err=e}}
  const c=await kv.get('f',url);if(c)return JSON.parse(c.t);throw err||new Error('offline')}

/* ---------- save for offline: read every list once so the phone holds a copy ---------- */
async function warm(onStep){const db=await window.claude?.use?.('db'),user=await window.claude?.use?.('user');const uid=user&&await user.id();
  const out=[];if(!db||!uid)throw new Error('Sign in to Claude to save your data.');
  try{const s=await json('data/courses.json');out.push(['Course maps',(s.courses||[]).length+' courses'])}catch(e){out.push(['Course maps','not saved: '+e.message])}
  onStep&&onStep(out);
  for(const l of LISTS){try{const s=await db.collection(`data/users/${uid}/lists/${l}`).get();out.push([l,s.size,s.metadata.fromCache])}catch(e){out.push([l,null])}onStep&&onStep(out)}
  for(const d of DOCS){try{const s=await db.collection(`data/users/${uid}`).doc(d).get();out.push([d,s.exists?1:0,s.metadata&&s.metadata.fromCache])}catch(e){out.push([d,null])}}
  try{navigator.storage&&navigator.storage.persist&&await navigator.storage.persist()}catch(e){}
  st.warmed={at:Date.now(),fresh:online()&&st.netOk,rows:out};LS.set('warmed',st.warmed);notify();return out}

window.__ccOff={json,warm,flush,state:st,pending:()=>st.q.length,onChange:f=>{st.subs.add(f);return()=>st.subs.delete(f)}};

/* first good connection of the day: save a copy in the background */
setTimeout(async()=>{const w=st.warmed;if(w&&new Date(w.at).toDateString()===new Date().toDateString()&&w.fresh)return;
  if(!online())return;try{await warm()}catch(e){}},20000);

/* ---------- UI ---------- */
const NAMES={homeputt:'Putting at home',coursegame:'Play a course',rangemix:'Mixed range sessions',focus:'Four-week focus',focuscheck:'Weekly check-ins',routine:'Shot routine',lessons:'Lessons',dblcheck:'Double checks',partygames:'Partner games',sessions:'TrackMan sessions',courses:'Your own course maps',rounds18b:'18Birdies rounds',courserounds:'TrackMan course rounds',putts:'Putting log',shots:'Logged shots',
  greens:'Green notes',plans:'Game plan notes',liverounds:'Today rounds and scores',practice:'Practice weeks',grass:'Grass-day carries',swing:'Swing notes',swingdone:'Swing drills done',swingdrift:'Swing drift analyses',
  holeimg:'Hole images',puttwarm:'Putting warm-ups',holetalk:'Caddie chat',caddie:'Caddie brief',geofix:'Hole fixes by GPS',prefs:'Profile',oncourse:'On-course carries',goal:'Handicap goal'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ago=t=>{if(!t)return'never';const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})};
function status(){const n=st.q.length;
  if(!online())return{k:'off',t:n?`Offline · ${n} waiting`:'Offline',s:'No signal. The caddie keeps working from the copy on this device'+(n?`; ${n} change${n>1?'s':''} will sync when you get a signal.`:'.')};
  if(!st.netOk)return{k:'weak',t:n?`Weak signal · ${n} waiting`:'Weak signal',s:'Your account is slow to answer, so the caddie is using the copy on this device'+(n?` and holding ${n} change${n>1?'s':''} to sync.`:'.')};
  if(n)return{k:'sync',t:st.flushing?`Syncing ${n}…`:`${n} to sync`,s:`${n} change${n>1?'s':''} saved on this device, sending to your account now.`};
  return{k:'ok',t:'Offline ready',s:'Online. Everything you have saved is in your account.'}}
function boot(){
  document.head.insertAdjacentHTML('beforeend',`<style>
.offPill{display:none;align-items:center;gap:8px;width:100%;margin:0 0 10px;padding:8px 12px;border:0;border-radius:12px;background:var(--soft);color:var(--ink);font-size:14px;font-weight:500;cursor:pointer;text-align:left}
.offPill i,.offBtn i,.offDlg .dot{width:8px;height:8px;border-radius:50%;background:var(--mute);display:inline-block;flex:none}
.offPill[data-k=off] i,.offBtn[data-k=off] i,.offDlg .dot[data-k=off]{background:#C0533A}
.offPill[data-k=weak] i,.offBtn[data-k=weak] i,.offDlg .dot[data-k=weak],.offPill[data-k=sync] i,.offBtn[data-k=sync] i,.offDlg .dot[data-k=sync]{background:#D49A2A}
.offBtn[data-k=ok] i,.offDlg .dot[data-k=ok]{background:#4F8A5B}
.rail .offBtn{display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:auto;padding:10px 4px;min-height:0;border:0;border-radius:14px;background:transparent;color:var(--mute);font-size:12px;line-height:1.2;text-align:center;cursor:pointer}
.rail .offBtn:hover{background:var(--soft)}
@media(max-width:900px){.mc .offPill:not([data-k=ok]){display:flex}.rail .offBtn{display:none}}
.offDlg{padding:0;border:0;border-radius:22px;width:min(460px,100vw);max-width:100vw;max-height:100dvh;background:var(--bg);color:var(--ink);overflow:auto}
.offDlg::backdrop{background:rgba(0,0,0,.4)}
.offDlg .in{padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px))}
.offDlg h3{font-size:20px;font-weight:600;margin:0 0 6px;line-height:1.25}
.offDlg h4{font-size:15px;font-weight:600;margin:18px 0 6px}
.offDlg p{margin:0 0 10px;font-size:15px}.offDlg .muted{color:var(--mute);font-size:14px}
.offDlg .stat{display:flex;gap:10px;align-items:baseline;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:12px 0}
.offDlg .stat .dot{transform:translateY(-1px)}
.offDlg ul{margin:0;padding:0;list-style:none;font-size:14px}
.offDlg li{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--line)}
.offDlg li b{font-weight:500}.offDlg li span{color:var(--mute);text-align:right;font-variant-numeric:tabular-nums}
.offDlg ol{margin:0;padding-left:20px;font-size:14px}.offDlg ol li{display:list-item;border:0;padding:3px 0}
.offDlg .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
@media(max-width:520px){.offDlg{border-radius:22px 22px 0 0;margin:auto 0 0;width:100vw}}
</style>`);
  document.body.insertAdjacentHTML('beforeend',`<dialog class="offDlg" id="offDlg" aria-labelledby="offT"><div class="in">
<h3 id="offT">Play without signal</h3>
<div class="stat" role="status"><span class="dot" id="offDot"></span><div><b id="offSt"></b><div class="muted" id="offSs"></div></div></div>
<h4>Saved on this device</h4><ul id="offList"></ul>
<div class="row"><button class="btn pri" id="offWarm">Save for offline now</button><button class="btn" id="offSync" hidden>Sync now</button><button class="btn" id="offClose">Done</button></div>
<h4>Before you tee off</h4>
<ol><li>Open Course Caddie at the clubhouse with a signal, pick the course and tees, and tap Save for offline now.</li>
<li>Leave it open: switch apps if you like, but don't close the tab or swipe Claude away.</li>
<li>Shots, scores, putts and green notes you log with no signal stay on this device and sync on their own when a bar comes back.</li></ol>
<h4>What still needs a signal</h4>
<ol><li>Opening the app from scratch. Claude can't keep the page itself on the phone, so if it is closed, or the phone reloads it with no signal at all, it won't open until you get one bar. With a weak signal it now starts from the copy here instead of waiting.</li>
<li>Seeing changes made on another device, and Claude reading your round, until this one syncs.</li></ol>
<p class="muted" id="offFail"></p>
</div></dialog>`);
  const Q=s=>document.querySelector(s),dlg=Q('#offDlg');
  const pill=document.createElement('button');pill.className='offPill';pill.id='offPill';pill.innerHTML='<i></i><span></span>';
  const mc=Q('#mc');if(mc)mc.insertBefore(pill,mc.firstChild);
  const db2=document.createElement('button');db2.className='offBtn';db2.id='offBtn';db2.title='What works with no signal, and what is waiting to sync';db2.innerHTML='<i></i><span></span>';
  const rail=Q('nav.rail');if(rail)rail.appendChild(db2);
  const li=Q('#mcMenu [data-go="plan"]')?.closest('li');if(li)li.insertAdjacentHTML('afterend','<li><button data-off="1">Play without signal <span id="offMenuNm"></span></button></li>');
  const open=()=>{dlg.showModal?dlg.showModal():dlg.setAttribute('open','');render()};
  pill.onclick=open;db2.onclick=open;
  Q('#mcMenu')?.addEventListener('click',e=>{if(!e.target.closest('[data-off]'))return;Q('#mcMenu').close();open()});
  Q('#offClose').onclick=()=>dlg.close?dlg.close():dlg.removeAttribute('open');
  Q('#offSync').onclick=()=>{backoff=5000;flush()};
  Q('#offWarm').onclick=async()=>{const b=Q('#offWarm');b.disabled=true;b.textContent='Saving…';
    try{await warm(()=>{});b.textContent='Saved'}catch(e){b.textContent='Could not save';Q('#offFail').textContent=e.message}
    setTimeout(()=>{b.disabled=false;b.textContent='Save for offline now'},2500);render()};
  function render(){const s=status();
    for(const el of[pill,db2]){el.dataset.k=s.k;el.querySelector('span').textContent=el===db2&&s.k==='ok'?'Offline ready':s.t}
    const m=Q('#offMenuNm');if(m)m.textContent=s.k==='ok'?'':s.t;
    if(!dlg.open)return;
    Q('#offDot').dataset.k=s.k;Q('#offSt').textContent=s.t;Q('#offSs').textContent=s.s+(st.lastSync?` Last sync ${ago(st.lastSync)}.`:'');
    Q('#offSync').hidden=!st.q.length||!online();
    const w=st.warmed,rows=(w&&w.rows)||[];
    const course=window.__cc&&window.__cc.S&&window.__cc.S.course;
    let h=course?`<li><b>Course you're playing</b><span>${esc(course.name)}</span></li>`:'';
    if(!rows.length)h+='<li><b>Nothing saved yet</b><span>tap Save for offline now</span></li>';
    for(const[k,n]of rows){if(k==='Course maps'){h+=`<li><b>Course maps</b><span>${esc(n)}</span></li>`;continue}
      if(n===0||n==null&&!NAMES[k])continue;h+=`<li><b>${esc(NAMES[k]||k)}</b><span>${n==null?'not saved':DOCS.includes(k)?'saved':esc(n)}</span></li>`}
    if(w)h+=`<li><b>Saved</b><span>${esc(ago(w.at))}${w.fresh?'':' (from the last copy)'}</span></li>`;
    Q('#offList').innerHTML=h;
    Q('#offFail').textContent=st.failed.length?`${st.failed.length} change${st.failed.length>1?'s were':' was'} refused by your account and kept out of the queue (latest: ${st.failed[st.failed.length-1].e}).`:'';}
  st.subs.add(render);render();setInterval(render,30000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
