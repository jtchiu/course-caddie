#!/usr/bin/env python3
"""Turn TrackMan CSV exports into Course Caddie session documents.

Mirrors parseTM() in the Course Caddie app, so the app reads the result exactly
as if the golfer had imported the file there.

Usage:
  python3 trackman_to_docs.py FILE.csv [FILE2.csv ...] [--existing existing.json] [--out docs.json]

--existing  optional JSON list of session docs already in the golfer's db
            (what db_list returns for data/users/<id>/lists/sessions); shots
            already stored are skipped, as the app does.
Prints a summary to stderr and writes a JSON list of {"path_suffix","data"}.
"""
import csv, io, json, math, re, sys, os
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # works under python3 -I too
from club_check import tag_check  # the app's js/club-check.js

COLS = ['date','session','club','shot','clubSpeed','ballSpeed','smash','attackAngle','clubPath','faceAngle',
        'faceToPath','dynamicLoft','launchAngle','launchDir','spinRate','spinAxis','spinLoft','carry','total',
        'carrySide','totalSide','curve','maxHeight','landingAngle','hangTime','lowPoint','impactHeight','impactOffset']
CI = {c: i for i, c in enumerate(COLS)}
HM = {'clubSpeed': r'^club speed', 'ballSpeed': r'^ball speed', 'smash': r'^smash', 'attackAngle': r'^attack angle',
      'clubPath': r'^club path', 'faceAngle': r'^face angle', 'faceToPath': r'^face to path',
      'dynamicLoft': r'^dynamic loft', 'launchAngle': r'^launch angle', 'launchDir': r'^launch direction',
      'spinRate': r'^spin rate', 'spinAxis': r'^spin axis', 'spinLoft': r'^spin loft', 'curve': r'^curve',
      'maxHeight': r'^(max height|height)', 'landingAngle': r'^land(ing)? angle', 'hangTime': r'^hang time',
      'lowPoint': r'^low point', 'impactHeight': r'^impact height', 'impactOffset': r'^impact offset'}


def num(v):
    try:
        x = float(str(v).strip())
    except (TypeError, ValueError):
        return None
    if not math.isfinite(x):
        return None
    # JS Math.round(x*10)/10 rounds .5 up
    return math.floor(x * 10 + 0.5) / 10


def parse(text, fname):
    text = text.lstrip('﻿')
    rows = list(csv.reader(io.StringIO(text)))
    hi = next((i for i, r in enumerate(rows)
               if any(re.match(r'^club$', c.strip(), re.I) for c in r) and any(re.search('carry', c, re.I) for c in r)), -1)
    if hi < 0:
        raise ValueError('no Club and Carry columns found')
    h = [c.strip().lower() for c in rows[hi]]

    def col(rx):
        return next((i for i, c in enumerate(h) if re.search(rx, c)), -1)
    ci = dict(club=col(r'^club$'), type=col(r'^type$'), date=col(r'^date'),
              carry=col(r'^carry( \(|$| flat| distance)'), total=col(r'^total( \(|$| distance)'),
              side=col(r'^(carry side|carry offline|side|offline)'), tside=col(r'^(total side|total offline|total deviation)'),
              num=col(r'^shot ?#|^shot$'))
    if ci['carry'] < 0:
        ci['carry'] = col('carry')
    xi = {k: col(rx) for k, rx in HM.items()}
    m = re.search(r'surface:\s*(\w+)', ' '.join(c for r in rows[:hi] for c in r), re.I)
    surface = m.group(1) if m else ''
    fm = re.search(r'(\d{4}-\d{2}-\d{2})', fname)
    g = lambda r, i: r[i] if 0 <= i < len(r) else ''
    out, date, k = [], '', 0
    for r in rows[hi + 1:]:
        if not g(r, ci['club']):
            continue
        if ci['type'] >= 0 and g(r, ci['type']) and not re.search('shot', g(r, ci['type']), re.I):
            continue
        c = num(g(r, ci['carry']))
        if c is None:
            continue
        date = date or g(r, ci['date'])[:10] or (fm.group(1) if fm else '')
        k += 1
        row = [None] * len(COLS)
        row[CI['club']] = re.sub(r'\s+', '', g(r, ci['club']))
        try:
            sn = int(float(g(r, ci['num']))) if ci['num'] >= 0 else 0
        except ValueError:
            sn = 0
        row[CI['shot']] = sn or k
        row[CI['carry']] = c
        row[CI['total']] = num(g(r, ci['total']))
        row[CI['carrySide']] = num(g(r, ci['side']))
        row[CI['totalSide']] = num(g(r, ci['tside'])) if ci['tside'] >= 0 else None
        for key, i in xi.items():
            if i >= 0:
                v = num(g(r, i))
                if key == 'smash' and v is not None and v < 0:
                    v = None
                row[CI[key]] = v
        out.append(row)
    sid = 'imp-' + (date or 'nodate') + '-' + re.sub(r'[^\w.-]', '_', fname)[:40] + '-' + str(len(out))
    for row in out:
        row[CI['date']] = date
        row[CI['session']] = sid
    return dict(id=sid, date=date, file=fname, surface=surface, columns=COLS, rows=out)


def main(a):
    files, existing, outp = [], [], None
    i = 0
    while i < len(a):
        if a[i] == '--existing':
            existing = json.load(open(a[i + 1])); i += 2
        elif a[i] == '--out':
            outp = a[i + 1]; i += 2
        else:
            files.append(a[i]); i += 1
    def fmt(v):
        if v is None:
            return ''
        if isinstance(v, (int, float)):
            return str(int(v)) if float(v).is_integer() else str(v)
        return str(v)
    key = lambda d, r: d + '|' + '|'.join(fmt(v) for v in r)
    known = set()
    for s in existing:
        s = s.get('data', s)
        cols = s.get('columns', COLS)
        ix = lambda n: cols.index(n)
        for r in s.get('rows', []):
            known.add(key(s.get('date', ''), [r[ix('club')], r[ix('carry')], r[ix('total')], r[ix('carrySide')], r[ix('totalSide')]]))
    docs = []
    for f in files:
        try:
            s = parse(open(f, encoding='utf-8-sig', errors='replace').read(), os.path.basename(f))
        except Exception as e:
            print(f'{os.path.basename(f)}: could not read ({e})', file=sys.stderr); continue
        keep = [r for r in s['rows'] if key(s['date'], [r[CI['club']], r[CI['carry']], r[CI['total']], r[CI['carrySide']], r[CI['totalSide']]]) not in known]
        if not keep:
            print(f"{s['file']}: already imported", file=sys.stderr); continue
        s['rows'] = keep
        size = len(json.dumps(s))
        clubs = sorted({r[CI['club']] for r in keep})
        print(f"{s['file']}: {len(keep)} shots, {s['date'] or 'no date'}, {s['surface'] or 'surface unknown'}, clubs {', '.join(clubs)} ({size//1024} KB)", file=sys.stderr)
        if size > 250_000:
            print('  too big for one document (256 KB cap): split the CSV and import the halves', file=sys.stderr); continue
        docs.append(dict(path_suffix='lists/sessions/' + s['id'], data=s))
    if docs:
        # Club check, as the app runs it on every switched-on session: count the new shots it will leave out of
        # distances because their launch, spin and ball speed fit another club. The rows are stored as they are.
        test = tag_check([s.get('data', s) for s in existing] + [d['data'] for d in docs])
        by = {}
        for d in docs:
            for r in d['data']['rows']:
                if not test(r[CI['club']], r[CI['carry']], r[CI['ballSpeed']], r[CI['launchAngle']], r[CI['spinRate']]):
                    by[r[CI['club']]] = by.get(r[CI['club']], 0) + 1
        if by:
            print(f"Club check: {sum(by.values())} new shot(s) look like a different club than the one tagged "
                  f"({', '.join(f'{c} {n}' for c, n in sorted(by.items()))}); the caddie leaves them out of distances. "
                  "Usually TrackMan was still on the last club picked.", file=sys.stderr)
    js = json.dumps(docs, separators=(',', ':'))
    if outp:
        open(outp, 'w').write(js)
    else:
        print(js)


if __name__ == '__main__':
    main(sys.argv[1:])
