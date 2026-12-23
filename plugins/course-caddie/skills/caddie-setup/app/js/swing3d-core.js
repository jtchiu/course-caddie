/* 3D swing, the maths (no page, no three.js; tests/test_swing3d.py runs it in node).
   A track = body points of one swing video, frame by frame (js/swing3d-track.js reads them on the phone):
     {v:1, hand:'R'|'L', times:{address,top,impact,finish}, views:{fo|dtl:{w,h,f:[[t, x,y,z,vis, ... per point in PTS, chest, hips]]}}}
     x, y, z in tenths of a pixel of the whole frame, vis 0..100, chest and hips = which way they point, degrees, + = turned back. Left-handed swings and mirrored clips are stored already flipped, with flip:1.
   build(track) turns it into 3D: x = towards the target, y = up, z = from the golfer towards the ball, in metres for a golfer whose
   shoulders are SH above the ankles at address. js/swing3d-fit.js finds the joints and the cameras, so the figure lies on the golfer
   in the picture; with one camera the third number is the pose model's own guess, so a measurement across it is not shown.
   change(swing, id, amount) is the same swing with one thing changed: the "after" figure. MOVES lists them. */
(()=>{
const PTS=[0,7,8,11,12,13,14,15,16,19,20,23,24,25,26,27,28,29,30,31,32],AT=Object.fromEntries(PTS.map((p,i)=>[p,1+i*4])),YAW=1+PTS.length*4;
const SH=1.27,IN=39.37,R=Math.PI/180;
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(a[0],a[1],a[2]),unit=(a,d=[0,1,0])=>{const l=len(a);return l>1e-6?mul(a,1/l):d},mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const cl=(v,a,b)=>Math.min(b,Math.max(a,v)),ease=(v,a,b)=>{const k=cl((v-a)/((b-a)||1e-9),0,1);return k*k*(3-2*k)};
/* rotate v about the unit axis k by a radians */
const turn=(v,k,a)=>{const c=Math.cos(a),s=Math.sin(a),x=cross(k,v),d=dot(k,v)*(1-c);return[v[0]*c+x[0]*s+k[0]*d,v[1]*c+x[1]*s+k[1]*d,v[2]*c+x[2]*s+k[2]*d]};
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[b.length>>1]:0};

/* ---------- reading one view: smoothed curves for every point ---------- */
/* a median of three takes out single bad frames, then a bell curve weighted by how sure the model was */
function smooth(v,w,sig){const n=v.length,m=v.map((x,i)=>i&&i<n-1?med([v[i-1],x,v[i+1]]):x),r=Math.ceil(sig*3),out=new Array(n);
  for(let i=0;i<n;i++){let a=0,b=0;for(let j=Math.max(0,i-r);j<=Math.min(n-1,i+r);j++){const g=Math.exp(-((j-i)**2)/(2*sig*sig))*(w?.02+w[j]*w[j]:1);a+=g*m[j];b+=g}out[i]=a/b}return out}
function curves(V,sig){const o={t:V.f.map(f=>f[0]),n:V.f.length};
  for(const p of PTS){const i=AT[p],c=V.f.map(f=>f[i+3]/100);o[p]={v:c,x:smooth(V.f.map(f=>f[i]/10),c,sig),y:smooth(V.f.map(f=>f[i+1]/10),c,sig),z:smooth(V.f.map(f=>f[i+2]/10),c,sig)}}
  return o}
const avg=(c,L,k,i)=>{let a=0;for(const p of L)a+=c[p][k][i];return a/L.length};
/* one value of a curve at time t (straight line between frames) */
function atT(T,A,t){if(t<=T[0])return A[0];const n=T.length;if(t>=T[n-1])return A[n-1];let i=1;while(T[i]<t)i++;const k=(t-T[i-1])/((T[i]-T[i-1])||1);return A[i-1]+(A[i]-A[i-1])*k}
const LEAD=[27,29,31];/* the lead foot stays on its spot until after impact, so it takes out the shake of a handheld clip */
function frame0(V,t0){const c=curves(V,V.f.length>1?.9:.5),n=c.n,I=[];for(let i=0;i<n;i++)if(Math.abs(c.t[i]-t0)<.12)I.push(i);if(!I.length)I.push(c.t.reduce((b,t,i)=>Math.abs(t-t0)<Math.abs(c.t[b]-t0)?i:b,0));
  const m=f=>med(I.map(f)),s=(m(i=>avg(c,[27,28],'y',i))-m(i=>avg(c,[11,12],'y',i)))/SH;
  const ax=smooth(c.t.map((_,i)=>avg(c,LEAD,'x',i)),null,3),ay=smooth(c.t.map((_,i)=>avg(c,LEAD,'y',i)),null,3),a0x=m(i=>avg(c,[27,28],'x',i))-m(i=>avg(c,LEAD,'x',i)),a0y=m(i=>avg(c,[27,28],'y',i))-m(i=>avg(c,LEAD,'y',i));
  /* where the middle of the ankles at address would be in every frame */
  return{c,s,yaw:[0,1].map(k=>V.f.map(f=>f[YAW+k]||0)),ox:ax.map(x=>x+a0x),oy:ay.map(y=>y+a0y)}}

/* one frame of the pose model (33 points in pixels, 33 in metres) as a row of a track */
function pack(t,p,w,view){const d=(a,b,k)=>a[k]-b[k],m=(q,a,b,k)=>(q[a][k]+q[b][k])/2,k=Math.max(1,(m(p,27,28,1)-m(p,11,12,1))/Math.max(.2,m(w,27,28,1)-m(w,11,12,1)));
  const yaw=(l,r)=>{const x=d(w[l],w[r],0),z=d(w[l],w[r],2);return Math.round(view==='dtl'?Math.atan2(x,z)/R:Math.atan2(-z,x)/R)};
  return[Math.round(t*1000)/1000,...PTS.flatMap(i=>[Math.round(p[i][0]*10),Math.round(p[i][1]*10),Math.round(w[i][2]*k*10),Math.round((p[i][3]??1)*100)]),yaw(11,12),yaw(23,24)]}

/* ---------- when things happen ---------- */
/* from the hands alone, measured from the lead foot. Clips can be slow motion, so four speeds are tried and the clearest swing wins.
   hint = {impact} from a critique that already named the frame */
function times(V,view,hint){const c=curves(V,.9),n=c.n,T=c.t;if(n<8)return null;
  const gx=smooth(T.map((_,i)=>avg(c,LEAD,'x',i)),null,3),gy=smooth(T.map((_,i)=>avg(c,LEAD,'y',i)),null,3),hx=T.map((_,i)=>avg(c,[15,16],'x',i)-gx[i]),hy=T.map((_,i)=>avg(c,[15,16],'y',i)-gy[i]),body=med(T.map((_,i)=>avg(c,[27,28],'y',i)-avg(c,[11,12],'y',i)))||1;
  const sp=T.map((_,i)=>i&&i<n-1?Math.hypot(hx[i+1]-hx[i-1],hy[i+1]-hy[i-1])/((T[i+1]-T[i-1])||1)/body:0),near=t=>T.reduce((b,x,i)=>Math.abs(x-t)<Math.abs(T[b]-t)?i:b,0);
  /* the highest hands before impact */
  const topOf=(imp,k)=>{let hi=1e9,top=null;for(let i=imp;i>=0&&T[imp]-T[i]<.55*k;i--)if(hy[i]<hi){hi=hy[i];top=i}else if(hy[i]>hi+body*.2)break;return top};
  let imp=null,top=null,K=1,best=0;
  for(const k of[1,2,4,8]){const I=hint&&hint.impact!=null?[near(hint.impact)]:T.map((_,i)=>i).slice(2,-1);
    for(const i of I){if(I.length>1&&!(hy[i]>=hy[i-1]&&hy[i]>=hy[i+1]))continue;const j=topOf(i,k);if(j==null||j>=i)continue;const d=(T[i]-T[j])/k,drop=(hy[i]-hy[j])/body;if(d<.14||d>.5||drop<.3)continue;
      let fast=0;for(let q=j;q<=i;q++)fast=Math.max(fast,sp[q]);const v=drop*Math.min(6,fast*k);if(v>best){best=v;imp=i;top=j;K=k}}}
  if(imp==null)return null;
  let ad=0;const y0=hy[top];for(let i=top;i>=0;i--){const j=near(T[i]-.12*K);if(hy[i]>y0+body*.3&&i>j&&Math.hypot(hx[i]-hx[j],hy[i]-hy[j])<body*.03){ad=i;break}}
  let fi=n-1;for(let i=imp+2;i<n;i++)if(sp[i]*K<.7&&T[i]-T[imp]>.16*K){fi=i;break}
  return{address:T[ad],top:T[top],impact:T[imp],finish:T[fi]}}
/* a putt: the hands go back, then through the spot where they started */
function puttTimes(V,view){const c=curves(V,1.1),n=c.n,T=c.t;if(n<8)return null;const ax=view==='dtl'?'z':'x',g=smooth(T.map((_,i)=>avg(c,LEAD,ax,i)),null,3),h=T.map((_,i)=>avg(c,[15,16],ax,i)-g[i]),body=med(T.map((_,i)=>avg(c,[27,28],'y',i)-avg(c,[11,12],'y',i)))||1;
  let b=null,best=0;for(let i=1;i<n-1;i++){let f=0,a=0;for(let j=i;j<n&&T[j]-T[i]<4;j++)f=Math.max(f,h[j]-h[i]);for(let j=i;j>=0&&T[i]-T[j]<4;j--)a=Math.max(a,h[j]-h[i]);const v=Math.min(f,a*2.5);if(v>best){best=v;b=i}}
  if(b==null||best<body*.03)return null;let a=b;while(a>0&&h[a-1]>=h[a]-body*.0008)a--;const h0=h[a];let m=b;while(m<n-1&&h[m]<h0)m++;let f=m;while(f<n-1&&h[f+1]>h[f])f++;if(f<=m)f=Math.min(n-1,m+1);return{address:T[a],top:T[b],impact:T[m],finish:T[f]}}

/* ---------- 3D ---------- */
const reach=(a,b,max)=>{const d=sub(b,a),l=len(d);return l>max?add(a,mul(d,max/l)):b};
/* the joint between a and c for bones p and q, on the side of hint */
function bend(a,c,p,q,hint){const d=sub(c,a),l=cl(len(d),Math.abs(p-q)+.001,p+q-.0005),u=unit(d),k=(p*p-q*q+l*l)/(2*l),h=Math.sqrt(Math.max(0,p*p-k*k));let s=sub(hint,a);s=sub(s,mul(u,dot(s,u)));return add(add(a,mul(u,k)),unit(s,[0,-1,0]),h)}
/* name, grip to head while the shaft is a guess, ball ahead of the middle of the stance, grip to head for real */
const CLUBS=[[/putter/i,.66,.0,.75],[/driver/i,.98,.17,1.05],[/3 ?wood/i,.93,.12,.99],[/wood|hybrid/i,.88,.1,.94],[/([2-5]) ?iron/i,.83,.06,.89],[/iron/i,.77,.02,.84],[/./,.73,0,.8]];
const clubOf=c=>CLUBS.find(k=>k[0].test(c||'7Iron'))||CLUBS[5];
/* from the controls (body centres, directions, hands, feet) to every joint; keeps bones the same length in every frame */
function solve(f,S){if(f.x)return solveX(f,S);const B=S.bones,o={t:f.t,c:f,head:f.head,face:f.face,hipL:add(f.pc,f.pd,.12),hipT:add(f.pc,f.pd,-.12),shL:add(f.sc,f.sd,.18),shT:add(f.sc,f.sd,-.18),pc:f.pc,sc:f.sc};
  let h=f.hand;for(let i=0;i<3;i++){h=reach(o.shL,h,B.arm*2*.998);h=reach(o.shT,h,B.arm*2*.998+.05)}
  const dir=clubDir(f,h,S);o.grip=h;o.wrL=add(h,dir,-.035);o.wrT=add(h,dir,.05);o.wrL=reach(o.shL,o.wrL,B.arm*2-.001);o.wrT=reach(o.shT,o.wrT,B.arm*2-.001);
  o.elL=bend(o.shL,o.wrL,B.arm,B.arm,f.elL);o.elT=bend(o.shT,o.wrT,B.arm,B.arm,f.elT);
  o.anL=f.anL;o.anT=f.anT;o.toL=f.toL;o.toT=f.toT;for(const k of['L','T']){const a=o['an'+k],m=o['hip'+k],q=reach(m,a,B.leg*2-.001);if(q!==a){const up=sub(a,q);o['an'+k]=q;o['to'+k]=add(o['to'+k],up,-1)}o['kn'+k]=bend(m,o['an'+k],B.leg,B.leg,f['kn'+k])}
  o.butt=add(h,dir,-.1);o.clubhead=add(h,dir,S.club);o.dir=dir;return o}
/* the same for a frame that js/swing3d-fit.js found: every bone keeps the length it has there, so an unchanged frame gives back exactly the fitted joints */
const trunk=f=>{const y=unit(sub(f.sc,f.pc)),z=unit(cross(unit(add(f.sd,f.pd),f.sd),y),[0,0,1]);return[cross(y,z),y,z]},into=(B,v)=>B.map(b=>dot(b,v)),onto=(B,v)=>add(add(mul(B[0],v[0]),B[1],v[1]),B[2],v[2]);
function solveX(f,S){const x=f.x,o={t:f.t,c:f,head:f.head,face:f.face,hipL:add(f.pc,f.pd,x.hw),hipT:add(f.pc,f.pd,-x.hw),shL:add(f.sc,f.sd,x.sw),shT:add(f.sc,f.sd,-x.sw),pc:f.pc,sc:f.sc};
  for(const k in x.hd)o[k]=add(f.head,x.hd[k]);if(S.girth)o.girth=S.girth;if(f.puff)o.puff=f.puff;
  /* the spine and the neck ride along with the hips and the shoulders */
  if(x.sp1){const B=trunk(f);o.sp1=add(mix(f.pc,f.sc,1/3),onto(B,x.sp1));o.sp2=add(mix(f.pc,f.sc,2/3),onto(B,x.sp2));o.nk=add(f.sc,onto(B,x.nk))}
  const a=x.dir?((f.arm-f.arm0)||0)*R:0,ax=unit(cross(S.up,[1,0,0])),rot=v=>a?turn(v,ax,a):v,dir=x.dir?rot(x.dir):clubDir(f,f.hand,S);let h=f.hand;const w={L:rot(x.wL),T:rot(x.wT)};
  for(let i=0;i<4;i++)for(const k of['L','T']){const q=add(h,w[k]),m=reach(o['sh'+k],q,(x['ua'+k]+x['fa'+k])*.9995);if(m!==q)h=add(h,sub(m,q))}
  o.grip=h;for(const k of['L','T']){o['wr'+k]=add(h,w[k]);o['el'+k]=bend(o['sh'+k],o['wr'+k],x['ua'+k],x['fa'+k],add(f['el'+k],sub(h,f.hand0),.5))}
  for(const k of['L','T']){const m=o['hip'+k],A=f['an'+k],q=reach(m,A,(x['th'+k]+x['sn'+k])*.9995),up=sub(q,A);o['an'+k]=q;o['to'+k]=add(f['to'+k],up);o['he'+k]=add(f['he'+k],up);o['kn'+k]=bend(m,q,x['th'+k],x['sn'+k],f['kn'+k])}
  for(const k in x.fn)o[k]=add(h,rot(x.fn[k]));o.butt=add(h,dir,-.12);o.clubhead=add(h,dir,S.club);o.dir=dir;return o}
/* the arms' angle round the swing plane: 0 = hanging to the ball, + = back, - = through */
function armAngle(f,S){const d=sub(f.hand,f.sc),u=-d[0],v=-dot(d,S.up);return Math.atan2(u,v)/R}
/* The camera cannot follow the shaft, so the club is drawn from a normal wrist hinge on the plane of the swing; it is exact at address and impact */
function clubDir(f,h,S){const g=f.hinge||0,th=(f.arm+g)*R,d=add(mul(S.up,-Math.cos(th)),[1,0,0],-Math.sin(th)),b=sub(S.ball,h),w=f.on??Math.exp(-(((f.arm+g)/24)**2));return unit(add(mul(unit(d),1-w),unit(b),w))}
function hinges(S){if(S.putt){for(const f of S.ctl){f.hinge=0;f.on=Math.exp(-((f.arm/3)**2))}return}const F=S.ctl,P=S.times,top=F.reduce((b,f)=>f.t<=P.impact&&f.arm>b.arm?f:b,F[0]),A=Math.max(30,top.arm),H=Math.min(118,262-A);
  for(const f of F){const a=f.arm;let h;if(f.t<=P.top)h=H*ease(a,3,95)*.55+H*cl(a/A,0,1)*.45;else if(a>0){const k=cl(a/A,0,1);h=H*(1-(1-k)**2.6)}else h=Math.max(-105*ease(-a,0,95),Math.min(0,-285-a));
    f.hinge=h;const near=t=>Math.exp(-(((f.t-t)/(t===P.impact?.035*S.slow:.1))**2));f.on=Math.max(f.t<=P.address+.05?1:0,near(P.address),near(P.impact),Math.exp(-(((a+h)/22)**2)))}}
/* unwrap the arm angle past the finish so it never jumps from -180 to 180 */
function arms(S){let last=0;for(const f of S.ctl){let a=armAngle(f,S);while(a-last>180)a-=360;while(a-last<-180)a+=360;if(f.t>S.times.impact&&a>90)a-=360;last=f.arm=a}}

const seen=new WeakMap();
function build(track,o={}){const was=seen.get(track);if(was&&was.k===o.club)return was.S;const S=make(track,o);if(S)seen.set(track,{k:o.club,S});return S}
function make(track,o){const FT=globalThis.__cc3Fit,T0=track.times;if(!T0||!(track.views.fo||track.views.dtl))return null;let q=null;try{q=track.solved&&globalThis.__cc3Shape?globalThis.__cc3Shape.unpack(track.solved):FT&&FT.steady(track,FT.fit(track,{club:clubOf(o.club)[3]}))}catch(e){console.warn('swing3d fit',e)}return q?fitted(track,o,q):rough(track,o)}
/* a swing from the fitted joints */
function fitted(track,o,q){/* swings read before the head was one solid piece */if(!q.solid)globalThis.__cc3Fit.heads(track,q,/putter/i.test(o.club||''));const P=track.times,X=q.J,F=q.t.map((t,i)=>{const g=k=>X[k][i],ds=sub(g('shL'),g('shT')),dp=sub(g('hiL'),g('hiT')),ear=mix(g('eaL'),g('eaT'),.5),head=add(ear,[0,.035,0]),hand=g('grip'),d=(a,b)=>len(sub(g(a),g(b))),off=(L,o)=>Object.fromEntries(L.filter(k=>X[k]).map(k=>[k,sub(g(k),o)]));
    const f={t,puff:q.puff&&q.puff[i],pc:mix(g('hiL'),g('hiT'),.5),sc:mix(g('shL'),g('shT'),.5),pd:unit(dp,[1,0,0]),sd:unit(ds,[1,0,0]),head,face:unit(sub(g('nose'),ear),[0,-.5,.8]),hand,hand0:hand,elL:g('elL'),elT:g('elT'),knL:g('knL'),knT:g('knT'),anL:g('anL'),anT:g('anT'),toL:g('toL'),toT:g('toT'),heL:g('heL'),heT:g('heT'),
      x:{hw:len(dp)/2,sw:len(ds)/2,hd:off(['eaL','eaT','nose','eyL','eyT','moL','moT'],head),fn:off(['haL','haT','piL','piT','tmL','tmT'],hand),wL:sub(g('wrL'),hand),wT:sub(g('wrT'),hand),uaL:d('shL','elL'),uaT:d('shT','elT'),faL:d('elL','wrL'),faT:d('elT','wrT'),thL:d('hiL','knL'),thT:d('hiT','knT'),snL:d('knL','anL'),snT:d('knT','anT'),dir:q.clubSeen?unit(sub(g('club'),hand)):null}};
    if(X.sp1){const B=trunk(f);f.x.sp1=into(B,sub(g('sp1'),mix(f.pc,f.sc,1/3)));f.x.sp2=into(B,sub(g('sp2'),mix(f.pc,f.sc,2/3)));f.x.nk=into(B,sub(g('nk'),f.sc))}return f});
  const near=F.reduce((b,f)=>Math.abs(f.t-P.address)<Math.abs(b.t-P.address)?f:b,F[0]),S={club:q.clubSeen?q.club:clubOf(o.club)[1],ctl:F,times:{...P},two:q.two,view:track.views.fo?'fo':'dtl',has:{x:!!track.views.fo,z:!!track.views.dtl},slow:cl((P.impact-P.top)/.28,1,6),putt:/putter/i.test(o.club||''),cams:q.cams,err:q.err,clubSeen:q.clubSeen,girth:q.girth,fill:q.fill,addr:near};
  S.bones={leg:.42,arm:(near.x.uaL+near.x.faL)/2};
  if(q.clubSeen){const h=add(near.hand,near.x.dir,S.club);S.ball=[h[0]+.03,.0214,h[2]+.02]}else{const h=near.hand,L=S.club,bx=(S.putt?.05:clubOf(o.club)[2])+(near.anL[0]+near.anT[0])/2;S.ball=[bx,.0214,h[2]+Math.sqrt(Math.max(.05,L*L-(h[1]-.02)**2-(bx-h[0])**2))]}
  S.up=unit(sub([S.ball[0],near.sc[1],near.sc[2]],S.ball));arms(S);for(const f of F)f.arm0=f.arm;hinges(S);S.frames=F.map(f=>solve(f,S));return S}
function rough(track,o={}){const Vf=track.views.fo,Vd=track.views.dtl,T0=track.times;
  const A=Vf?frame0(Vf,T0.address):null,D=Vd?frame0(Vd,T0.address):null,M=A||D,T=M.c.t,n=T.length,F=[];if(!(M.s>0)||(D&&!(D.s>0)))return null;
  const di=D&&A?T.map(t=>t):null,dv=(p,k,i)=>di?atT(D.c.t,D.c[p][k],T[i]):D.c[p][k][i],dox=i=>di?atT(D.c.t,D.ox,T[i]):D.ox[i],doy=i=>di?atT(D.c.t,D.oy,T[i]):D.oy[i];
  const Y0=.09;/* ankle height */
  const P=(p,i)=>{let x,y,z;if(A){x=(A.c[p].x[i]-A.ox[i])/A.s;y=-(A.c[p].y[i]-A.oy[i])/A.s+Y0;z=D?(dv(p,'x',i)-dox(i))/D.s:-A.c[p].z[i]/A.s-.1}
    else{z=(D.c[p].x[i]-D.ox[i])/D.s;y=-(D.c[p].y[i]-D.oy[i])/D.s+Y0;x=D.c[p].z[i]/D.s}return[x,y,z]};
  const two=!!(A&&D),vis=(p,i)=>(A?A.c[p].v[i]:D.c[p].v[i])**2+.01;
  for(let i=0;i<n;i++){const q={};for(const p of PTS)q[p]=P(p,i);
    const f={t:T[i],pc:mix(q[23],q[24],.5),sc:mix(q[11],q[12],.5),pd:unit(sub(q[23],q[24]),[1,0,0]),sd:unit(sub(q[11],q[12]),[1,0,0])};
    let ear=mix(q[7],q[8],.5);if(two){const yd=-((dv(7,'y',i)+dv(8,'y',i))/2-doy(i))/D.s+Y0;ear[1]=(ear[1]+yd)/2}
    f.head=add(ear,[0,.035,0]);const nk=sub(f.head,f.sc),nl=len(nk);f.head=add(f.sc,mul(unit(nk),cl(nl,.23,.33)));f.face=unit(sub(q[0],ear),[0,-.5,.8]);
    const wl=vis(15,i),wt=vis(16,i);f.hand=mix(q[16],q[15],wl/(wl+wt));if(two){const a=dv(15,'v',i)**2+.01,b=dv(16,'v',i)**2+.01;f.hand[2]=(q[15][2]*a+q[16][2]*b)/(a+b)}
    f.elL=q[13];f.elT=q[14];f.knL=q[25];f.knT=q[26];f.anL=q[27];f.anT=q[28];f.toL=q[31];f.toT=q[32];f.heT=q[30];F.push(f)}
  /* which way the chest and hips point: the camera behind the golfer sees that best. Counted from square at address, kept in step from frame to frame */
  for(const[k,q0]of[['sd',YAW],['pd',YAW+1]]){let was=0;const V=D||A,a=V.yaw[q0-YAW].map(v=>{while(v-was>180)v-=360;while(v-was<-180)v+=360;return was=v}),b=med(a.filter((_,i)=>Math.abs(V.c.t[i]-T0.address)<.2)),q=smooth(a,null,1.1);
    F.forEach((f,i)=>{const v=(atT(V.c.t,q,T[i])-(isFinite(b)?b:0))*R,e=cl(f[k][1]*(k==='sd'?1:.6),-.6,.6),c=Math.sqrt(1-e*e);f[k]=[Math.cos(v)*c,e,Math.sin(v)*c]})}
  /* feet: the lead foot does not move; the trail foot only once it starts to lift */
  const ref=F.filter(f=>Math.abs(f.t-T0.address)<.15),R0=ref.length?ref:[F[0]],m3=k=>[0,1,2].map(j=>med(R0.map(f=>f[k][j])));
  const aL=m3('anL'),aT=m3('anT');aL[1]=aT[1]=Y0;const zf=two?(aL[2]+aT[2])/2:0;aL[2]=aT[2]=zf;if(!A){const w=.21;aL[0]=w;aT[0]=-w}
  const foot=(an,to,out)=>{const d=[to[0]-an[0],0,to[2]-an[2]];let a=Math.atan2(d[0],d[2]||1e-6)/R;if(!two||!isFinite(a))a=out;a=cl(a,Math.min(0,out*2.2),Math.max(0,out*2.2));return add(an,[Math.sin(a*R)*.17,-Y0+.03,Math.cos(a*R)*.17])};
  const tL=foot(aL,m3('toL'),22),tT=foot(aT,m3('toT'),-10);
  for(const f of F){const lift=ease(f.t,(T0.top+T0.impact)/2,T0.impact);f.anL=aL;f.toL=tL;f.anT=mix(aT,[f.anT[0],Math.max(Y0,f.anT[1]),two?cl(f.anT[2],zf-.3,zf+.3):zf],lift);f.toT=mix(tT,[f.anT[0]*.35+tT[0]*.65,.03,tT[2]*.6+(f.anT[2]+.1)*.4],lift)}
  const S={club:clubOf(o.club)[1],ctl:F,times:{...T0},two,view:Vf?'fo':'dtl',has:{x:!!A,z:!!D},slow:cl((T0.impact-T0.top)/.28,1,6),putt:/putter/i.test(o.club||'')};
  const a0=R0[R0.length>>1],leg=Math.max(...F.filter(f=>f.t<=T0.impact).map(f=>Math.max(len(sub(add(f.pc,f.pd,.12),f.anL)),len(sub(add(f.pc,f.pd,-.12),f.anT)))));
  S.bones={leg:cl(leg*1.005/2,.36,.5),arm:cl(Math.max(len(sub(add(a0.sc,a0.sd,.18),a0.hand)),len(sub(add(a0.sc,a0.sd,-.18),a0.hand)))*1.03/2,.255,.31)};
  /* the ball: on the ground, a club's length from the hands at address */
  const bx=(S.putt?.05:clubOf(o.club)[2])+(aL[0]+aT[0])/2,h0=a0.hand,L=S.club,dz=Math.sqrt(Math.max(.05,L*L-(h0[1]-.02)**2-(bx-h0[0])**2));S.ball=[bx,.02,h0[2]+dz];
  const top=[bx,a0.sc[1],a0.sc[2]];S.up=unit(sub(top,S.ball));S.addr=a0;/* blur hides the lead elbow at the ball, where the arm is long in every sound strike: open it most of the way there */
  if(!S.putt)for(const f of F){const w=.85*Math.exp(-(((f.t-T0.impact)/(.055*S.slow))**2)),a=add(f.sc,f.sd,.18),d=sub(f.hand,a),l=len(d);if(w>.02)f.hand=add(a,mul(d,1+(Math.max(1,S.bones.arm*2*.97/l)-1)*w))}
  arms(S);hinges(S);
  S.frames=F.map(f=>solve(f,S));return S}

/* a putting stroke nobody filmed, so a miss from the putting log can still be shown: back and through = how far the putter head goes, metres */
function example({back=.28,through=.32,head=0,hips=0}={}){const P={address:0,top:.72,impact:1.02,finish:1.42},F=[],sc=[0,1.23,.34],hand=[0,.74,.4],L=clubOf('Putter')[1],r=sc[1]-.02;
  for(let i=0;i<=54;i++){const t=-.2+i/54*1.9;let x=t<=0?0:t<P.top?-back*ease(t,0,P.top):t<P.finish?-back+(back+through)*(1-Math.cos(Math.PI*cl((t-P.top)/(P.finish-P.top),0,1)))/2:through;const a=x/r,w=t<=0?0:ease(t,0,P.top)*(1-ease(t,P.impact,P.finish)*.2),hx=head*ease(t,P.top,P.impact);
    const rot=p=>{const d=sub(p,sc);return add(sc,[d[0]*Math.cos(a)-d[1]*Math.sin(a),d[0]*Math.sin(a)+d[1]*Math.cos(a),d[2]])},c=[hx*.7,0,0],px=hips*w;
    F.push({t,pc:[px,.9,-.1],sc:add(sc,c),pd:[1,0,0],sd:unit([Math.cos(a),Math.sin(a),0]),head:[hx,1.36,.56],face:[0,-.95,.3],hand:add(rot(hand),c,.5),elL:[.27,.98,.18],elT:[-.27,.98,.18],knL:[.16,.5,.2],knT:[-.16,.5,.2],anL:[.15,.09,0],anT:[-.15,.09,0],toL:[.17,.03,.17],toT:[-.17,.03,.17]})}
  const S={club:L,ctl:F,times:P,two:true,view:'fo',has:{x:true,z:true},slow:1,putt:true,example:true,bones:{leg:.425,arm:.29}};S.ball=[0,.02,hand[2]+Math.sqrt(L*L-.72*.72+.12)];S.club=Math.hypot(.72,S.ball[2]-hand[2]);S.up=unit(sub([0,sc[1],sc[2]],S.ball));S.addr=F[4];arms(S);hinges(S);S.frames=F.map(f=>solve(f,S));return S}

/* ---------- one change at a time ---------- */
const chest=f=>{const x=f.sd,y=unit(sub(f.sc,f.pc)),z=unit(cross(x,y),[0,0,1]);return[x,unit(cross(z,x)),z]};
const toChest=(f,p)=>{const B=chest(f),d=sub(p,f.sc);return B.map(b=>dot(b,d))},fromChest=(f,q)=>{const B=chest(f);return add(add(add(f.sc,B[0],q[0]),B[1],q[1]),B[2],q[2])};
const turnOf=d=>Math.atan2(-d[2],d[0])/R;/* seen from above: + = turned back, away from the target */
const chestTurn=(f,S)=>{let a=-turnOf(f.sd)+turnOf(S.addr.sd);while(a>200)a-=360;while(a<-200)a+=360;return a},hipTurn=(f,S)=>{let a=-turnOf(f.pd)+turnOf(S.addr.pd);while(a>200)a-=360;while(a<-200)a+=360;return a};
const upTo=(S,f,tail=.4)=>{const P=S.times;return ease(f.t,P.address-.05,P.address+.05)*(1-ease(f.t,P.impact,P.impact+(P.finish-P.impact)*tail))};
const near=(S,f)=>1-ease(Math.abs(f.arm),8,70);/* 1 while the club is by the ball: the hands stay where they are */
/* the arms may go on until the hands are ARM_UP above the shoulders; past that they lift without the chest */
const ARM_UP=.12,above=f=>f.hand[1]-f.sc[1];
const chestStop=S=>back(S).find(f=>above(f)>=ARM_UP)||null;
const mid=S=>S.ctl.filter(f=>f.t>=S.times.address&&f.t<=S.times.impact),back=S=>S.ctl.filter(f=>f.t>=S.times.address&&f.t<=S.times.top);
const last=(S,t)=>S.ctl.reduce((b,f)=>Math.abs(f.t-t)<Math.abs(b.t-t)?f:b,S.ctl[0]);
const peak=(L,g)=>L.reduce((a,f)=>Math.max(a,g(f)),0)*IN;
const MOVES={
 head:{t:'Keep your head still',now:'Head moves',u:'in',ok:2,needs:'x',re:/head|cap |eyes|sway off/i,
  why:'A head that stays put gives the club the same low point every time.',see:'The ring marks where your head started. Green keeps it there until the ball is gone.',
  m:S=>peak(mid(S),f=>Math.hypot(S.has.x?f.head[0]-S.addr.head[0]:0,f.head[1]-S.addr.head[1])),
  go:(S,f,k)=>{const w=k*upTo(S,f),d=mul(sub(S.addr.head,f.head),w);f.head=add(f.head,d);f.sc=add(f.sc,d,.9);f.pc=add(f.pc,d,.25);f.hand=add(f.hand,d,.8*(1-near(S,f)))}},
 tall:{t:'Stay tall to the ball',now:'Head drops',u:'in',ok:1.5,needs:'',re:/stay tall|head (drop|dip|level)|dip|drops|height|level head/i,
  why:'If your head does not drop, your arms do not have to make room on the way down.',see:'The line marks your head height at address. Green stays level with it from the top to the ball.',
  m:S=>peak(mid(S),f=>S.addr.head[1]-f.head[1]),
  go:(S,f,k)=>{const w=k*upTo(S,f),d=[0,Math.max(0,S.addr.head[1]-f.head[1])*w,0];f.head=add(f.head,d);f.sc=add(f.sc,d,.95);f.pc=add(f.pc,d,.5);f.hand=add(f.hand,d,.8*(1-near(S,f)))}},
 arms:{t:'Chest stops, arms stop',now:'Hands above your shoulders',u:'in',ok:7,needs:'x',re:/arms? (stop|run|lift|climb|keep)|chest stop|over ?swing|three.quarter|shorter back/i,
  why:'A shorter arm swing is easier to bring back on time, so the face varies less.',see:'Your arms keep climbing after your chest has nearly finished turning. Green stops them with the hands just above the shoulders.',
  m:S=>peak(back(S),above),
  go:(S,f,k)=>{const c=S._stop||(S._stop=chestStop(S)),P=S.times;if(!c||f.t<c.t||f.t>P.impact)return;const q=S._stopQ||(S._stopQ=toChest(c,c.hand)),w=k*(f.t<=P.top?ease(f.t,c.t-.001,c.t+(P.top-c.t)*.2):ease(f.arm,c.arm-45,c.arm+5)),h=mix(f.hand,fromChest(f,q),w);h[1]=Math.min(h[1],Math.max(f.sc[1]+ARM_UP+.03,mix(f.hand,h,1-w)[1]));f.hand=h}},
 hips:{t:'Keep your hips back',now:'Hips move to the ball',u:'in',ok:1.5,needs:'z',re:/early exten|hips? (back|in|toward|forward|stay)|stand(ing)? up|thrust/i,
  why:'Room for your arms to swing past your body, so you do not have to stand up.',see:'The line marks the back of your hips at address. Green stays on it until impact.',
  m:S=>peak(mid(S),f=>f.pc[2]-S.addr.pc[2]),
  go:(S,f,k)=>{const d=Math.max(0,f.pc[2]-S.addr.pc[2])*k*upTo(S,f);f.pc=add(f.pc,[0,-d*.12,-d]);f.sc=add(f.sc,[0,-d*.1,d*.1])}},
 sway:{t:'Turn, don\'t sway',now:'Hips slide back',u:'in',ok:1.5,needs:'x',re:/sway|slide|inside (your|the) (trail|right|back)/i,
  why:'Turning in place keeps the low point near the ball.',see:'The line marks your hips at address. Green turns without sliding away from the target.',
  m:S=>peak(back(S),f=>S.addr.pc[0]-f.pc[0]),
  go:(S,f,k)=>{const P=S.times,w=k*ease(f.t,P.address-.05,P.address+.05)*(1-ease(f.t,P.top,P.top+(P.impact-P.top)*.7)),d=[Math.max(0,S.addr.pc[0]-f.pc[0])*w,0,0];f.pc=add(f.pc,d);f.sc=add(f.sc,d,.7);f.head=add(f.head,d,.4);f.hand=add(f.hand,d,.7*(1-near(S,f)))}},
 turn:{t:'Make a full shoulder turn',rough:true,now:'Chest turn',u:'°',want:90,needs:'xz',re:/shoulder turn|turn (your )?(chest|shoulders|back)|full(er)? turn|bigger turn/i,
  why:'A fuller turn gives your arms time and the club a longer run-up.',see:'Green turns the chest to about 90 degrees at the top.',
  m:S=>Math.max(...back(S).map(f=>chestTurn(f,S))),
  go:(S,f,k)=>{const P=S.times,m=S._turn||(S._turn=MOVES.turn.m(S)),x=Math.max(0,90-m)/Math.max(20,m);if(!x)return;const w=k*(1-ease(f.t,P.top+(P.impact-P.top)*.3,P.impact)),a=-chestTurn(f,S)*x*w*R;if(f.t>P.impact||chestTurn(f,S)<0)return;const ax=unit(sub(f.sc,f.pc)),h=sub(f.hand,f.sc);f.sd=turn(f.sd,ax,a);f.hand=add(f.sc,turn(h,ax,a))}},
 posture:{t:'Keep your spine angle',now:'Spine lifts',u:'°',ok:6,needs:'z',re:/spine|posture|bend from|tilt/i,
  why:'The same bend at impact as at address brings the club back to the same height.',see:'Green keeps the forward bend you had at address until the ball is gone.',
  m:S=>Math.max(0,...mid(S).map(f=>lean(S.addr)-lean(f))),
  go:(S,f,k)=>{const d=(lean(S.addr)-lean(f))*k*upTo(S,f)*R;if(d<=0)return;const p=f.pc,r=v=>add(p,turn(sub(v,p),[1,0,0],d));const h=sub(f.head,f.sc),b=f.sc;f.sc=r(f.sc);f.head=add(f.sc,turn(h,[1,0,0],d));f.hand=add(f.hand,sub(f.sc,b),.8*(1-near(S,f)))}},
 lead:{t:'Keep your lead arm long',now:'Lead arm folds',rough:true,u:'°',ok:25,needs:'x',re:/lead arm|left arm|arm (straight|long|bent|fold)|elbow/i,
  why:'A long lead arm keeps the swing the same width going back and coming down.',see:'Green keeps the lead arm nearly straight to the top.',
  m:S=>Math.max(...back(S).map(f=>fold(solve(f,S)))),
  go:(S,f,k)=>{const P=S.times;if(f.t>P.impact)return;const a=add(f.sc,f.sd,.18),d=sub(f.hand,a),l=len(d),w=S.bones.arm*2*.985;f.hand=add(a,mul(d,1+(Math.max(1,w/l)-1)*k*(1-near(S,f))))}},
 shift:{t:'Get to your lead side',now:'Hips forward at impact',u:'in',want:4,needs:'x',re:/weight|lead (side|foot|leg|hip)|hang(ing)? back|shift|bump|left side/i,
  why:'With your weight on the lead foot the club meets the ball first, then the turf.',see:'Green has the hips well ahead of where they started by the time the club reaches the ball.',
  m:S=>(last(S,S.times.impact).pc[0]-S.addr.pc[0])*IN,
  go:(S,f,k)=>{const P=S.times,n=Math.max(0,4-MOVES.shift.m(S))/IN,w=k*ease(f.t,P.top,P.impact);f.pc=add(f.pc,[n*w,0,0]);f.sc=add(f.sc,[n*w*.45,0,0])}}};
function lean(f){const d=sub(f.sc,f.pc);return Math.atan2(Math.hypot(d[2],d[0]*0),d[1])/R}
function fold(o){const a=unit(sub(o.elL,o.shL)),b=unit(sub(o.wrL,o.elL));return Math.acos(cl(dot(a,b),-1,1))/R}
const ok=(S,id)=>{const n=MOVES[id]&&MOVES[id].needs;return n!=null&&[...n].every(k=>S.has[k])};
/* {now, after} in inches or degrees; null when this camera cannot show it */
function measure(S,id,A){const M=MOVES[id];if(!M||M.rough||!ok(S,id))return null;const v=x=>Math.round(x*(M.u==='in'?2:1))/(M.u==='in'?2:1);return{now:v(M.m(S)),after:A?v(M.m(A)):null,u:M.u,fine:M.want!=null?M.m(S)>=M.want-(M.u==='in'?1:8):M.m(S)<=M.ok}}
function change(S,id,k=1){const M=MOVES[id];if(!M)return S;const N={...S};delete N.limbs;delete N._stop;delete N._stopQ;delete N._turn;const src={...S};
  N.ctl=S.ctl.map(f=>{const g={...f};M.go(src,g,k);return g});arms(N);N.addr=S.addr;/* the club keeps the hinge it had */N.ctl.forEach((g,i)=>{const f=S.ctl[i];g.hinge=f.hinge;g.on=Math.max(f.on,Math.exp(-(((g.arm+g.hinge)/22)**2)))});
  N.frames=N.ctl.map(f=>solve(f,N));return N}
/* which change a swing thought or finding is about: its own `move`, else its words */
const ORDER=['tall','arms','hips','sway','turn','posture','lead','shift','head'];
function moveOf(x){if(!x)return null;if(MOVES[x.move])return x.move;const s=[x.say,x.cue].filter(Boolean).join(' '),l=[x.why,x.better,x.text].filter(Boolean).join(' ');for(const t of[s,l])for(const id of ORDER)if(t&&MOVES[id].re.test(t))return id;return null}
/* the biggest things this swing could change, most over its limit first */
const rank=S=>Object.keys(MOVES).filter(id=>id!=='tall'&&!MOVES[id].rough&&ok(S,id)).map(id=>{const m=measure(S,id),M=MOVES[id];return{id,...m,over:M.want!=null?(M.want-m.now)/(M.u==='in'?2:25):(m.now-M.ok)/(M.u==='in'?2:20)}}).filter(x=>!x.fine).sort((a,b)=>b.over-a.over);

/* ---------- playing ---------- */
const KEYS=['hipL','hipT','shL','shT','pc','sc','head','face','grip','wrL','wrT','elL','elT','anL','anT','toL','toT','knL','knT','butt','clubhead','eaL','eaT','nose','heL','heT','sp1','sp2','nk','eyL','eyT','moL','moT','haL','haT','piL','piT','tmL','tmT'];
/* between two frames every joint follows a curve through its neighbours, so slow motion is smooth */
function pose(S,t){if(!S.limbs&&S.two!=null)globalThis.__cc3Body?.limbs?.(S);const F=S.frames,n=F.length;let i=1;if(t<=F[0].t)return F[0];if(t>=F[n-1].t)return F[n-1];while(F[i].t<t)i++;const a=F[i-1],b=F[i],z=F[i-2]||a,y=F[i+1]||b,h=(b.t-a.t)||1,k=(t-a.t)/h,k2=k*k,k3=k2*k,A=2*k3-3*k2+1,B=k3-2*k2+k,C=-2*k3+3*k2,D=k3-k2,u=h/((b.t-z.t)||1),w=h/((y.t-a.t)||1),o={t};
  for(const q of KEYS)if(a[q]&&b[q])o[q]=[0,1,2].map(c=>A*a[q][c]+B*(b[q][c]-z[q][c])*u+C*b[q][c]+D*(y[q][c]-a[q][c])*w);
  o.clubhead=add(o.grip,unit(sub(o.clubhead,o.grip)),S.club);o.dir=unit(sub(o.clubhead,o.grip));if(S.girth)o.girth=S.girth;if(a.hint&&b.hint){o.hint={};for(const j in a.hint)o.hint[j]=unit(mix(a.hint[j],b.hint[j],k));o.twist=a.twist.map((x,i)=>x+(b.twist[i]-x)*k)}if(a.puff&&b.puff)o.puff=a.puff.map((x,i)=>x+(b.puff[i]-x)*k);return o}
/* the moment in swing B that matches time t of swing A, position for position */
function sync(A,B,t){const K=['address','top','impact','finish'],a=K.map(k=>A[k]),b=K.map(k=>B[k]);if(t<=a[0])return b[0]-Math.min(.3,a[0]-t);for(let i=1;i<4;i++)if(t<=a[i])return b[i-1]+(b[i]-b[i-1])*(t-a[i-1])/((a[i]-a[i-1])||1);return b[3]+(t-a[3])}
/* the camera of a view, as js/swing3d-fit.js found it: where it stands, its three directions (right, up, towards the camera), how
   many pixels a metre is at the golfer, and where the golfer's middle sits on the picture at time t */
function lens(S,track,view){const c=S.cams&&S.cams[view],V=track.views[view];if(!c||!V)return null;const T=S.ctl.map(f=>f.t),R=c.R,m=[0,.9,.1];return{s:c.s,D:c.D,R,mid:m,eye:add(m,R[2],c.D),w:V.w,h:V.h,flip:!!track.flip,zoom:t=>c.z?atT(T,c.z,t):1,at:t=>[atT(T,c.ox,t),atT(T,c.oy,t)]}}
const phase=(P,t)=>t<P.address+.03?'Address':t<P.top-(P.top-P.address)*.12?'Backswing':t<=P.top+(P.impact-P.top)*.12?'Top':t<P.impact-(P.impact-P.top)*.1?'Downswing':t<=P.impact+(P.impact-P.top)*.12?'Impact':'Follow-through';
const api={PTS,pack,MOVES,build,fitted,change,measure,moveOf,rank,pose,sync,lens,times,puttTimes,example,phase,ok,clubOf,solve,IN};
(typeof window!=='undefined'?window:globalThis).__cc3Swing=api;
})();
