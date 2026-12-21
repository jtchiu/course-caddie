/* Swing notes: the golfer's swing videos and pictures, with Claude's critique of each against TrackMan and drills to tick off.
   One document per swing in data/users/<id>/lists/swing. It is made here ("Add a swing", critique by js/swing-coach.js) or
   by Claude in a chat (Course Caddie plugin, caddie-swing skill). The files are artifact assets (assets capability);
   the document keeps only their ids in media: [{id, type: 'video'|'image', name}]. Only people who can edit the artifact
   can upload, so the add form stays hidden for everyone else. */
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const week=(t=new Date())=>{const d=new Date(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())),n=d.getUTCDay()||7;d.setUTCDate(d.getUTCDate()+4-n);
  const y=new Date(Date.UTC(d.getUTCFullYear(),0,1));return d.getUTCFullYear()+'-W'+String(Math.ceil(((d-y)/864e5+1)/7)).padStart(2,'0')};
const W={notes:[],done:{},db:null,uid:null,all:false,assets:null,coach:false,busy:null,ctl:null,form:false,msg:{}};
try{W.done=JSON.parse(localStorage.getItem('cc_swdone')||'{}')}catch(e){}
try{W.notes=JSON.parse(localStorage.getItem('cc_swing')||'[]')}catch(e){}
{const st=document.createElement('style');st.textContent=`
#swCard .swn{border-top:1px solid var(--line);padding-top:14px;margin-top:14px}
#swCard .swn:first-of-type{border-top:0;margin-top:6px;padding-top:0}
#swCard .swh{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}
#swCard .swh b{font-size:16px}
#swCard ul{margin:8px 0;padding-left:18px}#swCard li{margin-bottom:4px}
#swCard .swfix{margin:8px 0 0;padding:10px 12px;border-radius:12px;background:var(--soft)}
#swCard .swrow{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:8px}
#swCard label.swck{display:inline-flex;gap:8px;align-items:center;min-height:44px;cursor:pointer}
#swCard label.swck input{width:20px;height:20px}
#swCard .swlim{font-size:13px;color:var(--mute);margin:6px 0 0}
#swCard .swmed{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;margin-top:10px}
#swCard .swm video,#swCard .swm img{display:block;width:100%;max-height:min(60vh,460px);object-fit:contain;background:#000;border-radius:12px}
#swCard .swm .swpic{display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in}
#swCard .swctl{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}#swCard .swctl .btn{padding:8px 12px}
#swCard .swgone{padding:18px 14px;border:1px dashed var(--line);border-radius:12px;color:var(--mute);font-size:14px}
#swCard .swt{border:0;background:none;padding:6px 4px;margin:-6px 0;color:var(--acc);text-decoration:underline;text-underline-offset:3px;cursor:pointer;font-weight:500}
#swCard h4{margin:14px 0 0;font-size:15px;font-weight:600}
#swCard .swbet{display:block;margin-top:2px}
#swCard .swdr{margin:8px 0 0;padding:10px 12px;border-radius:12px;background:var(--soft)}
#swCard .swmsg{margin:8px 0 0}#swCard .swmsg:empty{display:none}
#swForm{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:12px;margin:12px 0 4px;padding:14px;border:1px solid var(--line);border-radius:14px}
#swForm label{display:flex;flex-direction:column;gap:4px;font-size:14px;color:var(--mute)}
#swForm input,#swForm select,#swForm textarea{width:100%;color:var(--ink)}
#swForm input[type=date]{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:8px 12px;min-height:44px}
#swForm textarea{font:16px/1.4 Geist,system-ui,sans-serif;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-height:72px;resize:vertical}
#swForm .w{grid-column:1/-1}#swForm .swrow{margin:0}
#swBig{border:0;padding:0;background:#000;max-width:96vw;max-height:94vh;border-radius:12px}#swBig img{display:block;max-width:96vw;max-height:94vh}#swBig::backdrop{background:rgba(0,0,0,.75)}
#swCard .btn[hidden],#swCard .swn[hidden],#swForm[hidden]{display:none}`;document.head.appendChild(st)}
function ensure(){let c=$('#swCard');if(c)return c;const after=$('#gBody');if(!after)return null;/* beside #gBody, which is hidden until 18Birdies rounds exist */
  c=document.createElement('div');c.className='card';c.id='swCard';c.style.marginTop='16px';
  c.innerHTML='<h3 style="margin:0">Swing notes</h3><div id="swAdd"></div><div id="swBody"></div>';after.after(c);return c}
const VIEW={dtl:'Down the line',fo:'Face on'};
const CONF={likely:'TrackMan backs it',watch:'Worth watching'};
const POSN={address:'Address',takeaway:'Takeaway',top:'Top',downswing:'Downswing',impact:'Impact',finish:'Finish'};
const club=c=>String(c||'').replace(/(\d+)(Iron|Wedge|Wood|Hybrid)/,'$1 $2').replace(/PitchingWedge/,'Pitching wedge').replace(/(\d+) (Iron|Wedge|Wood|Hybrid)/,(m,a,b)=>a+' '+b.toLowerCase());
function tmLine(t){if(!t)return'';const f=(k,l,u='°')=>t[k]==null?'':`${l} ${t[k]>0?'+':''}${t[k]}${u}`;
  return[f('face','face'),f('path','path'),f('f2p','face-to-path'),f('attack','attack')].filter(Boolean).join(' · ')+(t.shots?` over ${t.shots} shots`:'')}
const okId=id=>/^[\w-]{8,64}$/.test(String(id||''));
const media=n=>(Array.isArray(n.media)?n.media:[]).filter(m=>m&&okId(m.id));
const url=id=>'/_blob/'+id;
const mmss=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`;
<<<<<<< HEAD
/* the video the critique was read from: its times and marks belong to this one */
const clipOf=n=>{const V=media(n).filter(m=>m.type==='video');return V.find(m=>m.id===n.clip)||V[0]};
function mediaHtml(n){const M=media(n);if(!M.length)return'';return`<div class="swmed">${M.map(m=>`<div class="swm" data-mid="${esc(m.id)}">${m.type==='video'
  ?`<div class="swv"><video controls playsinline preload="metadata" src="${url(m.id)}#t=0.1" aria-label="Swing video"></video></div>${m===clipOf(n)&&window.__ccOver?window.__ccOver.html(n):''}<div class="swctl"><button class="btn" type="button" data-swstep="-1" aria-label="Back one frame">‹ Frame</button><button class="btn" type="button" data-swstep="1" aria-label="Forward one frame">Frame ›</button><button class="btn" type="button" data-swslow aria-pressed="false">Slow motion</button>${W.assets?'<button class="btn" type="button" data-swrm>Remove video</button>':''}</div>`
=======
function mediaHtml(n){const M=media(n);if(!M.length)return'';return`<div class="swmed">${M.map(m=>`<div class="swm" data-mid="${esc(m.id)}">${m.type==='video'
  ?`<video controls playsinline preload="metadata" src="${url(m.id)}#t=0.1" aria-label="Swing video"></video><div class="swctl"><button class="btn" type="button" data-swstep="-1" aria-label="Back one frame">‹ Frame</button><button class="btn" type="button" data-swstep="1" aria-label="Forward one frame">Frame ›</button><button class="btn" type="button" data-swslow aria-pressed="false">Slow motion</button>${W.assets?'<button class="btn" type="button" data-swrm>Remove video</button>':''}</div>`
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
  :`<button class="swpic" type="button" data-swbig aria-label="Open picture"><img src="${url(m.id)}" alt="${esc(m.name||'Swing picture')}" loading="lazy"></button>${W.assets?'<div class="swctl"><button class="btn" type="button" data-swrm>Remove picture</button></div>':''}`}</div>`).join('')}</div>`}
const at=(n,f)=>typeof f.t==='number'&&media(n).some(m=>m.type==='video')?` <button class="swt num" type="button" data-swseek="${f.t}" aria-label="Show this moment in the video">${mmss(f.t)}</button>`:'';
function critHtml(n){const F=(n.findings||[]).slice(0,4),G=(n.strengths||[]).slice(0,3),D=(n.drills&&n.drills.length?n.drills:n.drill?[n.drill]:[]).slice(0,3),li=f=>`<li>${f.pos?`<b>${esc(POSN[f.pos]||f.pos)}.</b> `:''}${esc(f.text)}${at(n,f)}${f.better?`<span class="swbet"><b>Instead:</b> ${esc(f.better)}</span>`:''}${f.conf?` <span class="pill">${esc(CONF[f.conf]||f.conf)}</span>`:''}</li>`;
  return(G.length?`<h4>What to keep</h4><ul>${G.map(li).join('')}</ul>`:'')
    +(F.length?`${G.length?'<h4>What to improve</h4>':''}<ul>${F.map(li).join('')}</ul>`:'')
    +(n.fix?`<div class="swfix"><b>${G.length?'Work on this first':'Fix'}:</b> ${esc(n.fix)}</div>`:'')
    +(D.length?`<h4>${D.length>1?'Drills':'Drill'}</h4>${D.map(d=>`<div class="swdr"><b>${esc(d.name||'Drill')}.</b> ${esc(d.how||'')}${d.goal?`<div class="muted">Goal: ${esc(d.goal)}</div>`:''}${d.for?`<div class="muted">For: ${esc(d.for)}</div>`:''}</div>`).join('')}`:'')
    +(n.next?`<p style="margin:10px 0 0"><b>Film next:</b> ${esc(n.next)}</p>`:'')}
const hasCrit=n=>!!(n.fix||(n.findings||[]).length);
function render(){const c=ensure();if(!c)return;const b=$('#swBody'),wk=week(),dn=W.done[wk]||[];addUi();
  const N=W.notes.slice().sort((a,z)=>String(z.date).localeCompare(String(a.date))||(z.ts||0)-(a.ts||0));
  c.classList.toggle('is-empty',!N.length&&!W.assets);
  if(!N.length){b.innerHTML=`<p class="empty-note" style="margin-top:8px">Your swing videos and pictures, with Claude's critique against your TrackMan numbers: what to keep, what to improve and drills for it. ${W.assets?'Film one swing in slow motion, down the line or face on, with your whole body in view, then add it above.':'Film one swing in slow motion, send it to Claude with the Course Caddie plugin and ask it to check your swing; the note lands here.'}</p>`;return}
  const show=W.all?N:N.slice(0,2);
  b.innerHTML=`<p class="muted" style="margin:6px 0 0">Claude reads still frames, not the moving video. Face, path and attack angle come from TrackMan.</p>`+show.map(n=>{const id=n.id,on=dn.includes(id),tm=tmLine(n.tm),busy=W.busy===id,crit=hasCrit(n);
    return`<div class="swn" data-note="${esc(id)}"><div class="swh"><b>${esc(club(n.club)||'Swing')}</b><span class="muted">${esc(VIEW[n.view]||n.view||'')}</span><span class="muted num">${esc(n.date||'')}</span></div>
    ${n.summary?`<div style="margin-top:4px">${esc(n.summary)}</div>`:''}
    ${mediaHtml(n)}
    ${tm?`<div class="swrow"><span class="pill num">TrackMan: ${esc(tm)}</span>${n.tm&&n.tm.miss?`<span class="muted">${esc(n.tm.miss)}</span>`:''}</div>`:''}
    ${critHtml(n)}
    <p class="swmsg" role="status">${esc(W.msg[id]||'')}</p>
    <div class="swrow">${n.drill||(n.drills||[]).length?`<label class="swck"><input type="checkbox" data-swdone="${esc(id)}"${on?' checked':''}> Did ${(n.drills||[]).length>1?'these drills':'this drill'} this week</label>`:''}
      ${W.coach&&media(n).length?busy?'<button class="btn" type="button" data-swstop>Stop</button>':`<button class="btn${crit?'':' pri'}" type="button" data-swcrit${W.busy?' disabled':''}>${crit?'New critique':'Critique my swing'}</button>`:''}
      ${W.assets?`<button class="btn" type="button" data-swmore${W.busy?' disabled':''}>Add video or picture</button>`:''}
      <button class="btn" type="button" data-swdel${busy?' disabled':''}>Delete note</button></div>
    ${n.limits?`<p class="swlim">${esc(n.limits)}</p>`:''}</div>`}).join('')
    +(N.length>2?`<div class="swrow"><button class="btn" type="button" id="swAll">${W.all?'Show fewer':`Show all ${N.length} notes`}</button></div>`:'');
}
/* ---------- the add form (built once, so what is typed survives a redraw of the notes) ---------- */
const today=()=>{const d=new Date();return[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')};
const CLUBS=['Driver','3Wood','5Wood','4Hybrid','5Iron','6Iron','7Iron','8Iron','9Iron','PitchingWedge','50Wedge','54Wedge','60Wedge'];
function addUi(){const h=$('#swAdd');if(!h||!W.assets)return;
  if(!h.firstChild){h.innerHTML=`<div class="swrow"><button class="btn pri" type="button" id="swOpen" aria-expanded="false" aria-controls="swForm">Add a swing</button></div>
    <form id="swForm" hidden><label class="w">Videos or pictures<input type="file" id="swFiles" accept="video/*,image/*" multiple required></label>
    <label>Club<select id="swClub"></select></label>
    <label>Camera<select id="swView"><option value="fo">Face on</option><option value="dtl">Down the line</option><option value="Face on and down the line">Both angles</option></select></label>
    <label>Date hit<input type="date" id="swDate"></label>
    <label class="w">How did it fly, or what are you working on? (optional)<textarea id="swSay" maxlength="600"></textarea></label>
    <p class="muted w" style="margin:0;font-size:14px">Files are stored with this app. Only your notes link to them, but someone who has a file's direct link and can open this app could see it. A critique uses your Claude usage.</p>
    <div class="swrow w"><button class="btn pri" type="submit" id="swGo">Add and critique</button><button class="btn" type="submit" id="swJust" value="add">Just add</button><button class="btn" type="button" id="swCancel">Cancel</button></div>
    <p class="swmsg w" role="status" id="swMsg"></p></form>
    <input type="file" id="swMoreF" accept="video/*,image/*" multiple hidden aria-label="Add video or picture">`}
  $('#swGo').hidden=!W.coach;$('#swJust').textContent=W.coach?'Just add':'Add';$('#swGo').disabled=$('#swJust').disabled=!!W.busy;
  $('#swForm').hidden=!W.form;$('#swOpen').hidden=W.form;$('#swOpen').setAttribute('aria-expanded',String(W.form))}
function openForm(){const have=(window.__cc?.S?.clubs||[]).map(c=>c.id),L=have.length?have:CLUBS;
  $('#swClub').innerHTML=L.map(c=>`<option value="${esc(c)}">${esc(club(c))}</option>`).join('');if(L.includes('7Iron'))$('#swClub').value='7Iron';
  $('#swDate').value=$('#swDate').max=today();W.form=true;addUi();$('#swFiles').focus()}

/* ---------- files ---------- */
const MAX=31e6,VIDEO=['video/mp4','video/webm'];
const kind=f=>/^video\//.test(f.type)||/\.(mov|mp4|m4v|webm)$/i.test(f.name||'')?'video':/^image\//.test(f.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name||'')?'image':null;
/* pictures are redrawn as JPEG, longest side 2000: phone photos are far bigger, and this drops where they were taken */
async function shrinkImage(f){const u=URL.createObjectURL(f);try{const im=new Image();await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej({user:'This phone could not read that picture. Save it as a JPEG and try again.'});im.src=u});
    const k=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    return await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej({user:'This phone could not read that picture.'}),'image/jpeg',.88))}finally{URL.revokeObjectURL(u)}}
/* iPhone .mov files and clips over the size limit are recorded again as an MP4 (or WebM), at most 1280 wide, without sound; it takes as long as the clip */
async function convertVideo(f,say){const no={user:'This phone could not convert that video. Trim it to the swing and save it as an MP4, or send it to Claude in a chat.'};
  const type=window.MediaRecorder&&['video/mp4;codecs=avc1.42E01F','video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!type||!window.__ccCoach)throw no;
  let u,v;for(const b of[f,f.slice(0,f.size,'video/mp4')]){/* some browsers play a .mov only when it isn't called one */u=URL.createObjectURL(b);try{v=await window.__ccCoach.openVideo(u);break}catch(e){URL.revokeObjectURL(u)}}if(!v)throw no;
  try{if(v.duration>90)throw{user:'That video is longer than 90 seconds. Trim it to one swing and try again.'};
    const k=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight)),c=document.createElement('canvas');c.width=Math.round(v.videoWidth*k/2)*2;c.height=Math.round(v.videoHeight*k/2)*2;const g=c.getContext('2d');
    v.currentTime=0;g.drawImage(v,0,0,c.width,c.height);
    const rec=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:Math.min(8e6,Math.floor(24e6*8/v.duration))}),parts=[];rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
    await new Promise((res,rej)=>{let last=-1,still=0;const end=()=>{clearInterval(iv);if(rec.state!=='inactive')rec.stop()};rec.onstop=res;rec.onerror=()=>{clearInterval(iv);rej(no)};
      const iv=setInterval(()=>{g.drawImage(v,0,0,c.width,c.height);if(v.currentTime===last){if(++still>300){clearInterval(iv);rej(no);return}}else{still=0;last=v.currentTime}
        say(`Converting your video, ${Math.round(100*v.currentTime/v.duration)}%`);if(v.ended)end()},33);
      rec.start(500);v.play().catch(()=>{clearInterval(iv);rej(no)})});
    const b=new Blob(parts,{type:type.split(';')[0]});if(!b.size||b.size>MAX)throw no;return b}
  finally{v.pause();v.remove();URL.revokeObjectURL(u)}}
const UPERR={quota_or_state:'This app\'s file storage is full. Remove an old video first.',too_large:'That file is too big. Trim it to the swing and try again.',rate_limited:'Too many uploads at once. Wait a minute and try again.',upstream_auth:'Sign in to Claude again, then retry.'};
const upErr=e=>e&&e.user||(e&&e.code==='unsupported_type'&&e.message)||UPERR[e&&e.code]||'The upload did not finish. Check your signal and try again.';
/* returns the stored files; on a failure part-way it removes what it had stored */
async function upload(files,say){const out=[];try{for(let i=0;i<files.length;i++){const f=files[i],k=kind(f),n=files.length>1?` ${i+1} of ${files.length}`:'';if(!k)throw{user:'Pick videos or pictures only.'};
      let b=f,t=f.type||(/\.webm$/i.test(f.name)?'video/webm':/\.(mp4|m4v)$/i.test(f.name)?'video/mp4':'');
      if(k==='image'){say(`Preparing picture${n}…`);b=await shrinkImage(f);t='image/jpeg'}
      else if(!VIDEO.includes(t)||f.size>MAX){say(`Converting your video${n}…`);b=await convertVideo(f,say);t=b.type}
      say(`Uploading${n}…`);const r=await W.assets.upload(b,{type:t});out.push({id:r.id,type:k,name:String(f.name||'').slice(0,80)})}
    return out}catch(e){for(const m of out)W.assets.delete(m.id).catch(()=>{});throw e}}
const col=()=>W.db.collection(`data/users/${W.uid}/lists/swing`);
const strip=n=>{const o={...n};delete o.id;return o};
/* change one note: starts from the stored copy, since Claude may have written to it since this page loaded */
async function patch(id,f){let cur=null;try{const s=await col().doc(id).get();if(s.exists)cur=s.data()}catch(e){}
  const n={...(cur||strip(W.notes.find(n=>n.id===id)||{}))};Object.assign(n,f(n));await col().doc(id).set(n);
  const i=W.notes.findIndex(x=>x.id===id),v={...n,id};if(i<0)W.notes.push(v);else W.notes[i]=v;cache();return v}
const tell=(id,t)=>{W.msg[id]=t;const el=document.querySelector(`#swCard [data-note="${CSS.escape(id)}"] .swmsg`);if(el)el.textContent=t};
async function critique(id,files=[]){const n=W.notes.find(x=>x.id===id),C=window.__ccCoach;if(!n||!C||W.busy)return;
  W.busy=id;W.ctl=new AbortController();const urls=files.map(f=>URL.createObjectURL(f));render();
  const vids=media(n).filter(m=>m.type==='video').reverse(),own=files.findIndex(f=>kind(f)==='video');/* the newest video is the one to read */
  if(vids.length&&own<0)urls.length=0;
  const src=vids.slice(0,1).map(m=>[...(own>=0?[urls[own]]:[]),url(m.id)]),pics=media(n).filter(m=>m.type==='image').map(m=>url(m.id));
  const last=hasCrit(n)?n:W.notes.filter(x=>x.id!==id&&x.club===n.club&&hasCrit(x)&&String(x.date)<=String(n.date)).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  try{const r=await C.critique({club:n.club,clubName:club(n.club),note:n.say||'',last:last&&last.id!==id?{date:last.date,fix:last.fix,summary:last.summary}:null,videos:src,pictures:pics,signal:W.ctl.signal,say:t=>tell(id,t)});
    await patch(id,()=>({...r.critique,drill:r.critique.drills[0]||null,tm:r.tm,clip:vids[0]?.id||null,by:'app',ts:Date.now()}));delete W.msg[id]}
  catch(e){console.warn('swing critique',e);W.msg[id]=C.errText(e)}
  finally{urls.forEach(u=>URL.revokeObjectURL(u));W.busy=null;W.ctl=null;render()}}
async function add(files,doCrit){const say=t=>{$('#swMsg').textContent=t},slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  if(!files.length){say('Pick a video or picture first.');return}if(files.length>6){say('Add up to 6 files at a time.');return}
  W.busy='add';render();const now=Date.now(),c=$('#swClub').value,view=$('#swView').value,date=$('#swDate').value||today(),id=`${date}-${slug(c)}-${view==='fo'||view==='dtl'?view:'both'}-${now.toString(36)}`;let m=null;
  try{m=await upload(files,say);const n={date,club:c,view,source:'app',say:$('#swSay').value.trim(),summary:'',media:m,ts:now};
    await col().doc(id).set(n);W.notes.push({...n,id});cache();say('');$('#swForm').reset();W.form=false;W.busy=null;render();
    document.querySelector(`#swCard [data-note="${CSS.escape(id)}"]`)?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
  catch(e){console.warn('swing add',e);if(m)for(const x of m)W.assets.delete(x.id).catch(()=>{});say(upErr(e));W.busy=null;render();return}
  if(doCrit)critique(id,files)}
async function addMore(id,files){if(!files.length||W.busy)return;W.busy=id;render();let m=null;
  try{m=await upload(files,t=>tell(id,t));await patch(id,n=>({media:[...(n.media||[]),...m]}));delete W.msg[id]}
  catch(e){console.warn('swing add file',e);if(m)for(const x of m)W.assets.delete(x.id).catch(()=>{});W.msg[id]=upErr(e)}
  W.busy=null;render()}
/* a second tap within 4 seconds confirms */
function sure(b,ask){if(b.dataset.sure){delete b.dataset.sure;return true}const t=b.textContent;b.dataset.sure='1';b.textContent=ask;setTimeout(()=>{if(b.dataset.sure){delete b.dataset.sure;b.textContent=t}},4000);return false}
<<<<<<< HEAD
const cache=()=>{try{localStorage.setItem('cc_swing',JSON.stringify(W.notes));localStorage.setItem('cc_swdone',JSON.stringify(W.done))}catch(e){}window.dispatchEvent(new Event('cc:swing'))};
/* for js/swing-overlay.js and js/swing-focus.js; show() opens a note's first change on its video */
window.__ccSwing={get notes(){return W.notes},club,show(id){W.all=true;render();const v=document.querySelector(`#swCard [data-note="${CSS.escape(id)}"] .swm:has(.swstops) video`);if(v)window.__ccOver.show(v,0);else document.querySelector(`#swCard [data-note="${CSS.escape(id)}"]`)?.scrollIntoView({block:'start'})}};
=======
const cache=()=>{try{localStorage.setItem('cc_swing',JSON.stringify(W.notes));localStorage.setItem('cc_swdone',JSON.stringify(W.done))}catch(e){}};
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
document.addEventListener('click',async e=>{const t=e.target.closest?.('#swCard button');if(!t)return;
  const d=t.dataset,note=t.closest('[data-note]'),id=note?.dataset.note,box=t.closest('.swm'),v=box?.querySelector('video');
  if(t.id==='swAll'){W.all=!W.all;render()}
  else if(t.id==='swOpen')openForm();
  else if(t.id==='swCancel'){if(!W.busy){W.form=false;$('#swForm').reset();$('#swMsg').textContent='';addUi();$('#swOpen').focus()}}
  else if('swstep'in d&&v){v.pause();v.currentTime=Math.max(0,Math.min(v.duration||1e9,v.currentTime+d.swstep/30))}
  else if('swslow'in d&&v){const on=t.getAttribute('aria-pressed')!=='true';t.setAttribute('aria-pressed',String(on));v.playbackRate=v.defaultPlaybackRate=on?.25:1}
  else if('swbig'in d){let g=$('#swBig');if(!g){g=document.createElement('dialog');g.id='swBig';g.setAttribute('aria-label','Swing picture');g.addEventListener('click',()=>g.close());document.body.appendChild(g)}
    const im=new Image();im.src=t.querySelector('img').src;im.alt=t.querySelector('img').alt;g.replaceChildren(im);g.showModal()}
<<<<<<< HEAD
  else if('swfix'in d)window.__ccOver.toggle();
  else if('swstopAt'in d&&v)window.__ccOver.show(v,+d.swstopAt);
  else if('swseek'in d){const n=W.notes.find(x=>x.id===id),V=[...note.querySelectorAll('video')],x=V.find(x=>x.closest('.swm').dataset.mid===n?.clip)||V[0],k=window.__ccOver?window.__ccOver.at(n,+d.swseek):-1;if(x&&k>=0)window.__ccOver.show(x,k);else if(x){x.pause();x.currentTime=+d.swseek;x.scrollIntoView({block:'center'})}}
=======
  else if('swseek'in d){const n=W.notes.find(x=>x.id===id),V=[...note.querySelectorAll('video')],x=V.find(x=>x.closest('.swm').dataset.mid===n?.clip)||V[0];if(x){x.pause();x.currentTime=+d.swseek;x.scrollIntoView({block:'center'})}}
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
  else if('swcrit'in d){const n=W.notes.find(x=>x.id===id);if(n&&(!hasCrit(n)||sure(t,'Tap again to replace this critique')))critique(id)}
  else if('swstop'in d)W.ctl?.abort();
  else if('swmore'in d){const f=$('#swMoreF');f.dataset.id=id;f.value='';f.click()}
  else if('swrm'in d){if(W.busy||!sure(t,'Tap again to remove'))return;const mid=box.dataset.mid;
    try{await W.assets.delete(mid);await patch(id,n=>({media:(n.media||[]).filter(m=>m.id!==mid)}));delete W.msg[id]}catch(err){console.warn('swing file delete',err);W.msg[id]='That file was not removed. Check your signal and try again.'}render()}
  else if('swdel'in d){const n=W.notes.find(x=>x.id===id),M=n?media(n):[];if(!n||!sure(t,M.length?'Tap again to delete note and files':'Tap again to delete'))return;
    if(M.length){if(!W.assets){tell(id,'The files can\'t be deleted from here right now. Try again with a signal.');return}
      try{for(const m of M)await W.assets.delete(m.id)}catch(err){console.warn('swing file delete',err);tell(id,'The files were not all deleted, so the note is still here. Try again.');return}}
    W.notes=W.notes.filter(x=>x.id!==id);cache();render();
    if(W.db)try{await col().doc(id).delete()}catch(err){console.warn('swing delete',err)}}});
document.addEventListener('submit',e=>{if(e.target.id!=='swForm')return;e.preventDefault();if(!W.busy)add([...$('#swFiles').files],W.coach&&e.submitter?.id!=='swJust')});
document.addEventListener('change',e=>{if(e.target.id==='swMoreF')addMore(e.target.dataset.id,[...e.target.files])});
/* a file that will not load (no signal, or removed) says so instead of a black box */
<<<<<<< HEAD
document.addEventListener('error',e=>{const t=e.target,b=t.closest?.('#swCard .swm');if(!b||!/^(VIDEO|IMG)$/.test(t.tagName))return;const p=document.createElement('div');p.className='swgone';p.textContent=`This ${t.tagName==='VIDEO'?'video':'picture'} did not load. It needs a signal; reload the page to try again.`;(t.closest('.swpic')||t).replaceWith(p);b.querySelectorAll('[data-swstep],[data-swslow],.swcue,.swstops').forEach(x=>x.remove())},true);
=======
document.addEventListener('error',e=>{const t=e.target,b=t.closest?.('#swCard .swm');if(!b||!/^(VIDEO|IMG)$/.test(t.tagName))return;const p=document.createElement('div');p.className='swgone';p.textContent=`This ${t.tagName==='VIDEO'?'video':'picture'} did not load. It needs a signal; reload the page to try again.`;(t.closest('.swpic')||t).replaceWith(p);b.querySelectorAll('[data-swstep],[data-swslow]').forEach(x=>x.remove())},true);
>>>>>>> 577d037a6f87f2e9e93c029dd4b3848f48a3cb50
document.addEventListener('change',async e=>{const id=e.target.dataset?.swdone;if(!id)return;const wk=week(),L=new Set(W.done[wk]||[]);
  e.target.checked?L.add(id):L.delete(id);W.done[wk]=[...L];cache();
  if(W.db)try{await W.db.collection(`data/users/${W.uid}/lists/swingdone`).doc(wk).set({week:wk,ids:W.done[wk]})}catch(err){console.warn('swing done save',err)}});
render();
(async()=>{try{if(!window.claude?.use)return;const db=await claude.use('db'),user=await claude.use('user');if(!db||!user)return;const uid=await user.id();if(!uid)return;
  W.db=db;W.uid=uid;const ss=await db.collection(`data/users/${uid}/lists/swing`).get();
  W.notes=ss.docs.map(d=>({...(d.data()||{}),id:d.id}));
  try{const dd=await db.collection(`data/users/${uid}/lists/swingdone`).get();for(const d of dd.docs){const r=d.data();if(r&&r.week)W.done[r.week]=[...new Set([...(r.ids||[]),...(W.done[r.week]||[])])]}}catch(e){}
  cache();render();
  const[a,c]=await Promise.all([claude.use('assets').catch(()=>null),window.__ccCoach?window.__ccCoach.ready():null]);W.assets=a||null;W.coach=!!c;if(a||c)render()}catch(e){console.warn('swing notes db unavailable',e)}})();
})();
