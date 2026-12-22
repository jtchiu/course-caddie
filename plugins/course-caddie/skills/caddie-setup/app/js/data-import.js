/* One-step data import. One picker (or a drop anywhere on the page) takes every file at once:
   TrackMan range sessions (.csv), TrackMan course rounds (.csv, shot by shot), the 18Birdies archive (.json)
   and .zip files holding any of them. Each file is recognised by what is inside it, not by its name, and handed to the
   importer that already exists for it (#csvIn, #trIn, #b18In), so parsing, de-duplication and saving stay in one place.
   The card at the top of Data lists what each file added. */
(()=>{
const Q=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KIND={tm:'TrackMan range session',tr:'TrackMan course rounds',b18:'18Birdies archive',tmx:'TrackMan export',sd:'Swing analysis'};

const css=`
#dimCard{margin-bottom:20px}
#dimCard h3{margin:0 0 4px}
.dimDrop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:150px;margin-top:12px;padding:20px;border:1.5px dashed var(--line);border-radius:16px;text-align:center;cursor:pointer;transition:border-color .15s,background .15s}
.dimDrop:hover,.dimDrop.on{border-color:var(--acc);background:var(--soft)}
.dimDrop .muted{margin:0;font-size:14px}
.dimDrop:focus-within{outline:2px solid var(--acc);outline-offset:2px}
.dimList{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:6px}
.dimList li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 10px;align-items:baseline;padding:10px 12px;border-radius:12px;background:var(--soft);font-size:15px}
.dimList li[hidden]{display:none}
.dimList .pill{background:var(--panel);white-space:nowrap}
.dimList .f{overflow-wrap:anywhere}
.dimList .r{grid-column:2;color:var(--mute);font-size:14px}
.dimSum{margin:12px 0 0;font-weight:500}
.dimNext{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
@media(max-width:600px){.dimList li{grid-template-columns:minmax(0,1fr)}.dimList .r{grid-column:1}.dimList .pill{justify-self:start}.dimDrop{min-height:110px}}
.dimMore{margin-top:10px;font-size:15px}.dimMore summary{cursor:pointer;padding:6px 0;width:max-content}
#dimHelp{margin-top:12px;font-size:14px;color:var(--mute)}
#dimHelp summary{cursor:pointer;padding:6px 0;width:max-content;color:var(--ink)}
#dimHelp li{margin:6px 0}
#dimOver{position:fixed;inset:0;z-index:50;display:none;align-items:center;justify-content:center;background:var(--over);pointer-events:none}
#dimOver.on{display:flex}
#dimOver div{padding:28px 36px;border:2px dashed var(--acc);border-radius:24px;background:var(--panel);font-size:20px;font-weight:600}
`;
document.head.insertAdjacentHTML('beforeend',`<style id="dimCss">${css}</style>`);

/* ---------- the card ---------- */
const host=Q('#data .wrap');
if(host&&!Q('#dimCard'))host.insertAdjacentHTML('afterbegin',`<div class="card" id="dimCard">
  <h3>Import your data</h3>
  <p class="muted" style="margin:0">Add everything in one go: TrackMan session CSVs, TrackMan course rounds and your 18Birdies archive, or a .zip with all of them. Each file is recognised by what's inside it, and anything you already imported is skipped.</p>
  <label class="dimDrop" id="dimDrop" for="dimIn">
    <span class="btn pri" style="display:inline-flex;align-items:center">Choose files</span>
    <p class="muted">or drop them anywhere on this page</p>
    <input id="dimIn" type="file" multiple accept=".csv,.json,.zip,.txt,image/*,text/csv,application/json,application/zip" style="position:absolute;width:1px;height:1px;opacity:0">
  </label>
  <div id="dimOut" aria-live="polite"></div>
  <details id="dimHelp"><summary>Which files to grab</summary><ul>
    <li><b>TrackMan, everything at once:</b> the <i>TrackMan_all_&lt;date&gt;.zip</i> that <i>Get all your TrackMan data</i> below saves: every range session and every course round.</li>
    <li><b>TrackMan range sessions, one at a time:</b> the CSV you export for a single practice session (TrackMan names them like <i>ShotData_2026-08-11.csv</i>). Pick all of them at once. Rows marked Average are skipped.</li>
    <li><b>TrackMan course rounds:</b> a shot-by-shot CSV of your rounds (columns round, course, hole, par, shot, club, distance, lie and distance left).</li>
    <li><b>18Birdies:</b> the .json file from your 18Birdies data archive. Import a newer archive any time: only new rounds are added.</li>
    <li><b>Swing analyses:</b> the .json files the Course Caddie MCP server saves in <i>.course-caddie/analyses</i> in your home folder. They show under My game, Practice, Swing drift.</li>
    <li>A .zip of any of these works too, so you can drop one bundle.</li>
  </ul></details>
</div>`);
const overlay=document.createElement('div');overlay.id='dimOver';overlay.innerHTML='<div>Drop to import</div>';document.body.appendChild(overlay);

/* ---------- zip: read the central directory, inflate with the browser's own DecompressionStream ---------- */
async function unzip(file){
  const b=new Uint8Array(await file.arrayBuffer()),dv=new DataView(b.buffer);let e=-1;
  for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw new Error('not a zip file');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const out=[],td=new TextDecoder();
  for(let k=0;k<n;k++){
    if(dv.getUint32(p,true)!==0x02014b50)break;
    const meth=dv.getUint16(p+10,true),csz=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const name=td.decode(b.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
    if(name.endsWith('/')||/(^|\/)(__MACOSX|\.)/.test(name))continue;
    const ds=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true),raw=b.subarray(ds,ds+csz);let data;
    if(meth===0)data=raw;
    else if(meth===8&&typeof DecompressionStream!=='undefined')data=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else{out.push({skip:name.split('/').pop(),why:'packed in a way this browser can\'t open; unzip it and pick the files'});continue}
    out.push(new File([data],name.split('/').pop()))}
  return out}

/* ---------- what is this file? ---------- */
async function classify(f){
  const t=(await f.text()).replace(/^﻿/,'');const s=t.trimStart();
  if(/^TrackMan export details/.test(s))return'tmx';
  if(s[0]==='{'||s[0]==='['){try{const j=JSON.parse(t),md=j&&(j.myData||j);if(Array.isArray(md?.activityData?.rounds))return'b18';if(window.__ccDrift?.has?.(j))return'sd'}catch(e){}return null}
  const lines=s.split(/\r?\n/).slice(0,6).map(l=>l.toLowerCase().split(',').map(c=>c.trim().replace(/^"|"$/g,'')));
  const h=lines[0]||[];if(['round','course','hole','shot','club'].every(k=>h.includes(k)))return'tr';
  if(lines.some(r=>r.includes('club')&&r.some(c=>c.includes('carry'))))return'tm';
  return null}

/* ---------- hand files to the importers that already exist ---------- */
const msgs=sel=>[...document.querySelectorAll(sel+' .msg')].map(m=>m.textContent.trim());
function waitMsg(sel,ms=60000){const el=Q(sel);if(!el)return Promise.resolve();return new Promise(res=>{const done=()=>{ob.disconnect();clearTimeout(t);res()};const ob=new MutationObserver(done);ob.observe(el,{childList:true,subtree:true,characterData:true});const t=setTimeout(done,ms)})}
function setFiles(inp,files){const dt=new DataTransfer();for(const f of files)dt.items.add(f);inp.files=dt.files}
/* range sessions pulled by the TrackMan bookmark are converted from TrackMan's metric data, so a session already imported
   from TrackMan's own CSV can differ by a tenth of a yard: match those by date, club and carry within 0.6 yd instead */
async function rangeDup(f){
  if(!/^TrackMan_range_/i.test(f.name))return null;const S=window.__cc&&window.__cc.S;if(!S||!S.imported||!S.imported.length)return null;
  const L=(await f.text()).split(/\r?\n/),hi=L.findIndex(l=>/(^|,)Club(,|$)/.test(l)&&/Carry/.test(l));if(hi<0)return null;
  const h=L[hi].split(','),ci=h.indexOf('Club'),ca=h.findIndex(x=>/^Carry/.test(x)),di=h.indexOf('Date');
  const rows=L.slice(hi+1).filter(Boolean).map(l=>l.split(','));if(!rows.length)return null;const date=rows[0][di];
  for(const s of S.imported){if(s.date!==date)continue;const pool=s.shots.map(r=>[r[0],r[1]]);let hit=0;
    for(const r of rows){const k=pool.findIndex(p=>p[0]===r[ci]&&Math.abs(p[1]-(+r[ca]))<=0.6);if(k>=0){hit++;pool.splice(k,1)}}
    if(hit>=rows.length*0.8)return s.file||s.date}
  return null}
async function runTM(files){const inp=Q('#csvIn');if(!inp?.onchange)return files.map(f=>`${f.name}: couldn't import (TrackMan import not found)`);
  const keep=[],pre=[];for(const f of files){let d=null;try{d=await rangeDup(f)}catch(e){}if(d)pre.push(`${f.name}: already imported (same session as ${d})`);else keep.push(f)}
  if(!keep.length)return pre;
  await inp.onchange({target:{files:keep,value:''}});return pre.concat(msgs('#importMsg'))}
async function runTR(files){const inp=Q('#trIn');if(!inp)return files.map(f=>`${f.name}: couldn't import (course-round import not found)`);
  const w=waitMsg('#trMsg');setFiles(inp,files);inp.dispatchEvent(new Event('change',{bubbles:true}));await w;return msgs('#trMsg')}
async function runB18(files){const inp=Q('#b18In'),out=[];if(!inp?.onchange)return files.map(f=>`${f.name}: couldn't import (18Birdies import not found)`);
  for(const f of files){await inp.onchange({target:{files:[f],value:''}});out.push(...msgs('#b18Msg'))}return out}

let busy=false;
async function importAll(list){
  if(busy||!list.length)return;
  /* pictures are scorecards: js/double-check.js reads them, and any other files carry on here */
  const pics=list.filter(f=>/^image\//.test(f.type));if(pics.length&&window.__ccDouble){window.__ccDouble.add(pics);list=list.filter(f=>!pics.includes(f));if(!list.length)return}
  busy=true;const out=Q('#dimOut');
  if(document.querySelector('nav [data-tab=data]')?.getAttribute('aria-selected')!=='true')document.querySelector('nav [data-tab=data]')?.click();
  Q('#dimCard')?.scrollIntoView({block:'start',behavior:'smooth'});
  out.innerHTML='<div class="msg">Reading your files…</div>';
  const groups={tm:[],tr:[],b18:[],tmx:[],sd:[]},skipped=[],seen=new Set();
  try{
    let files=[];for(const f of list){if(/\.zip$/i.test(f.name)||f.type==='application/zip'||f.type==='application/x-zip-compressed'){try{for(const x of await unzip(f)){if(x.skip)skipped.push([x.skip,x.why]);else files.push(x)}}catch(e){skipped.push([f.name,`couldn't open the zip (${e.message})`])}}else files.push(f)}
    for(const f of files){const key=f.name+'|'+f.size;if(seen.has(key))continue;seen.add(key);
      let k=null;try{k=await classify(f)}catch(e){}
      if(k)groups[k].push(f);else skipped.push([f.name,/\.(csv|json|txt)$/i.test(f.name)?'not a TrackMan or 18Birdies file':'not a file this app reads'])}
    const res=[],step=(t)=>{out.innerHTML=`<div class="msg">${esc(t)}</div>`};
    for(const f of groups.tmx){const t=await f.text();window.__ccTmx=t;const why=(t.match(/^result: (.*)$/m)||[])[1]||'none found';res.push(['tmx',[`${f.name}: no TrackMan practice sessions came in (${why}). Tap Copy export details and send them to Claude.`]])}
    if(groups.tm.length){step(`Importing ${groups.tm.length} TrackMan session${groups.tm.length>1?'s':''}…`);res.push(['tm',await runTM(groups.tm)])}
    if(groups.tr.length){step('Importing TrackMan course rounds…');res.push(['tr',await runTR(groups.tr)])}
    if(groups.b18.length){step('Importing 18Birdies rounds (this can take a minute the first time)…');res.push(['b18',await runB18(groups.b18)])}
    if(groups.sd.length){step('Adding swing analyses…');res.push(['sd',await window.__ccDrift.importFiles(groups.sd)])}/* js/swing-drift.js */
    try{window.__ccRefresh?.()}catch(e){console.warn(e)}
    render(res,skipped)}
  catch(e){out.innerHTML=`<div class="msg">Import stopped: ${esc(e.message)}</div>`}
  finally{busy=false}}

function render(res,skipped){
  const items=[];let shots=0,tr=0,b18=0,trU=0,sd=0;
  for(const[k,ms]of res)for(const m of ms){const i=m.indexOf(': ');const f=i>0?m.slice(0,i):'',r=i>0?m.slice(i+2):m;
    if(k==='tm'){const x=r.match(/^(\d+) shots added/);if(x)shots+=+x[1]}
    if(k==='tr'){const x=r.match(/^(\d+) rounds? added/);if(x)tr+=+x[1];const u=r.match(/(\d+) updated/);if(u)trU+=+u[1]}
    if(k==='b18'){const x=r.match(/^(\d+) new round/);if(x)b18+=+x[1]}
    if(k==='sd'){const x=r.match(/^(\d+) swing analys/);if(x)sd+=+x[1]}
    items.push(`<li><span class="pill">${KIND[k]}</span><span class="f">${esc(f||'')}</span><span class="r">${esc(r)}</span></li>`)}
  for(const[f,why]of skipped)items.push(`<li><span class="pill">Skipped</span><span class="f">${esc(f)}</span><span class="r">${esc(why)}</span></li>`);
  const parts=[];if(shots)parts.push(`${shots} TrackMan shots`);if(tr)parts.push(`${tr} course round${tr>1?'s':''}`);if(b18)parts.push(`${b18} 18Birdies round${b18>1?'s':''}`);if(sd)parts.push(`${sd} swing analys${sd>1?'es':'is'}`);
  const upd=trU?` Updated ${trU} course round${trU>1?'s':''} you had already.`:'';
  const sum=parts.length?`Added ${parts.join(', ').replace(/, ([^,]*)$/,' and $1')}.${upd}`:res.length?(trU?`Updated ${trU} course round${trU>1?'s':''} you had already; nothing new.`:'Nothing new: everything in these files was already imported.'):'No TrackMan or 18Birdies data found in these files.';
  const next=[];if(shots||res.some(r=>r[0]==='tm'))next.push('<button type="button" class="btn" data-dim-go="bag">See my bag</button>');if(tr||b18||res.some(r=>r[0]!=='tm'))next.push('<button type="button" class="btn" data-dim-go="game">See my game</button>');
  if(res.length)next.push('<button type="button" class="btn" data-dim-go="play">Go play</button>');
  if(res.some(r=>r[0]==='tmx'))next.push('<button type="button" class="btn" data-dim-tmx>Copy export details</button>');
  const list=`<ul class="dimList">${items.join('')}</ul>`;
  Q('#dimOut').innerHTML=`<p class="dimSum">${esc(sum)}</p>${next.length?`<div class="dimNext">${next.join('')}</div>`:''}${items.length>4?`<details class="dimMore"><summary>What each of the ${items.length} files added</summary>${list}</details>`:list}`}

/* ---------- wiring ---------- */
const inp=Q('#dimIn');if(inp)inp.addEventListener('change',e=>{const fs=[...e.target.files];e.target.value='';importAll(fs)});
document.addEventListener('click',async e=>{const x=e.target.closest('[data-dim-tmx]');if(x){try{await navigator.clipboard.writeText(window.__ccTmx||'');x.textContent='Copied. Paste it to Claude.'}catch(_){x.textContent='Copy blocked: open the .txt from the zip instead'}return}
  const g=e.target.closest('[data-dim-go]');if(g){document.querySelector(`nav [data-tab=${g.dataset.dimGo}]`)?.click();window.scrollTo(0,0);return}
  const b=e.target.closest('[data-act=import]');if(b&&inp){e.preventDefault();e.stopImmediatePropagation();inp.click()}},true);/* every "Import" prompt opens the one picker */
const hasFiles=e=>[...(e.dataTransfer?.types||[])].includes('Files');let depth=0;
window.addEventListener('dragenter',e=>{if(!hasFiles(e))return;e.preventDefault();depth++;overlay.classList.add('on');Q('#dimDrop')?.classList.add('on')});
window.addEventListener('dragover',e=>{if(hasFiles(e))e.preventDefault()});
window.addEventListener('dragleave',e=>{if(!hasFiles(e))return;if(--depth<=0){depth=0;overlay.classList.remove('on');Q('#dimDrop')?.classList.remove('on')}});
window.addEventListener('drop',e=>{if(!hasFiles(e))return;e.preventDefault();depth=0;overlay.classList.remove('on');Q('#dimDrop')?.classList.remove('on');importAll([...e.dataTransfer.files])});
window.__ccImport={importAll,classify,unzip};
})();
