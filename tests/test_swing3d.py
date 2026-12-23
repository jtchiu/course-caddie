#!/usr/bin/env python3
"""3D swing: the maths in js/swing3d-core.js on a made-up golfer, the clubface model in js/swing3d-face.js on made-up shots,
which stroke the putting log points at, and the wiring.

Run from the repo root: python3 -I tests/test_swing3d.py   (needs node 18+)
"""
import json, os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app')
read = lambda p: open(os.path.join(APP, p), encoding='utf8').read()

JS = r'''
const A=process.argv[1];for(const f of['swing3d-fit','swing3d-core','swing3d-face','swing3d-putt'])require(A+'/js/'+f+'.js');const C=globalThis.__cc3Swing,F=globalThis.__cc3Face,P=globalThis.__cc3Putt,o={};
/* a golfer who moves the head `head` metres off the ball, seen face on and down the line; s = clip speed, k = pixels a metre */
const ease=(v,a,b)=>{const k=Math.max(0,Math.min(1,(v-a)/(b-a)));return k*k*(3-2*k)};
function clip({head=0,s=1,k=200,drop=0}={}){const T={address:1*s,top:1.8*s,impact:2.08*s,finish:2.7*s},views={fo:[],dtl:[]};
  for(let t=0;t<=3.2*s;t+=s/30){const b=ease(t,T.address,T.top),d=ease(t,T.top,T.impact),f=ease(t,T.impact,T.finish),a=(b*172-d*172-f*172)*Math.PI/180,m=b*(1-d*.2)*(1-f),hx=-head*m,hy=-drop*d*(1-f),turn=(90*b-100*d-70*f)*Math.PI/180;
    const sh=[hx,1.36+hy,.12],q=[Math.cos(turn)*.18,0,-Math.sin(turn)*.18],r=.62,hand=[sh[0]-Math.sin(a)*r*.95,sh[1]-Math.cos(a)*r,sh[2]+.3];
    const J={0:[hx,1.62+hy,.34],7:[hx+.07,1.62+hy,.22],8:[hx-.07,1.62+hy,.22],11:[sh[0]+q[0],sh[1],sh[2]+q[2]],12:[sh[0]-q[0],sh[1],sh[2]-q[2]],15:hand,16:[hand[0]-.03,hand[1]-.04,hand[2]],23:[.1,.95,-.1],24:[-.1,.95,-.1],25:[.16,.52,.08],26:[-.16,.52,.08],27:[.2,.09,0],28:[-.2,.09,0],29:[.2,.03,-.05],30:[-.2,.03,-.05],31:[.22,.02,.18],32:[-.22,.02,.18]};
    J[13]=J[11].map((v,i)=>(v+hand[i])/2);J[14]=J[12].map((v,i)=>(v+hand[i])/2);J[19]=J[15];J[20]=J[16];
    for(const v of['fo','dtl']){const p=[],w=[];for(let i=0;i<33;i++){const j=J[i]||J[0],x=v==='fo'?j[0]:j[2],z=v==='fo'?-j[2]:j[0];p[i]=[500+x*k,900-j[1]*k,0,1];w[i]=[x,-j[1],z]}views[v].push(C.pack(t,p,w,v))}}
  const V={};for(const v in views)V[v]={w:1000,h:1000,f:views[v]};return{v:1,hand:'R',times:T,views:V}}
const still=C.build(clip(),{club:'7Iron'}),mover=C.build(clip({head:.12,drop:.08}),{club:'7Iron'}),g=C.change(mover,'head');
o.still=C.measure(still,'head').now;o.head=C.measure(mover,'head',g);o.tall=C.measure(mover,'tall',C.change(mover,'tall'));o.rough=[C.measure(mover,'turn'),C.measure(mover,'lead')];
o.times=[1,2,4].map(s=>{const T=clip({s});const q=C.times(T.views.fo,'fo');return q&&[(q.top-T.times.top)/s,(q.impact-T.times.impact)/s]});
/* after the ball is gone the change lets go: both figures end alike */
const e=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));const T=mover.times;o.end=e(C.pose(mover,T.finish).head,C.pose(g,T.finish).head);o.grip=e(C.pose(mover,T.impact).clubhead,C.pose(g,T.impact).clubhead);
let bad=0;for(const id in C.MOVES)for(const S of[still,mover]){const N=C.change(S,id);for(const f of N.frames)for(const k in f)if(Array.isArray(f[k])&&f[k].some(x=>!isFinite(x)))bad++}o.bad=bad;
/* matching the video: every drawn joint, seen from the fitted camera, lands on the filmed joint, all through the swing */
const vid=clip({head:.12}),VS=C.build(vid,{club:'7Iron'}),miss={};for(const v of['fo','dtl']){const L=C.lens(VS,vid,v),E=[];for(const f of VS.frames){if(f.t<T.address||f.t>T.finish)continue;const row=vid.views[v].f.find(r=>r[0]===f.t),[ox,oy]=L.at(f.t);
  for(const[j,p]of[['shL',11],['shT',12],['elL',13],['elT',14],['hipL',23],['hipT',24],['knL',25],['knT',26],['anL',27],['anT',28],['nose',0]]){const d=f[j].map((x,i)=>x-L.mid[i]),q=L.R.map(a=>a[0]*d[0]+a[1]*d[1]+a[2]*d[2]),k=L.s*L.D/(L.D-q[2]),c=1+4*C.PTS.indexOf(p);E.push(Math.hypot(ox+q[0]*k-row[c]/10,oy-q[1]*k-row[c+1]/10))}}E.sort((a,b)=>a-b);miss[v]=[E[E.length>>1],E[Math.floor(E.length*.9)]]}
o.miss=miss;/* nothing changed = the fitted swing itself, and a pose between two frames stays between them */
const mv=C.change(VS,'head',0);o.same=Math.max(...VS.frames.map((f,i)=>e(f.wrL,mv.frames[i].wrL)));
/* the club: marks on the video pull it to where it was seen */
const mk0=clip();mk0.views.fo.club=[[mk0.views.fo.f[30][0],620,700,1]];mk0.views.dtl.club=[[mk0.views.dtl.f[30][0],700,760,1]];o.club=[VS.clubSeen,C.build(mk0,{club:'7Iron'}).clubSeen];
const one=clip({head:.12});delete one.views.fo;const D=C.build(one,{club:'7Iron'});o.one=[C.measure(D,'sway'),C.measure(D,'hips')!=null];
const B={address:0,top:2,impact:3,finish:5};o.sync=['address','top','impact','finish'].map(k=>C.sync(T,B,T[k])-B[k]);
o.words=['Chest stops, arms stop','Stay tall to the ball','Keep my head still','Do not early extend','Square the face'].map(say=>C.moveOf({say}));o.given=C.moveOf({say:'Feel the wall',move:'hips'});
o.moves=Object.keys(C.MOVES);
/* clubface: shots made with a known rule come back as that rule; one bad shot does not change the club */
let r=7;const rnd=()=>(r=(r*16807)%2147483647)/2147483647-.5,mk=n=>Array.from({length:n},()=>{const f=rnd()*10,p=rnd()*8,s=1.7*f-.5*p;return{faceAngle:f,clubPath:p,launchDir:.82*f+.18*p,carry:160,carrySide:160*Math.tan(s*Math.PI/180),maxHeight:25}});
const M=F.fit([...mk(120),{faceAngle:2,clubPath:1,launchDir:2,carry:40,carrySide:60}]);o.fit=[M.n,...M.dir,...M.side,M.r2];o.few=F.fit(mk(3));o.fl=[F.flight(M,0,0),F.flight(M,4,0),F.flight(M,0,4)];o.pt=[F.point(M,o.fl[1],0),F.point(M,o.fl[1],1),Math.max(...Array.from({length:50},(_,i)=>F.point(M,o.fl[1],i/50)[1]))];
const q=(ft,sp,ln,n)=>Array(n).fill({ft,sp,ln,in:false});o.putt=[P.pick(q(30,'short',null,6)),P.pick(q(30,'long',null,6)),P.pick(q(5,null,'right',6)),P.pick([])].map(x=>x&&x.id);
o.ex=Object.values(P.F).every(f=>[f.bad,f.good].every(x=>{const S=C.example(x);return S.frames.every(p=>p.clubhead.every(isFinite)&&Math.abs(Math.hypot(...p.clubhead.map((v,i)=>v-p.grip[i]))-S.club)<.02)}));
console.log(JSON.stringify(o))'''
r = subprocess.run(['node', '-e', JS, APP], capture_output=True, text=True)
assert r.returncode == 0, r.stderr
o = json.loads(r.stdout)
print(json.dumps(o)[:1500])
assert o['still'] <= .5, 'a head that stays put measures as still'
assert 3 <= o['head']['now'] <= 7 and o['head']['after'] <= .5, 'about 5 inches of head movement, gone in the after swing'
assert 2.5 <= o['tall']['now'] <= 4 and o['tall']['after'] <= .5
assert o['rough'] == [None, None], 'numbers video cannot give are not shown'
assert all(t and abs(t[0]) < .1 and abs(t[1]) < .07 for t in o['times']), ('top and impact at any clip speed', o['times'])
assert o['end'] < .03 and o['grip'] < .1 and o['bad'] == 0
for v, (half, most) in o['miss'].items():
    assert half < 6 and most < 20, ('the figure sits on the golfer, in pixels of a 200 px a metre picture', v, half, most)
assert o['same'] < 1e-6 and o['club'] == [False, True]
assert o['one'] == [None, True], 'one camera shows only what it can see'
assert max(map(abs, o['sync'])) < 1e-9
assert o['words'] == ['arms', 'tall', 'head', 'hips', None] and o['given'] == 'hips'
n, df, dp, sf, sp, r2 = o['fit']
assert n == 120 and abs(df - .82) < .02 and abs(dp - .18) < .02 and abs(sf - 1.7) < .05 and abs(sp + .5) < .05 and r2 > .98
assert o['few'] is None and abs(o['fl'][0]['end']) < 1e-9
assert o['fl'][1]['dir'] > 3 and o['fl'][1]['curve'] > 0, 'a face pointing right of the path starts right and curves right'
assert o['fl'][2]['dir'] > 0 > o['fl'][2]['curve'], 'a path to the right with a square face starts right and curves back'
assert o['pt'][0] == [0, 0, 0] and abs(o['pt'][1][2] - o['fl'][1]['end']) < 1e-6 and abs(o['pt'][2] - 25) < .1
assert o['putt'] == ['decel', 'long', 'head', None] and o['ex']

OUT = r'''
/* the outline: a thicker golfer whose lower back is rounder than the joints alone say; the figure must grow and bend to fill the picture */
const A=process.argv[1],fs=require('fs');global.window=globalThis;for(const f of['fit','core','body','shape'])require(A+'/js/swing3d-'+f+'.js');global.fetch=async u=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(A+'/'+u))});
const C=__cc3Swing,B=__cc3Body,H=__cc3Shape;CLIP
(async()=>{const man=await B.load(),tr=clip();for(const v in tr.views)tr.views[v].f=tr.views[v].f.filter(r=>r[0]>1.4&&r[0]<2.4);tr.times={address:1.45,top:1.8,impact:2.08,finish:2.35};
 const S=C.build(tr,{club:'7Iron'}),V=new Float32Array(man.pos.length),masks={},G={};for(const g of['hip','waist','rib','ua','fa','th1','th2','sh1','sh2'])G[g]=[1.3,1.3];
 for(const v in tr.views){const M=masks[v]={box:[.2,.45,.8,.95],mw:180,mh:150,f:[]},L=C.lens(S,tr,v);for(const f of S.frames){H.skin(man,B.rig({...f,girth:G},man.joints),V);M.f.push({t:f.t,m:H.draw(man.idx,V,H.cam(L,tr.views[v],M,f.t).at,180,150).map(x=>x?255:0)})}}
 const plain=await H.refine({track:tr,masks,club:'7Iron',rounds:0}),q=await H.refine({track:tr,masks,club:'7Iron',rounds:7});const T={...tr,solved:JSON.parse(JSON.stringify(H.pack(q)))},N=C.build(T,{club:'7Iron'}),u=H.unpack(T.solved);
 const far=Math.max(...Object.keys(q.J).filter(j=>u.J[j]).flatMap(j=>q.J[j].map((p,i)=>Math.hypot(...p.map((x,k)=>x-u.J[j][i][k]))))),e=H.edge(Uint8Array.from({length:81},(_,i)=>i%9>2&&i%9<6&&i>26&&i<54?255:0),9,9);
 console.log(JSON.stringify({before:plain.fill,after:q.fill,th:q.girth.th2,far,edge:[e[40],e[37]],sp:!!N.frames[3].sp1&&N.fill===q.fill,dots:(q.puff||[[]])[0].length,puff:JSON.stringify(u.puff)===JSON.stringify(q.puff),raw:q.raw,ok:N.frames.every(f=>f.sp1.every(isFinite)&&f.clubhead.every(isFinite))}))})()'''.replace('CLIP', JS[JS.index('const ease='):JS.index('const still=')])
r = subprocess.run(['node', '-e', OUT, APP], capture_output=True, text=True)
assert r.returncode == 0, r.stderr
w = json.loads(r.stdout)
print(r.stdout.strip())
assert w['after'] > w['before'] + .02 and w['after'] > .95, 'the outline pulls the figure onto the golfer'
assert 1.1 < w['th'][0] < 1.5 and w['far'] < .002 and w['dots'] == 240 and w['puff'] and w['sp'] and w['ok']
assert abs(w['edge'][0] + 1.5) < .01 and abs(w['edge'][1] - 1.5) < .51, 'distance to the edge, minus inside'

HEAD = r'''
/* the face is guessed on the wrong side after the ball is gone: the head must still turn once, smoothly, and end up looking at the target */
const A=process.argv[1];for(const f of['fit','core'])require(A+'/js/swing3d-'+f+'.js');const C=__cc3Swing,FT=__cc3Fit;CLIP
const tr=clip(),P=tr.times;for(const v in tr.views)for(const r of tr.views[v].f)if(r[0]>P.impact+.1){const c=p=>1+4*C.PTS.indexOf(p),m=(r[c(7)]+r[c(8)])/2,s=r[0]>P.impact+.3?-1:1;r[c(0)]=m+s*200}
const q=FT.fit(tr,{club:.89}),dir=i=>{const m=q.J.eaL[i].map((x,k)=>(x+q.J.eaT[i][k])/2),d=q.J.nose[i].map((x,k)=>x-m[k]),l=Math.hypot(...d);return d.map(x=>x/l)};let most=0;for(let i=1;i<q.t.length;i++)most=Math.max(most,Math.acos(Math.min(1,dir(i).reduce((s,x,k)=>s+x*dir(i-1)[k],0)))*57.3);
const near=t=>q.t.reduce((b,x,i)=>Math.abs(x-t)<Math.abs(q.t[b]-t)?i:b,0);console.log(JSON.stringify({most,start:dir(near(P.address)),end:dir(near(P.finish))}))'''.replace('CLIP', JS[JS.index('const ease='):JS.index('const still=')])
r = subprocess.run(['node', '-e', HEAD, APP], capture_output=True, text=True)
assert r.returncode == 0, r.stderr
h = json.loads(r.stdout)
print(r.stdout.strip())
assert h['most'] < 25, 'the head never flips from one frame to the next'
assert h['start'][1] < -.5 and h['end'][0] > .9, 'down at the ball, then at the target'

SMOOTH = r"""
/* smoothing: noise goes, a real change of speed stays; and no limb or club jumps from one frame to the next */
globalThis.window=globalThis;const A=process.argv[1];for(const f of['fit','core','body'])require(A+'/js/swing3d-'+f+'.js');const fs=require('fs'),C=__cc3Swing,FT=__cc3Fit,B=__cc3Body;global.document={baseURI:'http://x/'};global.fetch=async u=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(A+'/'+u))});CLIP
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647-.5,n=80,real=Array.from({length:n},(_,i)=>Math.tanh((i-40)/6)),noisy=real.map(v=>v+rnd()*.06),k=real.map(()=>4),out=FT.line(noisy,k),rough=a=>a.slice(2).reduce((s,v,i)=>s+Math.abs(v-2*a[i+1]+a[i]),0);
(async()=>{const man=await B.load(),tr=clip({drop:.06}),S=C.build(tr,{club:'7Iron'});B.limbs(S);const R=S.frames.map(f=>B.rig(f,man.joints)),un=m=>[0,1,2].map(c=>{const v=m.map(r=>r[c]),l=Math.hypot(...v);return v.map(x=>x/l)});let most=0,who='';for(const b of man.bones){if(!/^(ua|fa|ha|th|sh|ft)/.test(b))continue;for(let i=1;i<R.length;i++){const p=un(R[i-1][b].m),q=un(R[i][b].m);let t=0;for(let c=0;c<3;c++)for(let j=0;j<3;j++)t+=p[c][j]*q[c][j];const a=Math.acos(Math.max(-1,Math.min(1,(t-1)/2)))*57.3;if(a>most){most=a;who=b}}}
 console.log(JSON.stringify({err:Math.max(...out.map((v,i)=>Math.abs(v-real[i]))),noise:rough(noisy)/rough(out),most,who}))})()""".replace('CLIP', JS[JS.index('const ease='):JS.index('const still=')])
r = subprocess.run(['node', '-e', SMOOTH, APP], capture_output=True, text=True)
assert r.returncode == 0, r.stderr
s = json.loads(r.stdout)
print(r.stdout.strip())
assert s['err'] < .04 and s['noise'] > 3
assert s['most'] < 75, 'no arm, hand or leg spins round in one frame'

COACH = r"""
/* the coaching steps: from the note, in swing order, each at the moment the change is biggest, and nothing the video cannot show */
const A=process.argv[1];for(const f of['fit','core','coach'])require(A+'/js/swing3d-'+f+'.js');const C=__cc3Swing,K=__cc3Coach;CLIP
const S=C.build(clip({head:.12,drop:.08}),{club:'7Iron'}),P=S.times,note={id:'a',date:'2026-01-02',club:'Driver',findings:[{pos:'impact',t:2.1,cue:'Square face, same path',text:'Open.',better:'Start line.',conf:'likely'},{pos:'downswing',t:1.9,cue:'Stay tall to the ball',text:'Head drops.',better:'Same height.',conf:'watch'}],
  thoughts:[{pos:'downswing',say:'Stay tall to the ball',why:'Level.'}],drills:[{name:'Start-line drill',for:'Open face',how:'Hit 10.',goal:'6 of 10'}],strengths:[{pos:'finish',text:'Balanced.'}],next:'Film closer.'};
const other={id:'b',date:'2026-01-01',club:'7Iron',drills:[{name:'Level-head drill',for:'Head dropping',how:'Film it.',goal:'7 of 10'}]},L=K.plan(S,note,[note,other]),bare=K.plan(S,{id:'c',club:'7Iron'},[]);
console.log(JSON.stringify({P,L:L.map(({after,...x})=>x),bare:bare.map(x=>[x.kind,x.move])}))""".replace('CLIP', JS[JS.index('const ease='):JS.index('const still=')])
r = subprocess.run(['node', '-e', COACH, APP], capture_output=True, text=True)
assert r.returncode == 0, r.stderr
k = json.loads(r.stdout)
tall, face, keep = k['L']
assert [x['id'] for x in k['L'][:2]] == ['tall', 'face'] and keep['kind'] == 'keep' and keep['good'] == ['Balanced.']
assert tall['move'] == 'tall' and tall['mark'] == 'head' and k['P']['top'] < tall['t'] <= k['P']['impact'] + .001 and tall['from'] <= tall['t'] <= tall['to']
assert tall['why'] == 'Level.' and tall['better'] == 'Same height.' and tall['drill']['club'] == '7Iron' and tall['drill']['goal'] == '', 'a borrowed drill says whose it is and leaves its goal behind'
assert face['move'] is None and face['mark'] is None and face['main'] and face['drill']['goal'] == '6 of 10', 'no green figure for the clubface'
assert k['bare'] and k['bare'][0][1] and k['bare'][-1][0] == 'keep', 'a video without notes is still coached'

page, nav, skill, coach = read('index.html'), read('js/app-nav.js'), open(os.path.join(os.path.dirname(APP), 'SKILL.md'), encoding='utf8').read(), read('js/swing-coach.js')
order = ['js/kit.js', 'js/three-load.js', 'js/swing3d-fit.js', 'js/swing3d-core.js', 'js/swing3d-body.js', 'js/swing3d-shape.js', 'js/swing3d-track.js', 'js/swing3d-coach.js', 'js/swing3d.js', 'js/swing3d-putt.js', 'js/swing3d-face.js', 'js/app-nav.js']
at = [page.index(f'"{f}"') for f in order]
assert at == sorted(at)
for f in order + ['lib/body/golfer.json'] + ['lib/pose/' + x for x in os.listdir(os.path.join(APP, 'lib/pose'))]:
    assert os.path.exists(os.path.join(APP, f)) and f'`{f}`' in skill, f + ' is on the list of files setup publishes'
assert 'lib/pose' not in page, 'the body reader loads only when a swing is read'
import base64
g = json.loads(read('lib/body/golfer.json'))
n, tri = g['n'], sum(p[3] for p in g['parts'])
size = {k: len(base64.b64decode(g[k])) for k in ('pos', 'idx', 'si', 'sw')}
assert size == {'pos': n * 6, 'idx': tri * 6, 'si': n * 4, 'sw': n * 4} and sum(p[2] for p in g['parts']) == n and 'CC0' in g['licence']
assert max(base64.b64decode(g['si'])) < len(g['bones'])
assert all(f"api('{x}')" in nav for x in ['__cc33', '__cc3Face', '__cc3Putt'])
assert 'flush(t,e){this.j=[];' in read('lib/pose/vision_bundle.mjs'), 'the body reader sends nothing to its maker'
block = coach[coach.index('const MOVE={'):coach.index('};', coach.index('const MOVE={'))]
assert all(f'{m}:' in block for m in o['moves']), 'the critique can name every change the model shows'
print('ok')
