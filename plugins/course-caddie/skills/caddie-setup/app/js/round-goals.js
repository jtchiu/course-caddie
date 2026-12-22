/* Round goals and whole-number hole targets (no page access here, so tests/test_round_goals.py can run it in node).
   split(holes,target): one whole-number target per hole that adds up to the round target. Every hole starts at par and each
     extra stroke goes to the hole whose plan is furthest above what it has so far, so the hard holes carry the strokes.
     Play, the scorecard, Finish round and the day recap all read the same number.
   goals(L): three goals for a round, read from the scores alone, so they work with nothing but one tap a hole:
     the holes that decide it, the best chance, and a cap on doubles. state: 'open' | 'done' | 'missed'.
   logged(shots,putts): strokes on a hole from the shot log and putting log, or null while the hole isn't complete. */
(root=>{
function split(holes,target){const g=holes.map(h=>h.par),t=holes.map(h=>h.exp!=null?h.exp:h.par);
  let left=Math.round(target)-g.reduce((a,b)=>a+b,0);
  while(left!==0&&g.length){const s=left>0?1:-1;let k=0;for(let i=1;i<g.length;i++)if(s*(t[i]-g[i])>s*(t[k]-g[k])+1e-9)k=i;g[k]+=s;left-=s}
  return g}
const over=(t,p)=>Math.round(t-p);
const word=d=>d<=-2?'Eagle':d===-1?'Birdie':d===0?'Par':d===1?'Bogey':d===2?'Double':'Triple';
const and=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
function goals(L){if(!L||!L.holes||!L.holes.length)return[];const sc=L.scores||{},at=n=>L.holes.find(h=>h.n===n),out=[];
  const keys=(L.keys||[]).map(k=>({kind:k.kind,h:at(k.n)})).filter(k=>k.h);
  const onHoles=(kind,hs,d)=>{const played=hs.filter(h=>sc[h.n]!=null),miss=played.some(h=>sc[h.n]>h.par+d);
    out.push({kind,holes:hs.map(h=>h.n),pre:`${word(d)} or better on `,text:`${word(d)} or better on ${and(hs.map(h=>h.n))}`,state:miss?'missed':played.length===hs.length?'done':'open',note:!miss&&played.length&&played.length<hs.length?`${played.length} of ${hs.length} done`:''})};
  const dg=keys.filter(k=>k.kind==='danger').map(k=>k.h).sort((a,b)=>a.n-b.n);
  if(dg.length)onHoles('danger',dg,Math.max(...dg.map(h=>over(h.t,h.par))));
  const ch=keys.find(k=>k.kind==='chance');
  /* on the hole that suits you best, the goal is par when the plan says about par, even if the target allows a bogey */
  if(ch){const d=over(ch.h.t,ch.h.par),e=ch.h.exp!=null?ch.h.exp-ch.h.par:d;onHoles('chance',[ch.h],e<=.35?Math.min(d,0):d)}
  const par=L.holes.reduce((a,h)=>a+h.par,0),cap=Math.max(0,Math.round((L.target-par)/4)),n=L.holes.filter(h=>sc[h.n]!=null&&sc[h.n]>=h.par+2).length;
  const all=L.holes.every(h=>sc[h.n]!=null);
  out.push({kind:'doubles',holes:[],text:cap?`${cap} double${cap===1?'':'s'} or fewer`:'No doubles',state:n>cap?'missed':all?'done':'open',note:n?`${n} so far`:''});
  return out}
function logged(shots,putts){const S=(shots||[]).slice().sort((a,b)=>a.n-b.n);if(!S.length||S[0].n!==1||S[0].lie!=='tee')return null;
  if(S.some((s,i)=>s.n!==i+1))return null;/* a shot is missing from the log */
  const last=S[S.length-1],holed=!!(last.end&&last.end.holed);if(!holed&&!(putts&&putts.putts>0))return null;
  const pen=S.reduce((a,s)=>a+Math.max(s.pen||0,s.end&&s.end.lie==='water'?1:0),0),p=holed?0:putts.putts;
  return{score:S.length+pen+p,shots:S.length,pen,putts:p}}
const api={split,goals,logged,word};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.__ccGoals=api;
})(typeof window!=='undefined'?window:globalThis);
