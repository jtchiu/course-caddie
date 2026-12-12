/* Course Caddie: forecast weather and compass wind in every pick (Dec 12).
   A page can't fetch a weather service, so Claude fetches the forecast (Open-Meteo, hourly) and writes it to
   db data/users/<uid>/lists/weather/<courseId>:
     {course, name, lat, lon, tz, utcOff (minutes, e.g. -300), date 'YYYY-MM-DD', tee 'HH:MM', source, fetched (ISO),
      rain24 (inches in the 24 h before the tee time), hours:[{t:'YYYY-MM-DDTHH:00' local, temp °F, mph, gust, from (deg, compass), pop %, rain in}]}
   index.html condF() calls window.__ccWx.at(planning): wind speed and direction for the hole's hour, turned against
   this shot's direction on the map (x = east, y = north on courses that have an origin), so into/helping/cross change
   hole by hole and shot by shot. Temperature comes from the forecast hour; ground turns soft after 0.25 in of rain.
   A wind typed in the Conditions box as a compass direction (COND.wfrom) is turned the same way.
   The current shot uses the time now while the round is on (inside the forecast hours); otherwise, and for the game
   plan, hole n is played at tee time + (n-1) x 15 min. LS cc_wxOn {cid:bool}, cc_wxTee {cid:'HH:MM'}, cc_wxDoc_<cid> (offline copy). */
(()=>{
const C=()=>window.__cc||{},LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const PTS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const cmp=d=>PTS[Math.round((((d%360)+360)%360)/22.5)%16];
const REL=['into you','into you, from the right','from the right','helping, from the right','helping','helping, from the left','from the left','into you, from the left'];
const relTxt=r=>REL[Math.round((((r%360)+360)%360)/45)%8];
const DOCS={},want={};let on=LSg('wxOn',{}),tees=LSg('wxTee',{});

/* ---------- forecast doc ---------- */
async function load(cid,force){if(!cid||(!force&&cid in want))return;want[cid]=1;
  if(!(cid in DOCS)){const o=LSg('wxDoc_'+cid,null);if(o)DOCS[cid]=o}
  const S=C().S;for(let i=0;i<40&&!S?.db;i++)await new Promise(r=>setTimeout(r,500));
  if(!S?.db||!S.uid)return;
  try{const d=await S.db.collection(`data/users/${S.uid}/lists/weather`).doc(cid).get();if(d.exists){const v=d.data();if(v&&Array.isArray(v.hours)&&v.hours.length){const old=DOCS[cid];DOCS[cid]=v;LSs('wxDoc_'+cid,v);if(!old||old.fetched!==v.fetched){C().S.cache=null;window.__ccRefresh?.()}}}}catch(e){console.warn('weather',e)}}
const doc=()=>{const c=C().S?.course;return c?DOCS[c.id]||null:null};
const ep=(d,t)=>Date.parse(t+(t.length===16?':00':'')+'Z')-(+d.utcOff||0)*60000;/* local wall time at the course -> epoch ms */
const teeT=d=>tees[C().S?.course?.id]||d.tee||'08:00';
const teeEp=d=>ep(d,d.date+'T'+teeT(d));
function live(d){const n=Date.now(),a=ep(d,d.hours[0].t),b=ep(d,d.hours[d.hours.length-1].t)+36e5;return n>=a&&n<=b&&n>=teeEp(d)-36e5}
function hourAt(d,ms){let best=null,bd=1e18;for(const h of d.hours){const x=Math.abs(ep(d,h.t)-ms);if(x<bd){bd=x;best=h}}return bd<=3*36e5?best:null}
function whenFor(d,n,planning){return!planning&&live(d)?Date.now():teeEp(d)+(Math.max(1,n)-1)*15*6e4}
const useFc=d=>!!d&&on[d.course||C().S?.course?.id]!==false;

/* ---------- shot direction on the map ---------- */
function bearing(){const S=C().S,c=S?.course;if(!c||!c.origin||c.demo)return null;
  const h=c.holes[S.hole-1];if(!h)return null;let B=S.ball,P=S.pin;
  if(S.typed){/* typed yards: walk back from the pin along the hole line */P=h.pin;const L=(h.line?.length>1?h.line:[Object.values(h.tees)[0],h.pin]).slice().reverse();let d=+S.typed.D||0;B=L[L.length-1];
    for(let i=1;i<L.length;i++){const s=Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]);if(d<=s){const k=d/(s||1);B=[L[i-1][0]+(L[i][0]-L[i-1][0])*k,L[i-1][1]+(L[i][1]-L[i-1][1])*k];break}d-=s}}
  if(!B||!P)return null;const dx=P[0]-B[0],dy=P[1]-B[1];if(Math.hypot(dx,dy)<3)return null;
  return(Math.atan2(dx,dy)*180/Math.PI+360)%360}

/* ---------- what condF() uses ---------- */
function at(planning){const S=C().S,CO=C().COND;if(!S?.course)return null;const d=doc();let w=null;
  if(useFc(d)){const h=hourAt(d,whenFor(d,S.hole,planning));if(h)w={mph:Math.max(0,Math.min(40,+h.mph||0)),gust:+h.gust||0,from:+h.from||0,temp:Math.round(+h.temp),pop:h.pop,rain:h.rain,firm:(+d.rain24||0)>=.25?'soft':null,t:h.t,fc:1}}
  if(!w&&CO&&CO.wfrom!=null&&+CO.mph>0)w={mph:Math.max(0,Math.min(40,+CO.mph||0)),from:+CO.wfrom,temp:null,firm:null};
  if(!w)return null;
  const b=bearing(),mph=Math.round(w.mph);
  if(b==null)return{mph:0,rel:0,temp:w.temp,firm:w.firm,w,nob:1,shot:`${mph} mph from ${cmp(w.from)}, not applied: this course map has no compass direction`};
  const rel=((w.from-b)%360+360)%360;
  return{mph:w.mph,rel,temp:w.temp,firm:w.firm,w,b,shot:mph?`${mph} mph from ${cmp(w.from)}${w.gust>w.mph+4?` (gusts ${Math.round(w.gust)})`:''}, ${relTxt(rel)} on this shot`:'calm'}}
const hh=t=>{const[H,M]=t.slice(11,16).split(':').map(Number);return`${H%12||12}${M?':'+String(M).padStart(2,'0'):''} ${H<12?'AM':'PM'}`};
function txt(){const x=at();if(!x)return null;const w=x.w,CO=C().COND,T=w.temp??(+CO.temp||75),F=w.firm||CO.firm;
  const gr={soft:'soft',normal:'normal',firm:'firm',vfirm:'very firm'}[F]||F;
  return`${Math.round(w.mph)?Math.round(w.mph)+' mph from '+cmp(w.from):'calm'}, ${T}°F, ${gr} ground${w.fc?' · forecast '+hh(w.t):''}`}
function key(){const d=doc();if(useFc(d))return'fc:'+d.fetched+':'+teeT(d)+':'+d.date;const CO=C().COND;return CO?.wfrom!=null&&+CO.mph>0?'c:'+CO.wfrom+':'+CO.mph:''}

/* ---------- Conditions box ---------- */
const css=document.createElement('style');css.textContent=`
#wxBox{margin:10px 0 4px;padding:10px 12px;border-radius:12px;background:var(--soft);font-size:14px;line-height:1.45}
#wxBox[hidden]{display:none}
#wxBox .wxTop{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}
#wxBox .wxTop label{display:flex;align-items:center;gap:8px;font-weight:600;min-height:36px}
#wxBox .wxTop input[type=checkbox]{width:20px;height:20px;margin:0}
#wxBox .wxTee{display:flex;align-items:center;gap:6px;color:var(--mute)}#wxBox .wxTee input{width:auto;min-height:34px;padding:2px 6px}
#wxBox .wxNow{margin-top:6px}
#wxBox .wxHrs{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:4px;margin-top:8px}
#wxBox .wxHrs span{display:flex;flex-direction:column;align-items:center;padding:4px 2px;border-radius:8px;font-size:12px;color:var(--mute)}
#wxBox .wxHrs span b{color:var(--ink);font-size:13px;font-weight:600}#wxBox .wxHrs span.cur{outline:1.5px solid var(--line);background:var(--bg,transparent)}
#wxBox .wxHrs svg{width:14px;height:14px;margin:2px 0}
#wxBox .wxSrc{margin-top:8px;font-size:12px;color:var(--mute)}
.condf input:disabled,.condf select:disabled{opacity:.75}
.mcCarry{position:relative}.mcWx{position:absolute;top:2px;right:0;display:flex;align-items:center;gap:6px;min-height:40px;padding:4px 12px 4px 8px;border:1px solid var(--line);border-radius:999px;background:var(--card,transparent);color:var(--ink);font:inherit;font-size:13px;line-height:1.15;text-align:left;cursor:pointer}
.mcWx svg{width:22px;height:22px;flex:none}.mcWx b{font-size:15px;font-weight:600}.mcWx small{display:block;color:var(--mute);font-size:12px}
`;document.head.appendChild(css);
/* arrow points where the wind blows to */
const arr=from=>`<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${(from+180)%360}deg)"><path d="M12 3v18M12 3l-6 6M12 3l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
let lastHtml='';
function dayTxt(d){try{return new Date(d.date+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'})}catch(e){return d.date}}
function fetchedTxt(d){try{const t=new Date(d.fetched);return t.toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit'})}catch(e){return''}}
function ui(){const box=document.getElementById('wxBox'),S=C().S;if(!box||!S?.course)return;load(S.course.id);
  const d=doc(),use=useFc(d),x=at(),dis=!!(use&&x?.w?.fc);
  ['cMph','cFrom','cTemp'].forEach(id=>{const e=document.getElementById(id);if(e)e.disabled=dis});
  if(dis){const w=x.w;const m=document.getElementById('cMph'),f=document.getElementById('cFrom'),t=document.getElementById('cTemp'),g=document.getElementById('cFirm');
    m.value=Math.round(w.mph)||'';f.value='c'+(Math.round(w.from/22.5)%16)*22.5;t.value=w.temp;g.value=w.firm||C().COND.firm}
  else if(box.dataset.dis==='1')C().condUI?.();
  box.dataset.dis=dis?'1':'';
  const sum=document.getElementById('condSum');if(sum)sum.textContent='Conditions: '+(window.__ccWx.txt()||sum.textContent.replace(/^Conditions:\s*/,''));
  let html;
  if(!d){const c=S.course;html=c.origin&&!c.demo?`<div>No forecast loaded for ${esc(c.name)}. Ask Claude “get the forecast for my round at ${esc(c.name.replace(/^.*?:\s*/,''))}” and it shows up here, hole by hole. Or type the wind below with a compass direction.</div>`:'';}
  else{const n=S.hole,cur=hourAt(d,whenFor(d,n)),lv=live(d),t0=teeEp(d);
    const hrs=d.hours.filter(h=>{const e=ep(d,h.t);return e>=t0-36e5&&e<=t0+6*36e5}).slice(0,8);
    html=`<div class="wxTop"><label><input type="checkbox" id="wxUse"${use?' checked':''}> Use the forecast</label><span class="wxTee">${esc(dayTxt(d))}, tee time <input type="time" id="wxTee" value="${esc(teeT(d))}" aria-label="Tee time"></span></div>`+
     (use&&cur?`<div class="wxNow">Hole ${n}, ${lv?'now':'about '+hh(new Date(whenFor(d,n)+(+d.utcOff||0)*6e4).toISOString())}: <b>${Math.round(cur.mph)} mph from ${cmp(cur.from)}</b>${cur.gust>cur.mph+4?`, gusts ${Math.round(cur.gust)}`:''}, ${Math.round(cur.temp)}°F${cur.pop>=20?`, rain ${cur.pop}%`:''}.${x&&!x.nob&&Math.round(x.mph)?` This shot: ${esc(relTxt(x.rel))}.`:x?.nob?' This course map has no compass direction, so the wind is left out.':''}${(+d.rain24||0)>=.25?` ${(+d.rain24).toFixed(2)} in of rain before the round, so the ground is set to soft.`:''}</div>`:use?'<div class="wxNow">The forecast doesn’t cover this tee time.</div>':'<div class="wxNow">Forecast off: the wind, temperature and ground below are yours.</div>')+
     (hrs.length?`<div class="wxHrs">${hrs.map(h=>`<span class="${cur&&h.t===cur.t&&use?'cur':''}">${hh(h.t)}${arr(+h.from)}<b>${Math.round(h.mph)}</b>${cmp(+h.from)} · ${Math.round(h.temp)}°${h.pop>=20?`<br>${h.pop}% rain`:''}</span>`).join('')}</div>`:'')+
     `<div class="wxSrc">${esc(d.source||'Forecast')}, fetched ${esc(fetchedTxt(d))}. Wind is the 10 m forecast; arrows point where it blows. To refresh, ask Claude to update the Course Caddie forecast.</div>`}
  box.hidden=!html;if(html!==lastHtml){box.innerHTML=html;lastHtml=html}}
document.addEventListener('change',e=>{const S=C().S,cid=S?.course?.id;if(!cid)return;
  if(e.target.id==='wxUse'){on[cid]=e.target.checked;LSs('wxOn',on);e.stopPropagation();S.cache=null;window.__ccRefresh?.();return}
  if(e.target.id==='cFirm'&&document.getElementById('wxBox')?.dataset.dis==='1'){const CO=C().COND;CO.firm=e.target.value;try{localStorage.setItem('cc_cond',JSON.stringify(CO))}catch(x){}e.stopPropagation();S.cache=null;window.__ccRefresh?.();return}
  if(e.target.id==='wxTee'){const v=e.target.value;if(/^\d\d:\d\d$/.test(v)){tees[cid]=v;LSs('wxTee',tees);S.cache=null;window.__ccRefresh?.()}e.stopPropagation()}},true);

/* phone shot card: wind chip, arrow drawn against the shot (up = where you are hitting) */
const RS=['into you','into, off right','off the right','helping, off right','helping','helping, off left','off the left','into, off left'];
function chip(){const card=document.querySelector('#mcBody .mcCarry');if(!card)return;let el=card.querySelector('.mcWx');const x=at();
  if(!x||x.nob||!Math.round(x.mph)){el?.remove();return}
  const h=`${arr(x.rel)}<span><b>${Math.round(x.mph)} mph</b><small>${RS[Math.round(x.rel/45)%8]}</small></span>`;
  if(!el){el=document.createElement('button');el.type='button';el.className='mcWx';el.onclick=()=>document.querySelector('[data-go=cond]')?.click();card.appendChild(el)}
  el.setAttribute('aria-label',`Wind ${Math.round(x.mph)} mph from ${cmp(x.w.from)}, ${relTxt(x.rel)}. Open wind and conditions`);
  if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}
const mb=()=>{const b=document.getElementById('mcBody');if(!b)return setTimeout(mb,500);new MutationObserver(()=>chip()).observe(b,{childList:true})};mb();

window.__ccWx={at,txt,key,ui,load:cid=>load(cid,true),bearing,cmp,relTxt,get doc(){return doc()}};
})();
