#!/usr/bin/env python3
"""Strokes by hole type (roadmap 3.2): the calculation in the app's js/hole-types.js.

Run from the repo root: python3 -I tests/test_hole_types.py   (needs node)
Synthetic data only (this repo is public): an invented 18-hole course with known pars, lengths, bends and
hazards, invented 18Birdies rounds with known scores, and an invented TrackMan bag.
"""
import json, os, subprocess, sys, tempfile

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app')
JS = os.path.join(APP, 'js/hole-types.js')

RUN = """const fs=require('fs');require(process.argv[1]);const HT=globalThis.__ccHoleTypes,I=JSON.parse(fs.readFileSync(process.argv[2]));
const by=Object.fromEntries(I.courses.map(c=>[c.name,c]));
const res=r=>by[r.course]?{course:by[r.course],tee:HT.pickTee(r,by[r.course],null).tee}:null;
const out={A:HT.analyse(I.rounds,res,I.clubs),noBag:HT.analyse(I.rounds,res,[]),facts:HT.holeFacts(I.courses[0],'Blue',I.clubs[0].total),
 factsWhite:HT.holeFacts(I.courses[0],'White',230),bare:HT.holeFacts(I.courses[1],'Blue',230),
 shots:I.asks.map(a=>HT.shotFor(a[0],a[1],I.clubs)),miss:I.clubs.map(c=>HT.clubMiss(c)),
 tee:[HT.pickTee(I.rounds[0],I.courses[0],null),HT.pickTee({drives:[]},I.courses[0],'Blue'),HT.pickTee({},I.courses[0],null)],
 bundled:I.bundled.map(c=>{const t=c.teeSets[Math.min(1,c.teeSets.length-1)].name,F=HT.holeFacts(c,t,230);return{id:c.id,n:F.length,bad:F.filter(f=>!(f.yds>50&&f.yds<750)||!f.len).length,dog:F.filter(f=>f.dog==='left'||f.dog==='right').length,haz:F.filter(f=>f.haz&&(f.haz.L.length||f.haz.R.length)).length}})};
/* course editor: hole 4 traced in the app (own frame from 0,0: bends right, water right of the landing zone) */
const cl=o=>JSON.parse(JSON.stringify(o)),tr=c=>{const m=cl(c);m.mapped=[4];const h=m.holes[3];h.line=[[0,0],[0,200],[90,300]];h.pin=[90,300];
 for(const k of Object.keys(h.tees))h.tees[k]=[0,0];h.yds=Object.fromEntries(Object.keys(h.tees).map(k=>[k,320]));
 m.features={water:[{h:4,p:[[25,200],[30,210]]}],green:m.holes.map(x=>({h:x.n,p:[[0,0]],auto:1}))};return m};
out.partial=HT.holeFacts(tr(I.courses[1]),'Blue',230);out.overlay=HT.holeFacts(HT.overlay(I.courses[0],tr(I.courses[0])),'Blue',230);
/* every bundled dogleg and hazard retraced: the untouched holes keep what the bundled map knew */
const one=cl(I.courses[1]);one.holes[3].line=[[1200,0],[1200,200],[1290,300]];one.features={water:[{h:4,p:[[1225,200]]}]};
out.allTraced=HT.holeFacts(HT.overlay(one,tr(one)),'Blue',230);
out.base=HT.holeFacts(I.courses[0],'Blue',230);out.same=HT.overlay(I.courses[0],null)===I.courses[0];
console.log(JSON.stringify(out))"""

# hole layout: (par, length, bend, hazard) ; every hole runs north from its own tee, 400 yds apart
#   bend: 0 straight, 'L'/'R' = the last 40% turns 40 degrees that way
#   hazard: None, or ('water'|'bunker', 'L'|'R') placed 25 yds off the line (landing zone on par 4/5, greenside on par 3)
LAYOUT = [(4, 430, 'R', ('water', 'R')), (3, 130, 0, None), (5, 520, 'L', ('bunker', 'L')), (4, 320, 0, None), (4, 380, 0, ('bunker', 'L')),
          (3, 195, 0, ('water', 'R')), (4, 440, 'R', ('water', 'R')), (5, 470, 0, None), (4, 390, 'L', None),
          (4, 425, 'R', ('bunker', 'R')), (3, 160, 0, ('bunker', 'L')), (4, 330, 0, None), (5, 540, 'R', ('water', 'R')), (4, 370, 'L', ('bunker', 'R')),
          (3, 150, 0, None), (4, 410, 0, ('water', 'R')), (4, 350, 0, None), (5, 500, 'L', None)]
import math


def course(name='Synthetic Links', cid='synth', maps=True):
    holes, feat = [], {'water': [], 'bunker': [], 'trees': [], 'green': []}
    for i, (par, yds, bd, hz) in enumerate(LAYOUT):
        x0 = i * 400.0; tee = [x0, 0.0]
        if bd and maps:
            a = yds * .6; b = yds - a; ang = math.radians(40) * (1 if bd == 'R' else -1)
            line = [tee, [x0, a], [x0 + b * math.sin(ang), a + b * math.cos(ang)]]
        else:
            line = [tee, [x0, float(yds)]]
        pin = line[-1]
        h = dict(n=i + 1, par=par, tees={'Blue': tee, 'White': [x0, 30.0]}, line=line, pin=pin, yds={'Blue': yds, 'White': yds - 30})
        holes.append(h)
        if hz and maps:
            kind, side = hz; sx = 25 if side == 'R' else -25
            cx, cy = (pin[0] + sx, pin[1]) if par == 3 else (x0 + sx, 240.0)
            feat[kind].append(dict(h=i + 1, p=[[cx - 6, cy - 6], [cx + 6, cy - 6], [cx + 6, cy + 6], [cx - 6, cy + 6]]))
    c = dict(id=cid, name=name, teeSets=[dict(name='Blue', total=6800), dict(name='White', total=6260)], holes=holes)
    if maps: c['features'] = feat
    return c


def rnd(rid, cname, over, drives_tee='Blue', ts=0, fl=1, fr=5):
    """over: 18 strokes over par (None = hole not played)."""
    pars = [p for p, *_ in LAYOUT]
    holes = [0 if o is None else p + o for p, o in zip(pars, over)]
    played = [o for o in over if o is not None]
    return dict(id=rid, ts=ts, date='2026-01-01', course=cname, clubId='x', strokes=sum(holes), toPar=sum(played), holes=holes, n=len(played), hcp=None,
                drives=[dict(hole=1, club='Driver', yds=240, tee=drives_tee)] if drives_tee else [],
                st=dict(fl=fl, fm=6, fr=fr, fs=0, fg=0, fh=14, gir=5, gl=1, gr=4, gs=3, gg=0, gn=1, gh=18, putts=33, eag=0, bir=0, par=6, bog=8, dbl=4))


def club(cid, name, carry, total, bias, short_tail=False):
    shots = [dict(carry=carry + d, total=total + d, side=bias, tside=bias + s) for d, s in zip([-4, -2, -1, 0, 0, 1, 1, 2, 3, 4], [-6, 4, -2, 0, 3, -3, 5, -4, 2, 1])]
    if short_tail:
        for k in range(3): shots[k]['carry'] = carry * .86
    return dict(id=cid, name=name, carry=carry, total=total, bias=bias, wsd=4, csd=3, n=len(shots), shots=shots)


BAG = [club('Driver', 'Driver', 235, 250, 9), club('3Wood', '3 wood', 210, 225, 2), club('5Iron', '5 iron', 180, 188, 6, True),
       club('7Iron', '7 iron', 155, 160, -1), club('9Iron', '9 iron', 130, 134, 0), club('PitchingWedge', 'Pitching wedge', 115, 118, -5), club('56Wedge', '56 wedge', 85, 87, 0)]


def main():
    C = course(); bare = course('Scorecard Only', 'bare', maps=False)
    # scores: bogey golf, but long par 4s (holes 1, 7, 10, 16) cost a double every round, and hole 2 (short par 3) is always a par
    base = [2 if (p == 4 and y > 400) else 0 if i == 1 else 1 for i, (p, y, *_) in enumerate(LAYOUT)]
    rounds = [rnd(f'r{k}', 'Synthetic Links', base, ts=k) for k in range(4)]
    nine = base[:9] + [None] * 9
    rounds.append(rnd('r9', 'Synthetic Links', nine, ts=9))
    rounds.append(rnd('rx', 'Somewhere Unmapped', base, ts=10))
    wrong = rnd('rp', 'Synthetic Links', base, ts=11); wrong['toPar'] += 5  # pars do not add up: another course under this name
    rounds.append(wrong)
    bundled = json.load(open(os.path.join(APP, 'data/courses.json')))['courses']
    asks = [(3, 130), (3, 190), (4, 430), (4, 320), (5, 520), (5, 470), (4, 240)]
    d = tempfile.mkdtemp(); p = os.path.join(d, 'in.json')
    try:
        json.dump(dict(courses=[C, bare], rounds=rounds, clubs=BAG, asks=asks, bundled=bundled), open(p, 'w'))
        R = json.loads(subprocess.check_output(['node', '-e', RUN, JS, p], text=True))
    finally:
        os.remove(p); os.rmdir(d)
    A = R['A']; near = lambda a, b, t=1e-9: abs(a - b) <= t
    row = lambda dim, k, T=A: next(r for r in T['dims'][dim] if str(r['k']) == str(k))

    # --- hole facts from the map ---
    F = R['facts']
    assert [f['par'] for f in F] == [p for p, *_ in LAYOUT] and [f['yds'] for f in F] == [y for _, y, *_ in LAYOUT]
    for f, (par, yds, bd, hz) in zip(F, LAYOUT):
        want = 'na' if par == 3 else 'right' if bd == 'R' else 'left' if bd == 'L' else 'straight'
        assert f['dog'] == want, (f, want)
        L, Rt = bool(f['haz']['L']), bool(f['haz']['R'])
        assert (L, Rt) == (bool(hz and hz[1] == 'L'), bool(hz and hz[1] == 'R')), (f, hz)
        if hz: assert f['haz'][hz[1]] == [hz[0]], f
    assert [f['len'] for f in F[:8]] == ['long', 'short', 'long', 'short', 'mid', 'long', 'long', 'short'], F[:8]
    assert R['factsWhite'][0]['yds'] == 400 and R['factsWhite'][0]['len'] == 'mid'  # a shorter tee moves the length group
    assert all(f['dog'] is None for f in R['bare'] if f['par'] > 3) and all(f['haz'] is None for f in R['bare'])  # no map: unknown, not "straight"
    assert R['tee'] == [dict(tee='Blue', src='round'), dict(tee='Blue', src='last'), dict(tee='White', src='default')], R['tee']

    # --- which rounds are used ---
    assert A['rounds'] == 5 and A['holes'] == 4 * 18 + 9, (A['rounds'], A['holes'])
    assert sorted((s['course'], s['why'], s['rounds']) for s in A['skipped']) == [('Somewhere Unmapped', 'nomap', 1), ('Synthetic Links', 'par', 1)], A['skipped']

    # --- score against par by hole type ---
    tot = 4 * sum(base) + sum(nine[:9])
    assert near(A['avg'], tot / 81) and near(A['per18'], tot / 81 * 18)
    # expected numbers straight from the layout: holes 1 to 9 are played 5 times, 10 to 18 4 times
    H = [dict(i=i, par=p, yds=y, bd=bd, hz=hz, k=4 + (i < 9), o=base[i]) for i, (p, y, bd, hz) in enumerate(LAYOUT)]
    cnt = lambda f: sum(h['k'] for h in H if f(h)); ov = lambda f: sum(h['k'] * h['o'] for h in H if f(h)) / cnt(f)
    blow = lambda f: sum(h['k'] for h in H if f(h) and h['o'] >= 2)
    for par in (3, 4, 5):
        r = row('par', par); f = lambda h: h['par'] == par
        assert r['plays'] == cnt(f) and near(r['avg'], ov(f)) and near(r['vs'], ov(f) - tot / 81) and r['blow'] == blow(f), r
        assert r['holes'] == sum(1 for h in H if f(h))
    grp = lambda h: 'short' if h['yds'] < {3: 140, 4: 340, 5: 490}[h['par']] else 'long' if h['par'] == 5 or h['yds'] > {3: 180, 4: 400}[h['par']] else 'mid'
    for r in A['dims']['len']:
        f = lambda h: str(h['par']) + grp(h) == r['k']
        assert r['plays'] == cnt(f) and near(r['avg'], ov(f)) and r['blow'] == blow(f), r
    l4 = row('len', '4long')
    assert near(l4['avg'], 2.0) and near(l4['blowRate'], 1) and l4['blow'] == l4['plays'] == 18, l4
    assert near(l4['per18'], (2 - tot / 81) * 18 / 81 * 18)
    assert near(row('len', '3short')['avg'], 0)  # hole 2, always a par
    assert sum(r['plays'] for r in A['dims']['len']) == 81 and sum(r['plays'] for r in A['dims']['par']) == 81
    assert near(sum(r['per18'] for r in A['dims']['par']), 0, 1e-9)  # costs against the average hole cancel out
    for k, bd in (('right', 'R'), ('left', 'L'), ('straight', 0)):
        r = row('dog', k); f = lambda h: h['par'] > 3 and h['bd'] == bd
        assert r['plays'] == cnt(f) and near(r['avg'], ov(f)), r
        assert near(r['vs'], ov(f) - ov(lambda h: h['par'] > 3)), r  # doglegs are compared with the average par 4 or 5
    assert near(sum(r['per18'] for r in A['dims']['dog']), 0, 1e-9)

    # --- miss side and trouble on it ---
    assert A['miss']['tee'] == dict(side='right', src='18Birdies', pct=83, n=30), A['miss']
    assert A['miss']['green']['side'] == 'right'
    hm, ho, hn = row('haz', 'miss'), row('haz', 'other'), row('haz', 'none')
    side = lambda sd: (lambda h: (h['hz'][1] if h['hz'] else None) == sd)
    assert (hm['plays'], ho['plays'], hn['plays']) == (cnt(side('R')), cnt(side('L')), cnt(side(None))), (hm, ho, hn)
    assert near(hm['avg'], ov(side('R'))) and near(ho['avg'], ov(side('L')))
    assert hm['shot']['club'] == 'Driver' and hm['shot']['miss']['side'] == 'right'
    nb = R['noBag']
    assert nb['miss']['tee']['src'] == '18Birdies' and row('len', '4long', nb)['shot'] is None and not nb['hasBag']

    # --- the club each hole type asks for, and its TrackMan miss ---
    S = R['shots']; pick = [(s['shot'], s['club'], s['dist']) for s in S]
    assert pick == [('tee shot', '9 iron', 130), ('tee shot', '5 iron', 190), ('approach', '5 iron', 180), ('approach', '56 wedge', 70),
                    ('third shot', '56 wedge', 45), ('second shot', '3 wood', 220), ('tee shot', 'Driver', 240)], pick
    assert S[4]['partial'] and not S[2]['partial']
    M = {c['id']: m for c, m in zip(BAG, R['miss'])}
    assert M['5Iron']['text'] == 'misses short right' and M['Driver']['text'] == 'misses right' and M['PitchingWedge']['side'] == 'left'
    assert M['7Iron']['side'] is None and M['7Iron']['depth'] is None and 'no one-sided miss' in M['7Iron']['text']
    assert l4['shot']['club'] == '5 iron' and l4['shot']['miss']['text'] == 'misses short right', l4['shot']  # the roadmap's example

    # --- leaks and blow-ups ---
    assert A['leaks'][0]['k'] == '4long', [x['k'] for x in A['leaks']]
    assert all(not x['thin'] and x['vs'] >= .1 for x in A['leaks']) and not any(x['dim'] == 'par' and x['k'] == 4 for x in A['leaks'])
    B = A['blow']
    assert B['n'] == 18 and near(B['per18'], 18 / 81 * 18) and B['strokes'] == 36 and near(B['share'], 36 / tot) and near(B['saveIfBogey'], 18 / 81 * 18)
    assert [h['n'] for h in B['holes'][:4]] == [1, 7, 10, 16] and B['holes'][0]['blow'] == B['holes'][0]['plays'] == 5
    assert B['types'][0]['k'] == '4long'

    # --- per course ---
    assert len(A['courses']) == 1; c = A['courses'][0]
    assert (c['id'], c['rounds'], c['tee'], c['holes']) == ('synth', 5, 'Blue', 81) and near(c['avg'], A['avg'])
    assert sorted(h['n'] for h in c['worst']) == [1, 7, 10] and c['blow']['n'] == 18

    # --- the bundled course maps all classify (no crash, sane lengths; most traced courses have bends and trouble) ---
    for b in R['bundled']:
        assert b['bad'] == 0, b
    assert sum(1 for b in R['bundled'] if b['dog'] >= 3) >= 20 and sum(1 for b in R['bundled'] if b['haz'] >= 6) >= 20, R['bundled']
    # a scorecard-only course with one hole traced in the app: only that hole is classified
    for f in R['partial']:
        if f['n'] == 4:
            assert f['dog'] == 'right' and f['haz'] == {'L': [], 'R': ['water']}, f
        else:
            assert f['dog'] in (None, 'na') and f['haz'] is None, f
    for f in R['allTraced']:
        assert f['dog'] == ('na' if f['par'] < 4 else 'right' if f['n'] == 4 else 'straight') and f['haz'] is not None, f
    # a bundled map with the golfer's traced hole laid over it: that hole changes, the rest keep the bundled facts
    assert R['same']
    for f, b in zip(R['overlay'], R['base']):
        if f['n'] == 4:
            assert b['dog'] == 'straight' and f['dog'] == 'right' and f['haz'] == {'L': [], 'R': ['water']}, (f, b)
        else:
            assert f == b, (f, b)
    print('ok: hole types on %d synthetic rounds, %d bundled course maps' % (len(rounds), len(R['bundled'])))


if __name__ == '__main__':
    main()
