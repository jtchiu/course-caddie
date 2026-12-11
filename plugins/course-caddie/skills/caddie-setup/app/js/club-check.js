/* Club check: keep a shot only when it looks like the club it was tagged with.
   TrackMan keeps the last club selected, so a whole run of 7-irons can land under "60 wedge".
   Launch angle and spin per mph of ball speed both follow loft and barely change with swing length,
   so a half-swing wedge still looks like a wedge, but a 7-iron logged as a wedge does not.
   index.html buildClubs() calls window.__ccTagCheck(sessions) once and skips shots the returned test rejects. */
(()=>{
const med=a=>{const b=a.filter(v=>v!=null&&isFinite(v)).sort((x,y)=>x-y),m=b.length>>1;return b.length?(b.length%2?b[m]:(b[m-1]+b[m])/2):null};
const feat=r=>{const bs=+r[7],la=r[8],sp=r[9];if(!(la!=null&&isFinite(la)&&sp>0&&bs>15))return null;return[+la,sp/bs,bs]};
const q=(a,p)=>{const b=[...a].sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.floor(p*b.length))]};
const isW=c=>/wedge$/i.test(c);
/* typical [launch deg, spin rpm per mph of ball speed] by club, from mat sessions; only a starting point */
const PRI={Driver:[13,18],'3Wood':[12,33],'5Wood':[13,37],'7Wood':[14,40],'2Hybrid':[12,30],'3Hybrid':[13,32],'4Hybrid':[14,34],'5Hybrid':[15,37],'3Iron':[11,30],'4Iron':[12,31],'5Iron':[13.5,33],'6Iron':[15,36],'7Iron':[16,41],'8Iron':[18,48],'9Iron':[19.5,57],PitchingWedge:[22,69],GapWedge:[25,78],SandWedge:[28,100],LobWedge:[31,130]};
const prior=c=>{if(PRI[c])return PRI[c];const m=String(c).match(/^(\d\d)Wedge$/);if(!m)return null;const L=+m[1];return[22+(L-46)*.65,69+(L-46)*4.6]};/* 46 deg ~ PW, 60 deg ~ 31 deg launch, 133 rpm/mph */
let memo=null;
window.__ccTagCheck=function(sessions){
  const key=sessions.map(s=>s.id+':'+(s.shots?.length||0)).join(',');if(memo&&memo.key===key)return memo.fn;
  const by={};for(const s of sessions)for(const r of s.shots||[]){if(!(r[1]>0))continue;const f=feat(r);if(f)(by[r[0]]||(by[r[0]]=[])).push(f)}
  const C={};for(const[c,l]of Object.entries(by)){if(l.length<8)continue;
    /* centre and spread from the club's main cluster: start at the medians, then re-fit on the shots near them,
       so a run of wrongly tagged shots can't drag the centre or widen the spread. Spreads are held to sane ranges */
    const fit=(L,ref)=>{const mL=med(L.map(f=>f[0])),mR=med(L.map(f=>f[1])),cl=(v,a,b)=>Math.min(b,Math.max(a,v));
      return{mL,mR,sL:cl(1.4826*med(L.map(f=>Math.abs(f[0]-mL))),2.5,4.5),sR:cl(1.4826*med(L.map(f=>Math.abs(f[1]-mR))),mR*.1,mR*.2)}};
    /* start from a typical launch and spin for the club's loft, so even a session or two of wrongly tagged shots can't become the centre */
    const P=prior(c);let k=fit(l);if(P){const near=l.filter(f=>Math.hypot((f[0]-P[0])/3.5,(f[1]-P[1])/(P[1]*.22))<=2.5);if(near.length>=6)k=fit(near)}
    for(let i=0;i<2;i++){const core=l.filter(f=>Math.hypot((f[0]-k.mL)/k.sL,(f[1]-k.mR)/k.sR)<=2);if(core.length>=6)k=fit(core)}
    const B=(l.length>=6?l:l).map(f=>f[2]),core=l.filter(f=>Math.hypot((f[0]-k.mL)/k.sL,(f[1]-k.mR)/k.sR)<=2).map(f=>f[2]);
    const bb=core.length>=6?core:B;k.bHi=q(bb,.9)*1.08;k.bLo=isW(c)?0:med(bb)*.85;/* ball speed band: wedges can be swung softer, other clubs can't */
    C[c]=k}
  const dist=(f,k)=>Math.hypot((f[0]-k.mL)/k.sL,(f[1]-k.mR)/k.sR);
  const fn=r=>{const k=C[r[0]];if(!k)return true;const f=feat(r);if(!f)return true;/* nothing to judge it by */
    const d0=dist(f,k),bsOut=f[2]>k.bHi||f[2]<k.bLo;if(!bsOut&&d0<=3.5)return true;
    /* wrong club only when it is out of this club's ball speed band (or far off its launch and spin) AND a clean fit for another club.
       Far from every club is a mishit, which buildClubs counts as one */
    for(const[c,o]of Object.entries(C)){if(c===r[0])continue;const d=dist(f,o);if(d<=2&&d<d0&&f[2]<=o.bHi&&f[2]>=o.bLo)return false}
    return true};
  const off={};let n=0;for(const s of sessions)for(const r of s.shots||[])if(r[1]>0&&!fn(r)){n++;off[r[0]]=(off[r[0]]||0)+1}
  window.__ccTagOff={n,by:off,clubs:C};
  memo={key,fn};return fn};
if(window.__ccRefresh&&window.__cc?.S?.clubs)try{window.__ccRefresh()}catch(e){}/* loaded after the first build: rebuild once */
})();
