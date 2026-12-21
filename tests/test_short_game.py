#!/usr/bin/env python3
"""Putting and short game numbers (roadmap 3.3): checks js/short-game.js against values worked out by hand here.

Run from the repo root: python3 -I tests/test_short_game.py   (needs node)
Synthetic putts and shots only (this repo is public).
"""
import json, os, shutil, subprocess, sys

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app')
JS = os.path.join(APP, 'js/short-game.js')

# the published rows the module must reproduce: feet -> (one-putt, three-putt, average putts)
TOUR = {5: (.77, .004, 1.23), 8: (.50, .006, 1.50), 20: (.15, .02, 1.87), 30: (.07, .05, 1.98), 4: (.88, .003, 1.13), 1: (1, 0, 1), 12: (.332, .0082, 1.702)}
G90 = {5: (.50, .005, 1.51), 8: (.27, .02, 1.75), 20: (.06, .08, 2.02), 30: (.02, .18, 2.16), 4: (.65, .005, 1.36), 1: (1, 0, 1), 12: (.164, .032, 1.868)}


def run(inp, sg_const=None):
    """compute() in node; sg_const stands in for the app's per-shot strokes gained."""
    code = ("const m=require(process.argv[1]),i=JSON.parse(require('fs').readFileSync(0,'utf8'));"
            "if(i.sgc!=null)i.sg=s=>s.nosg?null:i.sgc-(s.pen||0);"
            "const b=m.bench(i.hcp);i.out={r:m.compute(i),b:[1,4,5,8,12,20,30].map(f=>[f,b.p1(f),b.p3(f),b.xp(f)]),ud:[b.ud(10),b.ud(28)],prox:b.prox,label:b.label};"
            "console.log(JSON.stringify(i.out))")
    p = subprocess.run(['node', '-e', code, JS], input=json.dumps(dict(inp, sgc=sg_const)), capture_output=True, text=True)
    assert p.returncode == 0, p.stderr
    return json.loads(p.stdout)


def near(a, b, tol=1e-9):
    assert abs(a - b) <= tol, (a, b)


def putt(i, first, putts, leave=None, seq=None, pre=None, date='2026-01-01'):
    d = dict(id=f'{date}_synth_{i}', date=date, course='synth', hole=i, first=first, putts=putts, leave=leave)
    if seq: d['seq'] = [dict(ft=ft, sp=sp, ln=ln, **{'in': hole}) for ft, sp, ln, hole in seq]
    if pre: d['pre'] = pre
    return d


def shot(hole, n, lie, d, end=None, pen=0, date='2026-01-01', **kw):
    hk = f'{date}_synth_{hole}'
    return dict(id=f'{hk}_{n}', hk=hk, date=date, course='synth', hole=hole, n=n, lie=lie, d=d, end=end, pen=pen, **kw)


def test_benchmark():
    for hcp, t in ((-5, 0), (15, 1), (5, .5), (25, 1.5), (None, 1), (-9, 0), (40, 1.75)):
        o = run(dict(hcp=hcp))
        for ft, p1, p3, xp in o['b']:
            for got, k in ((p1, 0), (p3, 1), (xp, 2)):
                want = TOUR[ft][k] + (G90[ft][k] - TOUR[ft][k]) * t
                near(got, max(0, want), 1e-6)
    o = run(dict(hcp=12.5))  # Shot Scope: halfway between the 10 and 15 rows
    near(o['ud'][0], .45); near(o['ud'][1], .18); near(o['prox'], 16.5)
    assert run(dict(hcp=None))['label'] == 'a golfer who shoots 90'
    assert run(dict(hcp=-2))['label'] == 'a +2 handicap'


def test_putting():
    P = [putt(1, 5, 1), putt(2, 5, 2), putt(3, 5, 1), putt(4, 5, 2, leave=1),             # 4 to 6 ft: 2 of 4
         putt(5, 30, 3, leave=8), putt(6, 30, 2), putt(7, 30, 3), putt(8, 30, 2, leave=4),  # 26 to 40 ft: 2 three-putts of 4
         putt(9, 20, 3, seq=[(20, 'short', None, False), (5, None, 'left', False), (1, None, None, True)]),
         putt(10, 12, 2, seq=[(12, 'long', 'right', False), (4, None, None, True)]),
         putt(11, 8, 2, seq=[(8, None, 'left', False), (1, None, None, True)]),
         dict(id='bad', first=None, putts=None)]
    o = run(dict(hcp=15, putts=P)); r = o['r']
    assert r['holes'] == 11 and r['putts'] == 23
    mk = {m['l']: m for m in r['make']}
    # 4 to 6 ft: four first putts from 5, the 4 ft second putts on holes 8 and 10, the 5 ft second putt on hole 9
    m = mk['4 to 6 ft']; assert (m['n'], m['made']) == (7, 4)  # holed: holes 1, 3, 8, 10
    near(m['bench'], (5 * .50 + 2 * .65) / 7)
    m = mk['3 ft and in']; assert (m['n'], m['made']) == (3, 3)   # tap-ins on holes 4, 9, 11
    m = mk['7 to 10 ft']; assert (m['n'], m['made']) == (2, 0)    # hole 5's 8 ft leave (three-putt), hole 11's first
    m = mk['26 to 40 ft']; assert (m['n'], m['made']) == (4, 0)
    th = {m['l']: m for m in r['three']}
    t = th['26 to 40 ft']; assert (t['n'], t['three']) == (4, 2); near(t['rate'], .5); near(t['bench'], .18)
    t = th['16 to 25 ft']; assert (t['n'], t['three']) == (1, 1); near(t['bench'], .08)
    assert th['4 to 6 ft']['three'] == 0
    # misses: only the putt-by-putt holes carry tags
    ms = r['miss']; assert ms['holes'] == 3 and ms['n'] == 4 and ms['tagged'] == 4
    assert (ms['speed'], ms['line'], ms['both']) == (1, 2, 1)
    assert (ms['short'], ms['long'], ms['left'], ms['right']) == (1, 1, 2, 1)
    g = {x['l']: x for x in ms['groups']}
    assert (g['10 ft and in']['line'], g['10 ft and in']['speed']) == (2, 0) and g['11 to 25 ft']['tagged'] == 2
    # strokes lost: every band adds up to putts taken minus the benchmark from the first putt
    xp = lambda ft: G90[ft][2]
    near(r['expected'], 4 * xp(5) + 4 * xp(30) + xp(20) + xp(12) + xp(8), 1e-9)
    near(sum(c['lost'] for c in r['cost']), r['lost'], 1e-9)
    near(r['lostPer18'], r['lost'] / 11 * 18)
    c = {x['l']: x for x in r['cost']}
    # 26 to 40 ft by hand: hole 5 (1 + xp(8)), hole 6 (2 putts, no leave), hole 7 (3 putts, no leave), hole 8 (1 + xp(4))
    near(c['26 to 40 ft']['lost'], (1 + xp(8)) + 2 + 3 + (1 + xp(4)) - 4 * xp(30), 1e-9)
    near(c['26 to 40 ft']['per18'], c['26 to 40 ft']['lost'] / 11 * 18)
    assert c['26 to 40 ft']['ft'] == 30
    # the distances handed to the putting stroke video need at least 5 putts: only 4 to 6 ft has them, and there this
    # golfer is 0.21 strokes better than a 15 handicap, so it is named against the Tour table instead
    near(c['4 to 6 ft']['lost'], -.51 + .49 - .51 + (1 + xp(1) - xp(5)) * 2 + (1 - xp(4)) * 2, 1e-9)
    assert [(f['l'], f['basis']) for f in r['film']] == [('4 to 6 ft', 'tour')]
    f = run(dict(hcp=0, putts=P))['r']['film']
    assert [(x['l'], x['basis']) for x in f] == [('4 to 6 ft', 'handicap')] and f[0]['per18'] >= .15
    # a better golfer's benchmark makes the same putts cost more
    assert run(dict(hcp=0, putts=P))['r']['lost'] > r['lost']


def test_film_picks():
    good = [putt(i, 5, 1) for i in range(1, 7)] + [putt(i, 30, 2, leave=1) for i in range(7, 13)]
    bad5 = [putt(i, 5, 2, seq=[(5, None, 'right', False), (1, None, None, True)]) for i in range(13, 21)]
    r = run(dict(hcp=15, putts=good + bad5))['r']
    assert [f['l'] for f in r['film']] == ['4 to 6 ft'] and r['film'][0]['miss'] == 'line' and r['film'][0]['side']['right'] == 8
    r = run(dict(hcp=15, putts=[putt(i, 8, 2, leave=1) for i in range(1, 9)] + [putt(9, 8, 1), putt(10, 8, 1), putt(11, 8, 1)]))['r']
    # 3 of 11 from 8 ft is level with a 15 handicap (27%), so the pick falls back to the Tour table
    assert [(f['l'], f['basis']) for f in r['film']] == [('7 to 10 ft', 'tour')]
    assert run(dict(hcp=15, putts=[putt(1, 5, 2)]))['r']['film'] == []


def test_short_game():
    S = [
        # hole 1: chip from 12 yd to 4 ft (1.33 yd), one putt in the putting log: up and down
        shot(1, 1, 'tee', 380), shot(1, 2, 'fairway', 150), shot(1, 3, 'rough', 12, end=dict(lie='green', d=4 / 3)),
        # hole 2: bunker shot stays in the bunker, second one on, one putt: not up and down (3 strokes), no putting log needed
        shot(2, 2, 'sand', 15, end=dict(lie='sand', d=10)), shot(2, 3, 'sand', 10, end=dict(lie='green', d=2)),
        # hole 3: pitch from 28 yd, finish only in the putting log (first putt 21 ft), two putts
        shot(3, 3, 'fairway', 28),
        # hole 4: chip in
        shot(4, 3, 'rough', 8, end=dict(holed=True)),
        # hole 5: chip to 3 ft, putts logged as shots, holed with the first: up and down
        shot(5, 3, 'rough', 20, end=dict(lie='green', d=1)), shot(5, 4, 'green', 1, end=dict(holed=True)),
        # hole 6: chip on, nothing after it: proximity counts, up-and-down unknown
        shot(6, 2, 'fairway', 25, end=dict(lie='green', d=5), nosg=True),
        # hole 7: not a short-game hole (40 yd pitch, par-3 tee shot of 30 yd on hole 8 is a tee shot)
        shot(7, 2, 'fairway', 40, end=dict(lie='green', d=3)), shot(8, 1, 'tee', 30, end=dict(lie='green', d=3)),
        # hole 9: chip with a penalty stroke, then one putt: 3 strokes
        shot(9, 3, 'rough', 18, end=dict(lie='green', d=2), pen=1),
        # hole 10: the only logged chip stays off the green, one putt logged: another chip was needed, not up and down
        shot(10, 3, 'rough', 14, end=dict(lie='rough', d=4)),
        # hole 11: one chip stays off the green and nothing else is logged: unknown, not a try (it still has a proximity)
        shot(11, 3, 'rough', 12, end=dict(lie='rough', d=2)),
        # hole 17: one chip into the water and nothing else logged: chip + penalty already rules out an up and down
        shot(17, 3, 'rough', 20, end=dict(lie='water', d=5)),
        # hole 15: 40 yd pitch onto the green, putt tagged chip: the logged shot wins, not counted
        shot(15, 2, 'fairway', 40),
        # hole 16: approach logged as missing the green, chip not logged, putt tagged chip: counted from the tag
        shot(16, 2, 'fairway', 150, end=dict(lie='rough', d=9)),
    ]
    P = [putt(1, 4, 1), putt(3, 21, 2), putt(9, 6, 1), putt(7, 9, 2),
         putt(12, 5, 1, pre='chip'), putt(13, 12, 2, pre='sand'), putt(14, 30, 2, pre='app'), putt(1, 4, 1, pre='chip', date='2026-01-02'),
         putt(10, 3, 1), putt(15, 9, 1, pre='chip'), putt(16, 7, 2, pre='chip')]
    P[0]['pre'] = 'chip'  # hole 1 has shots: the tag must not count it twice
    r = run(dict(hcp=10, putts=P, shots=S), sg_const=-.25)['r']['short']
    # tries: holes 1 Y, 2 N, 3 N, 4 Y, 5 Y, 9 N, 10 N, 17 N from shots; 12 Y, 13 N, 16 N, second-day hole 1 Y from the tag
    assert (r['tries'], r['ups'], r['tagged']) == (12, 5, 4)
    near(r['rate'], 5 / 12)
    # benchmark at 10: 47% under 25 yd, 20% for hole 3's 28 yd; tagged holes use the under-25 number
    near(r['bench'], (11 * .47 + .20) / 12)
    # proximity in feet: 4, 30, 6, 21, 0, 3, 15, 6, 12, 6, 15 from shots and 5, 12, 7, 4 from tagged putts
    px = [4, 30, 6, 21, 0, 3, 15, 6, 12, 6, 15, 5, 12, 7, 4]
    assert r['proxN'] == len(px); near(r['proxAvg'], sum(px) / len(px), 1e-9); near(r['proxMed'], 6)
    near(r['onGreen'], 11 / 15); near(r['inside6'], 8 / 15); near(r['proxBench'], 15)
    # strokes gained: summed over the 10 short-game shots that have a value (hole 6 has none; hole 9 carries a penalty)
    assert r['sgN'] == 10; near(r['sgTotal'], 10 * -.25 - 1, 1e-9); near(r['sgPerShot'], r['sgTotal'] / 10)
    # per round counts only the round with measured shots, not the second day that only has a tagged putt
    assert (r['rounds'], r['sgRounds']) == (2, 1); near(r['sgPerRound'], r['sgTotal'])
    e = run(dict(hcp=10))['r']
    assert e['holes'] == 0 and e['short']['tries'] == 0 and e['short']['rate'] is None and e['film'] == []


def test_wiring():
    """the page loads the module, and the putting log keeps the one added field"""
    html = open(os.path.join(APP, 'index.html')).read()
    assert html.count('<script src="js/short-game.js"></script>') == 1
    assert html.index('js/putting-log.js') < html.index('js/short-game.js')
    assert 'if(d.pre)doc.pre=d.pre' in open(os.path.join(APP, 'js/putting-log.js')).read()


if __name__ == '__main__':
    if not shutil.which('node'):
        print('SKIP: node not found'); sys.exit(0)
    for name, fn in sorted(globals().items()):
        if name.startswith('test_') and callable(fn):
            fn(); print('ok', name)
    print('all short game tests passed')
