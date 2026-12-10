#!/usr/bin/env python3
"""Build a Course Caddie course document from a scorecard, the same shape the app's
"Add a course" form saves (scorecard only, straight generic holes, no hazards).

Usage: python3 make_course.py card.json [--out doc.json]
card.json: {"name": "Pine Hollow", "where": "optional town",
            "tees": ["Blue", "White"],
            "holes": [{"par": 4, "hcp": 7, "yds": [402, 380]}, ...]}   # yds in the same order as tees
"""
import json, sys, time

a = sys.argv[1:]
outp = a[a.index('--out') + 1] if '--out' in a else None
card = json.load(open(a[0]))
T = card.get('tees') or ['Tees']
holes = []
for i, h in enumerate(card['holes']):
    ys = [int(y or 0) for y in h.get('yds', [])] + [0] * len(T)
    ys = ys[:len(T)]
    mx = max(ys + [100])
    holes.append(dict(n=i + 1, par=int(h.get('par') or 4), hcp=h.get('hcp') or None,
                      tees={t: [0, mx - (ys[j] or mx)] for j, t in enumerate(T)},
                      line=[[0, 0], [0, mx]], pin=[0, mx]))
cid = 'u-' + format(int(time.time() * 1000), 'x')
doc = dict(id=cid, name=card.get('name') or 'My course', user=True, teeSets=[{'name': t} for t in T], holes=holes)
if card.get('where'):
    doc['where'] = card['where']
res = [dict(path_suffix='lists/courses/' + cid, data=doc)]
js = json.dumps(res, separators=(',', ':'))
open(outp, 'w').write(js) if outp else print(js)
print(f"{doc['name']}: {len(holes)} holes, tees {', '.join(T)}, par {sum(h['par'] for h in holes)}", file=sys.stderr)
