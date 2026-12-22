#!/usr/bin/env python3
"""Club distances from a bad lie on a mapped hole: lieK and lieClub in app/index.html.

Run from the repo root: python3 -I tests/test_lie_clubs.py   (needs node)
"""
import json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app')
src = open(os.path.join(APP, 'index.html'), encoding='utf8').read()
code = src[src.index('const LIEK='):src.index('function optimize(){')]
JS = code + r'''
const S={typed:null};let at='rough';const lieAt=()=>at;
const map={generic:false},gen={generic:true},typ={typed:true,generic:true},o={};
for(const l of['fairway','tee','rough','sand','trees']){at=l;o[l]=lieK([0,0],map,false)}
at='rough';o.onTee=lieK([0,0],map,true);o.generic=lieK([0,0],gen,false);
S.typed={lie:'trees'};o.typedTrees=lieK([0,0],typ,false);S.typed={lie:'fairway'};o.typedFw=lieK([0,0],typ,false);
const c={id:'7Iron',carry:160,total:170,ell:{mx:2,my:170,r1:5,r2:6,ang:0},sample:[{carry:160,total:170,side:2,tside:4,w:1}]};c.shots=c.sample;
o.club=lieClub(c,[.94,1.15]);o.kept=c.total;console.log(JSON.stringify(o));
'''
r = subprocess.run(['node', '-e', JS], capture_output=True, text=True)
assert r.returncode == 0, r.stderr
o = json.loads(r.stdout)
assert o['fairway'] is None and o['tee'] is None and o['onTee'] is None, 'a good lie changes nothing'
assert o['generic'] is None, 'a generic hole has an invented fairway, so no lie is read from it'
assert o['rough'] == [.94, 1.15] and o['sand'] == [.88, 1.25]
assert o['trees'] == o['rough'], 'trees on a map count as rough'
assert o['typedTrees'] == [.75, 1.4] and o['typedFw'] is None
c = o['club']
assert abs(c['total'] - 159.8) < 1e-6 and abs(c['carry'] - 150.4) < 1e-6 and c['lk'] == .94
assert abs(c['sample'][0]['total'] - 159.8) < 1e-6 and abs(c['sample'][0]['tside'] - 4.6) < 1e-6
assert o['kept'] == 170, 'the bag itself is untouched'
body = src[src.index('function optimize(){'):]
assert body.index('lied(CL.full)') < body.index('partial:true'), 'partials are built after the lie, so they are not cut short twice'
qp = open(os.path.join(APP, 'js/quick-pos.js'), encoding='utf8').read()
assert re.search(r'/\(r\.club\.lk\|\|1\)', qp), 'auto-place must not take the lie off a second time'
print('ok')
