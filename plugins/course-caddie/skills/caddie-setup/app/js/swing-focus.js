/* Work on this: one or two swing thoughts and the drills that go with them, from the newest critique of each club
   (js/swing-notes.js). The same short list goes into the caddie brief (js/caddie-talk.js), so Claude chats know it too.
   A note's thoughts = [{say, pos, why}]; notes from before that field use the short cue of their findings. */
(()=>{
const key=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const WHEN={address:'at address',takeaway:'in the takeaway',top:'at the top',downswing:'coming down',impact:'through impact',finish:'at the finish'};
function pick(notes,name=c=>c){const seen=new Set(),L=[];
  for(const n of[...(notes||[])].sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.ts||0)-(a.ts||0))){if(!n.club||seen.has(n.club)||!(n.fix||(n.findings||[]).length))continue;seen.add(n.club);L.push(n);if(L.length===3)break}
  const merge=(get,max)=>{const M=new Map();for(const n of L)get(n).forEach((x,i)=>{const k=key(x.k);if(!k)return;const o=M.get(k);if(o){if(o.ids.includes(n.id))return;o.clubs.push(name(n.club));o.ids.push(n.id);o.goals.push(x.goal||'');o.score+=2}
      else M.set(k,{...x.v,clubs:[name(n.club)],ids:[n.id],goals:[x.goal||''],score:2-i})});
    return[...M.values()].sort((a,b)=>b.score-a.score).slice(0,max)};
  const T=n=>{const t=(Array.isArray(n.thoughts)?n.thoughts:[]).filter(x=>x&&x.say);return(t.length?t:(n.findings||[]).filter(f=>f&&f.cue).map(f=>({say:f.cue,pos:f.pos,why:f.better||f.text}))).slice(0,2).map(x=>({k:x.say,v:{say:String(x.say),when:WHEN[x.pos]||'',why:String(x.why||'')}}))};
  const D=n=>(n.drills&&n.drills.length?n.drills:n.drill?[n.drill]:[]).filter(d=>d&&d.how).map(d=>({k:d.name||d.how,goal:d.goal,v:{name:String(d.name||'Drill'),how:String(d.how),for:String(d.for||'')}}));
  return{date:L[0]?.date||null,clubs:L.map(n=>n.club),thoughts:merge(T,2),drills:merge(D,3)}}
/* one goal, or one per club when they differ */
const goalList=d=>new Set(d.goals.filter(Boolean)).size>1?d.goals.map((g,i)=>g&&` with ${d.clubs[i].toLowerCase()}: ${g}`).filter(Boolean):d.goals.filter(Boolean).slice(0,1).map(g=>': '+g);
const goals=d=>goalList(d).map(g=>g.replace(/^(: | with )/,'')).join(' ');
/* the small version for the caddie brief, or null */
function brief(F){return F.thoughts.length||F.drills.length?{from:F.date,thoughts:F.thoughts.map(t=>({say:t.say,when:t.when,why:t.why,clubs:t.clubs})),drills:F.drills.map(d=>({name:d.name,how:d.how,goal:goals(d),clubs:d.clubs}))}:null}
const api={pick,brief,goals};(typeof window!=='undefined'?window:globalThis).__ccFocus=api;
if(typeof document==='undefined')return;

const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
{const c=document.createElement('style');c.textContent=`
#sfCard ol{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:12px}
#sfCard .sft b{display:block;font-size:22px;font-weight:600;line-height:1.25;letter-spacing:-.01em}
#sfCard h4{margin:18px 0 0;font-size:15px;font-weight:600}
#sfCard .sfd{margin:8px 0 0;padding:10px 12px;border-radius:12px;background:var(--soft)}
#sfCard .sfn{margin:14px 0 0}`;document.head.appendChild(c)}
const S=()=>window.__ccSwing,name=c=>S()?.club(c)||c,now=()=>pick(S()?.notes,name);
api.now=()=>brief(now());
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
function render(){const at=$('#gBody');if(!at||!S())return;let c=$('#sfCard');const F=now();
  if(!F.thoughts.length&&!F.drills.length){c?.remove();return}
  if(!c){c=document.createElement('div');c.className='card';c.id='sfCard';c.style.marginTop='16px';at.before(c)}
  const face=F.clubs.map(k=>{let d=null;try{d=window.__ccCoach?.forClub(k)}catch(e){}return d&&d.faceWithin2!=null?`${d.faceWithin2}% with your ${name(k).toLowerCase()}`:''}).filter(Boolean);
  const video=F.thoughts.flatMap(t=>t.ids).map(id=>S().notes.find(n=>n.id===id)).find(n=>n&&(n.media||[]).some(m=>m.type==='video'));
  c.innerHTML=`<h3 style="margin:0">Work on this</h3>
    ${F.thoughts.length?`<ol>${F.thoughts.map(t=>`<li class="sft"><b>${esc(t.say)}</b><span class="muted">${esc([t.when&&t.when[0].toUpperCase()+t.when.slice(1),list(t.clubs)].filter(Boolean).join(' · '))}</span>${t.why?`<div style="margin-top:2px">${esc(t.why)}</div>`:''}</li>`).join('')}</ol>
    <p class="muted sfn">${F.thoughts.length>1?'Take one of these to the course, not both.':'One thought is enough on the course.'} Keep the drills for the range.</p>`:''}
    ${F.drills.length?`<h4>Drills</h4>${F.drills.map(d=>`<div class="sfd"><b>${esc(d.name)}.</b> ${esc(d.how)}${goalList(d).map(g=>`<div class="muted">Goal${esc(g)}</div>`).join('')}</div>`).join('')}`:''}
    ${face.length?`<p class="sfn num">Face within 2° of the target now: ${esc(list(face))}.</p>`:''}
    ${video?`<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">${window.__cc33?`<button class="btn pri" type="button" data-see3d="" data-coach3 data-note3="${esc(video.id)}">Coach me in 3D</button>`:''}<button class="btn" type="button" id="sfSee" data-id="${esc(video.id)}">Show me on my video</button></div>`:''}`}
document.addEventListener('click',e=>{const b=e.target.closest('#sfSee');if(b)S()?.show(b.dataset.id)});
for(const ev of['cc:swing','cc:plan','cc:swing3d'])window.addEventListener(ev,render);
render();setTimeout(render,4000);/* the TrackMan sessions load after the notes */
})();
