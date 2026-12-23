/* Measured ground and tree heights, one copy for the club picks (index.html) and the 3D view (js/hole-3d.js).
   data/terrain/<file>.json is made by caddie-import/scripts/terrain.py from public lidar. Load before the main script.
   API: window.__ccGround = {TERRAIN, terrain(id), groundOf(T), treeAt(T,x,y), picks(id), busy(id), sig(id)};
   picks(id) is what club picks may use: null until the file is in, for a course nobody measured, and for a course rebuilt after its survey.
   Fires 'cc:ground' {id} once a course's heights are in, or can't be loaded. */
(()=>{
/* courses with measured heights: course id -> file and origin (a map with another origin has other coordinates) */
const TERRAIN={woodside:'woodside','bethpage-black':'bethpage','bethpage-red':'bethpage','bethpage-blue':'bethpage','bethpage-green':'bethpage','bethpage-yellow':'bethpage','eisenhower-red':'eisenhower','eisenhower-blue':'eisenhower','harbor-links':'harbor-links',heartland:'heartland','oyster-bay':'oyster-bay','timber-point':'timber-point',
  douglaston:'douglaston','montauk-downs':'montauk-downs',centennial:'centennial',concordia:'concordia',ballyowen:'ballyowen','mount-airy':'mount-airy','jack-frost':'jack-frost','split-rock':'split-rock','mansion-ridge':'mansion-ridge','mountain-view':'mountain-view',riverwinds:'riverwinds','torrey-north':'torrey-north','cabot-karoo':'cabot-karoo','cypress-links':'cypress-links','rocky-point':'rocky-point',dunedin:'dunedin','glen-abbey':'glen-abbey'};
/* the ground was reshaped after these were flown: fine to look at in 3D, wrong to pick a club from */
const REBUILT={'cabot-karoo':1};
const files=new Map(),wait=new Map(),lost=new Set();
async function unpack(b64,T){const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),r=new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')));return new T(await r.arrayBuffer())}
const read=async u=>{if(window.__ccOff)return window.__ccOff.json(u);/* keeps a copy on the phone */const r=await fetch(u);if(!r.ok)throw new Error('heights '+r.status);return r.json()};
async function terrain(id){const f=TERRAIN[id];if(!f)return null;if(files.has(f))return files.get(f);if(wait.has(f))return wait.get(f);
  const p=(async()=>{const j=await read(`data/terrain/${f}.json`),g=await unpack(j.ground,Uint16Array),t=j.trees?await unpack(j.trees,Uint8Array):null;/* no trees in the file: the survey is older than the course, only its ground still counts */
    for(let y=0;y<j.h;y++)for(let x=1,i=y*j.w+1;x<j.w;x++,i++){g[i]+=g[i-1];if(t)t[i]+=t[i-1]}
    const o={...j,g,t};files.set(f,o);lost.delete(f);return o})();
  wait.set(f,p);try{return await p}catch(e){lost.add(f);throw e}finally{wait.delete(f);setTimeout(()=>dispatchEvent(new CustomEvent('cc:ground',{detail:{id}})),0)}}
/* ground height in yards at a map point; 0 everywhere without a survey */
function groundOf(T){if(!T)return()=>0;const k=.01*1.09361;
  return(x,y)=>{const u=Math.max(0,Math.min(T.w-1.001,(x-T.x0)/T.step)),v=Math.max(0,Math.min(T.h-1.001,(y-T.y0)/T.step)),i=u|0,j=v|0,a=u-i,b=v-j,n=j*T.w+i,g=T.g;
    return k*((g[n]*(1-a)+g[n+1]*a)*(1-b)+(g[n+T.w]*(1-a)+g[n+T.w+1]*a)*b)}}
/* height in yards of the measured tree at a map point, 0 for none */
function treeAt(T,x,y){if(!T?.t)return 0;const i=Math.round((x-T.x0)/T.step),j=Math.round((y-T.y0)/T.step);return i<0||j<0||i>=T.w||j>=T.h?0:T.t[j*T.w+i]/2}
const usable=id=>!!TERRAIN[id]&&!REBUILT[id],picks=id=>usable(id)&&files.get(TERRAIN[id])||null;
window.__ccGround={TERRAIN,terrain,groundOf,treeAt,picks,usable,busy:id=>usable(id)&&wait.has(TERRAIN[id]),lost:id=>lost.has(TERRAIN[id]),sig:id=>picks(id)?'g':''};
})();
