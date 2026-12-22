#!/usr/bin/env python3
"""Which course a round was on: js/round-match.js, and how js/hole-types.js and My game use it.

Run from the repo root: python3 -I tests/test_round_match.py   (needs node)
Uses the bundled course maps and invented scores only (this repo is public).
"""
import json, os, subprocess, sys, tempfile

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app')

RUN = """const fs=require('fs');require(process.argv[1]);require(process.argv[2]);const RM=globalThis.__ccRoundMatch,HT=globalThis.__ccHoleTypes,I=JSON.parse(fs.readFileSync(process.argv[3]));
const M=I.rounds.map(r=>{const m=RM.match(r,I.courses);return{id:m.course?m.course.id:null,off:m.off||0,why:m.why||null,between:m.between||null}});
const res=r=>{const m=RM.match(r,I.courses);return m.course?{course:m.course,off:m.off,tee:HT.pickTee(r,m.course,null).tee}:m};
const back=I.rounds[I.backNine];
console.log(JSON.stringify({M,A:HT.analyse(I.rounds,res,[]),back:HT.analyse([back],res,[]),backHoles:RM.aligned(back,RM.match(back,I.courses)).holes,
 mine:RM.match(I.rounds[0],[...I.courses,I.user]).course.id,ownCard:RM.match(I.southRound,[...I.courses,I.south]).course?.id||null}))"""

digits = lambda s: [int(x) for x in s]


def rnd(rid, name, pars, over, stats=True):
    holes = [0 if o is None else p + o for p, o in zip(pars, over)]
    pl = [o for o in over if o is not None]
    c = lambda f: sum(1 for o in pl if f(o))
    st = dict(eag=c(lambda o: o <= -2), bir=c(lambda o: o == -1), par=c(lambda o: o == 0), bog=c(lambda o: o == 1), dbl=c(lambda o: o >= 2)) if stats else {}
    return dict(id=rid, ts=1, date='2026-01-01', course=name, clubId='x', strokes=sum(holes), toPar=sum(pl), holes=holes, n=len(pl), drives=[], st=st)


OVER = [1, 0, 2, 1, 1, 0, 2, 0, 1, 1, 3, 0, 1, 2, 0, 1, 1, 0]
SOUTH = digits('443445435434544345')   # Torrey Pines South: no map in the app
WHITE = digits('445434534445434435')   # Eisenhower Park White: no map in the app


def main():
    courses = json.load(open(os.path.join(APP, 'data/courses.json')))['courses']
    P = {c['id']: [h['par'] for h in c['holes']] for c in courses}
    cases = [  # (round, course id, first hole is 9 later, why not)
        (rnd('red', 'Bethpage State Park Golf Course', P['bethpage-red'], OVER), 'bethpage-red', 0, None),
        (rnd('green', 'Bethpage State Park Golf Course', P['bethpage-green'], OVER), 'bethpage-green', 0, None),
        (rnd('harbor', 'Harbor Links Golf Course', P['harbor-links'], OVER), 'harbor-links', 0, None),
        (rnd('north', 'Torrey Pines Golf Course', P['torrey-north'], OVER), 'torrey-north', 0, None),
        (rnd('cent', 'Centennial Golf Club', P['centennial'], OVER), 'centennial', 0, None),
        (rnd('split', 'Split Rock Country Club', P['split-rock'], OVER), 'split-rock', 0, None),
        (rnd('timber', 'Timber Point Golf Course', P['timber-point'], OVER), 'timber-point', 0, None),
        (rnd('winds', "Ron Jaworski's RiverWinds Golf & Tennis Club", P['riverwinds'], OVER), 'riverwinds', 0, None),
        (rnd('black', 'Bethpage Black', P['bethpage-black'], OVER), 'bethpage-black', 0, None),
        # the back nine on its own is matched to holes 10 to 18
        (rnd('back', 'Bethpage State Park Golf Course', P['bethpage-red'][9:], OVER[:9]), 'bethpage-red', 9, None),
        # a course at the club that has no map: left out, although North has the same total par
        (rnd('south', 'Torrey Pines Golf Course', SOUTH, OVER), None, 0, 'nomap'),
        # every hole one over fits any par 72 there: not decided
        (rnd('level', 'Eisenhower Park', P['eisenhower-blue'], [1] * 18, stats=False), None, 0, 'unsure'),
        # no counts of pars and bogeys: the total par alone cannot tell North from South
        (rnd('bare', 'Torrey Pines Golf Course', P['torrey-north'], OVER, stats=False), None, 0, 'unsure'),
        (rnd('none', 'Somewhere Else Golf Club', P['woodside'], OVER), None, 0, 'nomap'),
        (rnd('generic', 'Golf Club', P['woodside'], OVER), None, 0, 'nomap'),
    ]
    user = dict(next(c for c in courses if c['id'] == 'bethpage-red'), id='u-map-bethpage-red', user=True, name='Bethpage Red (my map)'); user['from'] = 'bethpage-red'
    south = dict(id='u-south', user=True, name='Torrey Pines South', teeSets=[dict(name='White')],
                 holes=[dict(n=i + 1, par=p, tees={'White': [0, 0]}, line=[[0, 0], [0, 400]], pin=[0, 400]) for i, p in enumerate(SOUTH)])
    d = tempfile.mkdtemp(); f = os.path.join(d, 'in.json')
    try:
        json.dump(dict(courses=courses, rounds=[c[0] for c in cases], backNine=9, user=user, south=south, southRound=cases[10][0]), open(f, 'w'))
        R = json.loads(subprocess.check_output(['node', '-e', RUN, os.path.join(APP, 'js/round-match.js'), os.path.join(APP, 'js/hole-types.js'), f], text=True))
    finally:
        os.remove(f); os.rmdir(d)
    for (r, cid, off, why), m in zip(cases, R['M']):
        assert (m['id'], m['off'], m['why']) == (cid, off, why), (r['id'], m)
    lvl = R['M'][11]['between']
    assert 'Eisenhower Park Blue' in lvl and 'Eisenhower Park White' in lvl, lvl
    assert sorted(R['M'][12]['between']) == ['Torrey Pines North', 'Torrey Pines South']

    # a golfer's own traced copy does not compete with the map it came from; their own card of an unmapped course is used
    assert R['mine'] == 'bethpage-red' and R['ownCard'] == 'u-south'

    # hole types: rounds from one club go to separate courses, and the skipped ones say why
    A = R['A']; ids = {c['id']: c['rounds'] for c in A['courses']}
    assert ids['bethpage-red'] == 2 and ids['bethpage-green'] == 1 and ids['bethpage-black'] == 1, ids
    skip = {(s['course'], s['why']): s for s in A['skipped']}
    assert skip[('Eisenhower Park', 'unsure')]['between'] == lvl and ('Torrey Pines Golf Course', 'nomap') in skip, skip
    # a back nine is scored against holes 10 to 18
    B = R['back']; assert B['rounds'] == 1 and B['holes'] == 9 and abs(B['avg'] - sum(OVER[:9]) / 9) < 1e-9, B
    assert {h['n'] for h in B['blow']['holes']} <= set(range(10, 19))
    assert R['backHoles'][:9] == [0] * 9 and R['backHoles'][9:] == cases[9][0]['holes']
    print('round match: ok,', len(cases), 'cases')


main()
