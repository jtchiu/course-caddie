/* 3D swing, the picture: a person in clothes, moved by the joints js/swing3d-core.js works out, a see-through "after" figure, the
   club and the guide lines. window.__cc3Body = {make(THREE, look) -> {group, set(pose), show(on), dispose()}, stage(host) -> Promise<stage>}. */
(()=>{
/* a limb: a round tube from a to b, thicker at one end (the club, the guide lines) */
function limb(T,r0,r1,mat){const g=new T.CylinderGeometry(r1,r0,1,18,1,true);g.translate(0,.5,0);const m=new T.Mesh(g,mat);m.castShadow=true;return m}
function aim(T,m,a,b){const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=d.length()||1e-4;m.position.set(a[0],a[1],a[2]);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.multiplyScalar(1/l));m.scale.set(1,l,1)}

/* ---------- the golfer: one skin of 15,000 points on 34 bones (lib/body/golfer.json, see lib/README.md) ---------- */
let man=null;
async function load(){if(man)return man;const r=await fetch('lib/body/golfer.json');if(!r.ok)throw Error('golfer '+r.status);const d=await r.json(),raw=k=>{const b=atob(d[k]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer};
  const q=new Int16Array(raw('pos')),pos=new Float32Array(q.length);for(let i=0;i<q.length;i++)pos[i]=q[i]*d.unit;return man={bones:d.bones,parts:d.parts,joints:d.joints,pos,idx:new Uint16Array(raw('idx')),si:new Uint8Array(raw('si')),sw:new Uint8Array(raw('sw'))}}
const COL={skin:0xc68e6c,glove:0xeceae4,eye:0x1d1a18,hair:0x17130f,shirt:0xbfb8a6,slack:0x2c4a80,shoes:0xf1f0ea};
/* small vector help, plain arrays */
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(a[0],a[1],a[2]),unit=(a,d=[0,1,0])=>{const l=len(a);return l>1e-6?[a[0]/l,a[1]/l,a[2]/l]:d},mix=(a,b,k)=>add(a,sub(b,a),k),cl=(v,a,b)=>Math.min(b,Math.max(a,v)),mid=(a,b)=>mix(a,b,.5);
/* three directions [x, y, z] with y along the bone and x as near to the hint as it can be */
const base=(y,x)=>{const Y=unit(y);let X=add(x,Y,-dot(x,Y));X=unit(X,[1,0,0]);return[X,Y,cross(X,Y)]};
/* a direction carried along by the smallest turn that takes a to b */
const carry=(v,a,b)=>{const c=cross(a,b),d=dot(a,b);if(d<-.9999)return v;const k=1/(1+d),x=cross(c,v),y=cross(c,x);return[v[0]+x[0]+y[0]*k,v[1]+x[1]+y[1]*k,v[2]+x[2]+y[2]*k]};
/* where a point of the resting body goes */
const seg=(ro,rb,po,pb,sx,sy,sz)=>{const s=[sx,sy,sz??sx],m=[[0,0,0],[0,0,0],[0,0,0]];for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)m[i][j]+=pb[k][i]*s[k]*rb[k][j];return{m,ro,rb,pb,t:[0,1,2].map(i=>po[i]-m[i][0]*ro[0]-m[i][1]*ro[1]-m[i][2]*ro[2])}};
const put=(q,p)=>[0,1,2].map(i=>q.m[i][0]*p[0]+q.m[i][1]*p[1]+q.m[i][2]*p[2]+q.t[i]);
const SHO=[1.74,5.5,.15],HIP=[1.06,.2,.12],AX=[[1,0,0],[0,1,0],[0,0,1]],U=.1;
/* pose (joints, metres) -> one transform per bone */
function rig(p,J,rec){const say=(n,v,w,ax)=>{if(rec)rec[n]={v,w,ax};return p.hint&&p.hint[n]||v},o={},gi=p.girth||{},g=(n,k=0)=>gi[n]?gi[n][k]:1,c0=[0,HIP[1],HIP[2]],c1=[0,SHO[1],SHO[2]],rl=len(sub(c1,c0)),ry=unit(sub(c1,c0)),RB=base(ry,AX[0]);
  /* the trunk: a gentle curve from the hips to the shoulders, turned bit by bit from the hip line to the shoulder line */
  const P0=mid(p.hipL,p.hipT),P1=mid(p.shL,p.shT),d=sub(P1,P0),L=len(d)||.5,y=unit(d),hx=unit(sub(p.hipL,p.hipT),[1,0,0]),sx=unit(sub(p.shL,p.shT),[1,0,0]);
  const fromHead=!(p.eaL&&p.eaT&&p.nose),f=unit(p.face,[0,-.5,.8]),ex=fromHead?unit(cross(Math.abs(f[1])>.9?[0,0,1]:[0,1,0],f),[1,0,0]):unit(p.eyL?add(add(sub(p.eaL,p.eaT),sub(p.eyL,p.eyT)),sub(p.moL,p.moT)):sub(p.eaL,p.eaT),[1,0,0]),ear=fromHead?add(p.head,[0,-.035,0]):mid(p.eaL,p.eaT),nose=fromHead?f:unit(p.eyL?sub(add(add(add(p.nose,mid(p.eyL,p.eyT)),mid(p.moL,p.moT)),ear,-3),[0,0,0]):sub(p.nose,ear),f);
  const back=unit(cross(y,sx)),t0=unit(add(y,back,.16)),t1=unit(add(y,back,-.2));/* hollow low, rounded high */
  const H0=k=>{const a=k*k,b=a*k;return[0,1,2].map(i=>(2*b-3*a+1)*P0[i]+(b-2*a+k)*t0[i]*L+(3*a-2*b)*P1[i]+(b-a)*t1[i]*L)};
  /* the spine passes through the hips, two places on the back and the shoulders */
  const Q1=p.sp1||H0(1/3),Q2=p.sp2||H0(2/3),H=k=>{const a=k-1/3,b=k-2/3,c=k-1;return[0,1,2].map(i=>-4.5*a*b*c*P0[i]+13.5*k*b*c*Q1[i]-13.5*k*a*c*Q2[i]+4.5*k*a*b*P1[i])},HT=k=>unit(sub(H(k+.02),H(k-.02)));
  const ls=L/rl,wd=U*.97,bone=(n,k)=>{const w=cl(k/.8,0,1),e=w*w*(3-2*w),q=k<.18?'hip':k<.45?'waist':'rib';o[n]=seg(mix(c0,c1,k),RB,H(k),base(HT(k),mix(hx,sx,e)),wd*g(q),ls,wd*g(q,1))};
  bone('pelvis',0);for(const n of['sp5','sp4','sp3','sp2'])bone(n,(J[n][1]-c0[1])/(c1[1]-c0[1]));
  o.chest=seg(c1,RB,P1,base(HT(.9),sx),gi.rib?wd*g('rib'):cl(len(sub(p.shL,p.shT))/(SHO[0]*2),.09,.106),ls,wd*g('rib',1));
  /* head and neck */
  const rn=sub(J.nose,J.ear),HB=(x,n)=>{const X=unit(x),Z=unit(add(n,X,-dot(n,X)));return[X,cross(Z,X),Z]},hb=HB(ex,nose);o.head=seg(J.ear,HB(AX[0],rn),ear,hb,U*g('head'),U*g('head'),U*g('head',1));
  const n0=p.nk||put(o.chest,J.nk1),n1=put(o.head,J.head),cb=base(HT(.95),sx),rh=HB(AX[0],rn),hy=[0,1,2].map(i=>hb[0][i]*rh[0][1]+hb[1][i]*rh[1][1]+hb[2][i]*rh[2][1]),nl=cl(len(sub(n1,n0))/len(sub(J.head,J.nk1)),.06,.16);
  [['nk1',.12],['nk2',.45],['nk3',.8]].forEach(([n,k])=>{const at=(J[n][1]-J.nk1[1])/(J.head[1]-J.nk1[1]);o[n]=seg(J[n],AX,mix(n0,n1,at),base(mix(mix(cb[1],unit(sub(n1,n0)),.6),hy,k*k),mix(cb[0],ex,k)),U*g('neck'),nl,U*g('neck',1))});
  const cd=p.dir||unit(sub(p.clubhead,p.grip));
  for(const[s,q,sg]of[['L','L',1],['R','T',-1]]){const m=v=>[v[0]*sg,v[1],v[2]];
    /* the arm: the elbow bends about one line; the upper arm and the forearm twist bit by bit between the chest, that line and the hand */
    /* the shoulder moves on its own: the collarbone swings to where it was seen */
    const sh=p['sh'+q],c0=put(o.chest,J['cl'+s]),cr=sub(J['sh'+s],J['cl'+s]),cp=sub(sh,c0);o['cl'+s]=seg(J['cl'+s],base(cr,AX[1]),c0,base(cp,HT(.95)),wd*g('rib'),len(cp)/len(cr),wd*g('rib',1));const el=p['el'+q],G=J['gr'+s],GB=base(J['gy'+s],J['gx'+s]),fd=sub(add(p.grip,cd,sg*-.043),el);
    let hy2=add(fd,cd,-dot(fd,cd));/* the knuckles say how the wrist is set */if(p['pi'+q]){const kd=sub(mid(p['ha'+q],p['pi'+q]),p['wr'+q]),kp=add(kd,cd,-dot(kd,cd));if(len(kp)>.02)hy2=add(unit(hy2,[0,0,0]),unit(kp),.35)}const w0=sub(p.grip,P1);hy2=add(unit(hy2,[0,0,0]),unit(add(w0,cd,-dot(w0,cd)),[0,0,0]),.25*(1-cl(len(hy2)/.12,0,1)));{const w=len(add(fd,cd,-dot(fd,cd)))/.2;hy2=say('ha'+s,unit(hy2,back.map(v=>-v)),w*w+.01,cd);hy2=add(hy2,cd,-dot(hy2,cd))}const PB=(()=>{const Y=unit(hy2,back.map(v=>-v)),X=cd;return[X,Y,cross(X,Y)]})(),RG=(()=>{const X=J['gx'+s],Y=J['gy'+s];return[X,Y,cross(X,Y)]})();
    o['ha'+s]=seg(G,RG,add(p.grip,cd,sg*-.043),PB,U*g('ha'),U*g('ha'));const wr=put(o['ha'+s],J['wr'+s]);
    const ru=sub(J['el'+s],J['sh'+s]),rf=sub(J['wr'+s],J['el'+s]),rh2=unit(cross(ru,rf)),pu=sub(el,sh),pf=sub(wr,el),uu=unit(pu),uf=unit(pf),CB=base(HT(.9),sx),inC=v=>[0,1,2].map(i=>CB[0][i]*v[0]+CB[1][i]*v[1]+CB[2][i]*v[2]);
    const ref=carry(inC(rh2),inC(unit(ru)),uu),raw=cross(uu,uf),hin=say('el'+s,unit(add(raw,ref,.18)),dot(raw,raw)*4+.02,uf),su=len(pu)/len(ru),sf=len(pf)/len(rf),hw=RG.map(b=>dot(b,rh2)),hh=[0,1,2].map(i=>PB[0][i]*hw[0]+PB[1][i]*hw[1]+PB[2][i]*hw[2]),hf=unit(add(hh,uf,-dot(hh,uf)),hin),hu=add(hin,uf,-dot(hin,uf));
    const rU=base(ru,rh2),rF=base(rf,rh2);o['ua1'+s]=seg(J['sh'+s],rU,sh,base(pu,mix(unit(ref),hin,.4)),U*g('ua'),su);o['ua2'+s]=seg(J['sh'+s],rU,sh,base(pu,hin),U*g('ua'),su);
    const c=cl(dot(unit(hu),hf),-1,1),a0=Math.acos(c)*Math.sign(dot(cross(unit(hu),hf),uf)||1),a=p.twist?p.twist[s==='L'?0:1]:a0,twr=rec&&(rec['tw'+s]=a0),tw=k=>{const x=unit(hu),z=cross(uf,x);return add([x[0]*Math.cos(a*k),x[1]*Math.cos(a*k),x[2]*Math.cos(a*k)],z,Math.sin(a*k))};
    o['fa1'+s]=seg(J['el'+s],rF,el,base(pf,tw(.2)),U*g('fa'),sf);o['fa2'+s]=seg(J['el'+s],rF,el,base(pf,tw(.7)),U*g('fa'),sf);
    /* the leg: the same about the knee, down to a foot that rolls onto its toes */
    const hj=p['hip'+q],kn=p['kn'+q],an=p['an'+q],he=p['he'+q]||add(an,unit([p['to'+q][0]-an[0],0,p['to'+q][2]-an[2]]),-.06),to=p['to'+q],td=unit(sub(to,he),[0,0,1]),rt=sub(J['kn'+s],J['hi'+s]),rs=sub(J['an'+s],J['kn'+s]),pt=sub(kn,hj),ps=sub(an,kn),k0=unit(cross([0,1,0],td),hx),k1=say('kn'+s,unit(add(cross(unit(pt),unit(ps)),mix(k0,hx,.4),.3),hx),.1+len(cross(unit(pt),unit(ps))),unit(ps)),fx=say('ft'+s,unit(add(k0,k1,.6*Math.abs(td[1]))),.05+1-td[1]*td[1],td);
    const st=len(pt)/len(rt),ss=len(ps)/len(rs),rT=base(rt,AX[0]),rS=base(rs,AX[0]),nT=v=>v.map(x=>-x);
    /* leg bones run downwards: turn their sideways hint with them */
    o['th1'+s]=seg(J['hi'+s],rT,hj,base(pt,mix(hx,k1,.45)),U*g('th1'),st,U*g('th1',1));o['th2'+s]=seg(J['hi'+s],rT,hj,base(pt,k1),U*g('th2'),st,U*g('th2',1));o['sh1'+s]=seg(J['kn'+s],rS,kn,base(ps,k1),U*g('sh1'),ss,U*g('sh1',1));o['sh2'+s]=seg(J['kn'+s],rS,kn,base(ps,mix(k1,fx,.6)),U*g('sh2'),ss,U*g('sh2',1));
    const FB=(X,Z)=>{const z=unit(Z),x=unit(add(X,z,-dot(X,z)));return[x,cross(z,x),z]},fb=FB(fx,td);o['ft'+s]=seg(J['an'+s],FB(AX[0],m([.03,0,1])),an,fb,U*g('ft'),U,U*g('ft',1));
    const up=cl(-Math.asin(cl(td[1],-1,1))*.8-.05,0,.75),tz=add(td.map(v=>v*Math.cos(up)),fb[1],Math.sin(up));o['toe'+s]=seg(J['to'+s],FB(AX[0],m([.03,0,1])),put(o['ft'+s],J['to'+s]),FB(fx,tz),U*g('ft'),U,U*g('ft',1))}
  /* the places the outline fit moves: where the spine and the neck run now, and the top of the head */
  o.at={sp1:H(1/3),sp2:H(2/3),nk:n0,cr:put(o.head,[0,8.6,.55])};return o}
/* Which way a forearm, a hand, a knee and a foot face cannot be told when the limb is in line with what tells it: arms and club at the
   strike, a straight leg, a foot on its toes. There it used to spin round in a single frame. So the facing is worked out for the whole
   swing at once: carried along with the limb, sure where the limb is bent, and smooth in between */
const FACE=['haL','haR','elL','elR','knL','knR','ftL','ftR'];
function limbs(S){if(!man||S.limbs)return S;S.limbs=true;const F=S.frames,n=F.length,P=S.times,line=globalThis.__cc3Fit.line,all=F.map(()=>({}));if(n<8||S.example)return S;
  /* no turn along the limb faster than `most` a frame, else the way round was a misread */
  const recs=F.map(f=>{const r={};f.hint=f.twist=null;rig(f,man.joints,r);return r}),d=P.impact-P.top,k=F.map(f=>{const u=Math.abs(f.t-P.impact)/d;return 2+38*cl((u-.8)/1.2,0,1)});
  for(const j of FACE){const A=recs.map(r=>unit(r[j].ax)),W=recs.map(r=>r[j].w),R=[];let e=recs[0][j].v;for(let i=0;i<n;i++){if(i)e=carry(e,A[i-1],A[i]);e=unit(add(e,A[i],-dot(e,A[i])),recs[i][j].v);R.push(e)}
    /* the angle from the carried direction, kept in step from the surest frame outwards */
    const g=recs.map((r,i)=>{const v=r[j].v,z=cross(A[i],R[i]);return Math.atan2(dot(v,z),dot(v,R[i]))}),near=(a,b)=>a-2*Math.PI*Math.round((a-b)/(2*Math.PI));let s=0;for(let i=1;i<n;i++)if(F[i].t<=P.top&&W[i]>W[s])s=i;let was=g[s];for(let i=s+1;i<n;i++){g[i]=near(g[i],was);const c=cl(W[i],0,1);was+=cl(g[i]-was,-1.2,1.2)*c}was=g[s];for(let i=s-1;i>=0;i--){g[i]=near(g[i],was);const c=cl(W[i],0,1);was+=cl(g[i]-was,-1.2,1.2)*c}
    let x=line(g,k,W);for(let r=0;r<3;r++)x=line(g,k,W.map((w,i)=>w/(1+((g[i]-x[i])/.6)**2)));for(let i=0;i<n;i++)all[i][j]=add([0,0,0].map((_,c)=>R[i][c]*Math.cos(x[i])),cross(A[i],R[i]),Math.sin(x[i]))}
  /* a foot up on its toes gives its own sideways away: it stays within about 40 degrees of where the knee faces */
  for(const q of['L','R']){const D=recs.map(r=>unit(r['ft'+q].ax)),K=all.map((h,i)=>unit(add(h['kn'+q],D[i],-dot(h['kn'+q],D[i])),h['ft'+q])),Z=K.map((x,i)=>cross(D[i],x)),x=line(all.map((h,i)=>.7*Math.tanh(Math.atan2(dot(h['ft'+q],Z[i]),dot(h['ft'+q],K[i]))/.7)),k);all.forEach((h,i)=>{h['ft'+q]=add([0,0,0].map((_,c)=>K[i][c]*Math.cos(x[i])),Z[i],Math.sin(x[i]))})}
  F.forEach((f,i)=>{f.hint=all[i]});
  /* and how far each forearm is wrung between the elbow and the hand: it never jumps a whole turn */
  const T=['L','R'].map(s=>{const a=F.map(f=>{const r={};rig(f,man.joints,r);return r['tw'+s]});for(let i=1;i<n;i++)a[i]-=2*Math.PI*Math.round((a[i]-a[i-1])/(2*Math.PI));return line(a,k)});F.forEach((f,i)=>{f.twist=[T[0][i],T[1][i]]});return S}
/* ---------- points on the body's surface ----------
   DOTS places spread evenly over the clothes, head and arms. Each one can push the skin around it in or out (metres), frame by frame, so
   the figure takes the golfer's own outline: a sleeve that hangs, a loose shirt, a bent knee in wide trousers. near/share say which four
   of them move a point of the skin; nor is the way out. */
const DOTS=240;
function surface(){if(man.surf)return man.surf;const P=man.pos,n=P.length/3,I=man.idx,key=new Map(),id=new Int32Array(n),N=[];
  for(let i=0;i<n;i++){const k=P[i*3].toFixed(3)+','+P[i*3+1].toFixed(3)+','+P[i*3+2].toFixed(3);if(!key.has(k)){key.set(k,N.length);N.push([0,0,0])}id[i]=key.get(k)}
  for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,x=cross([P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]],[P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]]);for(const q of[a,b,c]){const m=N[id[q/3]];m[0]+=x[0];m[1]+=x[1];m[2]+=x[2]}}
  const nor=new Float32Array(n*3);for(let i=0;i<n;i++)nor.set(unit(N[id[i]]),i*3);
  /* fingers and eyes stay as they are */
  const free=new Float32Array(n);for(let i=0;i<n;i++){let w=0;for(let k=0;k<4;k++)if(/^ha/.test(man.bones[man.si[i*4+k]]))w+=man.sw[i*4+k]/255;free[i]=1-w}for(const[name,a,m]of man.parts)if(name==='eye')free.fill(0,a,a+m);
  const can=[];for(let i=0;i<n;i++)if(free[i]>.9)can.push(i);const far=new Float32Array(n).fill(1e9),at=[];let q=can.reduce((b,i)=>P[i*3+1]>P[b*3+1]?i:b,can[0]),gap=0;
  while(at.length<DOTS){at.push(q);let m=-1,w=q;for(const i of can){const d=(P[i*3]-P[q*3])**2+(P[i*3+1]-P[q*3+1])**2+(P[i*3+2]-P[q*3+2])**2;if(d<far[i])far[i]=d;if(far[i]>m){m=far[i];w=i}}q=w;gap=Math.sqrt(m)}
  /* a leg is not moved by the other leg, nor the front of a limb by its back */
  const near=new Uint8Array(n*4),share=new Float32Array(n*4),r=gap*.75,side=i=>/^(th|sh|ft|toe|ua|fa)/.test(man.bones[man.si[i*4]])?Math.sign(P[i*3]):0;
  for(let i=0;i<n;i++){const L=[];for(let k=0;k<DOTS;k++){const a=at[k],d=Math.hypot(P[i*3]-P[a*3],P[i*3+1]-P[a*3+1],P[i*3+2]-P[a*3+2]);if(d>gap*2.2||side(i)*side(a)<0)continue;const f=nor[i*3]*nor[a*3]+nor[i*3+1]*nor[a*3+1]+nor[i*3+2]*nor[a*3+2],w=Math.exp(-d*d/(2*r*r))*cl(.15+f,0,1);if(w>1e-4)L.push([w,k])}L.sort((a,b)=>b[0]-a[0]);let s=0;const M=L.slice(0,4);for(const x of M)s+=x[0];M.forEach((x,k)=>{near[i*4+k]=x[1];share[i*4+k]=x[0]/s*free[i]})}
  return man.surf={n:DOTS,at,nor,near,share,gap}}
/* the resting body with its surface pushed in and out by puff (metres a dot) */
function swell(puff,out){const s=surface(),P=man.pos,n=P.length/3;for(let i=0;i<n;i++){let d=0;for(let k=i*4;k<i*4+4;k++)if(s.share[k])d+=s.share[k]*puff[s.near[k]];d/=U;out[i*3]=P[i*3]+s.nor[i*3]*d;out[i*3+1]=P[i*3+1]+s.nor[i*3+1]*d;out[i*3+2]=P[i*3+2]+s.nor[i*3+2]*d}return out}
/* look: 'you' (dressed) or 'goal' (one see-through colour) */
function make(T,look,o={}){if(!man)throw Error('golfer not loaded');const goal=look==='goal',G=new T.Group(),bin=[],M=(c,r=.8,m=0)=>{const x=goal?new T.MeshStandardMaterial({color:o.color||0x35d07f,roughness:.55,transparent:true,opacity:o.opacity||.42,emissive:o.color||0x35d07f,emissiveIntensity:.28,depthWrite:false,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:60}):new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});bin.push(x);return x};
  const steel=M(0xc7ccd1,.3,.85),grip=goal?steel:M(0x1c1f22,.9),head=goal?steel:M(0x3a3f45,.35,.7),body=goal?steel:M(0xffffff,.82);
  /* the see-through figure first fills the depth buffer, so its own far side never shines through */
  let pre=null;if(goal){pre=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:60});bin.push(pre)}
  const g=new T.BufferGeometry(),n=man.pos.length/3,own=man.pos.slice(),PA=new T.BufferAttribute(own,3);let was=null;g.setAttribute('position',PA);g.setIndex(new T.BufferAttribute(man.idx,1));g.setAttribute('skinIndex',new T.BufferAttribute(man.si,4));g.setAttribute('skinWeight',new T.BufferAttribute(man.sw,4,true));
  if(man.nor)g.setAttribute('normal',new T.BufferAttribute(man.nor,3));else{g.computeVertexNormals();man.nor=g.attributes.normal.array}
  if(!goal){const c=new Float32Array(n*3),k=new T.Color();for(const[name,a,m]of man.parts){k.set(COL[name]);for(let i=a;i<a+m;i++){c[i*3]=k.r;c[i*3+1]=k.g;c[i*3+2]=k.b}}g.setAttribute('color',new T.BufferAttribute(c,3));body.vertexColors=true}body.side=T.DoubleSide;
  const bones=man.bones.map(()=>{const b=new T.Bone();b.matrixAutoUpdate=b.matrixWorldAutoUpdate=false;return b}),sk=new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),skin=mat=>{const m=new T.SkinnedMesh(g,mat);m.frustumCulled=false;m.bind(sk,new T.Matrix4());G.add(m);return m};
  if(pre)skin(pre).renderOrder=2;const me=skin(body);me.castShadow=!goal;me.receiveShadow=!goal;if(goal)me.renderOrder=3;
  const all=[],place=m=>{G.add(m);all.push(m);if(pre){m.castShadow=false;m.renderOrder=3;const d=new T.Mesh(m.geometry,pre);d.renderOrder=2;d.matrixAutoUpdate=false;d.frustumCulled=false;m.userData.pre=d;G.add(d)}return m};
  const shaft=place(limb(T,.0045,.006,steel)),gp=place(limb(T,.0115,.0135,grip)),kind=/driver|wood/i.test(o.club||'')?'wood':/putter/i.test(o.club||'')?'putter':'iron';
  const chg=kind==='wood'?new T.SphereGeometry(.058,20,14):new T.BoxGeometry(.085,.045,kind==='putter'?.03:.014);if(kind==='wood')chg.scale(1,.58,.9);const ch=place(new T.Mesh(chg,head));ch.castShadow=!goal;
  const mt=new T.Matrix4(),X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3();
  function set(p){const r=rig(p,man.joints);p.at=r.at;if(p.puff!==was){was=p.puff;if(was)swell(was,own);else own.set(man.pos);PA.needsUpdate=true}
    if(was&&!goal){/* where the dots are now, and which way they face */const s=surface();p.dots=s.at.map(i=>{const m=r[man.bones[man.si[i*4]]],v=[0,0,0],d=[0,0,0];for(let k=0;k<4;k++){const w=man.sw[i*4+k]/255;if(!w)continue;const q=put(r[man.bones[man.si[i*4+k]]],[own[i*3],own[i*3+1],own[i*3+2]]);for(let c=0;c<3;c++)v[c]+=q[c]*w}for(let a=0;a<3;a++)for(let b=0;b<3;b++)d[a]+=m.m[a][b]*s.nor[i*3+b];return[v,unit(d)]})}
    man.bones.forEach((k,i)=>{const{m,t}=r[k];bones[i].matrixWorld.set(m[0][0],m[0][1],m[0][2],t[0],m[1][0],m[1][1],m[1][2],t[1],m[2][0],m[2][1],m[2][2],t[2],0,0,0,1)});
    const d=unit(sub(p.clubhead,p.butt)),e=add(p.butt,d,Math.min(.27,len(sub(p.clubhead,p.butt))*.6));aim(T,gp,e,p.butt);aim(T,shaft,p.clubhead,e);
    /* the clubhead points away from the golfer's hands' far side: at address, towards the ball */
    Y.set(-d[0],-d[1],-d[2]);const s=unit(sub(p.shL,p.shT)),fw=cross(s,unit(sub(mid(p.shL,p.shT),mid(p.hipL,p.hipT))));X.set(...fw);X.addScaledVector(Y,-X.dot(Y));if(X.lengthSq()<1e-4)X.set(0,0,1);X.normalize();Z.crossVectors(X,Y);mt.makeBasis(X,Y,Z);ch.quaternion.setFromRotationMatrix(mt);ch.position.set(...p.clubhead).addScaledVector(X,.03);
    if(pre)for(const m of all){m.updateMatrix();m.userData.pre.matrix.copy(m.matrix)}}
  return{group:G,set,dispose(){G.traverse(x=>{x.geometry?.dispose();x.skeleton?.dispose()});bin.forEach(m=>m.dispose());G.removeFromParent()}}}

/* the room: ground, light, camera and a canvas that fills host. Draws only when something changed (stage.need()). */
async function stage(host,{bg=true}={}){const[T]=await Promise.all([window.__cc3.load(),load()]);
  const r=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});r.setPixelRatio(Math.min(window.devicePixelRatio||1,2));r.shadowMap.enabled=bg;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.12;
  const c=r.domElement;c.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';host.append(c);
  const sc=new T.Scene();sc.add(new T.HemisphereLight(0xf2f7ff,0x54705a,1.9));const sun=new T.DirectionalLight(0xfff1dc,2.6);sun.position.set(2.2,4.2,3);sun.castShadow=bg;sun.shadow.mapSize.set(1024,1024);sun.shadow.radius=5;Object.assign(sun.shadow.camera,{left:-2,right:2,top:2.6,bottom:-1.6,near:.5,far:9});sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;sc.add(sun);const rim=new T.DirectionalLight(0xcfe4ff,1.1);rim.position.set(-3,2.5,-3);sc.add(rim);
  const s={T,scene:sc,renderer:r,canvas:c,sun,cam:null,dead:false,onFrame:null};let want=true,raf=0,W=0,H=0;
  s.need=()=>{want=true};const size=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h||(w===W&&h===H))return;W=w;H=h;r.setSize(w,h,false);s.onSize?.(w,h);want=true};const ro=new ResizeObserver(size);ro.observe(host);
  let was=performance.now();const loop=now=>{if(s.dead)return;raf=requestAnimationFrame(loop);const dt=Math.min(.1,Math.max(0,(now-was)/1000));was=now;if(s.onFrame?.(dt))want=true;if(want&&s.cam&&W){want=false;r.render(sc,s.cam);s.onDraw?.()}};
  s.start=()=>{size();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)};
  s.draw=()=>{size();if(s.cam){r.render(sc,s.cam);s.onDraw?.()}};
  c.addEventListener('webglcontextrestored',()=>{want=true});
  s.dispose=()=>{s.dead=true;cancelAnimationFrame(raf);ro.disconnect();sc.traverse(x=>{x.geometry?.dispose();if(x.material)[].concat(x.material).forEach(m=>{m.map?.dispose();m.dispose()})});r.dispose();r.forceContextLoss?.();c.remove()};
  return s}
window.__cc3Body={make,stage,limb,aim,load,rig,limbs,put,surface,swell,axes:{SHO,HIP}};
})();
