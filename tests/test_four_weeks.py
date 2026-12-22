#!/usr/bin/env python3
"""Four-week focus, putting at home, play a course and shot routine: the pure parts.

Run from the repo root: python3 -I tests/test_four_weeks.py   (needs node). Made-up numbers only.
"""
import json, os, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app/js')


def js(file, expr):
    src = open(os.path.join(APP, file), encoding='utf-8').read() + f"\nconst G=globalThis,C=G.__ccFourCalc||G.__ccHomeCalc||G.__ccGameCalc||G.__ccRoutineCalc;process.stdout.write(JSON.stringify({expr}))"
    return json.loads(subprocess.run(['node', '-e', src], capture_output=True, text=True, check=True).stdout)


four = lambda e: js('four-weeks.js', e)
ids = lambda o: [x['id'] for x in four(f'C.rank({json.dumps(o)})')]
# the double check decides first, then the biggest leak; only places the golfer can use
assert ids(dict(main=dict(k='putt', n=8, of=12, what='three-putts'), save=dict(app=3, putt=1), places=['home', 'sim', 'green']))[:3] == ['lag', 'home', 'ladder']
assert ids(dict(main=dict(k='putt', n=8, of=12, what='x'), save={}, places=['home', 'sim']))[0] == 'home'
assert ids(dict(main=None, save=dict(tee=.6, putt=6.7), places=['sim']))[0] == 'gate'
assert ids(dict(main=None, save=dict(putt=6.7), places=['home', 'green'], skip='lag'))[0] == 'home'
assert ids(dict(main=None, save=None, places=['home'])) == ['home']

f = lambda *s: json.dumps(dict(start='2026-12-21', skill='home', scores=[dict(d=d, v=v, of=30) for d, v in s]))
assert four(f"C.verdict({f(('2026-12-21', 15))})")['k'] == 'few'
assert four(f"C.verdict({f(('2026-12-21', 15), ('2027-01-05', 25))})")['k'] == 'few'  # nothing in the last week
assert four(f"C.verdict({f(('2026-12-21', 15), ('2027-01-18', 16))})")['k'] == 'same'
assert four(f"C.verdict({f(('2026-12-21', 15), ('2026-12-24', 14), ('2027-01-14', 20), ('2027-01-18', 21))})")['k'] == 'up'
assert four(f"C.verdict({f(('2026-12-21', 24), ('2027-01-18', 15))})")['k'] == 'down'
assert four(f"C.verdict({f(('2026-12-21', 30), ('2027-01-18', 30))})")['k'] == 'same'  # no spread at all

st = lambda s, day: four(f"C.state({f(*s)},'{day}')")
assert st([], '2026-12-22')['k'] == 'first'
assert (lambda x: (x['k'], x['W'], x['done']))(st([('2026-12-21', 15)], '2026-12-23')) == ('session', 1, 1)
assert st([('2026-12-21', 15), ('2026-12-23', 15)], '2026-12-24')['k'] == 'ahead'
assert (lambda x: (x['k'], x['W'], x['done']))(st([('2026-12-21', 15), ('2026-12-23', 15)], '2026-12-28')) == ('session', 2, 0)
assert st([('2026-12-21', 15)], '2027-01-18')['k'] == 'last'
assert st([('2026-12-21', 15), ('2027-01-18', 18)], '2027-01-18')['k'] == 'over'

r = js('home-putt.js', "C.read({line:9,short:5,pace:7,v:21},[{v:20},{v:18}])")
assert r['weak']['k'] == 'short' and r['avg'] == 19 and r['best']
assert js('home-putt.js', "C.read({line:9,short:9,pace:10,v:28},[])") == dict(weak=None, avg=None, best=False)

BAG = json.dumps([dict(id=i, name=i, carry=c, total=t) for i, c, t in [('Driver', 215, 235), ('3Wood', 195, 212), ('4Hybrid', 178, 190), ('5Iron', 165, 175), ('7Iron', 145, 152), ('9Iron', 122, 126), ('PW', 108, 110), ('54Wedge', 85, 86), ('60Wedge', 65, 66)]])


def hole(par, y, results):
    return js('course-game.js', f"(()=>{{const B={BAG},R={json.dumps(results)};let d={y},k=0,last=null,o=[];for(;;){{const s=C.next(B,{{par:{par}}},d,k,last);o.push([s.k,s.club,s.y,d]);if(s.k==='app'||k>=4)break;last=R[k]||'ok';d=C.after(s,last);k++}}return o}})()")


assert [x[0] for x in hole(4, 395, [])] == ['tee', 'app']
assert [x[0] for x in hole(5, 530, [])] == ['tee', 'lay', 'app']
assert [x[0] for x in hole(4, 395, ['R'])] == ['tee', 'out', 'app']
assert hole(3, 165, [])[0][:2] == ['app', '5Iron']
assert hole(4, 290, [])[0][1] == '3Wood'  # no driver when it leaves an awkward pitch
for par, y in [(3, 90), (3, 240), (4, 250), (4, 480), (5, 610)]:
    for res in ([], ['R', 'L', 'S', 'S'], ['S'] * 4):
        o = hole(par, y, res); assert 1 <= len(o) <= 5 and all(s[2] >= 40 for s in o), (par, y, o)
assert js('course-game.js', "[C.win({k:'app',y:150}),C.win({k:'app',y:60}),C.win({k:'tee',y:200})]") == [[139, 161], [54, 66], [170, None]]
rep = js('course-game.js', "C.report([['tee','ok'],['app','S'],['app','S'],['app','S'],['app','R'],['app','ok']].map(([k,r])=>({k,r})))")
assert (rep['v'], rep['of'], rep['lean']) == (2, 6, dict(r='S', n=3, of=4))

assert js('shot-routine.js', "[C.pick([...Array(18)].map((_,i)=>i+1)),C.pick([10,11,12,13,14,15,16,17,18]),C.pick([1,2])]") == [[4, 9, 14], [11, 14, 17], [2]]
assert js('shot-routine.js', "C.summary([{id:'current',steps:['a']},{date:'2026-12-01',ticks:{4:1,9:0,14:1}}])") == dict(rounds=1, n=3, yes=2)
print('four weeks: ok')
