/* 3D swing, the picture: a golfer built from the joints js/swing3d-core.js works out, a see-through "after" figure, the club and
   the guide lines. window.__cc3Body = {make(THREE, look) -> {group, set(pose), show(on), dispose()}, stage(host) -> Promise<stage>}. */
(()=>{
const V=(T,a)=>new T.Vector3(a[0],a[1],a[2]);
/* a limb: a round tube from a to b, thicker at one end */
function limb(T,r0,r1,mat){const g=new T.CylinderGeometry(r1,r0,1,18,1,true);g.translate(0,.5,0);const m=new T.Mesh(g,mat);m.castShadow=true;return m}
const UP=[0,1,0];
function aim(T,m,a,b){const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=d.length()||1e-4;m.position.set(a[0],a[1],a[2]);m.quaternion.setFromUnitVectors(new T.Vector3(...UP),d.multiplyScalar(1/l));m.scale.set(1,l,1)}
/* the trunk: rings from the hips to the neck, turned from the hip line to the shoulder line */
const RING=[[-.03,.164,.126],[.06,.166,.126],[.15,.162,.120],[.28,.146,.108],[.45,.140,.102],[.62,.160,.112],[.78,.182,.116],[.9,.192,.106],[.98,.172,.086],[1.05,.098,.068],[1.1,.056,.054]],SEG=26;
function trunk(T,mat){const g=new T.BufferGeometry(),n=RING.length*SEG,p=new Float32Array(n*3),I=[];for(let r=0;r<RING.length-1;r++)for(let s=0;s<SEG;s++){const a=r*SEG+s,b=r*SEG+(s+1)%SEG,c=a+SEG,d=b+SEG;I.push(a,c,b,b,c,d)}
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(I);const m=new T.Mesh(g,mat);m.castShadow=true;m.frustumCulled=false;
  m.userData.set=o=>{const pc=V(T,o.pc),sc=V(T,o.sc),up=sc.clone().sub(pc),hd=V(T,o.hipL).sub(V(T,o.hipT)).normalize(),sd=V(T,o.shL).sub(V(T,o.shT)).normalize(),x=new T.Vector3(),y=up.clone().normalize(),z=new T.Vector3(),q=new T.Vector3();
    const bow=new T.Vector3().crossVectors(sd,y).normalize().multiplyScalar(-.028);
    RING.forEach(([k,w,dp],r)=>{const e=Math.min(1,Math.max(0,k));x.copy(hd).lerp(sd,e*e*(3-2*e));x.addScaledVector(y,-x.dot(y)*(1-e*.5)).normalize();z.crossVectors(x,y).normalize();q.copy(pc).addScaledVector(up,k).addScaledVector(y,-.05*(1-e)).addScaledVector(bow,Math.sin(Math.PI*e));
      for(let s=0;s<SEG;s++){const a=s/SEG*Math.PI*2,c=Math.cos(a),i=(r*SEG+s)*3,sn=Math.sin(a),sq=1/Math.pow(Math.pow(Math.abs(c),2.5)+Math.pow(Math.abs(sn),2.5),1/2.5);p[i]=q.x+x.x*c*w*sq+z.x*sn*dp*sq;p[i+1]=q.y+x.y*c*w*sq+z.y*sn*dp*sq;p[i+2]=q.z+x.z*c*w*sq+z.z*sn*dp*sq}});
    g.attributes.position.needsUpdate=true;g.computeVertexNormals()};return m}
/* look: 'you' (dressed) or 'goal' (one see-through colour) */
function make(T,look,o={}){const goal=look==='goal',G=new T.Group(),bin=[],M=(c,r=.8,m=0)=>{const x=goal?new T.MeshStandardMaterial({color:o.color||0x35d07f,roughness:.55,transparent:true,opacity:o.opacity||.42,emissive:o.color||0x35d07f,emissiveIntensity:.28,depthWrite:false,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:60}):new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});bin.push(x);return x};
  const one=goal?M(0):null,skin=one||M(0xc98f6b,.7),shirt=one||M(0xc9c4b4,.9),slack=one||M(0x2f4672,.9),shoe=one||M(0xf2f2ee,.6),cap=one||M(0x26324a,.8),steel=one||M(0xc7ccd1,.3,.85),grip=one||M(0x1c1f22,.9),head=one||M(0x3a3f45,.35,.7);
  /* the see-through figure first fills the depth buffer, so its own far side never shines through */
  let pre=null;if(goal){pre=new T.MeshBasicMaterial({colorWrite:false,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:60});bin.push(pre)}
  const all=[],put=m=>{G.add(m);all.push(m);if(pre){m.castShadow=false;m.renderOrder=3;const d=new T.Mesh(m.geometry,pre);d.renderOrder=2;d.matrixAutoUpdate=false;d.frustumCulled=false;m.userData.pre=d;G.add(d)}return m};
  const ball=(r,mat)=>{const m=new T.Mesh(new T.SphereGeometry(r,20,14),mat);m.castShadow=true;return put(m)},tube=(a,b,m)=>put(limb(T,a,b,m));
  const J={body:put(trunk(T,shirt)),
    hips:put((()=>{const m=new T.Mesh(new T.SphereGeometry(1,24,16),slack);m.scale.set(.172,.125,.134);m.castShadow=true;return m})())};
  const L={};for(const s of['L','T']){L['th'+s]=tube(.084,.06,slack);L['hp'+s]=ball(.084,slack);L['sn'+s]=tube(.06,.043,slack);L['kn'+s]=ball(.061,slack);L['ua'+s]=tube(.059,.05,shirt);L['fa'+s]=tube(.041,.03,skin);L['sh'+s]=ball(.06,shirt);L['el'+s]=ball(.043,skin);L['ha'+s]=ball(.042,skin);L['an'+s]=ball(.045,slack);
    L['ft'+s]=put((()=>{const g=new T.CapsuleGeometry(.046,.15,6,14);g.rotateX(Math.PI/2);g.scale(1,.8,1);g.translate(0,0,.055);const m=new T.Mesh(g,shoe);m.castShadow=true;return m})())}
  const H=new T.Group();const hm=(g,mat,x,y,z)=>{const m=new T.Mesh(g,mat);m.position.set(x,y,z);m.castShadow=true;return m};
  const skull=new T.SphereGeometry(.098,26,20);skull.scale(.84,1.14,1);const dome=new T.SphereGeometry(.104,26,12,0,Math.PI*2,0,Math.PI*.5);dome.scale(.9,.92,1.04);const brim=new T.CylinderGeometry(.075,.075,.012,24,1,false,-Math.PI/2,Math.PI);brim.scale(1,1,1.45);
  const parts=[hm(skull,skin,0,0,0),hm(dome,cap,0,.03,0),hm(brim,cap,0,.037,.075)];if(goal)parts.forEach(p=>{p.castShadow=false;p.renderOrder=3;const d=new T.Mesh(p.geometry,pre);d.position.copy(p.position);d.renderOrder=2;H.add(d)});H.add(...parts);G.add(H);
  const neck=tube(.052,.05,skin),shaft=tube(.0055,.0065,steel),gp=tube(.012,.0145,grip);
  const kind=/driver|wood/i.test(o.club||'')?'wood':/putter/i.test(o.club||'')?'putter':'iron';
  const chg=kind==='wood'?new T.SphereGeometry(.058,20,14):new T.BoxGeometry(.085,.045,kind==='putter'?.03:.014);if(kind==='wood')chg.scale(1,.58,.9);const ch=put(new T.Mesh(chg,head));ch.castShadow=!goal;
  const mt=new T.Matrix4(),ax=new T.Vector3(),ay=new T.Vector3(),az=new T.Vector3();
  function set(p){J.body.userData.set(p);const hd=V(T,p.hipL).sub(V(T,p.hipT)).normalize();J.hips.position.set(p.pc[0],p.pc[1]-.03,p.pc[2]);J.hips.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),hd);
    for(const s of['L','T']){aim(T,L['th'+s],p['hip'+s],p['kn'+s]);aim(T,L['sn'+s],p['kn'+s],p['an'+s]);L['kn'+s].position.set(...p['kn'+s]);L['hp'+s].position.set(...p['hip'+s]);L['an'+s].position.set(...p['an'+s]);
      aim(T,L['ua'+s],p['sh'+s],p['el'+s]);aim(T,L['fa'+s],p['el'+s],p['wr'+s]);L['sh'+s].position.set(...p['sh'+s]);L['el'+s].position.set(...p['el'+s]);L['ha'+s].position.set(...p['wr'+s]);
      const a=V(T,p['an'+s]),t=V(T,p['to'+s]);az.copy(t).sub(a).normalize();const f=L['ft'+s];f.position.copy(a).add(new T.Vector3(0,-.055,0));az.y=Math.max(az.y+.3,az.y*1);f.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),az.normalize())}
    H.position.set(...p.head);az.set(...p.face).normalize();ay.copy(V(T,p.head)).sub(V(T,p.sc)).normalize();ay.addScaledVector(az,-ay.dot(az));if(ay.lengthSq()<.01)ay.set(0,1,0);ay.normalize();ax.crossVectors(ay,az);mt.makeBasis(ax,ay,az);H.quaternion.setFromRotationMatrix(mt);
    aim(T,neck,[p.sc[0],p.sc[1]+.01,p.sc[2]],p.head);
    const b=V(T,p.butt),h=V(T,p.clubhead),d=h.clone().sub(b),g=b.clone().addScaledVector(d,.27/Math.max(.3,d.length()));aim(T,gp,[g.x,g.y,g.z],p.butt);aim(T,shaft,[h.x,h.y,h.z],[g.x,g.y,g.z]);
    d.normalize();ay.copy(d).negate();ax.set(0,0,1);ax.addScaledVector(ay,-ax.dot(ay)).normalize();az.crossVectors(ax,ay);mt.makeBasis(ax,ay,az);ch.quaternion.setFromRotationMatrix(mt);ch.position.copy(h).addScaledVector(ax,.03);
    if(pre)for(const m of all){m.updateMatrix();m.userData.pre.matrix.copy(m.matrix)}}
  return{group:G,set,dispose(){G.traverse(x=>x.geometry?.dispose());bin.forEach(m=>m.dispose());G.removeFromParent()}}}

/* the room: ground, light, camera and a canvas that fills host. Draws only when something changed (stage.need()). */
async function stage(host,{bg=true}={}){const T=await window.__cc3.load();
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
window.__cc3Body={make,stage,limb,aim};
})();
