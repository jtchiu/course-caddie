#!/usr/bin/env python3
"""Hills and measured trees in club picks: landAt, onGround, treeHit, wayTree, lieAt and play in app/index.html, with js/ground.js on real survey files.

Run from the repo root: python3 -I tests/test_hills_trees.py   (needs node 18+)
"""
import json, os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app')
read = lambda p: open(os.path.join(APP, p), encoding='utf8').read()
src = read('index.html')


def cut(a, b):
    i = src.index(a)
    return src[i:src.index(b, i)]


code = (cut('function lerp(', '\n') + '\n' + cut('const dist=(a,b)', 'function typedData()') + cut('const TREEH=', '/* Tampa run: only the tee')
        + cut('function atTee(', '/* what a bad lie does'))
JS = r'''
const fs=require('fs'),APP=process.argv[1];globalThis.window=globalThis;globalThis.addEventListener=()=>{};globalThis.dispatchEvent=()=>{};
globalThis.fetch=async p=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(APP+'/'+p,'utf8'))});
eval(fs.readFileSync(APP+'/js/ground.js','utf8'));const G=globalThis.__ccGround;
const S={tee:'Blue'},E=(l,d)=>(l==='green'?2:l==='trees'?3.4:l==='rough'?2.9:2.7)+d/150,pinCost=()=>0;
''' + code + r'''
/* invented ground: a grid whose height and trees come from two functions, in yards */
const mk=(gf,tf,par=4,pin=[0,300])=>{const T={x0:-200,y0:-50,step:4,w:101,h:120,g:[],t:[]};for(let j=0;j<T.h;j++)for(let i=0;i<T.w;i++){const x=T.x0+4*i,y=T.y0+4*j;T.g.push(gf(x,y)/.0109361);T.t.push(2*(tf?tf(x,y):0))}
  const p=(a,b,c,d)=>{const q=[[a,b],[c,b],[c,d],[a,d]];return{p:q,b:bbox(q)}};
  return{line:[[0,0],pin],h:{par,pin,tees:{Blue:[0,0]}},f:{trees:[],water:[],sand:[],green:[p(pin[0]-12,pin[1]-12,pin[0]+12,pin[1]+12)],tee:[],fairway:[p(-17,60,17,pin[1]-20)]},woods:[],gz:G.groundOf(T),mt:tf?T:null}};
const seven={carry:160,la:45,ap:25,total:165,sample:[{carry:160,total:165,side:0,tside:0}],shots:[{carry:160,total:165,side:0,tside:0}],ell:{mx:0,my:165}},P=[0,170],B=[0,0],N=[0,1],o={};
const up10=(x,y)=>Math.max(0,Math.min(10,(y-60)/8)),flat=()=>0,at=H=>play(seven,B,N,H,P,seven.sample).ends[0][1];
o.flat=at(mk(flat));o.up=at(mk(up10));o.down=at(mk((x,y)=>-up10(x,y)));
const g=onGround(seven,B,N,mk(up10));o.club=[g.carry,g.total,g.up,g.ell.my,g.sample[0].carry,g.shots[0].carry,g.flat===seven];o.same=onGround(seven,B,N,{})===seven;
const wall=h=>(x,y)=>y>=88&&y<=100?h:0,thin=(x,y)=>y>=88&&y<90?40:0,hit=H=>play(seven,B,N,H,P,seven.sample).trouble;
o.low=hit(mk(flat,wall(15)));o.high=hit(mk(flat,wall(35)));o.thin=hit(mk(flat,thin));o.hill=hit(mk((x,y)=>y>80&&y<110?15:0,wall(15)));o.near=hit(mk(flat,(x,y)=>y>8&&y<30?30:0));o.noFly=hit({...mk(flat,wall(35)),noFly:true});
o.par3=play(seven,B,N,mk(flat,wall(35),3,P),P,seven.sample).trouble;
const w=mk(flat,wall(35),3,P);o.way=wayTree(B,P,w);o.open=wayTree(B,P,mk(flat,wall(15),3,P));
const L=mk(flat,(x,y)=>x>30&&x<60?20:0);o.lies=[lieAt([44,150],L),lieAt([24,150],L),lieAt([0,150],L),lieAt([-80,150],L)];
o.cost=play(seven,B,N,mk(up10,null,4,[0,300]),[0,300],seven.sample).e-play(seven,B,N,mk(flat,null,4,[0,300]),[0,300],seven.sample).e;
o.drop=[climb(-10,1),climb(-40,1)];o.z=[ballZ(96,160,25,150,10),ballZ(150,160,25,150,10),ballZ(0,160,25,150,10)];
(async()=>{const C=JSON.parse(fs.readFileSync(APP+'/data/courses.json','utf8')).courses;let n=0,bad=0,holes=0,off=0;
for(const id in G.TERRAIN){if(!G.usable(id))continue;const T=await G.terrain(id),c=C.find(x=>x.id===id);
  for(const h of c.holes){holes++;const H={h,line:h.line,gz:G.groundOf(T),mt:T};if(!openLine(T,h.line)){off++;continue}if(h.par===3)for(const t in h.tees){n++;if(wayTree(h.tees[t],h.pin,H))bad++}}}
o.real={n,bad,holes,off};await G.terrain('cabot-karoo');o.karoo=[G.picks('cabot-karoo'),!!G.picks('woodside'),G.picks('squeeze')];console.log(JSON.stringify(o))})()'''
r = subprocess.run(['node', '-e', JS, APP], capture_output=True, text=True)
assert r.returncode == 0, r.stderr
o = json.loads(r.stdout)
near = lambda a, b, t=1: abs(a - b) <= t
assert near(o['flat'], 165, 1e-6), 'flat ground changes nothing'
assert near(o['up'], 155), ('landing at 45 degrees, 30 ft up costs about 10 yds', o['up'])
assert near(o['down'], 175), o['down']
assert near(o['club'][0], 150) and near(o['club'][1], 155) and near(o['club'][2], -10) and near(o['club'][3], 155) and near(o['club'][5], 150), o['club']
assert o['club'][4] == 160 and o['club'][6], 'sample stays as hit, so no shot is moved twice'
assert o['same'], 'no survey: the same club back'
assert o['low'] == 0 and o['high'] == 1, 'a 45 ft tree is cleared at the top of the flight, a 105 ft one is not'
assert o['thin'] == 0 and o['near'] == 0, 'a single twig, or trees right at the tee, never block'
assert o['hill'] == 1, 'the same 45 ft trees on a 45 ft hill do'
assert o['noFly'] == 0 and o['par3'] == 1
assert o['way'] and near(o['way']['t'], 35, .1) and o['open'] is None
assert o['lies'] == ['trees', 'rough', 'fairway', 'trees'], ('measured crowns, open rough, fairway, and far off the line', o['lies'])
assert o['cost'] > .05, 'a shot that finishes shorter leaves a longer one'
assert -10 < o['drop'][0] < -9 and -34 < o['drop'][1] < -30, 'a long drop adds less per foot'
assert o['z'][0] > 25 and near(o['z'][1], 10, 1e-6) and near(o['z'][2], 0, 1e-6), o['z']
assert o['real']['n'] > 350 and o['real']['bad'] <= .03 * o['real']['n'], ('par 3s are open from their tees on the real surveys', o['real'])
assert o['real']['off'] <= .05 * o['real']['holes'], o['real']
assert o['karoo'][0] is None and o['karoo'][1] and o['karoo'][2] is None, 'Karoo was rebuilt after its survey'

sig = src[src.index('for(const f of[gpHole'):][:420]
for f in ('landAt', 'onGround', 'wayTree', 'underTree', 'rise'):
    assert f in sig, f + ': a saved plan is worked out again when it changes'
assert src.index('js/offline.js') < src.index('js/ground.js') < src.index('<script>\n{')
for p in ('js/research.js', 'js/par4-plan.js', 'js/welcome.js'):
    assert '__ccGround?.sig(' in read(p), p + ' keeps no plan made before the heights came in'
skill = open(os.path.join(os.path.dirname(APP), 'SKILL.md'), encoding='utf8').read()
assert '`js/ground.js`' in skill
print('ok')
