#!/usr/bin/env python3
"""Course Caddie analysis from a golfer's own data (pulled from their Course Caddie db).

Commands
  bag   --sessions S.json [--oncourse O.json] [--grass G.json] [--prefs P.json] [--days N]
        per-club carry, total, spread and miss pattern, with the same mishit filter as the app
  club  YARDS --sessions S.json [--lie fairway|tee|rough|bunker|trees] [--wind MPH --wind-from into|help|left|right]
        [--elev FEET (+ uphill)] [--temp F] [--green-depth 28] [--green-width 24] [--oncourse O.json] [--grass G.json]
        rank clubs for a target by how often the golfer's real shots finish on a green there
  Any command: --recent strong|normal|mild|off (default normal: shot half-life 60 days, round half-life 90 days,
        as in the app; recent shots and rounds count more)
  game  --rounds R.json [--last 20] [--hcp 15]
        18Birdies strokes-gained estimate per 18 against a handicap benchmark (same model as the app)
  shots --shots SH.json [--putts PU.json] [--base tour|amateur]
        true strokes gained per logged shot (by round: tee, approach, short game, putting), costliest shots, miss tags

Inputs are what db_list / db_get return: a JSON list of documents (each the document itself or
{"id","data"}), or one JSON object per line. Missing files are fine where optional.
"""
import json, math, os, random, statistics as st, sys, datetime
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # works under python3 -I too
from club_check import tag_check  # the app's js/club-check.js: drop shots logged under the wrong club


def load(path):
    if not path:
        return None
    txt = open(path, encoding='utf-8').read().strip()
    try:
        v = json.loads(txt)
    except json.JSONDecodeError:
        v = [json.loads(l) for l in txt.splitlines() if l.strip()]
    if isinstance(v, dict) and 'docs' in v:
        v = v['docs']
    return v


def unwrap(d):
    return d.get('data', d) if isinstance(d, dict) and 'data' in d and isinstance(d['data'], dict) else d


def med(a):
    return st.median(a) if a else 0


# ---------- recency (same as the app): weight 0.5 ** (age / half-life); a club with few recent shots gets a longer half-life ----------
HL = dict(range=60, round=90)  # days; --recent strong|normal|mild|off changes both, like the app's "Recent ... count more" setting
HL_OPT = dict(strong=(30, 60), normal=(60, 90), mild=(120, 180), off=(0, 0))


def set_recent(a):
    r = HL_OPT.get(str(a.get('recent', 'normal')), HL_OPT['normal']); HL['range'], HL['round'] = r


def age_days(d):
    if d is None or d == '': return None
    try:
        if isinstance(d, (int, float)):
            t = datetime.date.fromtimestamp(d / 1000 if d > 1e11 else d)
        else:
            t = datetime.date.fromisoformat(str(d)[:10])
    except (ValueError, OSError, OverflowError):
        return None
    return max(0, (datetime.date.today() - t).days)


def rw(d, kind, hl=None):
    hl = HL[kind] if hl is None else hl
    if not hl: return 1.0
    a = age_days(d)
    return .5 if a is None else .5 ** (a / hl)


def ess(L):
    s = sum(x['w'] for x in L); q2 = sum(x['w'] ** 2 for x in L)
    return s * s / q2 if q2 else 0


def rw_fit(L, kind, min_ess):
    """Sets x['w'] on every item (x['d'] = date, x.get('w0') = base weight); stretches the half-life until there is enough weight."""
    hl = HL[kind]
    def setw(h):
        for x in L: x['w'] = x.get('w0', 1.0) * rw(x.get('d'), kind, h)
    if not hl or not L:
        setw(0); return 0, ess(L)
    need = min(min_ess, len(L) * .75); setw(hl); e = ess(L); i = 0
    while e < need and i < 14:
        hl *= 1.4; setw(hl); e = ess(L); i += 1
    return hl, e


def wmed(L, f):
    a = sorted(((f(x), x.get('w', 1.0)) for x in L), key=lambda p: p[0])
    if not a: return 0
    W = sum(p[1] for p in a); c = 0
    for v, w in a:
        c += w
        if c >= W / 2: return v
    return a[-1][0]


def rw_sample(L, M):
    """M items drawn in proportion to weight (systematic: the same data always gives the same picks)."""
    W = sum(x['w'] for x in L)
    if not L or W <= 0 or not M: return []
    stp = W / M; u = stp / 2; c = 0; out = []
    for x in L:
        c += x['w']
        while u < c and len(out) < M:
            out.append(x); u += stp
    while len(out) < M: out.append(L[-1])
    return out


def q(a, p):
    b = sorted(a)
    if not b:
        return 0
    k = (len(b) - 1) * p
    f = math.floor(k)
    return b[f] + (b[min(f + 1, len(b) - 1)] - b[f]) * (k - f)


def name(c):
    import re
    if re.match(r'^driver$', c, re.I): return 'Driver'
    for pat, fmt in [(r'^(\d+)\s*wood$', '{} wood'), (r'^(\d+)\s*hybrid$', '{} hybrid'), (r'^(\d+)\s*iron$', '{} iron'), (r'^(\d+)\s*wedge$', '{}° wedge')]:
        m = re.match(pat, c, re.I)
        if m: return fmt.format(m.group(1))
    for k, v in {'pitchingwedge': 'Pitching wedge', 'gapwedge': 'Gap wedge', 'sandwedge': 'Sand wedge', 'lobwedge': 'Lob wedge'}.items():
        if c.lower() == k: return v
    return c


def grass_stats(grass, rb=0.0):
    """Grass-day log (db lists/grass): per club median carry/total, own ball first, range balls scaled up by rb %."""
    by = {}
    for d in grass or []:
        d = unwrap(d); k = 1 + rb / 100 if d.get('ball') == 'range' else 1
        for sh in d.get('shots', []):
            c, carry, total = (list(sh) + [None, None])[:3]
            if carry and carry > 0:
                by.setdefault(c, []).append(dict(carry=carry * k, total=total * k if total else None, range=d.get('ball') == 'range'))
    R = {}
    for c, a in by.items():
        own = [x for x in a if not x['range']]; use = own if len(own) >= 3 else a
        m = med([x['carry'] for x in use])
        keep = [x for x in use if m * .75 <= x['carry'] <= m * 1.2] if len(use) >= 3 else use
        tt = [x['total'] for x in keep if x['total']]
        R[c] = dict(carry=med([x['carry'] for x in keep]), total=med(tt) if len(tt) >= 2 else None, n=len(keep))
    return R


def blend_oc(oc, gs, mats):
    """Same rule as the app (js/grass-day.js): typed wins; else grass and course-round carries averaged by shot count;
    clubs with neither (not driver) get the bag-wide measured/mat ratio, eased toward 1."""
    out = {}
    for c in mats:
        o = oc.get(c) or {}; g = gs.get(c)
        if o.get('src') == 'typed': out[c] = dict(o, why='typed'); continue
        parts = ([dict(carry=g['carry'], total=g['total'], n=g['n'], w='grass')] if g and g['n'] else []) + \
                ([dict(carry=float(o['carry']), total=float(o['total']) if o.get('total') else None, n=o.get('n') or 5, w='course')] if o.get('carry') else [])
        if parts:
            n = sum(p['n'] for p in parts); carry = sum(p['carry'] * p['n'] for p in parts) / n
            tp = [p for p in parts if p['total']]
            total = carry + sum((p['total'] - p['carry']) * p['n'] for p in tp) / sum(p['n'] for p in tp) if tp else None
            out[c] = dict(carry=carry, total=total, n=n, why='+'.join(p['w'] for p in parts))
    rs = [out[c]['carry'] / mats[c][0] for c in out if out[c]['why'] != 'typed' and c.lower() != 'driver' and mats[c][0]]
    if gs and len(rs) >= 2:
        r = 1 + (med(rs) - 1) * len(rs) / (len(rs) + 2)
        for c, (mat, mt) in mats.items():
            if c not in out and c.lower() != 'driver': out[c] = dict(carry=mat * r, total=None, n=None, why=f'fitted x{r:.3f}')
    return out


def clubs(sessions, prefs=None, days=0, oncourse=None, grass=None, rb=0.0):
    off = (prefs or {}).get('off') or {}
    cut = (datetime.date.today() - datetime.timedelta(days=days)).isoformat() if days else ''
    by, wrong = {}, {}
    live = [unwrap(s) for s in sessions or [] if not off.get(unwrap(s).get('id'))]
    tag_ok = tag_check(live)  # fitted on every switched-on session, before the date cut, as the app does
    for s in live:
        if cut and str(s.get('date', '')) < cut: continue
        cols = s.get('columns')
        ix = {c: i for i, c in enumerate(cols)}
        for r in s.get('rows', []):
            g = lambda k: r[ix[k]] if k in ix and ix[k] < len(r) else None
            carry = g('carry')
            if not carry or carry <= 0: continue
            if not tag_ok(g('club'), carry, g('ballSpeed'), g('launchAngle'), g('spinRate')):
                wrong[str(g('club'))] = wrong.get(str(g('club')), 0) + 1; continue
            side = g('carrySide') or 0
            tside = g('totalSide')
            by.setdefault(str(g('club')), []).append(dict(carry=carry, total=g('total') if (g('total') or 0) > 0 else carry,
                                                         side=side, tside=tside if tside is not None else side,
                                                         spd=g('clubSpeed'), surface=s.get('surface', ''), d=s.get('date')))
    oc = ((oncourse or {}).get('clubs')) or {}
    kept = {}
    for c, allx in by.items():
        rw_fit(allx, 'range', 30)  # recent shots count more: filter, medians and pattern all follow the weights
        mc = wmed(allx, lambda x: x['carry']); madc = wmed(allx, lambda x: abs(x['carry'] - mc)) * 1.4826
        ms = wmed(allx, lambda x: x['side']); mads = wmed(allx, lambda x: abs(x['side'] - ms)) * 1.4826
        keep = [x for x in allx if x['carry'] >= mc * .6 and abs(x['carry'] - mc) <= max(3.5 * madc, 10) and abs(x['side'] - ms) <= max(4 * mads, 12)]
        if c.lower().endswith('wedge'):
            # full swings only, like the app's main club list (partials are their own clubs there)
            sp = [x['spd'] for x in keep if x['spd']]
            if len(sp) >= 5:
                top = q(sp, .9); keep = [x for x in keep if not x['spd'] or x['spd'] / top >= .86]
        if len(keep) < 3: continue
        kept[c] = keep
    mats = {c: (wmed(k, lambda x: x['carry']), wmed(k, lambda x: x['total'])) for c, k in kept.items()}
    if grass: oc = blend_oc(oc, grass_stats(grass, rb), mats)
    out = {}
    for c, keep in kept.items():
        allx = by[c]; mat, mt = mats[c]
        o = oc.get(c) or {}
        kc = (o.get('carry') / mat) if o.get('carry') and mat else 1.0
        kt = (o.get('total') / mt) if o.get('carry') and o.get('total') and mt else kc
        sh = rw_sample([dict(carry=x['carry'] * kc, total=x['total'] * kt, side=x['side'], tside=x['tside'], w=x['w']) for x in keep], len(keep))
        recent = sum(1 for x in keep if (age_days(x.get('d')) or 999) <= 60)
        C = [x['carry'] for x in sh]; T = [x['total'] for x in sh]; X = [x['tside'] for x in sh]
        out[c] = dict(club=c, name=name(c), n=len(allx), kept=len(keep), mishits=len(allx) - len(keep), wrong_club=wrong.get(c, 0), shots=sh,
                      carry=med(C), total=med(T), p10=q(C, .1), p90=q(C, .9), carry_sd=st.pstdev(C), bias=st.mean(X),
                      side_sd=st.pstdev(X), left10=sum(x < -10 for x in X) / len(X), right10=sum(x > 10 for x in X) / len(X),
                      oncourse=bool(o.get('carry')), recent60=recent, ess=round(ess(keep)), source=o.get('why') or ('course' if o.get('carry') else 'mat'), mat=mat, surfaces=sorted({x['surface'] for x in keep if x['surface']}))
    return dict(sorted(out.items(), key=lambda kv: -kv[1]['total']))


def bag(a):
    cl = clubs(load(a.get('sessions')), load(a.get('prefs')) if a.get('prefs') else None, int(a.get('days', 0)),
               unwrap(load(a.get('oncourse'))) if a.get('oncourse') else None,
               load(a.get('grass')) if a.get('grass') else None, float(a.get('range-balls', 0)))
    if not cl:
        print('No clubs with 3+ good shots yet. Import some TrackMan sessions first.'); return
    print(f"{'Club':16}{'shots':>6}{'carry':>7}{'total':>7}{'p10-p90 carry':>15}{'side bias':>10}{'side sd':>8}{'>10L':>6}{'>10R':>6}")
    prev = None
    for c in cl.values():
        print(f"{c['name']:16}{c['kept']:>6}{c['carry']:>7.0f}{c['total']:>7.0f}{c['p10']:>8.0f}-{c['p90']:<6.0f}{c['bias']:>+10.1f}{c['side_sd']:>8.1f}{c['left10']:>6.0%}{c['right10']:>6.0%}"
              + (f" ({c['source']}, mat {c['mat']:.0f})" if c['oncourse'] else '') + (f"  gap {prev - c['carry']:.0f}" if prev else ''))
        prev = c['carry']
    print('\nCarry and total in yards; side: negative = left, positive = right (right-handed view). Mishits dropped per club.')
    wr = {c['name']: c['wrong_club'] for c in cl.values() if c['wrong_club']}
    if wr: print('Club check left out shots whose launch, spin and ball speed fit another club (TrackMan was still on the last club picked): '
                 + ', '.join(f'{k} {v}' for k, v in wr.items()) + '.')
    print(f"Recent shots count more (half-life {HL['range']} days; a club with few recent shots leans on older ones). --recent off for a plain average." if HL['range'] else 'Every session counts the same (--recent off).')
    surf = sorted({s for c in cl.values() for s in c['surfaces']})
    if surf: print('Surfaces:', ', '.join(surf), '(mat totals overstate roll for irons and wedges on real turf)')


LIE = dict(tee=1.0, fairway=1.0, rough=.94, bunker=.88, trees=.75)


def club(a):
    yds = float(a['_'][0])
    cl = clubs(load(a.get('sessions')), None, 0, unwrap(load(a.get('oncourse'))) if a.get('oncourse') else None,
               load(a.get('grass')) if a.get('grass') else None, float(a.get('range-balls', 0)))
    lie = LIE.get(a.get('lie', 'fairway'), 1.0)
    mph = float(a.get('wind', 0)); wf = a.get('wind-from', 'into')
    elev = float(a.get('elev', 0)); temp = float(a.get('temp', 70))
    gd = float(a.get('green-depth', 28)) / 2; gw = float(a.get('green-width', 24)) / 2
    # rules of thumb: into costs 1%/mph, helping adds 0.5%/mph; 1 yd per 3 ft of elevation; 1% per 10F from 70F
    dist_k = lie * (1 + (temp - 70) / 1000)
    if wf == 'into': dist_k *= 1 - mph / 100
    elif wf == 'help': dist_k *= 1 + mph / 200
    plays = elev / 3
    rng = random.Random(7)
    res = []
    for c in cl.values():
        if c['club'].lower() == 'driver' and a.get('lie', 'fairway') != 'tee': continue
        on = short = long_ = 0; miss = []
        n = 0
        for x in c['shots']:
            for _ in range(20):
                n += 1
                t = x['total'] * dist_k - plays + rng.gauss(0, 1.5)
                s = x['tside'] + rng.gauss(0, 1.0)
                if wf in ('left', 'right'):
                    s += (1 if wf == 'left' else -1) * mph * .6 * x['carry'] / 100
                s -= c['bias']  # golfer aims off by their average miss
                dy, dx = t - yds, s
                if (dy / gd) ** 2 + (dx / gw) ** 2 <= 1: on += 1
                elif dy < 0: short += 1
                else: long_ += 1
                miss.append(math.hypot(dy, dx))
        res.append((on / n, -med(miss), c, short / n, long_ / n, med(miss)))
    res.sort(key=lambda r: (r[0], r[1]), reverse=True)
    print(f'Target {yds:.0f} yds, lie {a.get("lie","fairway")}, wind {mph:.0f} mph {wf if mph else ""}, elevation {elev:+.0f} ft, {temp:.0f}F.'
          f' Green {gd*2:.0f} deep x {gw*2:.0f} wide.')
    print(f"{'Club':16}{'on green':>9}{'short':>7}{'long':>6}{'median miss':>12}{'aim':>14}")
    for p, _, c, sh, lg, mm in res[:5]:
        aim = -c['bias']
        print(f"{c['name']:16}{p:>9.0%}{sh:>7.0%}{lg:>6.0%}{mm:>10.0f} y  {abs(aim):>5.0f} y {'left' if aim < 0 else 'right'}")
    if res:
        b = res[0]
        print(f"\nPick: {b[2]['name']}, aimed {abs(b[2]['bias']):.0f} yds {'left' if b[2]['bias'] > 0 else 'right'} of the flag to allow for the usual miss."
              ' Based on', b[2]['kept'], 'of their own shots.')


BENCH = [dict(h=0, toPar=2.5, fir=.57, gir=10, putts=30.6, dbl=.4), dict(h=5, toPar=7.6, fir=.53, gir=8.1, putts=31.4, dbl=1.1),
         dict(h=10, toPar=12.9, fir=.48, gir=6.4, putts=32.2, dbl=2.2), dict(h=15, toPar=17.6, fir=.44, gir=5.1, putts=32.9, dbl=3.4),
         dict(h=20, toPar=22.5, fir=.39, gir=3.9, putts=33.6, dbl=4.9), dict(h=25, toPar=27.5, fir=.35, gir=2.9, putts=34.4, dbl=6.4)]


def bench(h):
    if h <= 0: return BENCH[0]
    for i in range(1, len(BENCH)):
        if h <= BENCH[i]['h']:
            a, b = BENCH[i - 1], BENCH[i]; t = (h - a['h']) / (b['h'] - a['h'])
            return {k: a[k] + (b[k] - a[k]) * t for k in a}
    return BENCH[-1]


def game(a):
    rs = [unwrap(r) for r in (load(a.get('rounds')) or [])]
    R = sorted([r for r in rs if r.get('n', 0) >= 9 and r.get('strokes', 0) > 0], key=lambda r: -r.get('ts', 0))[:int(a.get('last', 20))]
    if len(R) < 3:
        print('Need at least 3 rounds of 9+ holes.'); return
    L = [dict(r=r, d=r.get('ts') or r.get('date')) for r in R]; rw_fit(L, 'round', 6)  # recent rounds count more, like the app
    W = {id(x['r']): x['w'] for x in L}
    H = sum(r['n'] * W[id(r)] for r in R); k = 18 / H
    t = lambda f: sum(f(r) * W[id(r)] for r in R) * k
    A = dict(toPar=t(lambda r: r['toPar']), gir=t(lambda r: r['st']['gir']), putts=t(lambda r: r['st']['putts']), dbl=t(lambda r: r['st']['dbl']))
    fh = sum(r['st']['fh'] * W[id(r)] for r in R); A['fir'] = sum(r['st']['fm'] * W[id(r)] for r in R) / fh if fh else 0
    fl, fr, fs = (sum(r['st'][x] * W[id(r)] for r in R) for x in ('fl', 'fr', 'fs'))
    gs, gl, gr, gg = (sum(r['st'][x] * W[id(r)] for r in R) for x in ('gs', 'gl', 'gr', 'gg'))
    h = float(a.get('hcp', 15)); b = bench(h)
    tee = (A['fir'] - b['fir']) * 14 * .3; app = (A['gir'] - b['gir']) * .65; putt = b['putts'] - A['putts']; tot = b['toPar'] - A['toPar']
    print(f"Last {len(R)} rounds ({R[-1]['date']} to {R[0]['date']}), per 18 holes:")
    print(f"  score {A['toPar']:+.1f}, fairways {A['fir']:.0%}, greens {A['gir']:.1f}, putts {A['putts']:.1f}, doubles+ {A['dbl']:.1f}")
    fm = fl + fr + fs
    if fm: print(f"  fairway misses: left {fl/fm:.0%}, right {fr/fm:.0%}, short {fs/fm:.0%}")
    gm = gs + gl + gr + gg
    if gm: print(f"  green misses: short {gs/gm:.0%}, long {gg/gm:.0%}, left {gl/gm:.0%}, right {gr/gm:.0%}")
    print(f"Strokes gained per 18 vs a {h:g} handicap (positive = better):")
    for lab, v in [('off the tee', tee), ('approach', app), ('around the green + penalties', tot - tee - app - putt), ('putting', putt), ('total', tot)]:
        print(f"  {lab:30}{v:+.1f}")
    print('Estimate from round totals (no shot data in 18Birdies exports); benchmark = approximate amateur averages.')
    if HL['round']: print(f"Recent rounds count more (half-life {HL['round']} days); --recent off for a plain average.")


# ---------- logged shots: strokes gained per shot and miss tags ----------
def _lerp(t, x):
    if x <= t[0][0]: return t[0][1]
    for i in range(1, len(t)):
        if x <= t[i][0]:
            a, b = t[i - 1], t[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])
    a, b = t[-2], t[-1]; return b[1] + (b[1] - a[1]) * (x - b[0]) / (b[0] - a[0])


TOUR = dict(
    tee=[[100,2.92],[120,2.99],[140,2.97],[160,2.99],[180,3.05],[200,3.12],[220,3.17],[240,3.25],[260,3.45],[280,3.65],[300,3.71],[320,3.79],[340,3.86],[360,3.92],[380,3.96],[400,3.99],[420,4.02],[440,4.08],[460,4.17],[480,4.28],[500,4.41],[520,4.54],[540,4.65],[560,4.74],[580,4.79],[600,4.82],[650,5.0]],
    fairway=[[0,2.0],[5,2.1],[10,2.18],[20,2.4],[30,2.52],[40,2.6],[60,2.7],[80,2.75],[100,2.8],[120,2.85],[140,2.91],[160,2.98],[180,3.08],[200,3.19],[220,3.32],[240,3.45],[260,3.58],[280,3.69],[300,3.78],[320,3.84],[340,3.88],[360,3.95],[380,4.03],[400,4.11],[450,4.25],[500,4.53],[550,4.8],[600,5.0]],
    rough=[[0,2.15],[5,2.25],[10,2.34],[20,2.59],[30,2.7],[40,2.78],[60,2.91],[80,2.96],[100,3.02],[120,3.08],[140,3.15],[160,3.23],[180,3.31],[200,3.42],[220,3.53],[240,3.64],[260,3.74],[280,3.83],[300,3.9],[350,4.05],[400,4.3],[500,4.7],[600,5.1]],
    sand=[[0,2.3],[5,2.35],[10,2.43],[20,2.53],[30,2.66],[40,2.82],[60,3.15],[80,3.24],[100,3.23],[120,3.21],[140,3.22],[160,3.28],[180,3.4],[200,3.55],[220,3.7],[240,3.84],[260,3.93],[300,4.04],[400,4.5],[600,5.3]],
    recovery=[[0,2.9],[50,3.3],[100,3.8],[120,3.78],[140,3.8],[160,3.81],[180,3.82],[200,3.87],[220,3.92],[240,3.97],[260,4.03],[280,4.1],[300,4.2],[400,4.6],[600,5.4]],
    green=[[0,1],[1,1.0],[2,1.01],[3,1.04],[4,1.13],[5,1.23],[6,1.34],[7,1.42],[8,1.5],[9,1.56],[10,1.61],[15,1.78],[20,1.87],[30,1.98],[40,2.06],[50,2.14],[60,2.21],[90,2.4],[150,2.6]])
AFW = [[0,2.3],[10,2.4],[20,2.55],[40,2.75],[60,2.85],[80,2.95],[100,3.05],[125,3.15],[150,3.3],[175,3.45],[200,3.6],[225,3.75],[250,3.9],[300,4.15],[400,4.6],[500,5.1],[650,5.8]]
APUTT = [[0,1],[2,1.01],[3,1.05],[5,1.25],[8,1.5],[10,1.6],[15,1.75],[20,1.85],[30,1.98],[40,2.06],[60,2.2],[90,2.35]]


def expect(base, lie, d):
    """expected strokes to hole out; d in yards (green distances are converted to feet)"""
    if lie == 'green': return 0 if d <= 0 else _lerp(TOUR['green'] if base == 'tour' else APUTT, d * 3)
    if d <= 0: return 0
    if base == 'tour':
        if lie == 'water': return 1 + _lerp(TOUR['rough'], d)
        if lie == 'tee': return _lerp(TOUR['tee'] if d >= 100 else TOUR['fairway'], d)
        return _lerp(TOUR.get('recovery' if lie == 'trees' else lie, TOUR['rough']), d)
    f = _lerp(AFW, d)
    return {'tee': f, 'fairway': f, 'sand': f + (.45 if d < 60 else .35), 'trees': f + .75,
            'water': 1 + f + (.15 if d < 30 else .25)}.get(lie, f + (.15 if d < 30 else .25))


def group(club):
    c = (club or '').lower()
    if 'driver' in c: return 'Driver'
    if any(k in c for k in ('wood', 'hybrid', 'rescue')): return 'Woods and hybrids'
    if 'wedge' in c or c[:2] in ('pw', 'sw', 'gw', 'lw', 'aw'): return 'Wedges'
    return 'Irons'


def shots(a):
    """strokes gained per logged shot, by round and part of the game, plus miss tags by club group"""
    S = [unwrap(d) for d in (load(a.get('shots')) or [])]
    P = {unwrap(d)['id']: unwrap(d) for d in (load(a.get('putts')) or [])}
    base = a.get('base', 'tour')
    if not S:
        print('No logged shots yet. On the Play tab: Log this shot, tap where it finished, tag the miss.'); return
    holes = {}
    for s in S: holes.setdefault((s['date'], s.get('courseName') or s['course'], s['hole']), []).append(s)
    rounds, worst = {}, []
    for (date, course, hole), L in sorted(holes.items()):
        L.sort(key=lambda s: s['n'])
        R = rounds.setdefault((date, course), dict(tee=0., app=0., short=0., putt=0., holes=0, open=0))
        R['holes'] += 1
        for i, s in enumerate(L):
            e = s.get('end') or {}
            if e.get('holed'): fl, fd = 'green', 0
            elif e.get('lie'): fl, fd = e['lie'], e['d']
            elif i + 1 < len(L): fl, fd = L[i + 1]['lie'], L[i + 1]['d']
            elif s['hk'] in P: fl, fd = 'green', P[s['hk']]['first'] / 3
            else: R['open'] += 1; continue
            pen = 0 if fl == 'water' else (s.get('pen') or 0)
            sg = expect(base, s['lie'], s['d']) - 1 - pen - expect(base, fl, fd)
            cat = 'tee' if s['n'] == 1 and s['lie'] == 'tee' and (s.get('par') or 4) >= 4 else 'short' if s['d'] <= 30 else 'app'
            R[cat] += sg; worst.append((sg, date, hole, s, fl, fd))
        p = P.get(L[0]['hk'])
        if p: R['putt'] += expect(base, 'green', p['first'] / 3) - p['putts']
    print(f"Strokes gained vs {'PGA Tour' if base == 'tour' else 'average amateur'} (positive = better):")
    print(f"  {'round':34}{'holes':>6}{'tee':>7}{'approach':>9}{'short':>7}{'putting':>8}{'total':>7}")
    for (date, course), R in sorted(rounds.items(), reverse=True):
        t = R['tee'] + R['app'] + R['short'] + R['putt']
        print(f"  {(date + ' ' + course)[:34]:34}{R['holes']:>6}{R['tee']:>+7.1f}{R['app']:>+9.1f}{R['short']:>+7.1f}{R['putt']:>+8.1f}{t:>+7.1f}"
              + (f"  ({R['open']} shots without a finish)" if R['open'] else ''))
    print('Costliest shots:')
    for sg, date, hole, s, fl, fd in sorted(worst, key=lambda w: w[0])[:5]:
        print(f"  {date} hole {hole} shot {s['n']}: {s['club']} from {s['d']:.0f} yds {s['lie']} -> {'holed' if fd == 0 else f'{fd:.0f} yds {fl}'}"
              f", {sg:+.2f}, miss: {', '.join(s.get('tags') or []) or 'untagged'}")
    G = {}
    for s in S:
        if s.get('tags'): G.setdefault(group(s.get('club')), []).append(s['tags'])
    if G:
        print('Miss tags by club group (all logged shots):')
        for g, T in G.items():
            c = {}
            for tags in T:
                for t in tags: c[t] = c.get(t, 0) + 1
            print(f"  {g}: {len(T)} tagged; " + ', '.join(f'{k} {v}' for k, v in sorted(c.items(), key=lambda x: -x[1])))


if __name__ == '__main__':
    cmd, rest = sys.argv[1], sys.argv[2:]
    a = {'_': []}; i = 0
    while i < len(rest):
        if rest[i].startswith('--'):
            a[rest[i][2:]] = rest[i + 1]; i += 2
        else:
            a['_'].append(rest[i]); i += 1
    set_recent(a)
    dict(bag=bag, club=club, game=game, shots=shots)[cmd](a)
