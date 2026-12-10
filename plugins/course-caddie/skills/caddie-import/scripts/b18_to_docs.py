#!/usr/bin/env python3
"""Turn an 18Birdies data archive (JSON) into Course Caddie round documents.

Mirrors B18.parse() in the Course Caddie app. Only golf fields are kept: no
name, email, phone or other account data from the archive is copied.

Usage: python3 b18_to_docs.py ARCHIVE.json [--out docs.json]
Writes a JSON list of {"path_suffix","data"}; one per round, id = 18Birdies round id,
so importing a newer archive overwrites the same documents instead of duplicating.
"""
import json, sys, datetime


def i(v):
    try:
        return int(v or 0)
    except (TypeError, ValueError):
        try:
            return int(float(v))
        except (TypeError, ValueError):
            return 0


def f(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0


def parse(j):
    md = j.get('myData', j) if isinstance(j, dict) else None
    rounds = ((md or {}).get('activityData') or {}).get('rounds')
    if not isinstance(rounds, list):
        raise ValueError('not an 18Birdies archive (no activityData.rounds)')
    names = {}
    cd = md.get('clubData') or {}
    for c in (cd.get('playedClubs') or []) + (cd.get('postedInClubs') or []):
        if c.get('clubId'):
            names[c['clubId']] = c.get('name')
    out = []
    for r in rounds:
        if not r or not r.get('id') or not isinstance(r.get('holeStrokes'), list):
            continue
        s = r.get('stats') or {}
        hs = [i(x) for x in r['holeStrokes']]
        ts = r.get('timestamp') or 0
        d = datetime.datetime.fromtimestamp(ts / 1000)
        cid = (r.get('clubId') or {}).get('id', '') if isinstance(r.get('clubId'), dict) else ''
        rh = r.get('roundHandicap')
        drives = []
        for e in r.get('shotEntries') or []:
            if e and f(e.get('distanceInYards')) > 0:
                st = e.get('stickTypeAndNumber') or {}
                drives.append(dict(hole=e.get('holeNumber'), club=f"{st.get('type') or ''} {st.get('number') or ''}",
                                   yds=round(f(e['distanceInYards'])), tee=e.get('teeName') or ''))
        out.append(dict(
            id=str(r['id']), ts=ts, date=d.strftime('%Y-%m-%d'), clubId=cid, course=names.get(cid) or 'Unknown course',
            strokes=f(r.get('strokes')), toPar=f(r.get('score')), holes=hs, n=sum(1 for x in hs if x > 0),
            hcp=float(rh) if rh not in (None, '') else None,
            st=dict(fl=i(s.get('fairwayLefts')), fm=i(s.get('fairwayMiddles')), fr=i(s.get('fairwayRights')),
                    fs=i(s.get('fairwayShorts')), fg=i(s.get('fairwayLongs')), fh=i(s.get('fairwayHoleCount')),
                    gir=i(s.get('gir')), gl=i(s.get('girLefts')), gr=i(s.get('girRights')), gs=i(s.get('girShorts')),
                    gg=i(s.get('girLongs')), gn=i(s.get('girNoChances')), gh=i(s.get('girHoleCount')),
                    putts=i(s.get('putts')), eag=i(s.get('eagles')) + i(s.get('doubleEagleOrBetter')) + i(s.get('aces')),
                    bir=i(s.get('birdies')), par=i(s.get('pars')), bog=i(s.get('bogeys')), dbl=i(s.get('doubleBogeyOrWorse'))),
            drives=drives))
    return out


if __name__ == '__main__':
    a = sys.argv[1:]
    outp = a[a.index('--out') + 1] if '--out' in a else None
    src = [x for x in a if x != '--out' and x != outp][0]
    rs = parse(json.load(open(src, encoding='utf-8-sig')))
    docs = [dict(path_suffix='lists/rounds18b/' + r['id'], data=r) for r in rs]
    use = [r for r in rs if r['n'] >= 9 and r['strokes'] > 0]
    if rs:
        ds = sorted(r['date'] for r in rs)
        print(f'{len(rs)} rounds ({len(use)} of 9+ holes), {ds[0]} to {ds[-1]}, {len({r["course"] for r in rs})} courses', file=sys.stderr)
    js = json.dumps(docs, separators=(',', ':'))
    open(outp, 'w').write(js) if outp else print(js)
