#!/usr/bin/env python3
"""Club delivery from TrackMan, to read a swing video against.

Summarises how the club meets the ball for one club (or every club): face,
path, face-to-path, attack angle, dynamic loft, low point and strike location,
and what the misses look like, so frame findings can be checked against
measured numbers instead of guessed from pictures.

Usage:
  python3 -I swing_tm.py --sessions sessions.json [--club Driver] [--prefs prefs.json] [--days 120] [--json out.json]

sessions.json: the golfer's Course Caddie session docs (db_list of
data/users/<id>/lists/sessions, saved as a JSON list), or a file with
{"columns": [...], "shots": [[...], ...]}.
Signs (TrackMan, right-handed): negative = left / in-to-out for path is
positive. clubPath + = in-to-out, - = out-to-in. faceAngle + = open (right),
- = closed. faceToPath + = fade/slice spin, - = draw/hook spin.
"""
import argparse, json, os, statistics as st, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # works under python3 -I too
from club_check import tag_check  # the app's js/club-check.js: drop shots logged under the wrong club
from datetime import date, timedelta

M = ['clubSpeed', 'smash', 'attackAngle', 'clubPath', 'faceAngle', 'faceToPath', 'dynamicLoft', 'launchDir',
     'spinAxis', 'spinLoft', 'carry', 'carrySide', 'lowPoint', 'impactHeight', 'impactOffset']


def load(path, prefs):
    d = json.load(open(path))
    off = set()
    if prefs:
        try:
            p = json.load(open(prefs))
            p = p.get('data', p) if isinstance(p, dict) else {}
            off = {k for k, v in (p.get('off') or {}).items() if v}
        except (OSError, ValueError):
            pass
    out = []
    if isinstance(d, dict) and 'shots' in d:
        cols = d['columns']
        surf = {x.get('id'): x.get('surface') for x in d.get('sessions', [])}
        for r in d['shots']:
            x = dict(zip(cols, r))
            x['surface'] = surf.get(x.get('session'))
            out.append(x)
    else:
        for doc in d if isinstance(d, list) else [d]:
            doc = doc.get('data', doc)
            if doc.get('id') in off:
                continue
            cols = doc['columns']
            for r in doc.get('rows', []):
                x = dict(zip(cols, r))
                x.setdefault('surface', doc.get('surface'))
                out.append(x)
    return out


def q(v, p):
    v = sorted(v)
    if not v:
        return None
    k = (len(v) - 1) * p
    i = int(k)
    return v[i] + (v[min(i + 1, len(v) - 1)] - v[i]) * (k - i)


def good(rows):
    """App's mishit filter: carry < 0.6 x median, or carry/side far outside the spread."""
    c = [r['carry'] for r in rows if r.get('carry') is not None]
    if len(c) < 4:
        return rows, 0
    med = st.median(c)
    mad = st.median([abs(x - med) for x in c]) or 1
    s = [r['carrySide'] for r in rows if r.get('carrySide') is not None]
    sm = st.median(s) if s else 0
    smad = (st.median([abs(x - sm) for x in s]) if s else 1) or 1
    g = [r for r in rows if r.get('carry') is not None and r['carry'] >= .6 * med and abs(r['carry'] - med) <= 3.5 * mad
         and (r.get('carrySide') is None or abs(r['carrySide'] - sm) <= 4 * smad)]
    return g, len(rows) - len(g)


def summ(v):
    v = [x for x in v if x is not None]
    if len(v) < 3:
        return None
    return dict(med=round(st.median(v), 1), sd=round(st.pstdev(v), 1), p10=round(q(v, .1), 1), p90=round(q(v, .9), 1), n=len(v))


def shape(r):
    s, f = r.get('launchDir'), r.get('faceToPath')
    if s is None or f is None:
        return None
    a = 'push' if s > 2 else 'pull' if s < -2 else 'straight'
    b = 'slice' if f > 4 else 'fade' if f > 1.5 else 'hook' if f < -4 else 'draw' if f < -1.5 else 'no curve'
    return a + '-' + b


def analyse(rows, club):
    g, mis = good(rows)
    out = dict(club=club, shots=len(rows), good=len(g), mishits=mis, surface=sorted({str(r.get('surface') or '?') for r in rows}))
    out['metrics'] = {m: summ([r.get(m) for r in g]) for m in M}
    out['metrics'] = {k: v for k, v in out['metrics'].items() if v}
    sh = {}
    for r in g:
        k = shape(r)
        if k:
            sh[k] = sh.get(k, 0) + 1
    tot = sum(sh.values()) or 1
    out['shapes'] = {k: round(100 * v / tot) for k, v in sorted(sh.items(), key=lambda x: -x[1])}
    # what the wide misses have in common
    miss = {}
    for side, test in (('right', lambda x: x > 10), ('left', lambda x: x < -10)):
        w = [r for r in g if r.get('carrySide') is not None and test(r['carrySide'])]
        if len(w) >= 2:
            miss[side] = dict(pct=round(100 * len(w) / len(g)), n=len(w),
                              **{m: round(st.median([r[m] for r in w if r.get(m) is not None]), 1)
                                 for m in ('faceAngle', 'clubPath', 'faceToPath', 'launchDir', 'impactOffset', 'attackAngle')
                                 if sum(r.get(m) is not None for r in w) >= 2})
    out['misses'] = miss
    # which one drives the side: face (start line) or face-to-path (curve)
    def corr(a, b):
        p = [(r[a], r[b]) for r in g if r.get(a) is not None and r.get(b) is not None]
        if len(p) < 6:
            return None
        x, y = zip(*p)
        mx, my = st.fmean(x), st.fmean(y)  # Pearson by hand: statistics.correlation needs Python 3.10
        sxx, syy = sum((v - mx) ** 2 for v in x), sum((v - my) ** 2 for v in y)
        if not sxx or not syy:
            return None
        return round(sum((u - mx) * (v - my) for u, v in zip(x, y)) / (sxx * syy) ** .5, 2)
    out['side_driven_by'] = dict(faceAngle=corr('faceAngle', 'carrySide'), faceToPath=corr('faceToPath', 'carrySide'),
                                 clubPath=corr('clubPath', 'carrySide'))
    out['look_for'] = cues(out)
    return out


def cues(a):
    """Plain-language links from the numbers to what a frame can show."""
    m, c = a['metrics'], []
    g = lambda k: (m.get(k) or {}).get('med')
    path, face, f2p, aa, off = g('clubPath'), g('faceAngle'), g('faceToPath'), g('attackAngle'), g('impactOffset')
    driver = a['club'].lower().startswith(('driver', 'dr'))
    if path is not None and path < -2:
        c.append(f'Path {path}° (out-to-in). Down the line at downswing: shaft steeper than at address or above the trail forearm, trail shoulder moving out toward the ball, shoulders open at impact.')
    if path is not None and path > 3:
        c.append(f'Path +{path}° (in-to-out). Down the line: hands and shaft well under the plane, hips stalled or early extension (hips moving toward the ball), body stuck behind.')
    if face is not None and face > 1.5:
        c.append(f'Face {face}° open at impact. At the top, a cupped lead wrist or a face pointing at the sky-to-behind; at address, a weak grip (fewer than 2 knuckles of the lead hand visible face-on).')
    if face is not None and face < -1.5:
        c.append(f'Face {face}° closed at impact. At the top, a bowed lead wrist or toe-down face; a strong grip at address; hands flipping past the ball at impact.')
    if f2p is not None and abs(f2p) > 2:
        c.append(f'Face-to-path {f2p:+}° gives {"left-to-right" if f2p > 0 else "right-to-left"} curve. Frames cannot measure this: trust TrackMan here and look at the face and path cues above.')
    if aa is not None:
        if driver and aa < 0:
            c.append(f'Driver attack angle {aa}° (hitting down). Face-on at impact: head ahead of the ball, spine tilted toward the target; ball position too far back at address.')
        if not driver and aa > -1:
            c.append(f'Iron attack angle {aa}° (shallow or up). Face-on: weight on the trail side at impact, hands level with or behind the ball (flip). Ties to thin and fat contact.')
        if not driver and aa < -7:
            c.append(f'Iron attack angle {aa}° (steep). Down the line: steep shaft in the downswing; face-on: big lateral slide.')
    if off is not None and abs(off) > 8:
        c.append(f'Strike {abs(off):.0f} mm toward the {"toe" if off > 0 else "heel"}. Down the line: distance from the ball at address, and whether the hands move {"in toward the body" if off > 0 else "out toward the ball"} through impact.')
    for s, v in a['misses'].items():
        if v['pct'] < 20:
            continue
        fa, pa, fp = v.get('faceAngle'), v.get('clubPath'), v.get('faceToPath')
        bits = []
        if fa is not None:
            bits.append(f'face {fa:+}° ({"open" if fa > 0 else "closed"}, so it starts {"right" if fa > 0 else "left"})' if abs(fa) >= 1 else f'face square ({fa:+}°)')
        if pa is not None:
            bits.append(f'path {pa:+}° ({"in-to-out" if pa > 1 else "out-to-in" if pa < -1 else "neutral"})')
        if fp is not None:
            bits.append(f'face-to-path {fp:+}° ({"curves right" if fp > 1.5 else "curves left" if fp < -1.5 else "little curve"})')
        lead = 'the face, since the path barely changes' if pa is not None and abs(pa - (m.get('clubPath') or {}).get('med', pa)) < 1 else 'face and path together'
        c.append(f'{v["pct"]}% of good shots finish more than 10 yds {s}: ' + ', '.join(bits) + f'. Driven by {lead}.')
    if any(str(x).lower() == 'mat' for x in a['surface']):
        c.append('All or part mat data: a mat forgives fat strikes, so low point and attack angle look better than on grass.')
    return c


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sessions', required=True)
    ap.add_argument('--prefs')
    ap.add_argument('--club')
    ap.add_argument('--days', type=int)
    ap.add_argument('--json')
    o = ap.parse_args()
    rows = load(o.sessions, o.prefs)
    # club check (as the app): a shot whose launch, spin and ball speed fit another club was logged under the wrong one
    K = ['club', 'carry', 'ballSpeed', 'launchAngle', 'spinRate']
    ok = tag_check([dict(columns=K, rows=[[r.get(k) for k in K] for r in rows])])
    wrong = {}
    for r in rows:
        if (r.get('carry') or 0) > 0 and not ok(*[r.get(k) for k in K]):
            wrong[r.get('club') or '?'] = wrong.get(r.get('club') or '?', 0) + 1; r['_wrong'] = 1
    rows = [r for r in rows if not r.get('_wrong')]
    if o.days:
        cut = (date.today() - timedelta(days=o.days)).isoformat()
        rows = [r for r in rows if str(r.get('date') or '') >= cut]
    clubs = {}
    for r in rows:
        clubs.setdefault(r.get('club') or '?', []).append(r)
    if o.club:
        k = o.club.lower().replace(' ', '')
        hit = [c for c in clubs if c.lower().replace(' ', '') == k] or [c for c in clubs if k in c.lower().replace(' ', '')]
        if not hit:
            sys.exit(f'no shots for {o.club}; clubs: {", ".join(sorted(clubs))}')
        clubs = {hit[0]: clubs[hit[0]]}
    res = [analyse(v, k) for k, v in sorted(clubs.items(), key=lambda x: -len(x[1])) if len(v) >= 5]
    for a in res:
        a['wrong_club'] = wrong.get(a['club'], 0)
    if o.json:
        json.dump(res, open(o.json, 'w'), indent=1)
    for a in res:
        m = a['metrics']
        print(f"\n== {a['club']}: {a['good']} good shots ({a['mishits']} mishits left out"
              + (f", {a['wrong_club']} tagged {a['club']} but hit like another club" if a['wrong_club'] else '') + f"), surface {'/'.join(a['surface'])}")
        for k in ('clubSpeed', 'clubPath', 'faceAngle', 'faceToPath', 'attackAngle', 'dynamicLoft', 'spinAxis', 'launchDir', 'carrySide', 'lowPoint', 'impactOffset', 'impactHeight'):
            if k in m:
                v = m[k]
                print(f"  {k:13s} median {v['med']:>7}  sd {v['sd']:>5}  p10..p90 {v['p10']} .. {v['p90']}  (n={v['n']})")
        if a['shapes']:
            print('  shapes:', ', '.join(f'{k} {v}%' for k, v in list(a['shapes'].items())[:5]))
        for s, v in a['misses'].items():
            print(f'  misses {s} >10 yds: {v["pct"]}% ->', ', '.join(f'{k} {v[k]}' for k in v if k not in ('pct', 'n')))
        print('  side follows: ', ', '.join(f'{k} r={v}' for k, v in a['side_driven_by'].items() if v is not None))
        for c in a['look_for']:
            print('  * ' + c)


if __name__ == '__main__':
    main()
