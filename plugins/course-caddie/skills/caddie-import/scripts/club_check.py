"""Club check: keep a TrackMan shot only when it looks like the club it was tagged with.

Port of the Course Caddie app's js/club-check.js (window.__ccTagCheck). TrackMan keeps the
last club selected, so a whole run of 7-irons can land under "60 wedge". Launch angle and
spin per mph of ball speed both follow loft and barely change with swing length, so a
half-swing wedge still looks like a wedge, but a 7-iron logged as a wedge does not.

Identical copies live in caddie-ask/scripts, caddie-import/scripts and caddie-swing/scripts
(each skill folder must work on its own). Change all three together, and the app's
js/club-check.js with them.

    test = tag_check(sessions)          # session docs as stored in the db (columns + rows)
    test(club, carry, ball_speed, launch_angle, spin_rate) -> True to keep the shot
    off  = tag_check_report(sessions)   # {'n': shots dropped, 'by': {club: n}}
"""
import math

# typical [launch deg, spin rpm per mph of ball speed] by club, from mat sessions; only a starting point
PRI = {'Driver': [13, 18], '3Wood': [12, 33], '5Wood': [13, 37], '7Wood': [14, 40], '2Hybrid': [12, 30], '3Hybrid': [13, 32],
       '4Hybrid': [14, 34], '5Hybrid': [15, 37], '3Iron': [11, 30], '4Iron': [12, 31], '5Iron': [13.5, 33], '6Iron': [15, 36],
       '7Iron': [16, 41], '8Iron': [18, 48], '9Iron': [19.5, 57], 'PitchingWedge': [22, 69], 'GapWedge': [25, 78],
       'SandWedge': [28, 100], 'LobWedge': [31, 130]}


def _ok(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _med(a):
    b = sorted(v for v in a if _ok(v))
    if not b: return None
    m = len(b) >> 1
    return b[m] if len(b) % 2 else (b[m - 1] + b[m]) / 2


def _q(a, p):
    b = sorted(a)
    return b[min(len(b) - 1, math.floor(p * len(b)))]


def _num(v):
    if v is None or v == '': return None
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def _feat(bs, la, sp):
    bs, la, sp = _num(bs), _num(la), _num(sp)
    if la is None or not (sp is not None and sp > 0) or not (bs is not None and bs > 15): return None
    return (la, sp / bs, bs)


def _is_wedge(c):
    return str(c).lower().endswith('wedge')


def _prior(c):
    if c in PRI: return PRI[c]
    s = str(c)
    if len(s) == 7 and s[:2].isdigit() and s[2:] == 'Wedge':  # 46 deg ~ PW, 60 deg ~ 31 deg launch, 133 rpm/mph
        L = int(s[:2]); return [22 + (L - 46) * .65, 69 + (L - 46) * 4.6]
    return None


def _clamp(v, a, b):
    return min(b, max(a, v))


def _fit(L):
    mL = _med([f[0] for f in L]); mR = _med([f[1] for f in L])
    return dict(mL=mL, mR=mR, sL=_clamp(1.4826 * _med([abs(f[0] - mL) for f in L]), 2.5, 4.5),
                sR=_clamp(1.4826 * _med([abs(f[1] - mR) for f in L]), mR * .1, mR * .2))


def _dist(f, k):
    return math.hypot((f[0] - k['mL']) / k['sL'], (f[1] - k['mR']) / k['sR'])


def _shots(sessions):
    """(club, carry, ballSpeed, launchAngle, spinRate) for every row of every session doc."""
    for s in sessions or []:
        s = s.get('data', s) if isinstance(s, dict) and isinstance(s.get('data'), dict) else s
        cols = s.get('columns') or []
        ix = {c: i for i, c in enumerate(cols)}
        for r in s.get('rows', []):
            g = lambda k: r[ix[k]] if k in ix and ix[k] < len(r) else None
            yield str(g('club')), _num(g('carry')), g('ballSpeed'), g('launchAngle'), g('spinRate')


def fit_clubs(sessions):
    """Each club's centre and spread in launch angle and spin per mph, plus its ball speed band."""
    by = {}
    for c, carry, bs, la, sp in _shots(sessions):
        if not (carry and carry > 0): continue
        f = _feat(bs, la, sp)
        if f: by.setdefault(c, []).append(f)
    C = {}
    for c, l in by.items():
        if len(l) < 8: continue
        # start from a typical launch and spin for the club's loft, so even a session or two of wrongly
        # tagged shots can't become the centre; then re-fit on the shots near the centre, twice
        P = _prior(c); k = _fit(l)
        if P:
            near = [f for f in l if math.hypot((f[0] - P[0]) / 3.5, (f[1] - P[1]) / (P[1] * .22)) <= 2.5]
            if len(near) >= 6: k = _fit(near)
        for _ in range(2):
            core = [f for f in l if _dist(f, k) <= 2]
            if len(core) >= 6: k = _fit(core)
        core = [f[2] for f in l if _dist(f, k) <= 2]
        bb = core if len(core) >= 6 else [f[2] for f in l]
        k['bHi'] = _q(bb, .9) * 1.08
        k['bLo'] = 0 if _is_wedge(c) else _med(bb) * .85  # wedges can be swung softer, other clubs can't
        C[c] = k
    return C


def tag_check(sessions):
    """Returns test(club, carry, ball_speed, launch_angle, spin_rate) -> True to keep the shot.

    Pass the same sessions the caddie uses (switched-off sessions left out, before any date cut),
    as the app does."""
    C = fit_clubs(sessions)

    def test(club, carry=None, bs=None, la=None, sp=None):
        k = C.get(str(club))
        if not k: return True
        f = _feat(bs, la, sp)
        if not f: return True  # nothing to judge it by
        d0 = _dist(f, k)
        if not (f[2] > k['bHi'] or f[2] < k['bLo']) and d0 <= 3.5: return True
        # wrong club only when it is out of this club's ball speed band (or far off its launch and spin)
        # AND a clean fit for another club. Far from every club is a mishit, which the mishit filter counts
        for c, o in C.items():
            if c == str(club): continue
            d = _dist(f, o)
            if d <= 2 and d < d0 and o['bLo'] <= f[2] <= o['bHi']: return False
        return True
    test.clubs = C
    return test


def tag_check_report(sessions, test=None):
    test = test or tag_check(sessions)
    by = {}
    for c, carry, bs, la, sp in _shots(sessions):
        if carry and carry > 0 and not test(c, carry, bs, la, sp): by[c] = by.get(c, 0) + 1
    return dict(n=sum(by.values()), by=by)
