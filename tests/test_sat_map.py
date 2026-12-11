"""Round trip for caddie-import/scripts/sat_map.py on Rocky Point, whose GPS frame is known.

The course is scrambled (turned, moved, and for --global also rescaled), points are picked
from its true geometry with a few pixels of noise, and the fit must land back within a few yards.
Run: python3 tests/test_sat_map.py
"""
import json, math, os, random, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCR = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-import/scripts')
sys.path.insert(0, SCR)
import sat_map as S  # noqa: E402

APP = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app/data/courses.json')
true = next(c for c in json.load(open(APP))['courses'] if c['id'] == 'rocky-point')
o = true['origin']
W = tempfile.mkdtemp()
run = lambda *a: subprocess.run(['python3', '-I', os.path.join(SCR, 'sat_map.py'), *a], check=True, capture_output=True, text=True)
run('plan', str(o[0]), str(o[1]), '--radius', '1100', '--dir', W)
meta = json.load(open(W + '/meta.json'))
from PIL import Image  # noqa: E402
Image.new('RGB', (meta['w'], meta['h']), (40, 90, 40)).save(W + '/mosaic.jpg')
px = lambda p: list(S.ll2px(meta, *S.xy2ll(o, *p)))
random.seed(1)
jit = lambda p, r: [p[0] + random.uniform(-r, r), p[1] + random.uniform(-r, r)]


def scramble(k):
    a = math.radians(37); c, s = math.cos(a) * k, math.sin(a) * k
    f = lambda p: [c * p[0] - s * p[1] + 500, s * p[0] + c * p[1] - 300]
    d = json.loads(json.dumps(true))
    for key in ('origin', 'center', 'geo'):
        d.pop(key, None)
    for h in d['holes']:
        h['line'] = [f(p) for p in h['line']]; h['pin'] = f(h['pin']); h['tees'] = {t: f(p) for t, p in h['tees'].items()}
    for L in d['features'].values():
        for ft in L:
            ft['p'] = [f(p) for p in ft['p']]
    return d, f


def errors(out):
    back = lambda p: S.ll2xy(o, *S.xy2ll(out['origin'], *p))
    e = [S.dist(back(h['pin']), t['pin']) for h, t in zip(out['holes'], true['holes'])]
    e += [S.dist(back(h['tees']['Blue']), t['tees']['Blue']) for h, t in zip(out['holes'], true['holes'])]
    fe = [S.dist(back(p), q) for k, L in out['features'].items() for a, b in zip(L, true['features'][k]) for p, q in zip(a['p'], b['p'])]
    return max(e), max(fe)


d, f = scramble(1.0); json.dump(d, open(W + '/c.json', 'w'))
json.dump({'holes': [{'n': h['n'], 'tee': jit(px(h['tees']['Blue']), 2), 'green': jit(px(h['pin']), 2)} for h in true['holes']]}, open(W + '/p.json', 'w'))
run('fit', W + '/c.json', W + '/p.json', '--dir', W, '--out', W + '/o.json')
out = json.load(open(W + '/o.json'))
e, fe = errors(out)
assert e < 5 and fe < 6, (e, fe)
assert out['id'] == 'u-map-rocky-point' and out['from'] == 'rocky-point' and out['geo'] == 'imagery'
assert json.load(open(W + '/docs.json'))[0]['path_suffix'] == 'lists/courses/u-map-rocky-point'

d, f = scramble(1 / 1.16); json.dump(d, open(W + '/c2.json', 'w'))
json.dump({'control': [{'xy': f(h['pin']), 'px': jit(px(h['pin']), 3)} for h in true['holes']]}, open(W + '/p2.json', 'w'))
r = run('fit', W + '/c2.json', W + '/p2.json', '--dir', W, '--global', '--out', W + '/o2.json')
assert 'scale 1.16' in r.stderr, r.stderr
e, fe = errors(json.load(open(W + '/o2.json')))
assert e < 3 and fe < 3, (e, fe)

run('check', W + '/o.json', '--dir', W, '--hole', '5')
w = json.loads(run('where', W + '/o.json', *map(str, S.xy2ll(o, *true['holes'][4]['pin']))).stdout)
assert w['hole'] == 5 and w['to_pin_yds'] < 5, w
print('sat_map ok: per-hole within %.1f yds, global within %.1f yds' % (errors(out)[0], e))
