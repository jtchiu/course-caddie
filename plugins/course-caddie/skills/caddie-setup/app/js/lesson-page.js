/* Lesson page: one page to show or send to a coach (the pattern, the clubs, the swing videos, the current focus), and a place to
   save what the coach says. The newest lesson's thought goes into the caddie brief (js/caddie-talk.js), so Claude keeps to it.
   Store: lists/lessons/<id> {id,date,coach,said,thought,drill,ts}, LS cc_lessons. Card #lsCard (My game > Practice).
   API: window.__ccLesson {open(), brief(), text()}. */
(()=>{
if(typeof document==='undefined')return;
const K=window.__ccKit,{esc,btn}=K,DB=K.store('lessons');let editing=null;
const list=()=>[...DB.list].sort((a,b)=>b.date.localeCompare(a.date)||(b.ts||0)-(a.ts||0)),f1=x=>(Math.round(x*10)/10).toFixed(1),sg=x=>x>0?'+'+f1(x):f1(x).replace('-','−');
const S=()=>window.__cc?.S;
/* the page as sections of plain lines, used for the screen and for the text that can be sent */
function page(){const P=window.__ccPlan,A=P?.A,out=[],main=window.__ccDouble?.main?.(),hcp=window.__ccProfile?.hcp?.()??P?.ix,F=window.__ccFour?.brief?.(),swing=window.__ccSwing?.notes||[];
  const g=[];if(hcp!=null)g.push(`Handicap about ${f1(+hcp)}.`);
  if(A){g.push(`Last ${A.rounds} rounds, per 18: ${sg(A.toPar)} to par, ${f1(A.putts)} putts, ${f1(A.gir)} greens, ${Math.round(A.fir*100)}% fairways, ${f1(A.dbl)} doubles or worse.`);const top=(P.P||[])[0];if(top)g.push(`Costs the most against a ${P.b.h===0?'scratch golfer':P.b.h+' handicap'}: ${top.t.toLowerCase()}, about ${f1(top.save)} strokes a round.`);
    const w=A.fw||{},t=(w.L||0)+(w.R||0);if(t>0){const r=Math.round((w.R||0)/t*100);g.push(`Missed fairways: ${r}% right, ${100-r}% left.`)}}
  if(main)g.push(`What starts the doubles: ${main.what}, ${main.n} of the last ${main.of} explained.`);if(g.length)out.push(['The pattern',g]);
  let c=[];for(const k of S()?.clubs||[]){if(!/^(driver|[3-9]iron)$/i.test(k.id))continue;let d=null;try{d=window.__ccCoach?.forClub(k.id);d=d&&window.__ccCoach.noteTm(d)}catch(e){}if(!d||d.path==null&&d.face==null)continue;
    const fc=typeof d.face==='object'?d.face?.avg:d.face,pt=typeof d.path==='object'?d.path?.avg:d.path;c.push([d.shots||0,`${k.name.replace(/, .*$/,'')}: carry ${Math.round(k.mat||k.carry)}${fc!=null?`, face ${sg(+fc)}°`:''}${pt!=null?`, path ${sg(+pt)}°`:''}${d.miss?`. ${d.miss}`:''}${d.shots?` (${d.shots} shots)`:''}`.replace(/>10 yds/g,'over 10 yards').replace(/(face |path )-/g,'$1−')])}
  /* the driver and the three irons with the most shots */
  const dr=c.filter(x=>/^driver/i.test(x[1])),ir=c.filter(x=>!/^driver/i.test(x[1])&&x[0]>=15).sort((a,b)=>b[0]-a[0]).slice(0,3);c=[...dr,...ir].map(x=>x[1]);
  if(c.length)out.push(['TrackMan, plus is right or in to out',c]);
  const n=[...swing].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,3).map(x=>`${x.date}, ${window.__ccSwing.club?.(x.club)||x.club}: ${x.fix||x.summary||''}`.trim());if(n.length)out.push(['What the swing videos showed',n]);
  if(F)out.push(['Working on now',[`${F.skill}, ${F.start} to ${F.end}.${F.scores.length?` Scores: ${F.scores.map(x=>x.split(': ')[1]).join(', ')}.`:''}`]]);
  const l=list()[0];if(l)out.push(['Last lesson',[`${l.date}${l.coach?`, ${l.coach}`:''}: ${l.thought||l.said}`]]);return out}
const text=()=>`Golf summary, ${K.iso()}\n\n${page().map(([t,L])=>`${t}\n${L.map(x=>'- '+x).join('\n')}`).join('\n\n')}`;
const vids=()=>[...(window.__ccSwing?.notes||[])].sort((a,b)=>String(b.date).localeCompare(String(a.date))).filter(n=>(n.media||[]).some(m=>m.type==='video')).slice(0,3);
const D=K.dialog('lsDlg',(k,b)=>{
  if(k==='copy'){const t=text(),ok=()=>{b.textContent='Copied'},ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;opacity:0';D.el.append(ta);ta.select();let done=false;try{done=document.execCommand('copy')}catch(e){}ta.remove();if(done)return ok();navigator.clipboard?.writeText(t).then(ok,()=>{b.textContent='Copy blocked here'});return}
  if(k==='add'){editing=null;return form()}if(k==='back')return show();if(k==='edit'){editing=DB.list.find(x=>x.id===b.dataset.id);return form()}
  if(k==='video'){D.close();K.go('practice','swCard');setTimeout(()=>window.__ccSwing?.show(b.dataset.id),200);return}
  if(k==='save'){const v=n=>D.body.querySelector(`[data-f=${n}]`).value.trim(),said=v('said'),thought=v('thought');if(!said&&!thought){D.body.querySelector('.dcWarn').hidden=false;return}
    DB.put({id:editing?.id||'ls-'+Date.now().toString(36),date:v('date')||K.iso(),coach:v('coach').slice(0,60),said:said.slice(0,2000),thought:thought.slice(0,140),drill:v('drill').slice(0,400)});return show()}});
function show(){const P=page(),V=vids(),L=list();D.show(`<h2 id="lsDlgT">For your coach</h2><p class="muted">Show this at the start of a lesson, or copy it into a message.</p>${P.length?P.map(([t,x])=>`<h3 style="margin-top:18px;font-size:16px;font-weight:600">${esc(t)}</h3>${x.map(y=>`<p>${esc(y)}</p>`).join('')}`).join(''):'<p>Nothing to show yet. Import your TrackMan sessions or 18Birdies rounds first.</p>'}
  ${V.length?`<h3 style="margin-top:18px;font-size:16px;font-weight:600">Swing videos</h3><div class="dcBtns" style="margin-top:8px">${V.map(n=>`<button type="button" class="btn" data-k="video" data-id="${esc(n.id)}">${esc(window.__ccSwing.club?.(n.club)||n.club)}, ${esc(K.dayT(n.date))}</button>`).join('')}</div>`:''}
  ${L.length?`<h3 style="margin-top:18px;font-size:16px;font-weight:600">Lessons</h3><ul class="dcL">${L.map(l=>`<li><button type="button" data-k="edit" data-id="${esc(l.id)}"><span>${esc(l.thought||l.said.slice(0,80))}<span>${esc(K.dayT(l.date))}${l.coach?', '+esc(l.coach):''}</span></span><em>Open</em></button></li>`).join('')}</ul>`:''}`,btn('close','Close')+btn('copy','Copy')+btn('add','Save a lesson',1))}
function form(){const e=editing||{date:K.iso(),coach:list()[0]?.coach||''};D.show(`<h2 id="lsDlgT">What did your coach say?</h2><div class="dcF"><label>The one thought to keep<input type="text" data-f="thought" maxlength="140" value="${esc(e.thought||'')}"></label><label>Everything else<textarea data-f="said" maxlength="2000">${esc(e.said||'')}</textarea></label><label>Drill to do<input type="text" data-f="drill" maxlength="400" value="${esc(e.drill||'')}"></label><label>Coach<input type="text" data-f="coach" maxlength="60" value="${esc(e.coach||'')}"></label><label>Date<input type="date" data-f="date" max="${K.iso()}" value="${esc(e.date)}"></label></div><p class="muted">Claude sees the thought in your caddie chats, so its advice stays in line with your coach.</p><p class="dcWarn" hidden>Write at least one of the first two.</p>`,btn('back','Back')+btn('save','Save',1))}
function card(){const c=K.card('lsCard','#srCard,#gBody','after');if(!c)return;const l=list()[0];c.innerHTML=`<h3 style="margin:0">Lesson page</h3>${l?`<p style="margin:6px 0 0"><b>${esc(l.thought||l.said.slice(0,120))}</b></p><p class="muted" style="margin:2px 0 0">${esc(l.coach?l.coach+', ':'')}${esc(K.dayT(l.date))}${l.drill?'. '+esc(l.drill):''}</p>`:'<p class="muted" style="margin:6px 0 0">One page for a coach: your pattern, your TrackMan numbers and your swing videos. Afterwards, save what they said and Claude sticks to it.</p>'}<div class="dcBtns"><button type="button" class="btn" data-ls="page">Open the page</button><button type="button" class="btn" data-ls="add">Save a lesson</button></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ls]');if(!b)return;if(b.dataset.ls==='add'){editing=null;form()}else show()});
DB.on(card);card();addEventListener('load',card);setTimeout(card,1600);
window.__ccLesson={open:show,text,brief:()=>{const l=list()[0];return l?{date:l.date,coach:l.coach||null,thought:l.thought||null,drill:l.drill||null,said:(l.said||'').slice(0,400)}:null}};
})();
