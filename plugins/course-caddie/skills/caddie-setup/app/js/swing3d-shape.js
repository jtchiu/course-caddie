/* 3D swing, the golfer's outline: the pose model also cuts the golfer out of the picture. This compares that outline with the edge of
   the 3D figure, frame by frame and in both views, and moves the joints, the spine and the neck, and the thickness of the body, until
   the two edges meet (no page, no three.js). It runs once, right after a video was read (js/swing3d-track.js), and its answer is kept
   in the track as `solved`, so opening a swing is quick.
   window.__cc3Shape = {refine({track, masks, club, tick}) -> Promise<solved>, cover(...) -> how much of the outline is filled, pack, unpack}
   masks = {fo|dtl: {box:[x0,y0,x1,y1] shares of the frame, mw, mh, f:[{t, m:Uint8Array(mw*mh) 0..255}]}} */
(()=>{
const cl=(v,a,b)=>Math.min(b,Math.max(a,v));
/* how far every cell is from the edge, + outside the golfer, in cells */
function edge(m,W,H){const D=new Float32Array(W*H),big=1e6,n=Math.max(W,H),v=new Int32Array(n),z=new Float32Array(n+1),f=new Float32Array(n),d=new Float32Array(n);
  const line=(k)=>{let q=0;v[0]=0;z[0]=-big;z[1]=big;for(let i=1;i<k;i++){let s;do{const p=v[q];s=(f[i]+i*i-f[p]-p*p)/(2*i-2*p)}while(s<=z[q]&&--q>=0);q++;v[q]=i;z[q]=s;z[q+1]=big}q=0;for(let i=0;i<k;i++){while(z[q+1]<i)q++;d[i]=(i-v[q])**2+f[v[q]]}};
  for(const inside of[0,1]){const A=new Float32Array(W*H);for(let i=0;i<A.length;i++)A[i]=(m[i]>127)===!!inside?big:0;/* distance to the other side */
    for(let x=0;x<W;x++){for(let y=0;y<H;y++)f[y]=A[y*W+x];line(H);for(let y=0;y<H;y++)A[y*W+x]=d[y]}for(let y=0;y<H;y++){for(let x=0;x<W;x++)f[x]=A[y*W+x];line(W);for(let x=0;x<W;x++)if((m[y*W+x]>127)===!!inside)D[y*W+x]=(inside?-1:1)*(Math.sqrt(d[x])-.5)}}
  return D}
/* the figure on the same grid: which point of the skin is in each cell (0 = none, else index + 1) */
function draw(I,V,at,W,H){const n=V.length/3,P=new Float32Array(n*2),g=new Uint16Array(W*H);for(let i=0;i<n;i++)at(V,i*3,P,i*2);
  for(let t=0;t<I.length;t+=3){const a=I[t]*2,b=I[t+1]*2,c=I[t+2]*2,ax=P[a],ay=P[a+1],bx=P[b],by=P[b+1],cx=P[c],cy=P[c+1],ar=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(!ar)continue;const y1=Math.min(H-1,Math.max(ay,by,cy)-.5),x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(W-1,Math.max(ax,bx,cx)-.5);
    for(let y=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5));y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5,u=((bx-px)*(cy-py)-(by-py)*(cx-px))/ar,v=((cx-px)*(ay-py)-(cy-py)*(ax-px))/ar;if(u>=0&&v>=0&&u+v<=1)g[y*W+x]=1+(u>v?(u>1-u-v?a:c):(v>1-u-v?b:c))/2}}
  return g}
function skin(man,r,o){const M=man.bones.map(b=>r[b]),n=man.pos.length/3;for(let i=0;i<n;i++){const x=man.pos[i*3],y=man.pos[i*3+1],z=man.pos[i*3+2];let a=0,b=0,c=0;for(let k=0;k<4;k++){const w=man.sw[i*4+k]/255;if(!w)continue;const{m,t}=M[man.si[i*4+k]];a+=w*(m[0][0]*x+m[0][1]*y+m[0][2]*z+t[0]);b+=w*(m[1][0]*x+m[1][1]*y+m[1][2]*z+t[1]);c+=w*(m[2][0]*x+m[2][1]*y+m[2][2]*z+t[2])}o[i*3]=a;o[i*3+1]=b;o[i*3+2]=c}return o}
/* which joints carry a point of the skin, and which thickness it belongs to */
const HO=.2,HAND=['haL','haT','wrL','wrT'];/* how much one cell of outline counts against a point of the pose model */
const HEAD=['eaL','eaT','nose','eyL','eyT','moL','moT'];
function carriers(man,names){const J=man.joints,B=window.__cc3Body.axes,n=man.pos.length/3,on=new Array(n),gr=new Array(n),bone=new Uint8Array(n);
  for(let i=0;i<n;i++){const p=[man.pos[i*3],man.pos[i*3+1],man.pos[i*3+2]],w={},put=(j,k)=>{if(k>.02)w[j]=(w[j]||0)+k};let best=0;
    const along=(a,b)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];return cl((d[0]*(p[0]-a[0])+d[1]*(p[1]-a[1])+d[2]*(p[2]-a[2]))/(d[0]**2+d[1]**2+d[2]**2),0,1)};
    for(let k=0;k<4;k++){const s=man.sw[i*4+k]/255;if(!s)continue;const b=man.bones[man.si[i*4+k]],q=b[b.length-1]==='R'?'T':'L',S=b[b.length-1];if(s>best){best=s;bone[i]=man.si[i*4+k];gr[i]=/^(pelvis|sp5)$/.test(b)?'hip':/^sp[43]$/.test(b)?'waist':/^(sp2|chest|cl.)$/.test(b)?'rib':/^nk/.test(b)?'neck':b==='head'?'head':/^ua/.test(b)?'ua':/^fa/.test(b)?'fa':/^th1/.test(b)?'th1':/^th2/.test(b)?'th2':/^sh1/.test(b)?'sh1':/^sh2/.test(b)?'sh2':null}
      if(/^(pelvis|sp|chest)/.test(b)){const h=cl((p[1]-B.HIP[1])/(B.SHO[1]-B.HIP[1]),0,1)*3,f=x=>Math.max(0,1-Math.abs(h-x)),l=cl(.5+p[0]/(2*B.HIP[0]),0,1),l2=cl(.5+p[0]/(2*B.SHO[0]),0,1);put('hiL',s*f(0)*l);put('hiT',s*f(0)*(1-l));put('sp1',s*f(1));put('sp2',s*f(2));put('shL',s*f(3)*l2);put('shT',s*f(3)*(1-l2))}
      else if(b.startsWith('cl'))put('sh'+q,s);else if(b.startsWith('ua')){const u=along(J['sh'+S],J['el'+S]);put('sh'+q,s*(1-u));put('el'+q,s*u)}else if(b.startsWith('fa')){const u=along(J['el'+S],J['wr'+S]);put('el'+q,s*(1-u));put('wr'+q,s*u)}else if(b.startsWith('ha'))put('HANDS',s);
      else if(b.startsWith('th')){const u=along(J['hi'+S],J['kn'+S]);put('hi'+q,s*(1-u));put('kn'+q,s*u)}else if(b.startsWith('sh')){const u=along(J['kn'+S],J['an'+S]);put('kn'+q,s*(1-u));put('an'+q,s*u)}else if(b.startsWith('ft')){const h=cl((p[1]+8.36)/.91,0,1),u=cl((p[2]+.54)/1.9,0,1);put('an'+q,s*h*.7);put('he'+q,s*(1-h*.7)*(1-u));put('to'+q,s*(1-h*.7)*u)}else if(b.startsWith('toe'))put('to'+q,s);
      else if(b.startsWith('nk')){const u=along(J.nk1,J.head);put('nk',s*(1-u));put('HEAD',s*u)}else if(b==='head')put('HEAD',s)}
    on[i]=Object.entries(w)}
  return{on,gr,bone}}
const cam=(L,V,M,t)=>{const[x0,y0,x1,y1]=M.box,sx=M.mw/((x1-x0)*V.w),sy=M.mh/((y1-y0)*V.h),[ox,oy]=L.at(t),m=L.mid,R=L.R,f=L.s*L.D*L.zoom(t);return{sx,sy,R,scale:(P,i)=>f/(L.D-(R[2][0]*(P[i]-m[0])+R[2][1]*(P[i+1]-m[1])+R[2][2]*(P[i+2]-m[2]))),at:(P,i,o,j)=>{const a=P[i]-m[0],b=P[i+1]-m[1],c=P[i+2]-m[2],k=f/(L.D-(R[2][0]*a+R[2][1]*b+R[2][2]*c));o[j]=(ox+(R[0][0]*a+R[0][1]*b+R[0][2]*c)*k-x0*V.w)*sx;o[j+1]=(oy-(R[1][0]*a+R[1][1]*b+R[1][2]*c)*k-y0*V.h)*sy}}};
/* overlap of the figure and the golfer, 0..1, the middle frame of the swing */
function overlap(g,m){let a=0,b=0;for(let i=0;i<g.length;i++){const x=m[i]>127;if(x&&g[i])a++;if(x||g[i])b++}return b?a/b:0}
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[b.length>>1]:0};

async function refine({track,masks,club,tick=()=>{},rounds=13}){const F=window.__cc3Fit,C=window.__cc3Swing,B=window.__cc3Body,man=await B.load(),views=['fo','dtl'].filter(v=>track.views[v]&&masks[v]);if(!views.length)return null;
  const q=F.fit(track,{club:C.clubOf(club)[3]});if(!q)return null;const X=q.J,n=q.t.length,P=track.times,names=Object.keys(X),head=HEAD.filter(j=>X[j]),K=carriers(man),V=new Float32Array(man.pos.length),girth={};
  /* the outline of every frame that has one */
  const E={};for(const v of views){const M=masks[v];E[v]=q.t.map(t=>{const f=M.f.reduce((b,x)=>Math.abs(x.t-t)<Math.abs(b.t-t)?x:b);return f.m&&Math.abs(f.t-t)<.03?{m:f.m,d:edge(f.m,M.mw,M.mh)}:null})}
  let S=C.fitted(track,{club},q),fill=[];
  for(let k=0;k<=rounds;k++){const rows=q.t.map(()=>({})),rest={sp1:[],sp2:[],nk:[]},look=k===1||k===2||k===4||k===6||k===8,camR={fo:[],dtl:[]},LS={},all=[];fill=[];const lim=k<3?16:k<7?10:7;
    for(let i=0;i<n;i++){if(i%20===19){tick((k+i/n)/(rounds+1));await new Promise(r=>setTimeout(r,0))}const p=S.frames[i],r=B.rig(p,man.joints);if(!k){for(const j in rest)(X[j]=X[j]||[]).push(r.at[j])}
      const h=B.rig({...p,sp1:null,sp2:null,nk:null},man.joints);for(const j in rest)rest[j].push(h.at[j]);skin(man,r,V);
      if(k<10&&(i+k)%3)continue;
      for(const v of views){const e=E[v][i],M=masks[v],W=M.mw,H=M.mh;if(!e)continue;const c=cam(C.lens(S,track,v),track.views[v],M,q.t[i]),g=draw(man.idx,V,c.at,W,H),T=q.t[i];if(T>=P.address-.1&&T<=P.finish+.1)fill.push(overlap(g,e.m));if(k===rounds)continue;
        for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){const z=y*W+x;if(!g[z]||(g[z-1]&&g[z+1]&&g[z-W]&&g[z+W]))continue;
          const d=e.d[z]+.5;if(Math.abs(d)>16)continue;/* the way out of the figure here must be the way out of the golfer */
          let ax=0,ay=0;for(let b=-2;b<3;b++)for(let a=-2;a<3;a++)if(!g[z+b*W+a]){ax+=a;ay+=b}const al=Math.hypot(ax,ay);if(al<1)continue;let gx=e.d[z+2]-e.d[z-2],gy=e.d[z+2*W]-e.d[z-2*W];const gl=Math.hypot(gx,gy);if(gl<1.5)continue;gx/=gl;gy/=gl;if((gx*ax+gy*ay)/al<.6)continue;
          const u=g[z]-1,on=K.on[u],G=K.gr[u];const foot=/^(ft|toe)/.test(man.bones[K.bone[u]]);if(!foot&&Math.abs(d)>lim)continue;const s=c.scale(V,u*3)*c.sx,R=c.R,N=[0,1,2].map(a=>gx*R[0][a]-gy*R[1][a]),row={foot,n:N,d:-d/s,w:0,on,g:null};
          if(G){const b=r[man.bones[K.bone[u]]],q0=[0,1,2].map(a=>man.pos[u*3+a]-b.ro[a]),e1=b.rb[0][0]*q0[0]+b.rb[0][1]*q0[1]+b.rb[0][2]*q0[2],e2=b.rb[2][0]*q0[0]+b.rb[2][1]*q0[1]+b.rb[2][2]*q0[2],f=a=>N[0]*b.pb[a][0]+N[1]*b.pb[a][1]+N[2]*b.pb[a][2];row.g=G;row.a=e1*f(0)*.1;row.b=e2*f(2)*.1}
          all.push(row);row.i=i;if(look)camR[v].push({i,foot,u:[V[u*3],V[u*3+1],V[u*3+2]],gx,gy,d,sx:c.sx,sy:c.sy})}}}
    if(look&&all.length){for(const v of views)camR[v]=camR[v].map(e=>{const m=q.cams[v],p=F.project(m,e.i,e.u),l=Math.hypot(e.gx*e.sx,e.gy*e.sy)||1,nx=e.gx*e.sx/l,ny=e.gy*e.sy/l,t=-e.d/e.sx;return{i:e.i,foot:e.foot,p:e.u,x:p[0]+nx*t,y:p[1]+ny*t,nx,ny,w:HO/(.012*.012)/(1+(t/m.s/(e.foot?.1:.035))**2)}});q.look({cam:camR});S=C.fitted(track,{club},q);continue}
    if(k===rounds)break;
    /* thickness first: what is left over on both sides at once, over the whole swing. Round limbs get one number, the trunk, neck and head two */
    for(const r of all)if(r.g){const L=LS[r.g]=LS[r.g]||[0,0,0,0,0],w=1/(1+(r.d/.05)**2);L[0]+=w*r.a*r.a;L[1]+=w*r.a*r.b;L[2]+=w*r.b*r.b;L[3]+=w*r.a*r.d;L[4]+=w*r.b*r.d}
    const step={};for(const G in LS){const L=LS[G],g=girth[G]||(girth[G]=[1,1]),ridge=.06*(L[0]+L[2])+1e-3;let a,b;if(/^(ua|fa)$/.test(G)){a=b=(L[3]+L[4])/(L[0]+L[2]+2*L[1]+ridge)}else{const A=L[0]+ridge,D=L[2]+ridge,det=A*D-L[1]*L[1];a=(L[3]*D-L[4]*L[1])/det;b=(A*L[4]-L[1]*L[3])/det}
      const was=[...g],top=G==='head'?[.9,1.2]:/^(neck|ua|fa)$/.test(G)?[.9,1.4]:[.8,1.6];g[0]=cl(g[0]+a*.8,...top);g[1]=cl(g[1]+b*.8,...top);step[G]=[g[0]-was[0],g[1]-was[1]]}
    for(const r of all){const g=r.g&&step[r.g];if(g)r.d-=r.a*g[0]+r.b*g[1];/* a big gap is more often a sleeve, the club or a shadow than the body */r.w=HO/(.012*.012)/(1+(r.d/(r.foot?.1:.035))**2);
      r.at={};const on=[];r.hand=r.on.some(x=>x[0]==='HANDS');for(const[j,w]of r.on)if(j==='HEAD'){for(const h of head)on.push([h,w/head.length])}else if(j==='HANDS'){for(const h of HAND)on.push([h,w/4])}else on.push([j,w]);r.on=on.filter(([j])=>X[j]);for(const[j,w]of r.on){r.at[j]=X[j][r.i].slice();const s=head.includes(j)?Math.min(1,w*head.length):r.hand&&HAND.includes(j)?Math.min(1,w*4):w;if(s>.08)(rows[r.i][j]=rows[r.i][j]||[]).push([r,s])}}
    q.more({rows,rest},12);q.girth=girth;S=C.fitted(track,{club},q)}
  q.girth=girth;q.fill=Math.round(med(fill)*1000)/1000;return q}

/* ---------- kept in the track ---------- */
const r3=x=>Math.round(x*1000),r1=x=>Math.round(x*10);
function pack(q){const J={};for(const j in q.J)J[j]=q.J[j].flatMap(p=>p.map(r3));const cams={};for(const v in q.cams){const c=q.cams[v];cams[v]={side:c.side,yaw:+c.yaw.toFixed(5),pitch:+c.pitch.toFixed(5),D:+c.D.toFixed(4),s:+c.s.toFixed(3),w:c.w,h:c.h,ox:c.ox.map(r1),oy:c.oy.map(r1),z:c.z?c.z.map(x=>+x.toFixed(4)):undefined}}
  const g={};for(const k in q.girth)g[k]=q.girth[k].map(x=>+x.toFixed(3));return{v:2,t:q.t,J,cams,two:q.two,club:+q.club.toFixed(4),clubSeen:q.clubSeen,girth:g,err:q.err,fill:q.fill}}
function unpack(o){const J={};for(const j in o.J){const a=o.J[j],L=[];for(let i=0;i<a.length;i+=3)L.push([a[i]/1000,a[i+1]/1000,a[i+2]/1000]);J[j]=L}const cams={};for(const v in o.cams){const c={...o.cams[v]};c.ox=c.ox.map(x=>x/10);c.oy=c.oy.map(x=>x/10);c.R=globalThis.__cc3Fit.rows(c);cams[v]=c}return{...o,J,cams}}
(typeof window!=='undefined'?window:globalThis).__cc3Shape={refine,pack,unpack,draw,skin,edge,cam,overlap};
})();
