#!/usr/bin/env python3
"""Tee shots and trees: treeHit, wayIn and play in app/index.html, plus which par 4s js/par4-plan.js covers.

Run from the repo root: python3 -I tests/test_tee_trees.py   (needs node)
An invented hole: 200 yds north, then 150 yds east, with woods filling the corner.
"""
import json, os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app')
src = open(os.path.join(APP, 'index.html'), encoding='utf8').read()


def cut(a, b):
    i = src.index(a)
    return src[i:src.index(b, i)]


code = (cut('const dist=(a,b)', '/* What a point lies on.') + cut('const TREEH=', '/* Tampa run: only the tee')
        + cut('function atTee(', '/* what a bad lie does'))
JS = r'''
const S={tee:'Blue'},E=(l,d)=>(l==='green'?2:l==='trees'?3.4:l==='rough'?2.9:2.7)+d/150,pinCost=()=>0;
const F=p=>({p,b:bbox(p)}),box=(a,b,c,d)=>F([[a,b],[c,b],[c,d],[a,d]]);
const mk=(trees,generic,geo)=>{const H={generic:!!generic,line:[[0,0],[0,200],[150,200]],h:{par:4,pin:[150,200],tees:{Blue:[0,0]}},f:{trees,water:[],sand:[],green:[box(140,190,160,210)],tee:[],fairway:[box(-17,120,17,215)]}};H.woods=woodsFor({features:generic?null:1,geo},H.h.line?H.h:{line:H.line},H.f);return H};
function lieAt(p,H){for(const k of['green','fairway','trees'])for(const G of H.f[k])if(inPoly(p,G))return k;return'rough'}
''' + code + r'''
const aim=t=>({...mk([]),woods:t}),P=[150,200],B=[0,0],u=[.6,.8],woods=[box(40,40,125,170)],H=mk(woods),open=mk([]),gen=mk(woods,1),o={};
const drv=[{carry:240,total:250,side:0,tside:0}],lay=[{carry:190,total:200,side:0,tside:0}];
o.cutWoods=play({},B,u,H,P,drv);o.cutOpen=play({},B,u,open,P,drv);o.cutGen=play({},B,u,gen,P,drv);
o.corner=play({},B,[0,1],H,P,lay);o.cornerOpen=play({},B,[0,1],open,P,lay);
o.short=play({},B,[0,1],H,P,[{carry:120,total:130,side:0,tside:0}]);o.shortOpen=play({},B,[0,1],open,P,[{carry:120,total:130,side:0,tside:0}]);
o.fairwayShot=play({},[0,150],[1,0],H,P,drv);
o.drawn=mk(woods,0,'imagery').woods.length;o.onLine=mk([box(-10,60,10,130)]).woods.length;o.graze=mk([box(-10,170,10,190)]).woods.length;o.real=H.woods.length;
o.peak=flyH(144,240);o.low=flyH(40,240);o.end=flyH(240,240);
o.mid=treeHit(B,[0,240],aim([box(-10,135,10,150)]));o.near=treeHit(B,[0,240],aim([box(-10,50,10,60)]));
console.log(JSON.stringify(o))'''
r = subprocess.run(['node', '-e', JS], capture_output=True, text=True)
assert r.returncode == 0, r.stderr
o = json.loads(r.stdout)
assert o['cutWoods']['trouble'] == 1 and o['cutWoods']['ends'][0][1] < 60, 'a driver at the green through the woods stops where it goes in'
assert o['cutWoods']['e'] > o['corner']['e'], 'so the corner is the better play'
assert o['cutOpen']['trouble'] == 0 and o['cutOpen']['e'] < o['cornerOpen']['e'], 'with no traced trees the short cut still wins'
assert o['cutGen']['e'] == o['cutOpen']['e'], 'a generic hole is never blocked'
assert abs(o['corner']['e'] - o['cornerOpen']['e']) < 1e-9, 'a clear way in from the corner costs nothing extra'
assert o['short']['e'] > o['shortOpen']['e'] + .25, 'short of the corner the next shot has to go round'
assert o['fairwayShot']['trouble'] == 0, 'only tee shots are checked'
assert o['peak'] > 26 and o['low'] < 15 and abs(o['end']) < 1e-9
assert o['mid'] is None, 'trees under the top of the flight are cleared'
assert o['near'] and abs(o['near'][1] - 50) <= 5, 'trees near the tee are not'
assert o['real'] == 1 and o['drawn'] == 0 and o['onLine'] == 0 and o['graze'] == 1, 'outlines from a drawing, or on the hole line itself, are not trusted'
sig = src[src.index('for(const f of[gpHole'):]
assert 'treeHit' in sig[:300] and 'wayIn' in sig[:300], 'a saved plan is worked out again when these change'
nav = open(os.path.join(APP, 'js/app-nav.js'), encoding='utf8').read()
assert "api('__ccPar4')" in nav and 'js/par4-plan.js' in src
print('ok')
