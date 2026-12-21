#!/usr/bin/env python3
"""Range versus course gap (roadmap 3.1): app/js/range-gap.js.

Run from the repo root: python3 -I tests/test_range_gap.py   (needs node)
Synthetic shots only (this repo is public): each club is built from a carry, a carry spread and a side spread
for the range and for the course, and the read has to come out as built.
"""
import json, os, random, statistics, subprocess, sys, tempfile

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app/js/range-gap.js')

HARNESS = r'''
const fs=require('fs'),inp=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),out={};
/* 1. the calculation alone, no page */
global.window={};require(process.argv[2]);const A=window.__ccGap;
out.rows=A.analyze(inp.clubs);out.feed=A.feed(out.rows);out.feedOff=A.feed(out.rows,false);
out.cmp=[A.cmp(10,40,10,40),A.cmp(10,40,20,20),A.cmp(10,40,13,5),A.cmp(10,40,5,20)];
out.clean=A.clean([150,151,149,152,148,150,80,190].map(v=>({carry:v,side:null}))).bad;
/* 2. in a stub page: the app's club list in, club picks out through window.__ccOC */
delete require.cache[require.resolve(process.argv[2])];
const el=()=>({style:{},classList:{add(){},remove(){}},addEventListener(){}});
global.document={querySelector:()=>null,createElement:el,head:{appendChild(){}},addEventListener(){}};
global.addEventListener=()=>{};global.localStorage={getItem:()=>null,setItem(){}};
let refreshed=0;const by=Object.fromEntries(inp.clubs.map(c=>[c.id,c]));
const build=()=>{window.__cc.S.clubs=inp.clubs.map(c=>{const mat=160,O=window.__ccOC(c.id,mat,mat+8),kc=O&&O.carry?O.carry/mat:1;/* as buildClubs does: range shots scaled to the on-course carry */
  return{id:c.id,name:c.name,kc,bad:c.range.bad,n:c.range.n,carry:mat*kc,total:(mat+8)*kc,src:O&&O.src,oc:O&&O.carry,
    raw:c.range.carry.map((v,i)=>({carry:v*kc,side:c.range.side[i],w:1}))}})};
global.window={__cc:{S:{adj:100,clubs:[],oc:{}}},__ccRefresh(){refreshed++;build()},
  __ccOC:(c)=>inp.typed[c]?{carry:inp.typed[c],src:'typed'}:null,
  __ccCourseRounds:{courseShots:()=>[...inp.clubs.flatMap(c=>c.course.tm.map(x=>({c:c.id,...x}))),...inp.partial]},
  __ccGrass:{G:{rb:0,list:[{id:'g1',ball:'own',shots:inp.clubs.flatMap(c=>c.course.grass.map(v=>[c.id,v,null]))},
    {id:'g2',ball:'own',src:'round',shots:inp.clubs.map(c=>[c.id,90,null])}]}}};
require(process.argv[2]);build();
setTimeout(()=>{const S=window.__cc.S;out.page={refreshed,feeds:window.__ccGap.feeds(),
  picks:Object.fromEntries(S.clubs.map(c=>[c.id,{src:c.src||null,oc:c.oc||null}])),
  verdicts:Object.fromEntries(window.__ccGap.rows().map(r=>[r.id,r.verdict])),lines:window.__ccGap.lines()};
  console.log(JSON.stringify(out))},60);
'''


def draws(rng, n, carry, sd_c, sd_s, bias=0.0):
    """n shots whose mean and spread match the spec: evenly spaced normal quantiles, carry and side paired at random."""
    q = [statistics.NormalDist().inv_cdf((i + .5) / n) for i in range(n)]; q2 = q[:]; rng.shuffle(q2)
    return [(carry + sd_c * a, bias + sd_s * b) for a, b in zip(q, q2)]


def club(rng, cid, rng_spec, crs_spec, n_tm=0, n_grass=0, n_logged=0, bad=0):
    r = draws(rng, 60, *rng_spec)
    tm = draws(rng, n_tm, *crs_spec); gr = draws(rng, n_grass, *crs_spec); lg = draws(rng, n_logged, *crs_spec)
    return dict(id=cid, name=cid, range=dict(carry=[a for a, _ in r], side=[b for _, b in r], w=[1] * len(r), bad=3, n=63),
                course=dict(tm=[dict(carry=a, side=b) for a, b in tm], grass=[a for a, _ in gr], logged=[a for a, _ in lg], bad=bad))


def clubs():
    rng = random.Random(31)
    return [
        # (carry, carry sd, side sd, side bias) on the range, then on the course
        club(rng, 'Tight', (160, 4, 6), (160, 4, 6), n_tm=14, n_grass=8),             # same on both: holds up
        club(rng, 'Short', (160, 4, 6), (151, 4, 6), n_tm=10, n_grass=10),            # reliably shorter, same spread
        club(rng, 'Pressure', (160, 4, 6), (160, 5, 16), n_tm=24),                    # tight on the range, wide on the course
        club(rng, 'Aim', (160, 4, 6), (160, 5, 15, 12), n_tm=24),                     # wide and shifted right on the course
        club(rng, 'WrongClub', (160, 4, 6), (150, 13, 6), n_grass=12, n_logged=14),   # short and scattered long/short: club choice
        club(rng, 'Swing', (160, 9, 17), (159, 10, 18), n_tm=30),                     # loose in both
        club(rng, 'NoSide', (160, 4, 17), (160, 4, 6), n_grass=12),                   # wide side on the range, course carries only: cannot say
        club(rng, 'RangeOnly', (160, 9, 17), (160, 4, 6), n_tm=30),                   # loose on the range, fine on the course
        club(rng, 'Few', (160, 4, 6), (140, 4, 6), n_grass=3),                        # too few course shots, however short
        club(rng, 'Noisy', (160, 4, 6), (156, 14, 6), n_grass=5),                     # 4 yds shorter on 5 scattered shots: loose, but not reliably shorter
        club(rng, 'Typed', (160, 4, 6), (150, 4, 6), n_tm=20),                        # reliably shorter, but the golfer typed a carry
        club(rng, 'Mishits', (160, 4, 6), (160, 4, 6), n_logged=12, bad=6),           # same carry, far more mishits on the course
        club(rng, 'None', (160, 4, 6), (160, 4, 6)),                                  # no course shots
    ]


def run(inp):
    with tempfile.TemporaryDirectory() as d:
        h, f = os.path.join(d, 'h.js'), os.path.join(d, 'in.json')
        open(h, 'w').write(HARNESS); json.dump(inp, open(f, 'w'))
        r = subprocess.run(['node', h, JS, f], capture_output=True, text=True)
    if r.returncode: sys.exit('node failed:\n' + r.stderr)
    return json.loads(r.stdout)


def main():
    C = clubs(); out = run(dict(clubs=C, typed={'Typed': 158}, partial=[dict(c='Tight', carry=88 + i % 5, side=i % 7 - 3) for i in range(30)]))
    R = {r['id']: r for r in out['rows']}; fails = []

    def check(name, ok, detail=''):
        print(('ok   ' if ok else 'FAIL ') + name + (': ' + detail if detail and not ok else ''))
        if not ok: fails.append(name)

    v = {k: r['verdict'] for k, r in R.items()}
    want = dict(Tight='ok', Short='ok', Pressure='course', Aim='course', WrongClub='course', Swing='swing', NoSide='open', RangeOnly='range',
                Few='more', Noisy='course', Typed='ok', Mishits='ok', None_='more')
    want['None'] = want.pop('None_')
    check('reads', v == want, json.dumps({k: (v[k], want[k]) for k in want if v.get(k) != want[k]}))
    check('reliably shorter', sorted(k for k, r in R.items() if r['shorter']) == ['Short', 'Typed', 'WrongClub'],
          str(sorted(k for k, r in R.items() if r['shorter'])))
    check('gap in yards', abs(R['Short']['gap'] + 9) < 3 and abs(R['Tight']['gap']) < 3, f"{R['Short']['gap']:.1f} {R['Tight']['gap']:.1f}")
    check('what it points to', R['Pressure']['points'] == ['pressure'] and R['Aim']['points'] == ['aim'] and R['WrongClub']['points'] == ['club'],
          str([R[k]['points'] for k in ('Pressure', 'Aim', 'WrongClub')]))
    check('aim shift', R['Aim']['biasShift'] is not None and 7 < R['Aim']['biasShift'] < 17 and R['Pressure']['biasShift'] is None)
    check('swing goes to video', 'film this club' in ' '.join(R['Swing']['say']) and 'film' not in ' '.join(R['Pressure']['say']))
    check('no course side numbers is not called loose', 'film' not in ' '.join(R['NoSide']['say']) and 'no side numbers' in ' '.join(R['NoSide']['say']))
    check('too few shots get no read', not R['Few']['shorter'] and '2 more' in R['Few']['say'][0] and R['None']['gap'] is None)
    check('a noisy short gap is not reliable', not R['Noisy']['shorter'] and R['Noisy']['points'] == ['pressure'])
    check('course mishits', R['Mishits']['moreMis'] and not R['Tight']['moreMis'] and abs(R['Mishits']['course']['mis'] - 6 / 18) < .12)
    check('pooled sources', R['WrongClub']['course']['src']['grass'] + R['WrongClub']['course']['src']['logged'] == R['WrongClub']['course']['n'] and R['WrongClub']['course']['sdS'] is None)
    check('feed', sorted(out['feed']) == ['Short', 'Typed', 'WrongClub'] and out['feedOff'] == {} and abs(out['feed']['Short']['carry'] - 151) < 3)
    c = out['cmp']
    check('spread test', not c[0]['looser'] and c[1]['looser'] and not c[2]['looser'] and c[3]['tighter'] and not c[3]['looser'], json.dumps(c))
    check('mishit filter', out['clean'] == 2, str(out['clean']))

    P = out['page']
    # logged shots need js/round-learn.js, absent in the stub page, so WrongClub and Mishits have fewer shots there
    check('page: same reads from the app club list', all(P['verdicts'][k] == want[k] for k in want if k not in ('WrongClub', 'Mishits')),
          json.dumps({k: (P['verdicts'].get(k), want[k]) for k in want if P['verdicts'].get(k) != want[k]}))
    check('page: club picks use the course carry', P['picks']['Short']['src'] == 'gap' and abs(P['picks']['Short']['oc'] - 151) < 3, json.dumps(P['picks']['Short']))
    check('page: a typed carry wins', P['picks']['Typed'] == dict(src='typed', oc=158), json.dumps(P['picks']['Typed']))
    check('page: other clubs untouched', all(P['picks'][k]['src'] is None for k in ('Tight', 'Pressure', 'Swing', 'Few', 'Noisy', 'None')))
    check('page: settles after one rebuild', P['refreshed'] == 1, str(P['refreshed']))
    check('page: rounds already in the grass log are not counted twice', 'Short' in P['feeds'] and abs(P['feeds']['Short']['carry'] - 151) < 3)
    check('page: partial swings in course rounds are left out', 'Tight' not in P['feeds'] and P['verdicts']['Tight'] == 'ok', json.dumps(P['feeds'].get('Tight')))
    check('page: lines for Claude', any(l.startswith('Swing: Loose on the range and on the course') for l in P['lines']))
    if fails: sys.exit(f'{len(fails)} failed')
    print('all passed')


if __name__ == '__main__':
    main()
