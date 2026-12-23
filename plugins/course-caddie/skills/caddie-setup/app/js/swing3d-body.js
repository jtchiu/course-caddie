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
const seg=(ro,rb,po,pb,sx,sy,sz)=>{const s=[sx,sy,sz??sx],m=[[0,0,0],[0,0,0],[0,0,0]];for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)m[i][j]+=pb[k][i]*s[k]*rb[k][j];return{m,t:[0,1,2].map(i=>po[i]-m[i][0]*ro[0]-m[i][1]*ro[1]-m[i][2]*ro[2])}};
const put=(q,p)=>[0,1,2].map(i=>q.m[i][0]*p[0]+q.m[i][1]*p[1]+q.m[i][2]*p[2]+q.t[i]);
const SHO=[1.74,5.5,.15],HIP=[1.06,.2,.12],AX=[[1,0,0],[0,1,0],[0,0,1]],U=.1;
/* pose (joints, metres) -> one transform per bone */
function rig(p,J){const o={},c0=[0,HIP[1],HIP[2]],c1=[0,SHO[1],SHO[2]],rl=len(sub(c1,c0)),ry=unit(sub(c1,c0)),RB=base(ry,AX[0]);
  /* the trunk: a gentle curve from the hips to the shoulders, turned bit by bit from the hip line to the shoulder line */
  const P0=mid(p.hipL,p.hipT),P1=mid(p.shL,p.shT),d=sub(P1,P0),L=len(d)||.5,y=unit(d),hx=unit(sub(p.hipL,p.hipT),[1,0,0]),sx=unit(sub(p.shL,p.shT),[1,0,0]);
  const fromHead=!(p.eaL&&p.eaT&&p.nose),f=unit(p.face,[0,-.5,.8]),ex=fromHead?unit(cross(Math.abs(f[1])>.9?[0,0,1]:[0,1,0],f),[1,0,0]):unit(sub(p.eaL,p.eaT),[1,0,0]),ear=fromHead?add(p.head,[0,-.035,0]):mid(p.eaL,p.eaT),nose=fromHead?f:unit(sub(p.nose,ear),f);
  const back=unit(cross(y,sx)),t0=unit(add(y,back,.16)),t1=unit(add(y,back,-.2));/* hollow low, rounded high */
  const H=k=>{const a=k*k,b=a*k;return[0,1,2].map(i=>(2*b-3*a+1)*P0[i]+(b-2*a+k)*t0[i]*L+(3*a-2*b)*P1[i]+(b-a)*t1[i]*L)},HT=k=>unit([0,1,2].map(i=>(6*k*k-6*k)*(P0[i]-P1[i])+(3*k*k-4*k+1)*t0[i]*L+(3*k*k-2*k)*t1[i]*L));
  const ls=L/rl,wd=U*.97,bone=(n,k)=>{const w=cl(k/.8,0,1),e=w*w*(3-2*w);o[n]=seg(mix(c0,c1,k),RB,H(k),base(HT(k),mix(hx,sx,e)),wd,ls,wd)};
  bone('pelvis',0);for(const n of['sp5','sp4','sp3','sp2'])bone(n,(J[n][1]-c0[1])/(c1[1]-c0[1]));
  o.chest=seg(c1,RB,P1,base(HT(.9),sx),cl(len(sub(p.shL,p.shT))/(SHO[0]*2),.09,.106),ls,wd);
  /* head and neck */
  const rn=sub(J.nose,J.ear),HB=(x,n)=>{const X=unit(x),Z=unit(add(n,X,-dot(n,X)));return[X,cross(Z,X),Z]},hb=HB(ex,nose);o.head=seg(J.ear,HB(AX[0],rn),ear,hb,U,U);
  const n0=put(o.chest,J.nk1),n1=put(o.head,J.head),cb=base(HT(.95),sx),rh=HB(AX[0],rn),hy=[0,1,2].map(i=>hb[0][i]*rh[0][1]+hb[1][i]*rh[1][1]+hb[2][i]*rh[2][1]),nl=cl(len(sub(n1,n0))/len(sub(J.head,J.nk1)),.06,.16);
  [['nk1',.12],['nk2',.45],['nk3',.8]].forEach(([n,k])=>{const g=(J[n][1]-J.nk1[1])/(J.head[1]-J.nk1[1]);o[n]=seg(J[n],AX,mix(n0,n1,g),base(mix(mix(cb[1],unit(sub(n1,n0)),.6),hy,k*k),mix(cb[0],ex,k)),U,nl)});
  const cd=p.dir||unit(sub(p.clubhead,p.grip));
  for(const[s,q,sg]of[['L','L',1],['R','T',-1]]){const m=v=>[v[0]*sg,v[1],v[2]];
    /* the arm: the elbow bends about one line; the upper arm and the forearm twist bit by bit between the chest, that line and the hand */
    o['cl'+s]=o.chest;const sh=put(o.chest,J['sh'+s]),el=p['el'+q],G=J['gr'+s],GB=base(J['gy'+s],J['gx'+s]),fd=sub(add(p.grip,cd,sg*-.043),el);
    let hy2=add(fd,cd,-dot(fd,cd));const w0=sub(p.grip,P1);hy2=add(unit(hy2,[0,0,0]),unit(add(w0,cd,-dot(w0,cd)),[0,0,0]),.25*(1-cl(len(hy2)/.12,0,1)));const PB=(()=>{const Y=unit(hy2,back.map(v=>-v)),X=cd;return[X,Y,cross(X,Y)]})(),RG=(()=>{const X=J['gx'+s],Y=J['gy'+s];return[X,Y,cross(X,Y)]})();
    o['ha'+s]=seg(G,RG,add(p.grip,cd,sg*-.043),PB,U,U);const wr=put(o['ha'+s],J['wr'+s]);
    const ru=sub(J['el'+s],J['sh'+s]),rf=sub(J['wr'+s],J['el'+s]),rh2=unit(cross(ru,rf)),pu=sub(el,sh),pf=sub(wr,el),uu=unit(pu),uf=unit(pf),CB=base(HT(.9),sx),inC=v=>[0,1,2].map(i=>CB[0][i]*v[0]+CB[1][i]*v[1]+CB[2][i]*v[2]);
    const ref=carry(inC(rh2),inC(unit(ru)),uu),raw=cross(uu,uf),hin=unit(add(raw,ref,.18)),su=len(pu)/len(ru),sf=len(pf)/len(rf),hw=RG.map(b=>dot(b,rh2)),hh=[0,1,2].map(i=>PB[0][i]*hw[0]+PB[1][i]*hw[1]+PB[2][i]*hw[2]),hf=unit(add(hh,uf,-dot(hh,uf)),hin),hu=add(hin,uf,-dot(hin,uf));
    const rU=base(ru,rh2),rF=base(rf,rh2);o['ua1'+s]=seg(J['sh'+s],rU,sh,base(pu,mix(unit(ref),hin,.4)),U,su);o['ua2'+s]=seg(J['sh'+s],rU,sh,base(pu,hin),U,su);
    const c=cl(dot(unit(hu),hf),-1,1),a=Math.acos(c)*Math.sign(dot(cross(unit(hu),hf),uf)||1),tw=k=>{const x=unit(hu),z=cross(uf,x);return add([x[0]*Math.cos(a*k),x[1]*Math.cos(a*k),x[2]*Math.cos(a*k)],z,Math.sin(a*k))};
    o['fa1'+s]=seg(J['el'+s],rF,el,base(pf,tw(.2)),U,sf);o['fa2'+s]=seg(J['el'+s],rF,el,base(pf,tw(.7)),U,sf);
    /* the leg: the same about the knee, down to a foot that rolls onto its toes */
    const hj=put(o.pelvis,J['hi'+s]),kn=p['kn'+q],an=p['an'+q],he=p['he'+q]||add(an,unit([p['to'+q][0]-an[0],0,p['to'+q][2]-an[2]]),-.06),to=p['to'+q],td=unit(sub(to,he),[0,0,1]),rt=sub(J['kn'+s],J['hi'+s]),rs=sub(J['an'+s],J['kn'+s]),pt=sub(kn,hj),ps=sub(an,kn),k0=unit(cross([0,1,0],td),hx),k1=unit(add(cross(unit(pt),unit(ps)),mix(k0,hx,.4),.3),hx),fx=unit(add(k0,k1,.6*Math.abs(td[1])));
    const st=len(pt)/len(rt),ss=len(ps)/len(rs),rT=base(rt,AX[0]),rS=base(rs,AX[0]),nT=v=>v.map(x=>-x);
    /* leg bones run downwards: turn their sideways hint with them */
    o['th1'+s]=seg(J['hi'+s],rT,hj,base(pt,mix(hx,k1,.45)),U,st);o['th2'+s]=seg(J['hi'+s],rT,hj,base(pt,k1),U,st);o['sh1'+s]=seg(J['kn'+s],rS,kn,base(ps,k1),U,ss);o['sh2'+s]=seg(J['kn'+s],rS,kn,base(ps,mix(k1,fx,.6)),U,ss);
    const FB=(X,Z)=>{const z=unit(Z),x=unit(add(X,z,-dot(X,z)));return[x,cross(z,x),z]},fb=FB(fx,td);o['ft'+s]=seg(J['an'+s],FB(AX[0],m([.03,0,1])),an,fb,U,U);
    const up=cl(-Math.asin(cl(td[1],-1,1))*.8-.05,0,.75),tz=add(td.map(v=>v*Math.cos(up)),fb[1],Math.sin(up));o['toe'+s]=seg(J['to'+s],FB(AX[0],m([.03,0,1])),put(o['ft'+s],J['to'+s]),FB(fx,tz),U,U)}
  return o}
/* look: 'you' (dressed) or 'goal' (one see-through colour) */
function make(T,look,o={}){if(!man)throw Error('golfer not loaded');const goal=look==='goal',G=new T.Group(),bin=[],M=(c,r=.8,m=0)=>{const x=goal?new T.MeshStandardMaterial({color:o.color||0x35d07f,roughness:.55,transparent:true,opacity:o.opacity||.42,emissive:o.color||0x35d07f,emissiveIntensity:.28,depthWrite:false,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:60}):new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});bin.push(x);return x};
  const steel=M(0xc7ccd1,.3,.85),grip=goal?steel:M(0x1c1f22,.9),head=goal?steel:M(0x3a3f45,.35,.7),body=goal?steel:M(0xffffff,.82);
  /* the see-through figure first fills the depth buffer, so its own far side never shines through */
  let pre=null;if(goal){pre=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:60});bin.push(pre)}
  const g=new T.BufferGeometry(),n=man.pos.length/3;g.setAttribute('position',new T.BufferAttribute(man.pos,3));g.setIndex(new T.BufferAttribute(man.idx,1));g.setAttribute('skinIndex',new T.BufferAttribute(man.si,4));g.setAttribute('skinWeight',new T.BufferAttribute(man.sw,4,true));
  if(man.nor)g.setAttribute('normal',new T.BufferAttribute(man.nor,3));else{g.computeVertexNormals();man.nor=g.attributes.normal.array}
  if(!goal){const c=new Float32Array(n*3),k=new T.Color();for(const[name,a,m]of man.parts){k.set(COL[name]);for(let i=a;i<a+m;i++){c[i*3]=k.r;c[i*3+1]=k.g;c[i*3+2]=k.b}}g.setAttribute('color',new T.BufferAttribute(c,3));body.vertexColors=true}body.side=T.DoubleSide;
  const bones=man.bones.map(()=>{const b=new T.Bone();b.matrixAutoUpdate=b.matrixWorldAutoUpdate=false;return b}),sk=new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),skin=mat=>{const m=new T.SkinnedMesh(g,mat);m.frustumCulled=false;m.bind(sk,new T.Matrix4());G.add(m);return m};
  if(pre)skin(pre).renderOrder=2;const me=skin(body);me.castShadow=!goal;me.receiveShadow=!goal;if(goal)me.renderOrder=3;
  const all=[],place=m=>{G.add(m);all.push(m);if(pre){m.castShadow=false;m.renderOrder=3;const d=new T.Mesh(m.geometry,pre);d.renderOrder=2;d.matrixAutoUpdate=false;d.frustumCulled=false;m.userData.pre=d;G.add(d)}return m};
  const shaft=place(limb(T,.0045,.006,steel)),gp=place(limb(T,.0115,.0135,grip)),kind=/driver|wood/i.test(o.club||'')?'wood':/putter/i.test(o.club||'')?'putter':'iron';
  const chg=kind==='wood'?new T.SphereGeometry(.058,20,14):new T.BoxGeometry(.085,.045,kind==='putter'?.03:.014);if(kind==='wood')chg.scale(1,.58,.9);const ch=place(new T.Mesh(chg,head));ch.castShadow=!goal;
  const mt=new T.Matrix4(),X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3();
  function set(p){const r=rig(p,man.joints);man.bones.forEach((k,i)=>{const{m,t}=r[k];bones[i].matrixWorld.set(m[0][0],m[0][1],m[0][2],t[0],m[1][0],m[1][1],m[1][2],t[1],m[2][0],m[2][1],m[2][2],t[2],0,0,0,1)});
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
  let was=performance.now();const loop=now=>{if(s.dead)return;raf=requestAnimationFrame(loop);const dt=Math.min(.1,Math.max(0,(now-was)/1000));was=now;if(s.onFrame?.(dt))want=true;if(want&&s.cam&&W){want=false;r.render(sc,s.cam)}};
  s.start=()=>{size();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)};
  s.draw=()=>{size();if(s.cam)r.render(sc,s.cam)};
  c.addEventListener('webglcontextrestored',()=>{want=true});
  s.dispose=()=>{s.dead=true;cancelAnimationFrame(raf);ro.disconnect();sc.traverse(x=>{x.geometry?.dispose();if(x.material)[].concat(x.material).forEach(m=>{m.map?.dispose();m.dispose()})});r.dispose();r.forceContextLoss?.();c.remove()};
  return s}
window.__cc3Body={make,stage,limb,aim,load,rig};
})();
