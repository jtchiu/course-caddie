#!/usr/bin/env python3
"""3D holes: the height files in app/data/terrain, their fit to the course maps, and the wiring of js/hole-3d.js.

Run from the repo root: python3 -I tests/test_hole_3d.py   (needs node 18+)
"""
import json, math, os, re, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app')
read = lambda p: open(os.path.join(APP, p), encoding='utf8').read()
src, ground = read('js/hole-3d.js'), read('js/ground.js')


def cut(a, b):
    i = ground.index(a)
    return ground[i:ground.index(b, i)]


# the app's own reader, run on every file
JS = 'const window={},dispatchEvent=()=>{};globalThis.CustomEvent=globalThis.CustomEvent||class{};const fs=require("fs");const fetch=async p=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(process.argv[1]+"/"+p,"utf8"))});\n' \
    + cut('const TERRAIN=', 'const usable=') + r'''
(async()=>{const C=JSON.parse(fs.readFileSync(process.argv[1]+'/data/courses.json','utf8')).courses,o={};
for(const id in TERRAIN){const c=C.find(x=>x.id===id),T=await terrain(id),g=groundOf(T);let k=0,n=0,out=0,G=[],tee=0,tn=0;
  const at=p=>treeAt(T,p[0],p[1]),mid=F=>[F.reduce((s,p)=>s+p[0],0)/F.length,F.reduce((s,p)=>s+p[1],0)/F.length];
  for(const F of c.features.green){const q=mid(F.p||F);if(q[0]<T.x0||q[0]>T.x0+T.step*(T.w-1)||q[1]<T.y0||q[1]>T.y0+T.step*(T.h-1))continue;n++;if(T.t&&at(q)>3)k++}
  for(const h of c.holes)for(const p of[h.pin,...h.line,...Object.values(h.tees)]){if(p[0]<T.x0||p[0]>T.x0+T.step*(T.w-1)||p[1]<T.y0||p[1]>T.y0+T.step*(T.h-1))out++;G.push(g(...p))}
  let tall=0;for(const t of T.t||[])if(t>tall)tall=t;
  o[id]={greens:n,covered:k,out,min:Math.min(...G),max:Math.max(...G),size:T.g.length===T.w*T.h&&(!T.t||T.t.length===T.w*T.h),bare:!T.t,tall:tall/2,far:g(1e6,1e6)}}
const T=await terrain('woodside'),h=C.find(c=>c.id==='woodside').holes[8],L=h.line;let n=0,k=0;
for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<d;s+=4){n++;if(treeAt(T,a[0]+(b[0]-a[0])*s/d,a[1]+(b[1]-a[1])*s/d)>5)k++}}
o.nine={share:k/n,len:L.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-L[i][0],p[1]-L[i][1]),0),yds:h.yds.Blue};
console.log(JSON.stringify(o))})()'''
r = subprocess.run(['node', '-e', JS, APP], capture_output=True, text=True)
assert r.returncode == 0, r.stderr
o = json.loads(r.stdout)
nine = o.pop('nine')
assert len(o) >= 29
assert [i for i in o if o[i]['bare']] == ['cabot-karoo'], 'its survey is older than the course, so only the ground is used'
for i, x in o.items():
    assert x['size'] and x['out'] == 0, (i, 'every tee, line point and pin is inside the height file')
    assert -2 <= x['min'] < x['max'] < 150 and math.isfinite(x['far']), (i, x)
    assert x['bare'] or 15 < x['tall'] < 50, (i, 'tallest tree in yards', x['tall'])
    assert x['covered'] <= .15 * x['greens'], (i, 'greens are open ground, so the map and the survey line up', x)
assert nine['share'] < .1, 'Woodside 9 runs down the opening in the trees'
assert abs(nine['len'] - nine['yds']) < 3, nine

page, nav, skill = read('index.html'), read('js/app-nav.js'), open(os.path.join(os.path.dirname(APP), 'SKILL.md'), encoding='utf8').read()
files = set(re.sub(r"['\s]", '', re.search(r"const TERRAIN=\{(.*?)\};", ground, re.S).group(1)).split(','))
names = {f'data/terrain/{f.split(":")[1]}.json' for f in files} | {'lib/three.min.js', 'js/three-load.js', 'js/hole-3d.js', 'js/ground.js'}
for f in names:
    assert os.path.exists(os.path.join(APP, f)), f
    assert f'`{f}`' in skill, f + ' is on the list of files setup publishes'
assert {f'data/terrain/{f}' for f in os.listdir(os.path.join(APP, 'data/terrain'))} == {n for n in names if 'terrain' in n}
assert page.index('src="js/ground.js"') < page.index('src="js/kit.js"') < page.index('src="js/three-load.js"') < page.index('src="js/hole-3d.js"') < page.index('src="js/app-nav.js"')
assert 'lib/three.min.js' not in page, 'the 3D library loads only when a 3D view opens'
assert "api('__cc3Hole')" in nav and 'flyH,ellPts' in page
print('ok')
