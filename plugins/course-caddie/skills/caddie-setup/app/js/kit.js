/* Small shared parts for the improvement features (double check, focus, home putting, play a course, routine, lesson page):
   one dialog style and one private list store with a phone copy. Load before js/double-check.js. */
(()=>{
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LSg=(k,d)=>{try{const v=localStorage.getItem('cc_'+k);return v?JSON.parse(v):d}catch(e){return d}},LSs=(k,v)=>{try{localStorage.setItem('cc_'+k,JSON.stringify(v))}catch(e){}};
const pad=x=>String(x).padStart(2,'0'),iso=(d=new Date())=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,at=d=>new Date(d+'T12:00');
const days=(a,b)=>Math.round((at(b)-at(a))/864e5),plus=(d,n)=>{const x=at(d);x.setDate(x.getDate()+n);return iso(x)};
const dayT=d=>{const a=days(d,iso());return a===0?'today':a===1?'yesterday':at(d).toLocaleDateString(undefined,{month:'short',day:'numeric',...(Math.abs(a)>300?{year:'numeric'}:{})})};
document.head.insertAdjacentHTML('beforeend',`<style>
.dcDlg{padding:0;border:0;outline:none;border-radius:22px;width:min(520px,100vw);max-width:100vw;max-height:100dvh;background:var(--panel);color:var(--ink);overflow:hidden;flex-direction:column}
.dcDlg[open]{display:flex}.dcDlg::backdrop{background:rgba(0,0,0,.45)}
@media(max-width:520px){.dcDlg{border-radius:0;width:100vw;height:100dvh}}
.dc{flex:1;overflow:auto;padding:22px 18px 14px;padding-top:max(22px,env(safe-area-inset-top))}
.dc h2{margin:0;font-size:22px;font-weight:600}.dc h3{margin:0}.dc p{margin:6px 0 0;line-height:1.45}
.dcBar{display:flex;gap:8px;padding:12px 18px;padding-bottom:max(16px,env(safe-area-inset-bottom));border-top:1px solid var(--line)}
.dcBar .btn.pri{flex:1}
.dcH{padding:14px 0;border-bottom:1px solid var(--line)}.dcH:last-child{border-bottom:0}
.dcHt{display:flex;justify-content:space-between;gap:10px;align-items:baseline;font-size:16px}.dcHt b{font-weight:600}.dcHt span{color:var(--mute);font-size:14px;text-align:right}
.dcCh{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:10px}
.dcCh button{min-height:44px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);font:inherit;font-size:14.5px;line-height:1.15;padding:4px;cursor:pointer}
.dcCh button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
.dcSays{margin:0 0 10px;color:var(--mute);font-size:14px}
.dcNo{min-height:44px;border:0;background:transparent;color:var(--mute);font:inherit;font-size:14px;padding:0;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.dcNo[aria-pressed=true]{color:var(--ink);font-weight:600}
.dcL{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:8px}
.dcL button{display:flex;width:100%;min-height:56px;justify-content:space-between;align-items:center;gap:12px;text-align:left;border:1px solid var(--line);border-radius:14px;background:transparent;color:var(--ink);font:inherit;font-size:15px;padding:9px 14px;cursor:pointer}
.dcL button span span{display:block;color:var(--mute);font-size:14px}.dcL button>em{font-style:normal;color:var(--acc);font-weight:600;font-size:14px;white-space:nowrap}
.dcF{display:grid;gap:10px;margin-top:14px}.dcF label{display:grid;gap:4px;font-size:14px;color:var(--mute)}
.dcF input,.dcF select{width:100%;min-height:44px;font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:0 10px;box-sizing:border-box}
.dcT{width:100%;border-collapse:collapse;margin-top:14px;font-size:15px;font-variant-numeric:tabular-nums}
.dcT th{font-weight:500;color:var(--mute);font-size:14px;text-align:center;padding:4px}.dcT td{padding:3px 4px;text-align:center}
.dcT input{width:100%;max-width:76px;min-height:44px;text-align:center;font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:10px;box-sizing:border-box;padding:0}
.dcT tr.q input[data-g=s]{border:2px solid var(--bad)}.dcT tr.tot td{font-weight:600;padding:8px 4px;border-bottom:1px solid var(--line)}
.dcWarn{color:var(--bad)}
.dcB{display:grid;gap:8px;margin-top:12px}.dcB>div{display:grid;grid-template-columns:104px minmax(0,1fr) 28px;gap:10px;align-items:center;font-size:15px}
.dcB i{display:block;height:10px;border-radius:5px;background:var(--mute)}.dcB .m i{background:var(--acc)}.dcB .m span{font-weight:600}.dcB b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.dcRule{margin-top:14px;padding:12px 14px;border-radius:14px;background:var(--soft)}.dcRule p{margin:2px 0 0}.dcRule p+b{display:block;margin-top:10px}
.dcSc{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin-top:10px}
.dcSc button{min-height:46px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);font:inherit;font-size:17px;font-variant-numeric:tabular-nums;cursor:pointer;padding:0}
.dcSc button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:var(--accInk)}
.dcBig{font-size:46px;font-weight:300;line-height:1.05;letter-spacing:-.02em;font-variant-numeric:tabular-nums;margin-top:14px}.dcBig small{font-size:18px;letter-spacing:0;color:var(--mute)}
.dcSteps{display:flex;gap:4px;margin:14px 0 16px}.dcSteps i{flex:1;height:4px;border-radius:2px;background:var(--line)}.dcSteps i.on{background:var(--acc)}
.dc ol.dcO{margin:12px 0 0;padding-left:20px;line-height:1.45}.dc ol.dcO li{margin:8px 0}
.dcF textarea{width:100%;min-height:92px;font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px;box-sizing:border-box;resize:vertical}
.dcBtns{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.dc [hidden],.dcBar [hidden]{display:none}
.dcDlg button:focus-visible,.dcDlg input:focus-visible,.dcDlg select:focus-visible,.dcDlg textarea:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
</style>`);

let acct=null;/* one db + user lookup for every store */
const account=()=>acct||(acct=(async()=>{try{if(!window.claude?.use)return null;const db=await claude.use('db'),u=await claude.use('user');if(!db||!u)return null;const uid=await u.id();return uid?{db,uid}:null}catch(e){console.warn('kit db',e);return null}})());
/* data/users/<id>/lists/<name>, newest write wins per document (ts); the phone copy is LS cc_<name> */
function store(name){const S={list:LSg(name,[]),subs:[]};if(!Array.isArray(S.list))S.list=[];const tell=()=>{for(const f of S.subs)try{f()}catch(e){console.warn(name,e)}};
  const col=a=>a.db.collection(`data/users/${a.uid}/lists/${name}`),send=async d=>{const a=await account();if(a)try{await col(a).doc(d.id).set(JSON.parse(JSON.stringify(d)))}catch(e){console.warn('save '+name,e)}};
  S.put=d=>{d.ts=Date.now();S.list=S.list.filter(x=>x.id!==d.id).concat(d);LSs(name,S.list);tell();return send(d)};
  S.del=async id=>{S.list=S.list.filter(x=>x.id!==id);LSs(name,S.list);tell();const a=await account();if(a)try{await col(a).doc(id).delete()}catch(e){console.warn('delete '+name,e)}};
  S.on=f=>S.subs.push(f);
  S.ready=(async()=>{const a=await account();if(!a)return;try{const q=await col(a).get(),M=new Map(q.docs.map(d=>[d.id,{...d.data(),id:d.id}]));for(const d of S.list){const o=M.get(d.id);if(!o||(d.ts||0)>(o.ts||0)){M.set(d.id,d);send(d)}}S.list=[...M.values()];LSs(name,S.list);tell()}catch(e){console.warn('load '+name,e)}})();
  return S}
function dialog(id,on){document.body.insertAdjacentHTML('beforeend',`<dialog id="${id}" class="dcDlg" aria-labelledby="${id}T"><div class="dc"></div><div class="dcBar"></div></dialog>`);
  const el=document.getElementById(id),body=el.firstElementChild,bar=el.lastElementChild,D={el,body,bar,
    show(html,btns,keep){body.innerHTML=html;bar.innerHTML=btns;if(!keep)body.scrollTop=0;if(!el.open)el.showModal?el.showModal():el.setAttribute('open','')},
    close(){if(el.open)el.close?el.close():el.removeAttribute('open')}};
  el.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b||b.disabled)return;if(b.dataset.k==='close')return D.close();on(b.dataset.k,b,e)});return D}
const btn=(k,t,pri,x='')=>`<button type="button" class="btn${pri?' pri':''}" data-k="${k}"${x}>${t}</button>`;
/* a My game card: made once, before or after the first anchor that exists (js/layout.js says which section it shows in) */
function card(id,anchor,where='before'){let c=document.getElementById(id);if(c)return c;const a=anchor.split(',').map(x=>document.querySelector(x)).find(Boolean);if(!a)return null;c=document.createElement('div');c.className='card';c.id=id;a[where](c);return c}
const go=(sec,id)=>{document.querySelector('nav [data-tab=game]')?.click();window.__ccSec?.(sec,true);setTimeout(()=>document.getElementById(id)?.scrollIntoView({block:'start'}),80)};
window.__ccKit={esc,LSg,LSs,iso,plus,days,dayT,store,dialog,btn,card,go,account};
})();
