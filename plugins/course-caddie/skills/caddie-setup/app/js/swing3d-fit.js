/* 3D swing, matching the video: finds where every joint was in 3D, frame by frame, so that the golfer drawn from it lies on the
   golfer in the picture (no page, no three.js; tests/test_swing3d.py runs it in node).
   A track (see js/swing3d-core.js) holds flat points for one or two cameras. Here each camera gets a place (turned, tilted, how far
   away, moving with a handheld clip) and each joint the spot in 3D that explains both pictures best, while bones keep one length,
   both hands stay on the club and nothing jumps. Metres: x to the target, y up, z from the golfer to the ball.
   window.__cc3Fit = {fit(track, opts) -> {t, J:{name:[[x,y,z],...]}, cams:{fo,dtl}, bones, club, err}, project(cam, i, p)} */
(()=>{
const PTS=[0,7,8,11,12,13,14,15,16,19,20,23,24,25,26,27,28,29,30,31,32];
/* joint -> pose model point; L = lead side, T = trail side */
const NAME={nose:0,eaL:7,eaT:8,shL:11,shT:12,elL:13,elT:14,wrL:15,wrT:16,haL:19,haT:20,hiL:23,hiT:24,knL:25,knT:26,anL:27,anT:28,heL:29,heT:30,toL:31,toT:32};
/* eight more, kept apart in a track (views[v].more = [[t, x,y,vis, ...]], tenths of a pixel), so older tracks still read: eyes, mouth, little fingers, thumbs */
const MORE={eyL:2,eyT:5,moL:9,moT:10,piL:17,piT:18,tmL:21,tmT:22},MP=Object.values(MORE),LIKE={ey:'nose',mo:'nose',pi:'ha',tm:'ha'};
/* found from the golfer's outline only (js/swing3d-shape.js): two places on the spine and the root of the neck */
const INNER=['sp1','sp2','nk'];
/* [joint, joint, usual length for someone 5'10", how strictly it is kept] */
const BONES0=[['shL','shT',.36,.5],['hiL','hiT',.2,.7],['shL','elL',.3,1],['shT','elT',.3,1],['elL','wrL',.275,1],['elT','wrT',.275,1],['hiL','knL',.43,1],['hiT','knT',.43,1],['knL','anL',.42,1],['knT','anT',.42,1],
  ['anL','heL',.085,1],['anT','heT',.085,1],['anL','toL',.175,1],['anT','toT',.175,1],['heL','toL',.215,1],['heT','toT',.215,1],['shL','hiL',.5,.15],['shT','hiT',.5,.15],['eaL','eaT',.15,.8],['nose','eaL',.135,.8],['nose','eaT',.135,.8],['wrL','haL',.1,1],['wrT','haT',.1,1]];
const BONES1=[['eyL','eyT',.063,.8],['eyL','nose',.05,.8],['eyT','nose',.05,.8],['moL','moT',.05,.8],['moL','nose',.05,.8],['moT','nose',.05,.8],['eyL','eaL',.105,.8],['eyT','eaT',.105,.8],['moL','eaL',.115,.8],['moT','eaT',.115,.8],['eyL','moL',.065,.8],['eyT','moT',.065,.8],
  ['piL','haL',.06,1],['piT','haT',.06,1],['piL','wrL',.095,1],['piT','wrT',.095,1],['tmL','wrL',.075,.8],['tmT','wrT',.075,.8],['tmL','haL',.05,.6],['tmT','haT',.05,.6]];
/* how far a joint may change its speed from one frame to the next, metres, slow and fast part of the swing */
const JERK={sh:[.006,.03],hi:[.006,.02],el:[.01,.09],wr:[.012,.15],ha:[.012,.17],kn:[.008,.025],an:[.004,.035],he:[.004,.045],to:[.004,.035],ea:[.006,.02],no:[.007,.025],cl:[.05,.5],ey:[.006,.022],mo:[.006,.022],pi:[.012,.17],tm:[.012,.17],sp:[.004,.012],nk:[.005,.015]};
const cl=(v,a,b)=>Math.min(b,Math.max(a,v)),med=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[b.length>>1]:0},ease=(v,a,b)=>{const k=cl((v-a)/((b-a)||1e-9),0,1);return k*k*(3-2*k)};
const PIV=[0,.9,.1];/* the cameras are aimed about here */
function rows(c){const a=c.yaw,b=c.pitch,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);/* sideways, up and towards the camera, seen from it; pitch + = it looks down */
  const f=c.side==='x'?[sa,0,ca]:[-ca,0,sa],x=c.side==='x'?[ca,0,-sa]:[sa,0,ca];return[x,[-f[0]*sb,cb,-f[2]*sb],[f[0]*cb,sb,f[2]*cb]]}
function project(c,i,p){const R=c.R||(c.R=rows(c)),d=[p[0]-PIV[0],p[1]-PIV[1],p[2]-PIV[2]],q=R.map(r=>r[0]*d[0]+r[1]*d[1]+r[2]*d[2]),k=c.s*(c.z?c.z[i]:1)*c.D/(c.D-q[2]);return[c.ox[i]+q[0]*k,c.oy[i]-q[1]*k,k]}
/* a straight-through solve of a 3 by 3 symmetric system */
function solve3(m,b){const[a,d,e,f,g,h]=m,A=f*h-g*g,B=e*g-d*h,C=d*g-e*f,D=a*A+d*B+e*C;return[(A*b[0]+B*b[1]+C*b[2])/D,(B*b[0]+(a*h-e*e)*b[1]+(d*e-a*g)*b[2])/D,(C*b[0]+(d*e-a*g)*b[1]+(a*f-d*d)*b[2])/D]}
function gauss(v,sig){const n=v.length,r=Math.ceil(sig*3),o=new Array(n);for(let i=0;i<n;i++){let a=0,b=0;for(let j=Math.max(0,i-r);j<=Math.min(n-1,i+r);j++){const g=Math.exp(-((j-i)**2)/(2*sig*sig));a+=g*v[j];b+=g}o[i]=a/b}return o}

/* ---------- which way the head points ----------
   After the ball is gone the face is dark, or turned away from the camera behind the golfer, and the pose model still guesses a nose there.
   Loose points then turn the head inside out. So the head is one solid piece that turns smoothly: a camera only gets a say on the face
   while the face can be seen from it, and through the finish the golfer comes up to look at the target. X to the lead ear, Y up, Z out of the nose. */
const SKULL={eaL:[.075,0,0],eaT:[-.075,0,0],nose:[0,-.022,.11],eyL:[.0315,.022,.09],eyT:[-.0315,.022,.09],moL:[.025,-.055,.085],moT:[-.025,-.055,.085]};
/* the turn nearest to a 3 by 3 matrix */
function turnTo(m){let a=m.map(r=>r.slice());for(let k=0;k<30;k++){const[p,q,r]=a,c=[[q[1]*r[2]-q[2]*r[1],q[2]*r[0]-q[0]*r[2],q[0]*r[1]-q[1]*r[0]],[r[1]*p[2]-r[2]*p[1],r[2]*p[0]-r[0]*p[2],r[0]*p[1]-r[1]*p[0]],[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]]],d=p[0]*c[0][0]+p[1]*c[0][1]+p[2]*c[0][2];if(!(d>1e-9))return null;const g=k<6?Math.cbrt(1/d):1;let e=0;a=a.map((w,i)=>w.map((x,j)=>{const y=.5*(g*x+c[i][j]/d/g);e+=Math.abs(y-x);return y}));if(e<1e-7)break}return a}
function heads(track,q,putt){const X=q.J,T=q.t,n=T.length,P=track.times,KS=Object.keys(SKULL).filter(j=>X[j]),views=Object.keys(q.cams);if(!X.eaL||!X.nose||!P)return q;
  const obs={};for(const v of views){const V=track.views[v];if(!V)continue;obs[v]={};for(const j of KS){const m=j in MORE,L=m?V.more:V.f;if(!L||L.length<5)continue;const c=m?1+3*MP.indexOf(MORE[j]):1+4*PTS.indexOf(NAME[j]),w=m?2:3;let b=1;obs[v][j]=T.map(t=>{while(b<L.length-1&&L[b][0]<t)b++;const k=cl((t-L[b-1][0])/((L[b][0]-L[b-1][0])||1),0,1),g=d=>L[b-1][c+d]*(1-k)+L[b][c+d]*k;return[g(0)/10,g(1)/10,(g(w)/100)**3]})}}
  const C=T.map((_,i)=>[0,1,2].map(k=>(X.eaL[i][k]+X.eaT[i][k])/2)),ps=T.map(t=>putt?0:ease(t,P.impact+(P.finish-P.impact)*.05,P.impact+(P.finish-P.impact)*.85)),END=[[0,-.05,.99875],[0,.99875,.05],[-1,0,0]];
  /* rows of a turn = world x, y, z; columns = the head's own directions. At the end the face looks at the target, a touch down */
  const mul=(R,p)=>R.map(r=>r[0]*p[0]+r[1]*p[1]+r[2]*p[2]),start=[[1,0,0],[0,.42,-.9075],[0,.9075,.42]];/* looking down at the ball */
  const way=T.map((_,i)=>turnTo(start.map((r,a)=>r.map((x,b)=>x*(1-ps[i])+END[a][b]*ps[i])))||END);let R=way.map(r=>r);
  for(let it=0;it<50;it++){const M=T.map(()=>[[0,0,0],[0,0,0],[0,0,0]]),put=(m,A,w)=>{for(let a=0;a<3;a++)for(let b=0;b<3;b++)m[a][b]+=w*A[a][b]};
    for(let i=0;i<n;i++){for(const v in obs){const c=q.cams[v],B=c.R||(c.R=rows(c)),k=project(c,i,C[i])[2],face=B[2][0]*R[i][0][2]+B[2][1]*R[i][1][2]+B[2][2]*R[i][2][2],see=ease(face,-.25,.25);let W=0,u=0,z=0,s=[0,0,0];const L=[];
        for(const j of KS){const o=obs[v][j]&&obs[v][j][i];if(!o)continue;const ear=j[0]==='e'&&j[1]==='a',w=o[2]*(ear?.35+.65*see:see)*(j==='nose'?1.5:1);if(w<.01)continue;L.push([j,o[0],o[1],w]);W+=w;u+=w*o[0];z+=w*o[1];for(let a=0;a<3;a++)s[a]+=w*SKULL[j][a]}
        if(L.length<2)continue;for(const[j,x,y,w]of L){const t=SKULL[j].map((a,b)=>a-s[b]/W),r=mul(R[i],t),dep=B[2][0]*r[0]+B[2][1]*r[1]+B[2][2]*r[2],a=(x-u/W)/k,b=-(y-z/W)/k,e=Math.hypot(a-(B[0][0]*r[0]+B[0][1]*r[1]+B[0][2]*r[2]),b-(B[1][0]*r[0]+B[1][1]*r[1]+B[1][2]*r[2])),g=w/(.015*.015)/(1+(e/.03)**2)*(1-.5*ps[i]);
          for(let h=0;h<3;h++){const p=B[0][h]*a+B[1][h]*b+B[2][h]*dep;for(let d=0;d<3;d++)M[i][h][d]+=g*p*t[d]}}}
      put(M[i],way[i],300*Math.min(1,ps[i]*5));if(i)put(M[i],R[i-1],250);if(i<n-1)put(M[i],R[i+1],250)}
    R=M.map((m,i)=>turnTo(m)||R[i])}
  for(let k=0;k<2;k++){const G=[0,1,2].map(a=>[0,1,2].map(b=>gauss(R.map(r=>r[a][b]),1.6)));R=R.map((r,i)=>turnTo(G.map(a=>a.map(b=>b[i])))||r)}
  for(const j of KS)X[j]=R.map((r,i)=>mul(r,SKULL[j]).map((x,k)=>x+C[i][k]));q.solid=1;return q}

/* ---------- smooth motion ----------
   A body speeds up and slows down gradually; what jumps from frame to frame is the reading. line() draws the smoothest path near a row of
   numbers: k = how stiff, per frame, w = how sure each number is (it bends towards an even change of speed, so real speed stays) */
function line(v,k,w){const n=v.length;if(n<6)return v.slice();const D=[-1,3,-3,1],B=3,A=Array.from({length:n},()=>new Float64Array(B+1)),b=new Float64Array(n);for(let i=0;i<n;i++){const q=w?w[i]:1;A[i][0]=q;b[i]=q*v[i]}
  for(let i=0;i+3<n;i++){const s=Math.min(k[i],k[i+1],k[i+2],k[i+3]);for(let a=0;a<4;a++)for(let c=a;c<4;c++)A[i+a][c-a]+=s*D[a]*D[c]}
  for(let i=0;i<n;i++){for(let j=1;j<=B&&i+j<n;j++){const f=A[i][j]/A[i][0];for(let c=j;c<=B;c++)A[i+j][c-j]-=f*A[i][c];b[i+j]-=f*b[i]}}
  const x=new Array(n);for(let i=n-1;i>=0;i--){let s=b[i];for(let j=1;j<=B&&i+j<n;j++)s-=A[i][j]*x[i+j];x[i]=s/A[i][0]}return x}
/* stiff while the body moves slowly, looser through the downswing and the strike */
const stiff=(T,P,slow,fast)=>{const d=P.impact-P.top;return T.map(t=>{const a=ease(t,P.top-d*.1,P.top+d*.35)*(1-ease(t,P.impact+d*.35,P.impact+d*1.1));return Math.exp(Math.log(slow)*(1-a)+Math.log(fast)*a)})};
const LOOSE=/^(el|wr|ha|pi|tm)/;
function steady(track,q){if(!q)return q;const X=q.J,T=q.t,P=track.times,n=T.length;if(!P||n<8)return q;const body=stiff(T,P,60,3),hand=stiff(T,P,40,.25),off={},hold=X.grip.map(p=>p.slice());
  /* fingers ride on the hands: smooth where they are on the hand, not where they are in the room */
  for(const j in X)if(/^(ha|pi|tm|wr)/.test(j))off[j]=X[j].map((p,i)=>p.map((x,c)=>x-hold[i][c]));
  const run=(L,k)=>[0,1,2].map(c=>line(L.map(p=>p[c]),k)),back=a=>T.map((_,i)=>a.map(l=>l[i]));
  X.grip=back(run(X.grip,hand));for(const j in X){if(j==='grip'||j==='club'||off[j])continue;X[j]=back(run(X[j],LOOSE.test(j)?hand:body))}
  const o=stiff(T,P,60,4);for(const j in off){const a=back(run(off[j],o));X[j]=a.map((p,i)=>p.map((x,c)=>x+X.grip[i][c]))}
  /* the club turns about the hands: its angle on the plane it swings in, and how far it leaves that plane */
  if(X.club&&q.clubSeen){const D=X.club.map((p,i)=>{const d=p.map((x,c)=>x-hold[i][c]),l=Math.hypot(...d)||1;return d.map(x=>x/l)}),N=[0,0,0];for(let i=1;i<n;i++)if(T[i]>P.top&&T[i]<P.impact+(P.impact-P.top)*.6){const a=D[i-1],b=D[i];N[0]+=a[1]*b[2]-a[2]*b[1];N[1]+=a[2]*b[0]-a[0]*b[2];N[2]+=a[0]*b[1]-a[1]*b[0]}const l=Math.hypot(...N);
    if(l>.5){const z=N.map(x=>x/l),h=Math.hypot(z[0],z[2])>.2?[z[2],0,-z[0]]:[1,0,0],hl=Math.hypot(...h),x=h.map(a=>a/hl),y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];let was=0;
      const A=D.map((d,i)=>{let a=Math.atan2(dot(d,y),dot(d,x));if(i)while(a-was>Math.PI)a-=2*Math.PI;if(i)while(a-was<-Math.PI)a+=2*Math.PI;return was=a}),U=D.map(d=>Math.asin(cl(dot(d,z),-1,1))),seen=T.map(t=>{let w=.04;for(const v in q.cams)for(const r of track.views[v]?.club||[])if(Math.abs(r[0]-t)<.021)w+=r[3]?1:.5;return w});
      const k=stiff(T,P,30,6);let a=A,w=seen.slice();for(let r=0;r<4;r++){a=line(A,k,w);w=seen.map((s,i)=>s/(1+((a[i]-A[i])/.35)**2))}const u=line(U,stiff(T,P,60,6),seen);
      X.club=T.map((_,i)=>{const c=Math.cos(u[i]);return[0,1,2].map(m=>X.grip[i][m]+q.club*(x[m]*Math.cos(a[i])*c+y[m]*Math.sin(a[i])*c+z[m]*Math.sin(u[i])))})}}
  q.steady=1;return heads(track,q,q.putt)}

function fit(track,o={}){const P=track.times,views=['fo','dtl'].filter(v=>track.views[v]?.f?.length>4);if(!views.length||!P)return null;
  const more=views.some(v=>track.views[v].more?.length>4),NM=more?{...NAME,...MORE}:NAME,J=[...Object.keys(NM),'club'],BONES=more?[...BONES0,...BONES1]:BONES0;
  const main=track.views[views[0]],T=main.f.map(f=>f[0]),n=T.length,two=views.length>1,near=t=>T.reduce((b,x,i)=>Math.abs(x-t)<Math.abs(T[b]-t)?i:b,0),iA=near(P.address),iT=near(P.top),iI=near(P.impact),iF=near(P.finish),slow=(P.impact-P.top)/.27;
  const step=(T[n-1]-T[0])/(n-1);/* seconds a frame */
  /* every view on the same clock: {joint: {u, v, w, z}} */
  const O={};for(const v of views){const F=track.views[v].f,pick=T.map(t=>{let b=1;while(b<F.length-1&&F[b][0]<t)b++;const k=cl((t-F[b-1][0])/((F[b][0]-F[b-1][0])||1),0,1);return[b-1,b,k]}),q=O[v]={};
    if(more){const G=track.views[v].more||[],at=t=>{let b=1;while(b<G.length-1&&G[b][0]<t)b++;return[b-1,b,cl((t-G[b-1][0])/((G[b][0]-G[b-1][0])||1),0,1)]},pk=G.length>4?T.map(at):null;for(const j in MORE){const c=1+3*MP.indexOf(MORE[j]),g=(d,s)=>T.map((_,i)=>pk?(G[pk[i][0]][c+d]*(1-pk[i][2])+G[pk[i][1]][c+d]*pk[i][2])/s:0);q[j]={u:g(0,10),v:g(1,10),w:g(2,100)}}}
    for(const j in NAME){const c=1+4*PTS.indexOf(NAME[j]),g=(d,s)=>pick.map(([a,b,k])=>(F[a][c+d]*(1-k)+F[b][c+d]*k)/s);q[j]={u:g(0,10),v:g(1,10),z:g(2,10),w:g(3,100)}}
    if(more)for(const j in MORE)q[j].z=q[LIKE[j.slice(0,2)]+(/^(pi|tm)/.test(j)?j[2]:'')].z;
    /* the club, where it was seen: [t, x, y of the head or of a point far down the shaft, 1 = the head itself] */
    q.club={u:Array(n).fill(0),v:Array(n).fill(0),w:Array(n).fill(0),z:Array(n).fill(0),end:Array(n).fill(0)};for(const r of track.views[v].club||[]){const i=near(r[0]);if(Math.abs(T[i]-r[0])<step*.6){q.club.u[i]=r[1];q.club.v[i]=r[2];q.club.w[i]=1;q.club.end[i]=r[3]?1:0}}}
  /* ---------- the cameras, first guess ---------- */
  const A=[];for(let i=0;i<n;i++)if(Math.abs(T[i]-P.address)<.16*Math.max(1,slow))A.push(i);if(!A.length)A.push(iA);
  const cams={},mid=(q,a,b,k,i)=>(q[a][k][i]+q[b][k][i])/2;
  for(const v of views){const q=O[v],s=(med(A.map(i=>mid(q,'anL','anT','v',i)))-med(A.map(i=>mid(q,'shL','shT','v',i))))/1.27,c=cams[v]={side:v==='fo'?'x':'z',yaw:0,pitch:.03,D:4,s,ox:Array(n),oy:Array(n),w:track.views[v].w,h:track.views[v].h};
    /* a handheld clip moves: the lead foot, which stays put, says how much */
    const fx=gauss(T.map((_,i)=>(q.anL.u[i]*2+q.heL.u[i]+q.toL.u[i])/4),2.5),fy=gauss(T.map((_,i)=>(q.anL.v[i]*2+q.heL.v[i]+q.toL.v[i])/4),2.5),mx=med(A.map(i=>mid(q,'anL','anT','u',i)-fx[i])),my=med(A.map(i=>mid(q,'anL','anT','v',i)-fy[i]));
    for(let i=0;i<n;i++){c.ox[i]=fx[i]+mx;c.oy[i]=fy[i]+my-(PIV[1]-.09)*s}if(v==='dtl')for(let i=0;i<n;i++)c.ox[i]+=PIV[2]*s}
  /* ---------- the joints, first guess ---------- */
  const X={},fo=cams.fo,dt=cams.dtl;
  for(const j in NM){X[j]=T.map((_,i)=>{let x=0,y=0,z=0,w=0;if(fo){const q=O.fo[j];x=PIV[0]+(q.u[i]-fo.ox[i])/fo.s;y=PIV[1]-(q.v[i]-fo.oy[i])/fo.s;w=1;z=PIV[2]-q.z[i]/fo.s}if(dt){const q=O.dtl[j];z=PIV[2]+(q.u[i]-dt.ox[i])/dt.s;const y2=PIV[1]-(q.v[i]-dt.oy[i])/dt.s;y=(y*w+y2)/(w+1);if(!fo)x=q.z[i]/dt.s}return[x,y,z]})}
  const L=BONES.map(b=>b[2]),Lc0=o.club||1,arc=i=>ease(T[i],P.top-.1*slow,P.top+.08*slow)*(1-ease(T[i],P.impact+.18*slow,P.finish));
  let Lc=Lc0;/* grip to clubhead, in this golfer's own scale: read from the frames where the head shows */
  X.club=T.map((_,i)=>[X.wrL[i][0],X.wrL[i][1]-Lc*.8,X.wrL[i][2]+Lc*.6]);
  const kids={};BONES.forEach((b,k)=>{(kids[b[0]]=kids[b[0]]||[]).push([b[1],k]);(kids[b[1]]=kids[b[1]]||[]).push([b[0],k])});
  const sigP=.012,rob={};for(const v of views){rob[v]={};for(const j of J)rob[v][j]=Array(n).fill(1)}
  const W=(v,j,i)=>{const q=O[v][j],w=q.w[i];return(j==='club'?w:w*w*w)*rob[v][j][i]};
  const FEET=[['anL',.09],['anT',.09],['heL',.045],['heT',.045],['toL',.035],['toT',.035]],floor=Object.fromEntries(FEET);
  /* one pass over every joint and frame: the spot that suits the pictures, its bones, its neighbours in time and the ground */
  const clubSeen=views.some(v=>track.views[v].club?.length);
  let out=null;
  function sweep(kB,kS){for(const j of out?[...J,...INNER]:J){if(j==='club'&&!clubSeen)continue;const Q=X[j],jk=JERK[j.slice(0,2)],arm=/^(el|wr|ha|cl|pi|tm)/.test(j);
    for(let i=0;i<n;i++){let a=1e-3,b=0,c=0,d=1e-3,e=0,f=1e-3;const p=Q[i];let r0=p[0]*1e-3,r1=p[1]*1e-3,r2=p[2]*1e-3;
      const add=(w,g,t)=>{a+=w*g[0]*g[0];b+=w*g[0]*g[1];c+=w*g[0]*g[2];d+=w*g[1]*g[1];e+=w*g[1]*g[2];f+=w*g[2]*g[2];r0+=w*g[0]*t;r1+=w*g[1]*t;r2+=w*g[2]*t},iso=(w,t)=>{a+=w;d+=w;f+=w;r0+=w*t[0];r1+=w*t[1];r2+=w*t[2]};
      for(const v of views){const m=cams[v],q=O[v][j];if(!q)continue;const w=W(v,j,i)/(sigP*sigP);if(w<1e-6)continue;const R=m.R,k=project(m,i,p)[2],U=(q.u[i]-m.ox[i])/k,V=-(q.v[i]-m.oy[i])/k,o0=R[0][0]*PIV[0]+R[0][1]*PIV[1]+R[0][2]*PIV[2],o1=R[1][0]*PIV[0]+R[1][1]*PIV[1]+R[1][2]*PIV[2];
        if(j==='club'&&!q.end[i]){/* only the line of the shaft is known: stay on it */const g=project(m,i,X.grip[i]),gx=(g[0]-m.ox[i])/k,gy=-(g[1]-m.oy[i])/k,l=Math.hypot(U-gx,V-gy)||1,nx=-(V-gy)/l,ny=(U-gx)/l;add(w,[R[0][0]*nx+R[1][0]*ny,R[0][1]*nx+R[1][1]*ny,R[0][2]*nx+R[1][2]*ny],gx*nx+gy*ny+o0*nx+o1*ny);continue}
        add(w,R[0],U+o0);add(w,R[1],V+o1);if(!two){/* one camera: the model's own depth, loosely */const R2=R[2],h=(X.hiL[i][0]+X.hiT[i][0])/2*R2[0]+(X.hiL[i][1]+X.hiT[i][1])/2*R2[1]+(X.hiL[i][2]+X.hiT[i][2])/2*R2[2];add(w*.03,R2,h-(q.z[i]-(O[v].hiL.z[i]+O[v].hiT.z[i])/2)/m.s)}}
      /* the outline: this joint, with the others where they are, puts the edge of the body on the edge in the picture */
      const ow=out&&out.rows[i][j];if(ow)for(const[r,k]of ow){let t=r.d;for(const[h,w]of r.on)if(h!==j){const a=X[h][i],b=r.at[h];t-=w*(r.n[0]*(a[0]-b[0])+r.n[1]*(a[1]-b[1])+r.n[2]*(a[2]-b[2]))}const b=r.at[j];add(r.w*k*k,r.n,t/k+r.n[0]*b[0]+r.n[1]*b[1]+r.n[2]*b[2])}
      const rest=out&&out.rest[j];if(rest)iso(1/(.03*.03),rest[i]);
      /* bones */
      for(const[k,ix]of kids[j]||[]){const u=X[k][i],dx=p[0]-u[0],dy=p[1]-u[1],dz=p[2]-u[2],l=Math.hypot(dx,dy,dz)||1e-6,g=L[ix]/l;iso(kB*BONES[ix][3]/(.01*.01),[u[0]+dx*g,u[1]+dy*g,u[2]+dz*g])}
      if(j==='club'){const u=X.grip[i],dx=p[0]-u[0],dy=p[1]-u[1],dz=p[2]-u[2],l=Math.hypot(dx,dy,dz)||1e-6,g=Lc/l;iso(4*kB/(.01*.01),[u[0]+dx*g,u[1]+dy*g,u[2]+dz*g])}
      /* both hands hold one club */
      if(j==='haL'||j==='haT'||j==='wrL'||j==='wrT'){const h=j.slice(0,2)+(j[2]==='L'?'T':'L'),u=X[h][i],dx=p[0]-u[0],dy=p[1]-u[1],dz=p[2]-u[2],l=Math.hypot(dx,dy,dz)||1e-6,g=.085/l;iso(kB*.7/(.015*.015),[u[0]+dx*g,u[1]+dy*g,u[2]+dz*g])}
      /* steady over time */
      const sg=(jk[0]+(jk[1]-jk[0])*arc(i))*Math.max(.35,Math.min(2,step/slow*24))*1.6,ks=kS/(sg*sg);
      const D2=(q0,q1,q2,w,at)=>{/* q0 - 2 q1 + q2 = 0 seen from one of the three */if(at===1){iso(w*4,[(q0[0]+q2[0])/2,(q0[1]+q2[1])/2,(q0[2]+q2[2])/2])}else{const s=at===0?q2:q0;iso(w,[2*q1[0]-s[0],2*q1[1]-s[1],2*q1[2]-s[2]])}};
      if(i&&i<n-1)D2(Q[i-1],p,Q[i+1],ks,1);if(i>1)D2(Q[i-2],Q[i-1],p,ks,2);if(i<n-2)D2(p,Q[i+1],Q[i+2],ks,0);
      /* the ground */
      if(floor[j]!=null){const lead=j[2]==='L',on=lead?1-ease(T[i],P.impact,P.impact+.12*slow)*.9:1-ease(T[i],P.top,(P.top+P.impact)/2);if(on>.02)add(on/(.012*.012),[0,1,0],floor[j]);if(p[1]<floor[j])add(4/(.01*.01),[0,1,0],floor[j])}
      const s=solve3([a,b,c,d,e,f],[r0,r1,r2]);if(isFinite(s[0]+s[1]+s[2]))Q[i]=s}
    if(/^(wr|ha)/.test(j))grip()}}
  /* the hands' middle, where the club is held */
  function grip(){X.grip=T.map((_,i)=>[0,1,2].map(k=>(X.haL[i][k]+X.haT[i][k])*.35+(X.wrL[i][k]+X.wrT[i][k])*.15))}
  /* the cameras again, now that the joints are known */
  function aim(first){for(const v of views){const m=cams[v],S=[];for(const j in NM)for(let i=0;i<n;i+=2){const w=W(v,j,i);if(w>.05)S.push([j,i,w])}
      const keys=two&&!first?['s','pitch','D',...(v==='dtl'?['yaw']:[])]:['s'],H={s:m.s*.002,pitch:.002,yaw:.002,D:.05},pri=out?{pitch:[.03,.12],yaw:[0,.15],D:[4,1.5]}:{pitch:[.03,.06],yaw:[0,.12],D:[4,.8]},ed=out?out.cam[v]:[],b0={ox:m.ox.slice(),oy:m.oy.slice()};if(out){keys.push('ox0','oy0');H.ox0=H.oy0=1;m.ox0=m.oy0=0}
      const res=()=>{m.R=null;const r=[];if(out)for(let i=0;i<n;i++){m.ox[i]=b0.ox[i]+m.ox0;m.oy[i]=b0.oy[i]+m.oy0}for(const e of ed){const q=project(m,e.i,e.p);r.push(((q[0]-e.x)*e.nx+(q[1]-e.y)*e.ny)*Math.sqrt(e.w)/m.s)}for(const[j,i,w]of S){const q=project(m,i,X[j][i]);r.push((q[0]-O[v][j].u[i])*Math.sqrt(w)/m.s/sigP,(q[1]-O[v][j].v[i])*Math.sqrt(w)/m.s/sigP)}return r};
      const r0=res(),K=keys.length,JT=keys.map(k=>{const was=m[k];m[k]=was+H[k];const r=res();m[k]=was;return r.map((x,i)=>(x-r0[i])/H[k])});m.R=null;
      const M=keys.map((k,a)=>keys.map((_,b)=>{let s=0;for(let i=0;i<r0.length;i++)s+=JT[a][i]*JT[b][i];return s})),g=keys.map((k,a)=>{let s=0;for(let i=0;i<r0.length;i++)s+=JT[a][i]*r0[i];return-s});
      keys.forEach((k,a)=>{if(pri[k]){const w=60/(pri[k][1]**2);M[a][a]+=w;g[a]-=w*(m[k]-pri[k][0])}if(k==='s')M[a][a]*=two?1.5:1.5});
      for(let a=0;a<K;a++){const p=M[a][a]||1e-9;for(let b=a+1;b<K;b++){const f=M[b][a]/p;for(let c=a;c<K;c++)M[b][c]-=f*M[a][c];g[b]-=f*g[a]}}for(let a=K-1;a>=0;a--){for(let c=a+1;c<K;c++)g[a]-=M[a][c]*g[c];g[a]/=M[a][a]||1e-9}
      keys.forEach((k,a)=>{m[k]+=cl(g[a],-H[k]*40,H[k]*40)});m.D=cl(m.D,2.2,9);m.pitch=cl(m.pitch,-.15,.3);m.yaw=cl(m.yaw,-.35,.35);m.R=rows(m);if(out){for(let i=0;i<n;i++){m.ox[i]=b0.ox[i]+m.ox0;m.oy[i]=b0.oy[i]+m.oy0}delete m.ox0;delete m.oy0;
        /* and how the clip shook: frame by frame, mostly from the feet, which stay on the ground */
        m.z=m.z||T.map(()=>1);const N=T.map(()=>[.02,0,0,.02,0,.2,0,0,0]),put=(i,nx,ny,d,w,l)=>{const a=N[i];a[0]+=w*nx*nx;a[1]+=w*nx*ny;a[2]+=w*nx*l;a[3]+=w*ny*ny;a[4]+=w*ny*l;a[5]+=w*l*l;a[6]+=w*nx*d;a[7]+=w*ny*d;a[8]+=w*l*d};let W0=0;for(const e of ed)W0+=e.w;W0=W0/(n||1)||1;
        for(const e of ed){const q=project(m,e.i,e.p);put(e.i,e.nx,e.ny,(e.x-q[0])*e.nx+(e.y-q[1])*e.ny,e.w/W0*(e.foot?4:1),((q[0]-m.ox[e.i])*e.nx+(q[1]-m.oy[e.i])*e.ny)/100)}
        const sm=N[0].map((_,k)=>gauss(N.map(a=>a[k]),1.6)),zz=[];for(let i=0;i<n;i++){const x=sm.map(x=>x[i]),r=solve3(x.slice(0,6),x.slice(6));m.ox[i]+=cl(r[0],-12,12);m.oy[i]+=cl(r[1],-12,12);zz.push(cl(m.z[i]+cl(r[2],-6,6)*.01,.9,1.1))}m.z=gauss(zz,2);continue}
      /* and how the clip moved, from the whole body but slowly */
      const dx=[],dy=[];for(let i=0;i<n;i++){let a=0,b=0,c=0;for(const j of['anL','heL','toL','anT','heT','toT','hiL','hiT','shL','shT']){const w=W(v,j,i)*(j==='anL'?3:1),q=project(m,i,X[j][i]);a+=w*(O[v][j].u[i]-q[0]);b+=w*(O[v][j].v[i]-q[1]);c+=w}dx.push(a/(c||1));dy.push(b/(c||1))}
      const gx=gauss(dx,2),gy=gauss(dy,2);for(let i=0;i<n;i++){m.ox[i]+=gx[i]*.6;m.oy[i]+=gy[i]*.6}}
    if(out)return;
    /* keep the world where it belongs: the ankles at address stand about the middle */
    const c=med(A.map(i=>(X.anL[i][0]+X.anT[i][0])/2)),z=med(A.map(i=>(X.anL[i][2]+X.anT[i][2])/2));for(const j of[...J,'grip',...(out?INNER:[])])for(const p of X[j]){p[0]-=c;p[2]-=z}
    for(const v of views){const m=cams[v];for(let i=0;i<n;i++){m.ox[i]+=(m.R[0][0]*c+m.R[0][2]*z)*m.s;m.oy[i]-=(m.R[1][0]*c+m.R[1][2]*z)*m.s}}}
  /* bone lengths: what this golfer's own frames say, near the usual, the same on both sides */
  function measure(){const pair={};BONES.forEach(([a,b],k)=>{const key=a.replace(/[LT]$/,'')+b.replace(/[LT]$/,'');(pair[key]=pair[key]||[]).push(k)});
    if(clubSeen){let a=0,b=0;for(const v of views){const q=O[v].club,m=cams[v];for(let i=0;i<n;i++)if(q.w[i]&&q.end[i]){const g=project(m,i,X.grip[i]),p=project(m,i,X.club[i]),l=Math.hypot(p[0]-g[0],p[1]-g[1])/m.s,k=Math.hypot(q.u[i]-g[0],q.v[i]-g[1])/m.s;if(Math.abs(k-l)<.25*Lc0){a+=k*l;b+=l*l}}}if(b)Lc=cl(Lc*cl(a/b,.9,1.1),Lc0*.85,Lc0*1.25)}
    for(const key in pair){const l=[];for(const k of pair[key]){const[a,b]=BONES[k];for(let i=0;i<n;i++){let ok=0;for(const v of views)ok+=Math.min(W(v,a,i),W(v,b,i));if(ok>(two?.9:.5))l.push(Math.hypot(...[0,1,2].map(c=>X[a][i][c]-X[b][i][c])))}}
      const u=BONES[pair[key][0]][2],x=l.length>12?med(l):u,g=l.length/(l.length+25);for(const k of pair[key])L[k]=cl(u+(x-u)*g*(two?.9:.4),u*.82,u*1.18)}}
  /* a point that disagrees with the body by a lot is a misread, not a movement */
  function doubt(px){for(const v of views)for(const j of J){const q=O[v][j],m=cams[v];if(j==='club')continue;for(let i=0;i<n;i++){const p=project(m,i,X[j][i]),e=Math.hypot(p[0]-q.u[i],p[1]-q.v[i])/m.s/(px*(track.views[v].club?.length&&/^(el|ha)/.test(j)?3:1));/* arms marked by eye are trusted */rob[v][j][i]=1/(1+e*e)**2}}}
  for(const v of views)cams[v].R=rows(cams[v]);grip();
  /* the club's first guess points where it was seen to point, or the solve can settle on its mirror image */
  if(clubSeen){const K=[];for(let i=0;i<n;i++){const s={};for(const v of views){const q=O[v].club,m=cams[v];if(!q.w[i])continue;const u=v=>(O[v].haL.u[i]+O[v].haT.u[i])/2,h=[u(v),(O[v].haL.v[i]+O[v].haT.v[i])/2];s[v]=[(q.u[i]-h[0])/m.s,-(q.v[i]-h[1])/m.s,q.end[i]]}
      const f=s.fo,d=s.dtl;if(!f&&!d)continue;let g;if(f&&d){/* a point part way down the shaft has the right direction but not the right length: match the heights */const a=f[2]||Math.abs(f[1])<.04?1:Math.max(1,Math.abs(d[1]/f[1])),b=d[2]||Math.abs(d[1])<.04?1:Math.max(1,Math.abs(f[1]/d[1]));g=[f[0]*a,(f[1]*a+d[1]*b)/2,d[0]*b]}
      else{const o=f||d,l=Math.hypot(o[0],o[1]),k=o[2]?1:.95*Lc0/l,z=Math.sqrt(Math.max(0,Lc0*Lc0-(l*k)**2));g=f?[o[0]*k,o[1]*k,null,z]:[null,o[1]*k,o[0]*k,z]}K.push([i,g])}
    K.forEach(([,g],k)=>{for(const c of[0,2])if(g[c]===null){const near=[...K.slice(0,k).reverse(),...K.slice(k+1)].find(x=>x[1][c]!=null&&x[1].length<4);g[c]=(near&&near[1][c]<0?-1:1)*g[3]}});
    const U=K.map(([i,g])=>{const l=Math.hypot(g[0],g[1],g[2])||1;return[i,[g[0]/l,g[1]/l,g[2]/l]]});
    for(let i=0;i<n;i++){let b=U.findIndex(x=>x[0]>=i);if(b<0)b=U.length-1;const a=Math.max(0,b-1),k=cl((i-U[a][0])/((U[b][0]-U[a][0])||1),0,1),g=[0,1,2].map(c=>U[a][1][c]*(1-k)+U[b][1][c]*k),l=Math.hypot(...g)||1;X.club[i]=g.map((v,c)=>X.grip[i][c]+v/l*Lc)}}
  aim(true);for(let k=0;k<14;k++){for(let s=0;s<6;s++)sweep(.05+k*.02,1);if(k>1)measure();aim(k<3);doubt(k<6?.12:.07)}
  for(let k=0;k<4;k++){for(let s=0;s<14;s++)sweep(1.2,1);doubt(.06)}
  for(const v of views){cams[v].R=rows(cams[v])}
  /* how far off the drawn joints are, in pixels and in inches, over the swing */
  const err={},score=()=>{for(const v of views){const E=[];for(const j in NAME)for(let i=iA;i<=iF;i++)if(O[v][j].w[i]>.5){const p=project(cams[v],i,X[j][i]);E.push(Math.hypot(p[0]-O[v][j].u[i],p[1]-O[v][j].v[i]))}const m=med(E);err[v]={px:m,inch:m/cams[v].s*39.37,p90:[...E].sort((a,b)=>a-b)[Math.floor(E.length*.9)]||0}}};score();
  const res={t:T,J:X,cams,two,club:Lc,bones:Object.fromEntries(BONES.map((b,k)=>[b[0]+b[1],L[k]])),clubSeen,err};
  /* more passes with the golfer's outline: rows[i][joint] = [[{n, d, w, on:[[joint, share]], at}, share], ...] */
  res.look=o=>{out=o;aim(false);measure();return res};
  res.more=(o,passes=10)=>{out=o;for(const j of INNER)X[j]=X[j]||o.rest[j].map(p=>[...p]);for(let s=0;s<passes;s++)sweep(1.2,4);for(const v of views)cams[v].R=rows(cams[v]);heads(track,res,o.putt);score();return res};
  return heads(track,res,o.putt)}
const api={fit,heads,steady,line,project,rows,NAME,MORE,MP,INNER,BONES:BONES0};
(typeof window!=='undefined'?window:globalThis).__cc3Fit=api;
})();
