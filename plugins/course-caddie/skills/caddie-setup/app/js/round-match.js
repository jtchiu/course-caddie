/* Which course map a played round belongs to. 18Birdies stores only the club ("Bethpage State Park Golf Course"), never which of its courses was played,
   but it does store the score to par and how many pars, bogeys and doubles the round had. A course fits a round when its hole pars, laid over the
   hole scores, give exactly those numbers. A round is matched only when one course at that club fits; otherwise it stays unmatched and says why.
   No DOM in here: tests/test_round_match.py runs it under node.
   API: window.__ccRoundMatch = {match(round,courses) -> {course,off} | {why:'nomap'|'unsure'|'par',between?}, aligned(round,match)}. off = 9 for a back nine played on its own. */
(()=>{
const root=typeof window!=='undefined'?window:globalThis,RM={};
/* courses at clubs in the app that have no map here (pars as 18Birdies lists them), so a round on one of them is not given to its neighbour */
const NOMAP=[['Torrey Pines South','443445435434544345'],['Eisenhower Park White','445434534445434435'],['Harbor Links Lower','334433443'],['Bethpage Temp Yellow','444345344334434454'],
  ['Centennial Lakes/Fairways','454434354543434544'],['Centennial Meadows/Fairways','543434445454434354'],
  ['Timber Point White/Blue','453453444534434454'],['Timber Point Red/White','435434544453453444'],['Timber Point Blue/White','534434454453453444']]
  .map(([name,p])=>({name,none:true,holes:[...p].map((x,i)=>({n:i+1,par:+x}))}));
const STOP=new Set(['golf','club','course','the','gc','cc','country','links','state','park','at','of','and','g','c','farms','resort']);
const toks=x=>String(x||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w&&!STOP.has(w));
const parKey=c=>c.holes.map(h=>h.par).join('');
/* pars, bogeys and so on as 18Birdies counted them, or null when the round has no complete count */
function counts(r){const s=r.st||{},a=['eag','bir','par','bog','dbl'].map(k=>+s[k]||0),n=(r.holes||[]).filter(x=>+x>0).length;return n&&a.reduce((x,y)=>x+y,0)===n?a:null}
function fits(r,c,off,want){const N=c.holes.length,got=[0,0,0,0,0];let tot=0,par=0;
  for(let i=0;i<r.holes.length;i++){const x=+r.holes[i]||0;if(!x)continue;const h=c.holes[N===9?i%9:i+off];if(!h)return false;
    const d=x-h.par;tot+=x;par+=h.par;got[d<=-2?0:d>=2?4:d+2]++}
  return(r.toPar==null||tot-r.toPar===par)&&(!want||want.every((v,i)=>v===got[i]))}
RM.match=function(r,courses){
  const R=new Set(toks(r&&r.course)),all=(courses||[]).filter(c=>c&&!c.demo&&(c.holes||[]).length);
  if(!R.size||!Array.isArray(r.holes))return{why:'nomap'};
  const named=c=>{const t=toks(c.name);return t.length>0&&t.every(w=>R.has(w))};/* the round's name holds the whole map name */
  const club=c=>{const t=toks(c.name);return R.has(t[0])&&[...R].every(w=>t.includes(w))};/* the round names only the club */
  const C=all.filter(c=>(named(c)||club(c))&&!(c.from&&all.some(b=>b.id===c.from)));/* a traced copy is laid over the map it came from */
  if(!C.length)return{why:'nomap'};
  const seen=new Set(C.map(parKey)),L=[...C,...NOMAP.filter(c=>club(c)&&!seen.has(parKey(c)))],want=counts(r),F=[];
  for(const c of L){const off=(r.holes.length<=9&&c.holes.length===18?[0,9]:[0]).find(o=>fits(r,c,o,want));/* both nines fit: take the front */
    if(off!=null&&!F.some(f=>named(f.c)&&toks(f.c.name).join()===toks(c.name).join()))F.push({c,off})}
  if(F.length===1)return F[0].c.none?{why:'nomap'}:{course:F[0].c,off:F[0].off};
  if(F.length)return{why:'unsure',between:F.map(f=>f.c.name)};
  const best=C.filter(named).sort((a,b)=>toks(b.name).length-toks(a.name).length)[0];
  return best&&L.length===1?{course:best,off:0}:{why:'par'}};/* the only course of that name: the caller's own par check decides */
/* the round with its scores on the map's hole numbers */
RM.aligned=(r,m)=>m&&m.off?{...r,holes:[...Array(m.off).fill(0),...r.holes]}:r;
root.__ccRoundMatch=RM;
})();
