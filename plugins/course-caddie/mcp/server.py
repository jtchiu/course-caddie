#!/usr/bin/env python3
"""Course Caddie MCP server: swing video analysis against professional baselines, and putting repeatability.

The model in the chat session watches the golfer's video. This server gives it
the analysis guide, the professional baseline for the club and the golfer's
TrackMan delivery numbers, and stores the result. It calls no model and needs
no API key.

Run (stdio, one JSON-RPC message per line):
  python3 -I server.py
Data folder: COURSE_CADDIE_HOME (default ~/.course-caddie). See README.md.
"""
import glob, json, os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
for d in ('caddie-swing', 'caddie-import'):
    sys.path.append(os.path.join(HERE, '..', 'skills', d, 'scripts'))
import swing_model as sm
import swing_tm, trackman_to_docs
from club_check import tag_check

NAME, VERSION = 'course-caddie', '0.1.0'
PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05']


class Fail(Exception):
    """A tool problem the model can act on (bad input, nothing stored yet)."""


def sessions(store):
    """TrackMan shots from sessions.json and trackman/*.csv in the data folder, wrong-club shots removed."""
    rows, wrong = [], {}
    p = os.environ.get('COURSE_CADDIE_SESSIONS') or os.path.join(store.root, 'sessions.json')
    if os.path.exists(p):
        prefs = os.path.join(store.root, 'prefs.json')
        rows += swing_tm.load(p, prefs if os.path.exists(prefs) else None)
    key = lambda x: tuple(x.get(k) for k in trackman_to_docs.COLS if k != 'session')  # every measured value
    seen = {key(r) for r in rows}  # a CSV that is also in sessions.json must not count twice
    for f in sorted(glob.glob(os.path.join(store.root, 'trackman', '*.csv'))):
        try:
            s = trackman_to_docs.parse(open(f, encoding='utf-8-sig', errors='replace').read(), os.path.basename(f))
        except (OSError, ValueError):
            continue
        for r in s['rows']:
            x = dict(zip(s['columns'], r))
            x['surface'] = s['surface']
            if key(x) not in seen:
                rows.append(x)
    K = ['club', 'carry', 'ballSpeed', 'launchAngle', 'spinRate']
    ok = tag_check([dict(columns=K, rows=[[r.get(k) for k in K] for r in rows])]) if rows else None
    keep = []
    for r in rows:
        if (r.get('carry') or 0) > 0 and not ok(*[r.get(k) for k in K]):
            wrong[r.get('club') or '?'] = wrong.get(r.get('club') or '?', 0) + 1
        else:
            keep.append(r)
    return keep, wrong


def t_guide(a, store):
    out = dict(guide=open(os.path.join(HERE, 'analysis_guide.md')).read(),
               names=dict(phases=sm.PHASES, segments=sm.SEGMENTS, views=sm.VIEWS, club_groups=sm.GROUPS,
                          confidence=sm.CONF, tm_link=sm.TM, drift=sm.DRIFT, sequence=sm.SEQ),
               analysis_example=EXAMPLE, putting_example=PUTTING_EXAMPLE)
    out['names']['putting'] = dict(measures=sm.MEASURES, movement=sm.MOVE, face=sm.FACE, length_unit=sm.LENGTH_UNITS,
                                   spread=sm.SPREAD, result=['made', 'missed'])
    if a.get('club'):
        g = sm.club_group(a['club'], a.get('swing'))
        out['club_group'] = g
        if g == 'putter':
            out['putting'] = [putt_brief(d) for d in putts(store, a.get('view'))]
        out['baselines'] = [brief(b) for b in store.all('baselines')
                            if b.get('club_group') == g and a.get('view') in (None, b.get('view'))]
    return out


def brief(b):
    return {k: b.get(k) for k in ('id', 'golfer', 'club', 'club_group', 'view', 'handed', 'model', 'video', 'tempo')}


def t_list_baselines(a, store):
    g = a.get('club_group') or (sm.club_group(a['club'], a.get('swing')) if a.get('club') else None)
    if g is not None and g not in sm.GROUPS:
        raise Fail(f'club_group {g!r} is not one of {", ".join(sm.GROUPS)}')
    L = [brief(b) for b in store.all('baselines')
         if g in (None, b.get('club_group')) and a.get('view') in (None, b.get('view'))]
    have = {(b['club_group'], b['view']) for b in L}
    return dict(baselines=L, missing=[dict(club_group=x, view=v) for x in sm.GROUPS for v in sm.VIEWS
                                      if g in (None, x) and a.get('view') in (None, v) and (x, v) not in have])


def t_get_baseline(a, store):
    b = store.get('baselines', a.get('id'))
    if not b:
        raise Fail(f'no baseline {a.get("id")!r}; call list_baselines')
    return b


def t_add_baseline(a, store):
    d = a.get('baseline')
    errs = sm.check_baseline(d)
    if errs:
        raise Fail('baseline not saved:\n- ' + '\n- '.join(errs))
    d = sm.finish(d, 'baseline')
    base = d.get('id') or '-'.join(x for x in (d['club_group'].replace('_', '-'), d['view'], sm.slug(d['golfer'])) if x)
    d = store.put('baselines', sm.slug(base), d, replace=bool(a.get('replace')))
    return dict(saved=d['id'], club_group=d['club_group'], view=d['view'])


def t_delivery(a, store):
    rows, wrong = sessions(store)
    if not rows:
        raise Fail(f'no TrackMan data found. Put the golfer\'s session docs in {os.path.join(store.root, "sessions.json")} '
                   f'or TrackMan CSV exports in {os.path.join(store.root, "trackman")}. '
                   'Carry on from the video and the ball flight the golfer describes, and say there were no TrackMan numbers.')
    if a.get('days'):
        from datetime import date, timedelta
        cut = (date.today() - timedelta(days=int(a['days']))).isoformat()
        rows = [r for r in rows if str(r.get('date') or '') >= cut]
    clubs = {}
    for r in rows:
        clubs.setdefault(r.get('club') or '?', []).append(r)
    k = str(a.get('club') or '').lower().replace(' ', '')
    hit = [c for c in clubs if c.lower().replace(' ', '') == k] or [c for c in clubs if k and k in c.lower().replace(' ', '')]
    if not hit:
        raise Fail(f'no shots for {a.get("club")!r}; clubs with data: {", ".join(sorted(clubs))}')
    if len(clubs[hit[0]]) < 5:
        raise Fail(f'only {len(clubs[hit[0]])} shots for {hit[0]}: too few to describe the delivery')
    out = swing_tm.analyse(clubs[hit[0]], hit[0])
    out['wrong_club'] = wrong.get(hit[0], 0)
    out['club_group'] = sm.club_group(hit[0])
    out['signs'] = 'Right-handed TrackMan signs: clubPath + in-to-out, faceAngle + open, faceToPath + fade spin, side + right.'
    return out


def putts(store, view=None, distance_ft=None):
    """Stored putting analyses, newest first; distance_ft keeps those within a foot of it."""
    L = [d for d in store.all('putting') if view in (None, d.get('view'))
         and (distance_ft is None or abs(d.get('distance_ft', 1e9) - distance_ft) <= 1)]
    return sorted(L, key=lambda d: (str(d.get('date')), d['id']), reverse=True)


def putt_brief(d):
    return {k: d.get(k) for k in ('id', 'date', 'club', 'club_group', 'view', 'model', 'saw_video', 'source', 'distance_ft',
                                  'summary', 'priority', 'drill', 'repeatability')}


def save_putting(d, store):
    errs = sm.check_putting(d)
    if errs:
        raise Fail('putting analysis not saved:\n- ' + '\n- '.join(errs))
    d = sm.finish_putting(d)
    near = putts(store, d['view'], d['distance_ft'])
    d = store.put('putting', f'putting-{d["date"]}-{sm.slug(format(d["distance_ft"], "g"))}ft-{d["view"]}', d)
    out = dict(saved=d['id'], club_group='putter', repeatability=d['repeatability'])
    # the same clip analyzed again: do two reads of it agree?
    runs = [x for x in near if d.get('source') and x.get('source') == d['source']]
    if runs:
        x = runs[0]
        ch = sm.putting_change(d, x)['measures']
        n = [len(x['strokes']), len(d['strokes'])]

        def gap(k):
            g = [abs(p[k] - q[k]) for p, q in zip(d['strokes'], x['strokes'])
                 if p.get(k) is not None and q.get(k) is not None]
            return round(sum(g) / len(g), 3) if g and n[0] == n[1] else None
        differ = ['strokes'] * (n[0] != n[1]) + [k for k in sm.MEASURES if (ch.get(k) or {}).get('change') != 'same'
                                                 and (k in ch or k in set(x['repeatability']['measures']) ^ set(d['repeatability']['measures']))]
        out['same_clip'] = dict(id=x['id'], model=x.get('model'), strokes=n, grades_agree=not differ, differ=differ,
                                mean_gap_s=dict(back_s=gap('back_s'), forward_s=gap('forward_s')))
    # the last clip up to this date; another read of this clip is not an earlier clip
    before = [x for x in near if str(x.get('date')) <= d['date'] and x not in runs]
    if before:
        out['compared_with'] = sm.putting_change(d, before[0])
    return out


def t_save(a, store):
    d = a.get('analysis')
    if sm.is_putting(d):
        return save_putting(d, store)
    errs = sm.check_analysis(d)
    if not errs and d.get('baseline_id'):
        b, g = store.get('baselines', d['baseline_id']), sm.finish(d, 'analysis')['club_group']
        if not b:
            errs.append(f'baseline_id: no baseline {d["baseline_id"]!r}')
        elif (b.get('club_group'), b.get('view')) != (g, d['view']):
            errs.append(f'baseline_id: {d["baseline_id"]!r} is {b.get("club_group")} {b.get("view")}, '
                        f'this swing is {g} {d["view"]}; use a baseline for the same club group and view')
    if errs:
        raise Fail('analysis not saved:\n- ' + '\n- '.join(errs))
    d = sm.finish(d, 'analysis')
    d['drift_summary'] = sm.drift_summary(d)
    d = store.put('analyses', '-'.join((d['date'], sm.slug(d['club']), d['view'])), d)
    return dict(saved=d['id'], club_group=d['club_group'], drift_summary=d['drift_summary'])


def t_list(a, store):
    g = a.get('club_group')  # a club alone matches by name, so full and partial wedge swings both show
    ck = lambda c: sm.slug(c).replace('-', '')
    k = ck(a['club']) if a.get('club') and not a.get('club_group') else None
    L = [d for d in store.all('analyses')
         if g in (None, d.get('club_group')) and a.get('view') in (None, d.get('view'))
         and (k is None or ck(d.get('club')) == k)]
    L.sort(key=lambda d: (str(d.get('date')), d['id']), reverse=True)
    return dict(analyses=[dict({k: d.get(k) for k in ('id', 'date', 'club', 'club_group', 'view', 'model', 'saw_video',
                                                     'baseline_id', 'summary', 'priority', 'tempo')},
                               drift_summary=d.get('drift_summary')) for d in L],
                putting=[putt_brief(d) for d in putts(store, a.get('view'), a.get('distance_ft'))]
                if (g or 'putter') == 'putter' and (k is None or sm.club_group(a['club']) == 'putter') else [])


def t_get(a, store):
    d = store.get('analyses', a.get('id')) or store.get('putting', a.get('id'))
    if not d:
        raise Fail(f'no analysis {a.get("id")!r}; call list_swing_analyses')
    return d


EXAMPLE = {
    'date': '2026-12-18', 'club': '7Iron', 'view': 'dtl', 'handed': 'right', 'source': 'IMG_2041.mov',
    'model': 'gpt-6.3-astra', 'saw_video': True, 'baseline_id': 'mid-irons-dtl-example-pro',
    'capture': {'fps': 240, 'slow_motion': True, 'camera_ok': True, 'issues': []},
    'tempo': {'backswing_s': 0.84, 'downswing_s': 0.27}, 'sequence': ['torso', 'hips', 'arms', 'club'],
    'segments': [
        {'segment': 'spine', 'phase': 'address', 'observed': 'Forward bend and distance from the ball like the baseline.',
         'drift': 0, 'confidence': 'medium'},
        {'segment': 'hips', 'phase': 'downswing', 't': 0.95, 'observed': 'Hips move toward the ball as the arms come down.',
         'baseline': 'Hips stay back and keep turning.', 'drift': 2, 'direction': 'toward the ball, earlier',
         'confidence': 'high', 'tm_link': 'impactOffset'}],
    'summary': 'Hips move toward the ball in the downswing, which fits the heel strikes on TrackMan.',
    'priority': {'segment': 'hips', 'phase': 'downswing', 'why': 'First clear drift, tied to the strike pattern.'},
    'fix': 'Keep the hips back through the downswing.',
    'drill': {'name': 'Chair drill', 'how': 'Hit half shots with a chair touching the hips at address; keep contact to impact.',
              'goal': 'Impact offset within 8 mm of centre on 7 of 10'},
    'limits': 'One clip, one view. The example shows two of the entries; a real analysis covers every phase.'}

def _putts():
    back = [.62, .64, .61, .63, .62, .65, .62, .63, .61, .64]
    fwd = [.30, .31, .30, .38, .29, .31, .39, .30, .28, .37]
    S = [dict(n=i + 1, back_s=b, forward_s=f, back_len=l, head=0, lower_body=0, face_address='square',
              face_impact='square' if f < .34 else 'unclear', result='missed' if f > .34 else 'made')
         for i, (b, f, l) in enumerate(zip(back, fwd, [2.0, 2.1, 2.0, 2.1, 2.0, 2.1, 2.0, 2.0, 1.9, 2.1]))]
    for e in S:
        if e['result'] == 'missed':
            e['miss'] = 'short, low side'
    S[3]['note'] = 'Slows down before the ball.'
    return S


PUTTING_EXAMPLE = {
    'date': '2026-12-18', 'club': 'Putter', 'view': 'fo', 'handed': 'right', 'source': 'IMG_2077.mov',
    'model': 'gpt-6.3-astra', 'saw_video': True,
    'capture': {'fps': 120, 'slow_motion': True, 'camera_ok': True, 'issues': []},
    'distance_ft': 8, 'spot': 'Practice green, straight and slightly uphill', 'length_unit': 'putter_heads',
    'strokes': _putts(),
    'outcome': {'made': 7, 'misses': 'Three short on the low side', 'source': 'golfer'},
    'summary': 'The backstroke repeats; the forward stroke does not: three of ten slow down into the ball and those are the misses.',
    'priority': {'measure': 'forward_s', 'why': 'The only piece that varies clearly, and the slow strokes are the three misses.'},
    'fix': 'Same pace through the ball on every putt.',
    'drill': {'name': 'Metronome putts', 'how': 'Set a metronome to 76 bpm: start back on one beat, strike on the next. 3 sets of 10 from 8 feet.',
              'goal': 'Forward-stroke time varies slightly or better on the next clip from 8 feet, and 8 of 10 made'},
    'limits': 'Face on only: the face and the path need a down-the-line clip.'}

_club = {'type': 'string', 'description': 'Club name, e.g. Driver, 3Wood, 7Iron, PitchingWedge, 56Wedge, Putter'}
_view = {'type': 'string', 'enum': list(sm.VIEWS), 'description': 'dtl = down the line, fo = face on'}
_group = {'type': 'string', 'enum': list(sm.GROUPS)}
_swing = {'type': 'string', 'enum': ['full', 'partial', 'chip'], 'description': 'For wedges: less than a full swing'}


def tool(name, fn, desc, props=None, req=None):
    return dict(fn=fn, spec=dict(name=name, description=desc,
                                 inputSchema=dict(type='object', properties=props or {}, required=req or [])))


TOOLS = {t['spec']['name']: t for t in (
    tool('get_analysis_guide', t_guide,
         'Call first. How to analyze a golf swing video against a professional baseline: capture checks, body segments, '
         'swing phases, drift grades, the names to use and an example of the result to save. With a club it also lists '
         'the baselines for that club group. Also how to measure the repeatability of a putting stroke from one clip of '
         'about 10 putts; with club Putter it lists the earlier putting analyses.', dict(club=_club, view=_view, swing=_swing)),
    tool('list_baselines', t_list_baselines,
         'Professional baseline swings stored for a club group and camera view, and which group and view pairs have none yet.',
         dict(club=_club, club_group=_group, view=_view, swing=_swing)),
    tool('get_baseline', t_get_baseline,
         'One professional baseline: movement of each body segment through the swing, tempo, sequence, and the video '
         'location when one is stored.', dict(id={'type': 'string'}), ['id']),
    tool('get_club_delivery', t_delivery,
         "The golfer's measured TrackMan delivery for one club: face, path, face-to-path, attack angle, low point, strike, "
         'shot shapes and what the wide misses have in common. Wrong-club shots and mishits are left out. Video never '
         'overrides these numbers.', dict(club=_club, days={'type': 'integer', 'description': 'Only the last N days'}), ['club']),
    tool('save_swing_analysis', t_save,
         "Check and store the golfer's swing analysis (drift from the baseline for each body segment and phase), or a "
         'putting analysis (a strokes list: one clip of about 10 putts from one spot). Returns what to correct if it does '
         'not follow the guide. For putting it returns the spread of each measure across the strokes, graded, and the '
         'change from the last clip from the same distance.',
         dict(analysis={'type': 'object', 'description': 'See analysis_example and putting_example in get_analysis_guide'}),
         ['analysis']),
    tool('list_swing_analyses', t_list,
         'Stored swing analyses, newest first, with the worst drift per body segment and phase. Use for before and after, '
         'and to compare club groups across the bag. Putting analyses come back under putting, with the spread of each '
         'measure; distance_ft keeps those within a foot of that length.',
         dict(club=_club, club_group=_group, view=_view,
              distance_ft={'type': 'number', 'description': 'Putting only: length of the putts in feet'})),
    tool('get_swing_analysis', t_get, 'One stored swing or putting analysis in full.', dict(id={'type': 'string'}), ['id']),
    tool('add_baseline', t_add_baseline,
         'Store a professional baseline profile after analyzing a professional swing video (see the last section of the guide). '
         'Needs golfer, club, view, model, source, rights and segments with a movement for each.',
         dict(baseline={'type': 'object'}, replace={'type': 'boolean', 'description': 'Overwrite the baseline with the same id'}),
         ['baseline']),
)}


def handle(msg, store):
    """One JSON-RPC message in, the reply out (None for notifications)."""
    mid, method, p = msg.get('id'), msg.get('method'), msg.get('params') or {}
    ok = lambda r: dict(jsonrpc='2.0', id=mid, result=r)
    if method == 'initialize':
        v = p.get('protocolVersion')
        return ok(dict(protocolVersion=v if v in PROTOCOLS else PROTOCOLS[0], capabilities=dict(tools={}),
                       serverInfo=dict(name=NAME, version=VERSION),
                       instructions='Golf swing and putting video analysis for Course Caddie. Call get_analysis_guide first.'))
    if mid is None:
        return None
    if method == 'ping':
        return ok({})
    if method == 'tools/list':
        return ok(dict(tools=[t['spec'] for t in TOOLS.values()]))
    if method == 'tools/call':
        t = TOOLS.get(p.get('name'))
        if not t:
            return dict(jsonrpc='2.0', id=mid, error=dict(code=-32602, message=f'unknown tool {p.get("name")!r}'))
        try:
            a = p.get('arguments') or {}
            miss = [k for k in t['spec']['inputSchema']['required'] if a.get(k) in (None, '')]
            if miss:
                raise Fail('missing: ' + ', '.join(miss))
            text, err = json.dumps(t['fn'](a, store), indent=1), False
        except Fail as e:
            text, err = str(e), True
        except Exception as e:  # keep the server alive; tell the model what broke
            text, err = f'{type(e).__name__}: {e}', True
        return ok(dict(content=[dict(type='text', text=text)], isError=err))
    return dict(jsonrpc='2.0', id=mid, error=dict(code=-32601, message=f'method not found: {method}'))


def main():
    store = sm.Store()
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except ValueError:
            out = dict(jsonrpc='2.0', id=None, error=dict(code=-32700, message='parse error'))
        else:
            out = handle(msg, store) if isinstance(msg, dict) else None
        if out is not None:
            sys.stdout.write(json.dumps(out) + '\n')
            sys.stdout.flush()


if __name__ == '__main__':
    main()
