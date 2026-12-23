/* App navigation (Dec 22, Justin: "load into the on-course experience, then jump out of it into all of the tools and data").
   One screen stack for phone and desktop:
   - Tabs. Phone: Home, Play, My bag, My game, More (Ask and Data live in More, so five tabs fit a thumb). Desktop: the full rail plus All tools.
   - All tools (#mt): every page, card and tool in the app, grouped by job, with a filter. Ctrl or Cmd + K opens it. A row shows only when
     its target exists. NEW page or card: add a row to TOOLS or nobody finds it on a phone.
   - Back to the round (#rtBar): while a round is going and another page is open, a bar above the tabs returns to the hole you left.
   - Phones: each tab keeps its scroll position; a tap on the open tab goes to its top.
   - My game: "In this section" chips jump between a section's cards; on phones the filters fold behind one line (My bag too).
   Rail highlighting and closing the full-window pages is js/desktop.js (window.__ccShell). window.__ccTools={open,close}. */
(()=>{
const Q=s=>document.querySelector(s),QA=s=>[...document.querySelectorAll(s)],mq=matchMedia('(max-width:900px)');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const W=window,C=()=>W.__cc||{},S=()=>C().S;
if(/iPhone/.test(navigator.userAgent)&&screen.height>=780)document.documentElement.classList.add('homeBar');

/* ---------- where things are ---------- */
const tab=t=>Q(`nav [data-tab=${t}]`)?.click();
const show=id=>setTimeout(()=>{const e=Q(id);if(!e)return;QA('.mtHit').forEach(x=>x.classList.remove('mtHit'));e.classList.add('mtHit');e.scrollIntoView({block:'start'});setTimeout(()=>e.classList.remove('mtHit'),1600)},90);
const card=(sec,id)=>({ok:()=>{const e=Q(id);return!!e&&!e.hidden},run:()=>{tab('game');W.__ccSec?.(sec);show(id)}});
const sect=sec=>({ok:()=>!!Q('#game .gnav'),run:()=>{tab('game');W.__ccSec?.(sec);scrollTo(0,0)}});
const bag=(sec,id)=>({ok:()=>{const e=Q(id);return!!e&&!e.hidden},run:()=>{tab('bag');Q(`.bnav [data-bsec=${sec}]`)?.click();show(id)}});
const data=(sec,id)=>({ok:()=>!!Q(id),run:()=>{tab('data');W.__ccDataSec?.(sec);show(id)}});
const api=(o,f='open')=>({ok:()=>!!W[o]?.[f],run:()=>W[o][f]()});
const live=()=>{const L=W.__ccRound?.live;return L&&!L.done?L:null};
const TOOLS=[
 ['Plan a round',[
  ['Round brief','How to play the course, the holes that decide it, every planned shot',{ok:()=>!!W.__ccResearch,run:()=>W.__ccResearch.open('brief')},'strategy target course'],
  ['Hole by hole','The plan for each hole, your history there, your notes',{ok:()=>!!W.__ccResearch,run:()=>W.__ccResearch.open('hole')},'notes tee club'],
  ['Simulate','Thousands of rounds from your own shots, four strategies compared',{ok:()=>!!W.__ccResearch,run:()=>W.__ccResearch.open('sim')},'monte carlo strategy driver safe'],
  ['Game plan card','Clubs and aims for all the holes on one card',{ok:()=>!!C().gpOpen,run:()=>C().gpOpen()},'yardage book'],
  ['Par 4s, 340 to 400 yards','Tee club, what it leaves and the next club, hole by hole',api('__ccPar4'),'mid par 4 plan driver hybrid'],
  ['Hole in 3D','Fly the hole and see two clubs’ shots land on it',api('__cc3Hole'),'three d flyover terrain trees driver iron'],
  ['Trips','Rounds, tees and plans for a golf trip',api('__ccTrip'),'travel tampa'],
  ['Ready to play','What to load and check before you tee off',api('__ccReady'),'checklist offline signal gps']]],
 ['Your round',[
  ['Scorecard','Every hole against par and target; tap one to change it',{ok:()=>!!live()&&!!W.__ccRound?.card,run:()=>W.__ccRound.card()},'score'],
  ['Today: check-in and target','How you feel, today’s target and key holes',api('__ccRound'),'warm-up miss feel'],
  ['Partners and games','Skins, Nassau and strokes given',api('__ccGames'),'bet match friends'],
  ['Join a friend’s game','Keep score in a game someone else started',api('__ccGames','join'),'code'],
  ['Add a round from a photo','Read the scores off a scorecard or a screenshot',{ok:()=>!!W.__ccDouble?.add,run:()=>W.__ccDouble.add()},'18birdies import picture'],
  ['Set up chat with your caddie','Talk through a round in Claude or ChatGPT',api('__ccTalk','setup'),'voice duet']]],
 ['Where your strokes go',[
  ['Strokes gained','Tee, approach, short game and putting per 18',card('sum','#sgCard'),'sg analysis'],
  ['Hole types','Which kinds of hole cost you the most',card('sum','#htCard'),'par 3 par 4 par 5 long short'],
  ['Double check','What caused each double bogey',card('sum','#dcCard'),'blow up'],
  ['Handicap path','Your index, your goal and the fastest way there',card('sum','#hpCard'),'index goal'],
  ['After-round recap','The three shots that cost the most',card('last','#rcCard'),'last round review'],
  ['Day recap','All the rounds of one day together',card('last','#dayCard'),'36 holes'],
  ['Round review','Decisions against execution, shot by shot',card('last','#rvCard'),''],
  ['Logged shots','Every shot you logged on the course',card('last','#stCard'),'miss tags'],
  ['TrackMan course rounds','Your simulator rounds, scored shot by shot',card('last','#trCard'),'sim'],
  ['Trends and misses','Scores over time, where misses go, course by course',sect('trends'),'fairways greens chart'],
  ['Progress over time','Month by month strokes gained',card('trends','#pgCard'),'']]],
 ['Practice',[
  ['Weekly practice plan','Drills ranked by the strokes they can save',card('practice','#pp'),'drills'],
  ['Four-week focus','One skill, tested at the start and the end',card('sum','#fcCard'),'putting test'],
  ['Practice on TrackMan','Run a session and score it against the plan',api('__ccPractice'),'range session import'],
  ['Mixed range session','A new club and target every ball, 10 to 20 minutes',api('__ccMix'),'random practice trackman'],
  ['Play a course on TrackMan','A course game for the range or simulator',api('__ccGame'),'coursegame'],
  ['Putting at home','Ten minutes on a mat, one score out of 30',api('__ccHome'),'winter mat'],
  ['Putting warm-up','Ten minutes on the practice green before a round',api('__ccWarmup'),'lag speed'],
  ['Shot routine','Your steps before every shot',card('practice','#srCard'),'pre-shot'],
  ['Lesson page','What your coach said, and one page to take along',card('practice','#lsCard'),'coach pro']]],
 ['Swing',[
  ['Work on this','Your swing thoughts and drills',card('practice','#sfCard'),'fix focus'],
  ['Swing notes','Videos, pictures and what they show',card('practice','#swCard'),'video'],
  ['Swing in 3D','Your swing before and after the change, and on your videos',api('__cc33'),'three d model shadow head still overlay video'],
  ['Clubface and path','Turn the face and see where the ball goes',api('__cc3Face'),'three d impact trackman open closed slice hook'],
  ['Swing drift','How your club numbers move over time',card('practice','#sdCard'),'path face trackman']]],
 ['Clubs and distances',[
  ['Distances and dispersion','Carry, total and spread for every club',bag('dist','#bagRows'),'bag yardage'],
  ['Range versus course','Where the range flatters you',bag('gap','#gapCard'),'gap'],
  ['Wedge matrix','Half, three-quarter and full wedge carries',bag('wedges','#wmCard'),'partial'],
  ['Grass-day distances','Carries measured on real grass',bag('grass','#grCard'),'mat'],
  ['Learn from a round','Turn logged shots into grass carries',bag('grass','#rlCard'),''],
  ['Scoring curve','Strokes to hole out from every distance',bag('curve','#curveCard'),'expected']]],
 ['Putting and greens',[
  ['Putting stroke in 3D','A steady stroke next to the one behind your misses',api('__cc3Putt'),'three d putter head still'],
  ['Putting log','Makes and three-putts by distance',card('putting','#pCard'),''],
  ['Putting and short game numbers','Against golfers of your handicap',card('putting','#sgnCard'),'up and down chip'],
  ['Green notes','Slope, grain and speed you wrote down',card('putting','#gnCard'),'read']]],
 ['Data and settings',[
  ['Import data','TrackMan, 18Birdies, or a zip of both',data('import','#dimCard'),'csv upload load sessions'],
  ['Profile and handicap','Handicap, goal and home course',data('profile','#profCard'),'settings account'],
  ['Courses','Every course, plus map or add your own',data('courses','#courseList'),'add course map editor'],
  ['Ask Claude','A question about your bag, your game or a hole',{ok:()=>!!Q('nav [data-tab=ask]'),run:()=>{tab('ask');scrollTo(0,0)}},'chat help']]]];

/* ---------- styles ---------- */
document.head.insertAdjacentHTML('beforeend',`<style id="appNavCss">
#mt{position:fixed;inset:0;z-index:61;background:var(--bg);color:var(--ink);overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
#mt[hidden],#rtBar[hidden]{display:none}
#mt .mtIn{padding:max(18px,env(safe-area-inset-top,0px)) 16px 28px}
#mt h2{margin:0 0 12px;font-size:28px;font-weight:500;letter-spacing:-.02em;line-height:1.15}
#mtF{width:100%;min-height:48px;padding:0 16px;border-radius:14px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:inherit;font-size:16px}
#mtF:focus-visible{outline:2px solid var(--acc);outline-offset:1px}
.mtG{padding-top:22px;break-inside:avoid}.mtG[hidden],.mtR[hidden]{display:none}
.mtG h3{margin:0 0 8px 2px;font-size:15px;font-weight:600}
.mtL{background:var(--panel);border:1px solid var(--line);border-radius:16px;overflow:hidden}
.mtR{display:grid;grid-template-columns:minmax(0,1fr) 8px;gap:12px;align-items:center;width:100%;min-height:60px;padding:10px 18px 10px 16px;border:0;border-top:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.mtR:first-child,.mtR.f{border-top:0}.mtR:hover{background:var(--soft)}.mtR:focus-visible{outline:2px solid var(--acc);outline-offset:-3px;border-radius:16px}
.mtR b{display:block;font-size:16px;font-weight:500;line-height:1.3}.mtR small{display:block;font-size:13.5px;line-height:1.35;color:var(--mute)}
.mtR::after{content:"";width:7px;height:7px;border-right:1.8px solid var(--mute);border-top:1.8px solid var(--mute);transform:rotate(45deg)}
#mtNo{margin:20px 2px;color:var(--mute)}
.mtHit{scroll-margin-top:68px!important;outline:2px solid var(--acc);outline-offset:3px;border-radius:18px}
#mtRail{display:flex}
#mtRail .s{display:none}
.jmp{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:-4px 0 14px;padding:2px 0}.jmp::-webkit-scrollbar{display:none}.jmp[hidden]{display:none}
.jmp button{flex:none;min-height:40px;padding:0 14px;border:1px solid var(--line);border-radius:99px;background:transparent;color:var(--ink);font:inherit;font-size:14px;cursor:pointer;white-space:nowrap}
.jmp button:hover{background:var(--soft)}.jmp button:focus-visible{outline:2px solid var(--acc);outline-offset:-2px}
.flB{display:none}
#rtBar{display:none}
@media(min-width:901px){
 #mt{left:92px}
 #mt .mtIn{max-width:1240px;margin:0 auto;padding:36px 40px 48px}
 #mt h2{font-size:34px}#mtF{max-width:460px}
 #mtB{columns:3 300px;column-gap:20px}
 .jmp{flex-wrap:wrap}
}
@media(max-width:900px){
 nav.rail [data-tab=ask],nav.rail [data-tab=data]{display:none}
 #mtRail .l{display:none}#mtRail .s{display:inline}
 #mt,#rx{bottom:var(--tabH)}
 .jmp{margin-right:calc(-1 * max(16px,4vw));padding-right:16px}.jmp button{min-height:44px}
 .flB{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:44px;margin:8px 0 14px;padding:6px 0;border:0;border-block:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;font-size:14.5px;text-align:left;cursor:pointer}
 .flB span:last-child{color:var(--acc);font-weight:500;flex:none}
 .flB[hidden]{display:none}.flB:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
 .flB+.row:not(.flOn){display:none}
 #rtBar:not([hidden]){display:flex;position:fixed;left:0;right:0;bottom:var(--tabH);z-index:62;align-items:center;gap:12px;height:56px;padding:0 8px 0 16px;border:0;border-top:1px solid var(--line);background:var(--acc);color:var(--accInk);font:inherit;font-size:15px;text-align:left;cursor:pointer}
 #rtBar b{font-weight:600}#rtBar .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #rtBar .g{flex:none;display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:99px;background:var(--accInk);color:var(--acc);font-weight:600;font-size:14.5px}
 #rtBar:focus-visible{outline:3px solid var(--ink);outline-offset:-5px}
 body.rtOn{--rtH:56px}
 body.rtOn #mt,body.rtOn #rx,body.rtOn #pm,body.rtOn #tv{bottom:calc(var(--tabH) + 56px)}
 body.rtOn main{padding-bottom:calc(var(--tabH) + 68px)}
}
</style>`);

/* ---------- All tools ---------- */
Q('nav.rail').insertAdjacentHTML('beforeend','<button type="button" id="mtRail" class="wsRail" title="All tools (Ctrl or Cmd + K)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg><span class="l">All tools</span><span class="s">More</span></button>');
{const d=Q('nav.rail [data-tab=data]');if(d)d.after(Q('#mtRail'))}
document.body.insertAdjacentHTML('beforeend',`<div id="mt" role="region" aria-label="All tools" hidden><div class="mtIn"><h2>All tools</h2><input id="mtF" type="search" placeholder="Find a tool" aria-label="Find a tool" autocomplete="off"><p id="mtNo" hidden>Nothing matches. Try a shorter word.</p><div id="mtB">${TOOLS.map(([g,L],i)=>`<section class="mtG"><h3>${esc(g)}</h3><div class="mtL">${L.map((x,j)=>`<button type="button" class="mtR" data-mtr="${i}.${j}"><span><b>${esc(x[0])}</b><small>${esc(x[1])}</small></span></button>`).join('')}</div></section>`).join('')}</div></div></div>
<button type="button" id="rtBar" hidden><span class="t"></span><span class="g">Back to round</span></button>`);
const mt=Q('#mt'),F=Q('#mtF');
const item=b=>{const[i,j]=b.dataset.mtr.split('.');return TOOLS[i][1][j]};
function filter(){const w=F.value.toLowerCase().split(/\s+/).filter(Boolean);let any=false;
  for(const g of mt.querySelectorAll('.mtG')){let n=0;const gt=g.querySelector('h3').textContent.toLowerCase();
    for(const b of g.querySelectorAll('.mtR')){const x=item(b),t=(x[0]+' '+x[1]+' '+x[3]+' '+gt).toLowerCase();let on=w.every(k=>t.includes(k));if(on)try{on=!!x[2].ok()}catch(e){on=false}
      b.hidden=!on;b.classList.toggle('f',on&&!n);if(on)n++}
    g.hidden=!n;if(n)any=true}
  Q('#mtNo').hidden=any}
F.addEventListener('input',filter);
F.addEventListener('keydown',e=>{if(e.key==='Enter'){const b=mt.querySelector('.mtG:not([hidden]) .mtR:not([hidden])');if(b&&F.value.trim())b.click()}});
function open(){W.__ccShell?.closeAll();W.__ccVia='';F.value='';filter();mt.hidden=false;document.documentElement.style.overflow='hidden';if(!mq.matches)F.focus()}
function close(){if(mt.hidden)return;mt.hidden=true;document.documentElement.style.overflow=''}
Q('#mtRail').addEventListener('click',()=>{if(!mt.hidden&&mq.matches){mt.scrollTo({top:0});return}open()});
/* a page opened from here keeps More lit; a dialog opens on top and closes back to this list */
mt.addEventListener('click',e=>{const b=e.target.closest('[data-mtr]');if(!b)return;const x=item(b);
  const was=[...document.querySelectorAll('dialog[open]')].length;W.__ccVia='more';
  try{x[2].run()}catch(err){console.warn('tool',x[0],err)}
  setTimeout(()=>{const dlg=document.querySelectorAll('dialog[open]').length>was;if(!dlg)close0()},0)});
function close0(){if(mt.hidden)return;mt.hidden=true;if(!['#rx','#pm','#tv','#ws'].some(i=>Q(i)&&!Q(i).hidden))document.documentElement.style.overflow=''}
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='k'){if(Q('dialog[open]'))return;e.preventDefault();mt.hidden?open():F.focus()}
  else if(e.key==='Escape'&&!mt.hidden&&!Q('dialog[open]')){close();W.__ccShell?.sync()}});
{const ul=Q('#mcMenu ul');if(ul){ul.insertAdjacentHTML('beforeend','<li><button type="button" data-mt="1">All tools and pages</button></li>');Q('#mcMenu').addEventListener('click',e=>{if(!e.target.closest('[data-mt]'))return;Q('#mcMenu').close();open()})}}
W.__ccTools={open,close};

/* ---------- back to the round ---------- */
const bar=Q('#rtBar');let left=null;
const overlay=()=>['#ws','#rx','#mt','#pm','#tv'].some(i=>Q(i)&&!Q(i).hidden);
const onPlay=()=>!!Q('#play.on')&&!overlay();
function sync(){const L=live(),s=S();if(!L||!s?.course){if(!bar.hidden)bar.hidden=true;document.body.classList.remove('rtOn');return}
  if(onPlay()&&s.course.id===L.course)left=s.hole;
  const hide=onPlay()&&s.course.id===L.course||Q('#ws')&&!Q('#ws').hidden;
  if(bar.hidden!==!!hide)bar.hidden=!!hide;document.body.classList.toggle('rtOn',!hide);if(hide)return;
  const st=W.__ccRound.status?.(),d=st?Math.round(st.diff):0,n=back(L);
  const t=`<b>Hole ${n}</b>${st?.done.length?` · thru ${st.done.length}, ${d===0?'on plan':Math.abs(d)+(d>0?' behind':' ahead')}`:` · target ${esc(L.target)}`}`;
  if(bar.firstElementChild.innerHTML!==t)bar.firstElementChild.innerHTML=t}
const back=L=>left||(L.holes.find(h=>L.scores[h.n]==null)||L.holes[0]).n;
bar.addEventListener('click',()=>{const L=live(),s=S();if(!L)return;const n=back(L);W.__ccShell?.closeAll();
  if(s.course.id===L.course&&s.hole===n)tab('play');else C().goHole?.(L.course,n);/* same hole: just show it, so the ball stays where it was put */sync()});
const later=()=>setTimeout(sync,0);
for(const id of ['#ws','#rx','#mt','#pm','#tv'])if(Q(id))new MutationObserver(later).observe(Q(id),{attributes:true,attributeFilter:['hidden']});
new MutationObserver(later).observe(Q('#play'),{attributes:true,attributeFilter:['class']});
if(Q('#hNum'))new MutationObserver(later).observe(Q('#hNum'),{childList:true,characterData:true,subtree:true});
if(Q('#rpStrip'))new MutationObserver(later).observe(Q('#rpStrip'),{childList:true,attributes:true});
Q('#courseSel')?.addEventListener('change',later);later();

/* ---------- phones: every tab keeps its place ---------- */
const pos={};
Q('nav.rail').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b||!e.isTrusted||!mq.matches)return;
  const cur=Q('main>section.on')?.id,covered=overlay();if(cur)pos[cur]=cur===b.dataset.tab&&!covered?0:scrollY;
  requestAnimationFrame(()=>scrollTo(0,pos[b.dataset.tab]||0))},true);

/* ---------- My game: jump to a card; phones fold the filters ---------- */
const NAME={sfCard:'Work on this',sgCard:'Strokes gained',htCard:'Hole types',tkMon:'Caddie chat',pp:'Weekly plan',cgCard:'Practice like you play',trCard:'TrackMan rounds',rvCard:'Round review',tkCard:'Caddie chat',goal:'Against your goal',pwCard:'Warm-up',sgnCard:'Your numbers',fcCard:'Four-week focus',rcCard:'Recap',hmCard:'At home'};
const title=el=>{if(NAME[el.id])return NAME[el.id];const h=el.querySelector('h3');if(!h)return'';const t=[...h.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());return(t||h).textContent.trim().split(/[,:]/)[0]};
let jl=[];
function jumps(){const nav=Q('#game .gnav'),g=Q('#game');if(!nav)return;let box=Q('.jmp');if(!box){nav.insertAdjacentHTML('afterend','<div class="jmp" role="group" aria-label="In this section" hidden></div>');box=Q('.jmp');
    box.addEventListener('click',e=>{const b=e.target.closest('[data-j]');if(b)jl[+b.dataset.j]?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})})}
  jl=QA(`#game [data-g="${g.dataset.sec}"]`).filter(e=>!e.hidden&&e.getClientRects().length&&title(e));
  const h=jl.map((e,i)=>`<button type="button" data-j="${i}">${esc(title(e))}</button>`).join('');box.hidden=jl.length<3;if(box.__h!==h){box.__h=h;box.innerHTML=h;box.scrollLeft=0}}
let jt=0;const jSoon=()=>{clearTimeout(jt);jt=setTimeout(()=>{if(Q('#game.on')){jumps()}folds();foldCards()},120)};
const sel=id=>Q(id)?.selectedOptions[0]?.textContent||'';
function fold(row,text){if(!row)return;let b=row.previousElementSibling;if(!b?.classList.contains('flB')){row.insertAdjacentHTML('beforebegin','<button type="button" class="flB" aria-expanded="false"><span></span><span>Change</span></button>');b=row.previousElementSibling;
    b.addEventListener('click',()=>{const on=row.classList.toggle('flOn');b.setAttribute('aria-expanded',String(on));b.lastElementChild.textContent=on?'Close':'Change'});row.addEventListener('change',jSoon)}
  const t=text();b.hidden=!t;if(!t)row.classList.add('flOn');else if(b.getAttribute('aria-expanded')!=='true')row.classList.remove('flOn');if(t&&b.firstElementChild.textContent!==t)b.firstElementChild.textContent=t}
function folds(){
  fold(Q('#game .wrap>.row'),()=>Q('#gBody')?.hidden!==false?'':`${sel('#gWin').replace(/^All$/,'All rounds').replace(/^Last (\d+)$/,'Last $1 rounds')}, against ${sel('#gCmp').replace(/^(\d+) handicap/,'a $1 handicap').toLowerCase()}`);
  fold(Q('#bag .wrap>.row'),()=>S()?.clubs?.length?`${sel('#rangeSel')}${/^No/.test(sel('#bag .rwSel'))?'':', recent shots count more'}`:'')}
new MutationObserver(jSoon).observe(Q('#game'),{attributes:true,attributeFilter:['data-sec','class']});
new MutationObserver(jSoon).observe(Q('#bag'),{attributes:true,attributeFilter:['class']});
if(Q('#gBody'))new MutationObserver(jSoon).observe(Q('#gBody'),{childList:true,attributes:true,attributeFilter:['hidden']});
if(Q('#game .wrap'))new MutationObserver(m=>{if(m.some(x=>[...x.addedNodes].some(n=>n.classList?.contains('card'))))jSoon()}).observe(Q('#game .wrap'),{childList:true});
addEventListener('cc:plan',jSoon);jSoon();

/* ---------- My game on phones: long cards open as their first screenful (the Summary was 12 screens, one round list 8) ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>.fcB{display:none}
@media(max-width:900px){#game .fcC{position:relative;max-height:620px;overflow:clip}
#game .fcC>.fcB{display:flex;position:absolute;left:0;right:0;bottom:0;align-items:flex-end;justify-content:center;height:112px;padding:0 0 12px;border:0;background:linear-gradient(transparent,var(--panel) 52px);color:var(--acc);font:inherit;font-weight:600;font-size:15px;cursor:pointer}
#game .fcB:focus-visible{outline:2px solid var(--acc);outline-offset:-4px;border-radius:16px}
#game .lnk{padding-block:9px}#game td .lnk{min-height:40px;min-width:40px}#game summary{min-height:40px;padding-block:9px}}</style>`);
const opened=new Set();
function unfold(c){if(!c.classList.contains('fcC'))return;opened.add(c.id);c.classList.remove('fcC');c.querySelector(':scope>.fcB')?.remove()}
function foldCards(){if(!mq.matches||!Q('#game.on')){if(!mq.matches)QA('#game .fcC').forEach(unfold);return}
  for(const c of QA('#game .card[data-g][id]')){if(c.hidden||opened.has(c.id)||!c.getClientRects().length)continue;const b=c.querySelector(':scope>.fcB');
    if(c.classList.contains('fcC')){if(!b){c.classList.remove('fcC')}else{b.parentNode.append(b);if(c.scrollHeight>820)continue;c.classList.remove('fcC');b.remove();continue}}
    if(c.scrollHeight>960){c.classList.add('fcC');c.insertAdjacentHTML('beforeend',`<button type="button" class="fcB">Show all of ${esc(title(c).replace(/^./,x=>x.toLowerCase()).replace(/^trackMan/,'TrackMan'))}</button>`)}}}
Q('#game')?.addEventListener('click',e=>{const b=e.target.closest('.fcB');if(!b)return;const c=b.parentNode;unfold(c);c.tabIndex=-1;c.focus({preventScroll:true});c.style.outline='none'});
{const prev=Element.prototype.scrollIntoView;/* a link to a card, or to something inside it, opens it first */
 Element.prototype.scrollIntoView=function(...a){const c=this.closest?.('#game .fcC');if(c)unfold(c);return prev.apply(this,a)}}
})();
