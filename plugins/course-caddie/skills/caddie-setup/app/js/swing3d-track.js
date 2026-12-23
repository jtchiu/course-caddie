/* 3D swing, reading a video: finds the golfer's body in every frame, on the phone itself (Google MediaPipe pose model in lib/pose;
   the video goes nowhere). The answer is a track, see js/swing3d-core.js.
   window.__cc3Track.read({srcs, view:'fo'|'dtl'|'both', club, boxes:{fo,dtl}, impact, say, signal}) -> Promise<track>; errors are {code}. */
(()=>{
const C=()=>window.__cc3Swing,at=p=>new URL('lib/pose/'+p,document.baseURI).href;
let kit=null;
async function part(url,on){const r=await fetch(url);if(!r.ok)throw{code:'load'};const rd=r.body?.getReader?.();if(!rd)return r.text();const L=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;L.push(value);n+=value.length;on(n)}return new Blob(L).text()}
const bytes=b=>{const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
let CRC=null;const crc=u=>{if(!CRC){CRC=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC[i]=c}}let c=-1;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return(c^-1)>>>0};
/* MediaPipe wants its two weight files in one uncompressed bundle */
function bundle(F){const e=new TextEncoder(),P=[],D=[];let o=0,cd=0;const h=(sig,f,pre,post)=>{const n=e.encode(f.name),b=new DataView(new ArrayBuffer(sig===0x04034b50?30:46));b.setUint32(0,sig,true);let i=4;if(sig!==0x04034b50){b.setUint16(i,20,true);i+=2}b.setUint16(i,20,true);b.setUint32(i+6,0x5A210000,true);b.setUint32(i+10,f.crc,true);b.setUint32(i+14,f.u.length,true);b.setUint32(i+18,f.u.length,true);b.setUint16(i+22,n.length,true);if(sig!==0x04034b50)b.setUint32(42,f.at,true);return[new Uint8Array(b.buffer),n]};
  for(const f of F){f.crc=crc(f.u);f.at=o;const[a,n]=h(0x04034b50,f);P.push(a,n,f.u);o+=a.length+n.length+f.u.length}for(const f of F){const[a,n]=h(0x02014b50,f);D.push(a,n);cd+=a.length+n.length}
  const z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,F.length,true);z.setUint16(10,F.length,true);z.setUint32(12,cd,true);z.setUint32(16,o,true);const out=new Uint8Array(o+cd+22);let q=0;for(const p of[...P,...D,new Uint8Array(z.buffer)]){out.set(p,q);q+=p.length}return out}
function load(say=()=>{}){return kit||(kit=(async()=>{const got=[0,0],tell=()=>say(`Getting the body reader, ${Math.min(99,Math.round((got[0]+got[1])/12.53e4))}% (first time only)`);tell();
    const[V,a,b]=await Promise.all([import(at('vision_bundle.mjs')),part(at('detector.json'),n=>{got[0]=n;tell()}),part(at('landmarks.json'),n=>{got[1]=n;tell()})]);const F=[a,b].map(t=>{const j=JSON.parse(t);return{name:j.name,u:bytes(j.b64)}});say('Starting the body reader…');return{V,model:bundle(F)}})().catch(e=>{kit=null;console.warn('swing3d reader',e);throw{code:'load'}}))}
/* the graphics chip can also cut the golfer out of the picture (cut); without it only the points are read */
const reader=(K,mode,cut)=>K.V.PoseLandmarker.createFromOptions({wasmLoaderPath:at('vision_wasm_internal.js'),wasmBinaryPath:at('vision_wasm_internal.wasm')},{baseOptions:{modelAssetBuffer:K.model.slice(),delegate:cut?'GPU':'CPU'},outputSegmentationMasks:!!cut,runningMode:mode,numPoses:1,minPoseDetectionConfidence:.35,minTrackingConfidence:.35,minPosePresenceConfidence:.35});

const wait=(el,ok,ms)=>new Promise((res,rej)=>{const t=setTimeout(()=>{el.removeEventListener(ok,f);rej({code:'video'})},ms),f=()=>{clearTimeout(t);res()};el.addEventListener(ok,f,{once:true})});
async function seek(v,t){t=Math.max(0,Math.min(v.duration-.01,t));if(Math.abs(v.currentTime-t)>.0005){const p=wait(v,'seeked',8000);v.currentTime=t;await p}return v.currentTime}
const breathe=()=>new Promise(r=>setTimeout(r,0));
/* the golfer in one part of the frame, as pixels of the whole frame */
function eye(K,v,box){const W=v.videoWidth,H=v.videoHeight,[x0,y0,x1,y1]=box,w=(x1-x0)*W,h=(y1-y0)*H,k=Math.min(3,Math.max(.2,760/Math.max(w,h))),c=document.createElement('canvas');c.width=Math.max(2,Math.round(w*k));c.height=Math.max(2,Math.round(h*k));const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';
  const mw=Math.round(256*Math.min(1,w/h)),mh=Math.round(256*Math.min(1,h/w));
  return(L,ts,keep)=>{g.drawImage(v,x0*W,y0*H,w,h,0,0,c.width,c.height);const r=ts==null?L.detect(c):L.detectForVideo(c,ts);const M=r.segmentationMasks&&r.segmentationMasks[0];if(M){if(keep){const a=M.getAsFloat32Array(),u=new Uint8Array(mw*mh);for(let y=0;y<mh;y++){const Y=Math.min(M.height-1,Math.floor((y+.5)*M.height/mh))*M.width;for(let x=0;x<mw;x++)u[y*mw+x]=255*a[Y+Math.min(M.width-1,Math.floor((x+.5)*M.width/mw))]}keep(u,mw,mh)}for(const m of r.segmentationMasks)m.close()}const p=r.landmarks&&r.landmarks[0],q=r.worldLandmarks&&r.worldLandmarks[0];if(!p||!q)return null;return{p:p.map(a=>[x0*W+a.x*w,y0*H+a.y*h,0,a.visibility??1]),w:q.map(a=>[a.x,a.y,a.z])}}}
const span=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*(n<2?0:i/(n-1)));
const SWAP=[0,4,5,6,1,2,3,8,7,10,9,12,11,14,13,16,15,18,17,20,19,22,21,24,23,26,25,28,27,30,29,32,31];
const flipRow=(r,W)=>({p:SWAP.map(i=>[W-r.p[i][0],r.p[i][1],0,r.p[i][3]]),w:SWAP.map(i=>[-r.w[i][0],r.w[i][1],r.w[i][2]])});
/* how side-on the golfer stands: shoulders wide against the trunk = face on */
const wide=r=>{const p=r.p;return Math.max(Math.abs(p[11][0]-p[12][0]),Math.abs(p[23][0]-p[24][0])*1.3)/Math.max(1,Math.hypot((p[23][0]+p[24][0]-p[11][0]-p[12][0])/2,(p[23][1]+p[24][1]-p[11][1]-p[12][1])/2))};
const med=a=>{const b=a.slice().sort((x,y)=>x-y);return b[b.length>>1]};
async function read({srcs,view,club,boxes,impact,say=()=>{},signal}){const stop=()=>{if(signal?.aborted)throw{code:'cancelled'}},putt=/putter/i.test(club||'');
  const K=await load(say);stop();say('Opening your video…');let v=null;for(const s of srcs)try{v=await window.__ccCoach.openVideo(s);break}catch(e){}if(!v)throw{code:'video'};let L=null;const open=[];
  try{const W=v.videoWidth,H=v.videoHeight,dur=Math.min(v.duration,60);let R;
    if(boxes&&(boxes.fo||boxes.dtl))R=Object.entries(boxes).filter(x=>x[1]).map(([k,b])=>({k,b}));
    else if(view==='both')R=W>H?[{b:[0,0,.5,1]},{b:[.5,0,1,1]}]:[{b:[0,0,1,.5]},{b:[0,.5,1,1]}];else R=[{k:view==='dtl'?'dtl':'fo',b:[0,0,1,1]}];
    /* a quick look over the whole clip: where the golfer is and roughly when the swing happens */
    try{L=await reader(K,'IMAGE')}catch(e){console.warn('swing3d',e);throw{code:'load'}}open.push(L);const n=Math.round(Math.min(90,Math.max(24,dur*7))),T=span(.02,dur-.04,n);
    for(const r of R){r.eye=eye(K,v,r.b);r.L=[]}
    for(let i=0;i<n;i++){stop();say(`Finding you in the video, ${Math.round(100*i/n)}%`);const t=await seek(v,T[i]);for(const r of R){const q=r.eye(L);if(q)r.L.push([t,q])}if(i%4===0)await breathe()}
    L.close();open.length=0;
    R=R.filter(r=>r.L.length>=n*.4);if(!R.length)throw{code:'no_golfer'};
    for(const r of R){r.w=med(r.L.slice(0,Math.max(3,r.L.length>>2)).map(x=>wide(x[1])))}
    if(R.length===2&&!R[0].k){const a=R[0].w>=R[1].w?0:1;R[a].k='fo';R[1-a].k='dtl'}else if(R.length===1&&!R[0].k)R[0].k=R[0].w>.42?'fo':'dtl';
    for(const r of R){/* left-handers and mirrored clips are turned round, so everything after this sees a right-hander */
      const A=r.L.slice(0,Math.max(3,r.L.length>>2)).map(x=>x[1]);r.face=med(A.map(q=>(q.p[15][0]+q.p[16][0])/2-(q.p[23][0]+q.p[24][0])/2))/H}
    const rows=(L,k,flip)=>L.map(([t,q])=>C().pack(t,...(q=>[q.p,q.w])(flip?flipRow(q,W):q),k)),when=(V,k,h)=>putt?C().puttTimes(V,k):C().times(V,k,h);
    const M=R.find(r=>r.k==='fo')||R[0];let P=when({w:W,h:H,f:rows(M.L,M.k,false)},M.k,impact!=null?{impact}:null);
    if(!P&&impact!=null)P=when({w:W,h:H,f:rows(M.L,M.k,false)},M.k,null);if(!P&&!putt)throw{code:'no_swing'};if(!P)P={address:.1,top:dur/2,impact:dur*.6,finish:dur-.1};
    let flip=false;if(M.k==='dtl')flip=M.face<0;else{const h=t=>{const q=M.L.reduce((b,x)=>Math.abs(x[0]-t)<Math.abs(b[0]-t)?x:b)[1].p;return(q[15][0]+q[16][0]-q[27][0]-q[28][0])/2};let b=0;for(const x of span(P.address+(P.top-P.address)*.4,P.top,5))b+=h(x)-h(P.address);flip=b>0}
    /* a close look at the swing itself, frame by frame, tight around the golfer */
    const pad=Math.max(.35,(P.impact-P.top)*.8),t0=Math.max(0,P.address-pad*.7),t1=Math.min(dur,P.finish+pad*.6),step=Math.max(1/30,(t1-t0)/130),N=Math.max(8,Math.floor((t1-t0)/step)+1),TT=span(t0,t1,N);
    let noCut=false;for(const r of R){const X=[],Y=[];for(const[t,q]of r.L)if(t>=t0-.3&&t<=t1+.3)for(const i of[0,11,12,15,16,23,24,27,28,31,32]){X.push(q.p[i][0]/W);Y.push(q.p[i][1]/H)}X.sort((a,b)=>a-b);Y.sort((a,b)=>a-b);const lo=A=>A[Math.floor(A.length*.01)],hi=A=>A[Math.ceil(A.length*.99)-1],h=hi(Y)-lo(Y),m=h*.16;
      r.box=[Math.max(0,lo(X)-m*H/W),Math.max(0,lo(Y)-m),Math.min(1,hi(X)+m*H/W),Math.min(1,hi(Y)+m)];r.eye=eye(K,v,r.box);r.F=[];r.M=[];r.rd=null;
      /* try once with the outline; a phone that cannot do that reads the points alone */
      if(!noCut)try{const L=await reader(K,'VIDEO',true);let ok=0;r.eye(L,1,u=>{ok=u.reduce((a,x)=>a+(x>127),0)/u.length});if(ok>.02&&ok<.8){r.rd=L;open.push(L)}else{L.close();noCut=true}}catch(e){console.warn('swing3d outline',e);noCut=true}
      if(!r.rd){r.rd=await reader(K,'VIDEO');open.push(r.rd)}}
    for(let i=0;i<N;i++){stop();say(`Reading your swing, ${Math.round(100*i/N)}%`);const t=await seek(v,TT[i]);for(const r of R){let cut=null;const q=r.eye(r.rd,Math.round(i*33.4)+40,(u,w,h)=>{cut=u;r.mw=w;r.mh=h});if(q){r.F.push([t,q]);if(cut)r.M.push({t:Math.round(t*1000)/1000,m:cut})}}if(i%3===0)await breathe()}
    const views={};for(const r of R){if(r.F.length<N*.6)continue;views[r.k]={w:W,h:H,box:r.box.map(x=>Math.round(x*1e4)/1e4),f:rows(r.F,r.k,flip),more:r.F.map(([t,q])=>{const p=flip?flipRow(q,W).p:q.p;return[Math.round(t*1000)/1000,...window.__cc3Fit.MP.flatMap(i=>[Math.round(p[i][0]*10),Math.round(p[i][1]*10),Math.round(p[i][3]*100)])]})}}
    const k=views.fo?'fo':'dtl';if(!views[k])throw{code:'no_golfer'};let Q=when(views[k],k,null);if(Q&&impact!=null&&Math.abs(Q.impact-impact)<(Q.impact-Q.top)*.4)Q=when(views[k],k,{impact})||Q;if(!Q){if(putt)throw{code:'no_putt'};throw{code:'no_swing'}}
    const r2=x=>Math.round(x*1000)/1000;for(const x in Q)Q[x]=r2(Q[x]);const tr={v:1,hand:flip?'L':'R',times:Q,views};if(flip)tr.flip=1;if(!putt)await match(R,tr,flip,club,say,stop);return tr}
  finally{for(const x of open)try{x.close()}catch(e){}v.removeAttribute('src');try{v.load()}catch(e){}v.remove()}}
/* the outlines pull the figure onto the golfer; the answer is kept, the outlines are not */
async function match(R,tr,flip,club,say,stop){const SH=window.__cc3Shape,masks={};if(!SH)return;for(const r of R)if(tr.views[r.k]&&r.M.length>r.F.length*.8){const[x0,y0,x1,y1]=r.box,W=r.mw;masks[r.k]={box:flip?[1-x1,y0,1-x0,y1]:[...r.box],mw:W,mh:r.mh,f:flip?r.M.map(f=>({t:f.t,m:f.m.map((_,i)=>f.m[i-i%W+W-1-i%W])})):r.M}}
  if(!Object.keys(masks).length)return;try{const q=await SH.refine({track:tr,masks,club,tick:k=>{stop();say(`Matching the 3D figure to you, ${Math.round(100*k)}%`)}});if(q&&q.fill>.65)tr.solved=SH.pack(q)}catch(e){if(e?.code==='cancelled')throw e;console.warn('swing3d match',e)}}
const errText=e=>({load:'The body reader did not download. It needs a good signal the first time; try again.',video:'This phone could not open that video. Try again, or add the clip as an MP4.',no_golfer:'I could not find you in enough of the video. Film with your whole body in the picture, feet included.',no_swing:'I found you, but not a full swing. Trim the clip to one swing, or check that the camera angle on the note is right.',no_putt:'I found you, but not a putting stroke. Trim the clip to one putt, filmed from in front of you.',cancelled:'Stopped.'}[e&&e.code]||'The swing was not read. Try again.');
window.__cc3Track={load,read,errText,_bundle:bundle};
})();
