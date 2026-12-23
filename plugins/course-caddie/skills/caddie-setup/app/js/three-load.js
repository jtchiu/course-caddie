/* One shared copy of three.js (lib/three.min.js, r187 with OrbitControls, sets window.THREE) for every 3D view: js/hole-3d.js and js/swing3d*.js.
   Nothing is fetched until a 3D view opens.
   window.__cc3 = {load(), orbit(canvas, camera, opts)}
   load()  -> Promise of THREE, once per page; a failed load (no signal) can be tried again.
   orbit() -> OrbitControls set up for touch, mouse and wheel. opts: target {x,y,z}, min, max (distance), maxPolar, pan, onChange. Call .update() every frame, .dispose() when done. */
(()=>{
let p=null;
const load=()=>p||(p=new Promise((ok,no)=>{if(window.THREE?.OrbitControls)return ok(window.THREE);
  const s=document.createElement('script');s.src='lib/three.min.js';s.onload=()=>window.THREE?ok(window.THREE):no(new Error('three.js did not start'));s.onerror=()=>{s.remove();no(new Error('three.js did not load'))};document.head.appendChild(s)})
  .catch(e=>{p=null;throw e}));
function orbit(canvas,camera,o={}){const c=new window.THREE.OrbitControls(camera,canvas);
  if(o.target)c.target.set(o.target.x,o.target.y,o.target.z);
  c.minDistance=o.min??1;c.maxDistance=o.max??1e4;c.maxPolarAngle=o.maxPolar??Math.PI*.49;c.enablePan=o.pan!==false;c.screenSpacePanning=false;
  c.enableDamping=!matchMedia('(prefers-reduced-motion:reduce)').matches;c.dampingFactor=.1;c.rotateSpeed=.7;
  if(o.onChange)c.addEventListener('change',o.onChange);c.update();return c}
window.__cc3={load,orbit};
})();
