#!/usr/bin/env python3
"""Double check and photo scores: the pure parts of js/double-check.js.

Run from the repo root: python3 -I tests/test_double_check.py   (needs node)
Made-up rounds only (this repo is public).
"""
import json, os, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app/js/double-check.js')


def js(expr):
    src = open(JS, encoding='utf-8').read() + f"\nconst C=globalThis.__ccDblCalc;process.stdout.write(JSON.stringify({expr}))"
    return json.loads(subprocess.run(['node', '-e', src], capture_output=True, text=True, check=True).stdout)


def rnd(day, whys):
    return dict(id=f'2026-11-{day:02}_x', date=f'2026-11-{day:02}', doubles=[dict(h=i + 1, par=4, s=6 + (w == 'pen')) for i, w in enumerate(whys)],
                why={str(i + 1): w for i, w in enumerate(whys) if w})


# doubles: net of unplayed holes and holes without a par
assert js("C.doublesOf([{n:1,par:4,s:6},{n:2,par:4,s:5},{n:3,par:0,s:9},{n:4,par:5,s:0},{n:5,par:3,s:7,p:3}])") == [dict(h=1, par=4, s=6), dict(h=5, par=3, s=7, p=3)]

# too little data: no main cause, and it says what is missing
t = js(f"C.tally({json.dumps([rnd(1, ['putt'] * 5), rnd(2, ['putt'] * 4)])})")
assert t['main'] is None and t['moreRounds'] == 1 and t['moreTaps'] == 3
assert js(f"C.planItems(C.tally({json.dumps([rnd(1, ['putt'] * 5)])}))") == []

# enough: names it, "can't remember" and blanks don't count
R = [rnd(1, ['putt', 'putt', 'tee', 'none', None]), rnd(2, ['putt', 'putt', 'pen', 'putt', 'putt']), rnd(3, ['putt', 'chip', 'tee', 'putt', 'none'])]
t = js(f"C.tally({json.dumps(R)})")
assert (t['n'], t['rounds'], t['unsure'], t['main']['k'], t['main']['n'], t['close']) == (12, 3, 2, 'putt', 8, None), t
it = js(f"C.planItems(C.tally({json.dumps(R)}))")
assert it[0]['drill'] == 'lag' and .3 <= it[0]['s'] <= 3
# a lead of one is called close
t = js(f"C.tally({json.dumps([rnd(1, ['tee', 'pen', 'tee', 'pen']), rnd(2, ['tee', 'pen', 'tee', 'pen']), rnd(3, ['pen', 'tee', 'pen', 'chip'])])})")
assert t['main']['k'] == 'pen' and t['close']['k'] == 'tee', t
# only the last ten rounds count
t = js(f"C.tally({json.dumps([rnd(d, ['tee'] * 3 if d < 5 else ['putt'] * 3) for d in range(1, 15)])})")
assert t['rounds'] == 10 and [x['k'] for x in t['list']] == ['putt']

# what Claude read is checked field by field
card = dict(course='Test Links', date='2026-12-11', tee='Blue', pars=[4] * 9 + [5] * 9, players=[dict(name='A', scores=['5', 6, 0, 45, None, 4.5] + [5] * 12, putts=[2] * 17 + [12], total=93), dict(name=None, scores=[None] * 18), 'junk'], unsure=[3, 40, 'x'])
c = js(f"C.readCard({json.dumps(card)})")
assert len(c['players']) == 1 and c['players'][0]['scores'][:6] == [5, 6, None, None, None, None] and c['players'][0]['putts'][17] is None and c['unsure'] == [3] and c['n'] == 18
assert js("[C.readCard(null),C.readCard({players:[]}),C.readCard('x')]") == [None, None, None]
assert js("C.readCard({date:'Dec 11',players:[{scores:[4,5,4,5,4,5,4,5,4]}]})")['n'] == 9

# saving over a planned round keeps its targets; a part round is marked
old = dict(id='2026-12-12_t', target=94, tee='Green', exp=90, holes=[dict(n=1, par=4, t=5.1, exp=5, yds=380), dict(n=2, par=3, t=4.0, exp=3.9)], scores={}, keys=[1])
d = js(f"C.liveDoc({{date:'2026-12-12',course:'t',courseName:'T',src:'photo',holes:[{{n:1,par:4,s:6,p:2}},{{n:2,par:3,s:0,p:null}}]}},{json.dumps(old)},20,1)")
assert d['id'] == '2026-12-12_t' and d['target'] == 94 and d['tee'] == 'Green' and d['holes'][0]['t'] == 5.1 and d['scores'] == {'1': 6} and d['putts'] == {'1': 2} and d['done'] and d['partial'] and d['thru'] == 1, d
d = js("C.liveDoc({date:'2026-12-12',course:'t',courseName:'T',src:'typed',holes:[{n:1,par:4,s:6,p:null}]},null,18,1)")
assert d['holes'][0]['t'] == 5 and 'putts' not in d and 'partial' not in d
# a short name from a score app finds the map only when the pars agree and one course fits
L = "[{id:'a',name:'Big Farms: Heron',holes:[4,3,5,4,4,3,4,5,4].map(par=>({par}))},{id:'b',name:'Big Farms: Otter',holes:[3,3,3,3,3,3,3,3,3].map(par=>({par}))}]"
P = '[4,3,5,4,4,3,4,5,4]'
assert js(f"C.byPars('Heron Course',{P},{L}).id") == 'a'
assert js(f"[C.byPars('Heron Course',[4,4,5,4,4,3,4,5,4],{L}),C.byPars('Golf Course',{P},{L}),C.byPars('Heron Course',[4,3],{L}),C.byPars('Big Heron',{P},{L}.concat({{id:'c',name:'Big Heron',holes:{P}.map(par=>({{par}}))}}))]") == [None] * 4
# the card's arrows and counts: the first miss is suggested, a gap leaves it to the golfer
def g(par, p, **m): return js(f"C.guess({json.dumps(dict(par=par, s=par + 2, p=p, m=m))})")
assert g(4, 3, f='short', g='short') == 'tee' and g(3, 3, g='short', c=1) == 'app' and g(5, 2, f='hit', g='short', c=1, b=1) == 'app'
assert g(4, 3, f='hit', g='hit') == 'putt' and g(4, 2, f='left', x=1) == 'pen' and g(4, 2, f='hit', g='hit') is None
assert g(4, 3, g='short') is None and g(4, 3) is None and js("C.guess({par:4,s:6,p:3})") is None
c = js("C.readCard({players:[{scores:[6,5],fairways:['short','up'],greens:['hit',null],chips:[null,2],sand:['-',0],penalties:[0,99]}]})")
assert c['players'][0]['miss'][:3] == [dict(f='short', g='hit', x=0), dict(c=2, b=0), None], c
d = js("C.liveDoc({date:'2026-12-12',course:'t',courseName:'T',src:'photo',holes:[{n:1,par:4,s:6,p:3,m:{f:'left'}},{n:2,par:4,s:4,p:2,m:null}]},null,18,1)")
assert d['miss'] == {'1': dict(f='left')}
assert js("C.cardSays({par:5,s:8,m:{f:'hit',g:'short',c:1,b:1,x:0}})") == 'Fairway hit, approach short, 1 bunker shot, 1 chip'
t = js("C.tally([{date:'2026-12-01',doubles:[{h:1,par:4,s:6,p:3},{h:2,par:4,s:6,p:2},{h:3,par:4,s:6}],why:{1:'tee',2:'tee'}}])")
assert (t['pk'], t['p3']) == (2, 1)
print('double check: ok')
