"""Swing analysis and baseline documents: names, checks and the local store.

The store is a folder (COURSE_CADDIE_HOME, default ~/.course-caddie):
  baselines/<id>.json   professional baseline profiles
  analyses/<id>.json    the golfer's swing analyses
  putting/<id>.json     the golfer's putting analyses (one clip of several putts)
  sessions.json         optional: the golfer's Course Caddie session docs
  trackman/*.csv        optional: TrackMan range exports
"""
import json, math, os, re

ANALYSIS = 'course-caddie/swing-analysis/1'
BASELINE = 'course-caddie/swing-baseline/1'
PHASES = ['address', 'takeaway', 'backswing', 'top', 'transition', 'downswing', 'impact', 'follow_through', 'finish']
SEGMENTS = ['head', 'spine', 'shoulders', 'lead_arm', 'trail_arm', 'wrists', 'hips', 'knees', 'feet_pressure',
            'club_shaft', 'club_face']
VIEWS = {'dtl': 'Down the line', 'fo': 'Face on'}
GROUPS = {'driver': 'Driver', 'woods_hybrids': 'Fairway woods and hybrids', 'long_irons': 'Long irons',
          'mid_irons': 'Mid irons', 'short_irons': 'Short irons', 'wedges_full': 'Full wedges',
          'wedges_partial': 'Partial wedges and chips', 'putter': 'Putter'}
CONF = ['high', 'medium', 'low']
TM = ['faceAngle', 'clubPath', 'faceToPath', 'attackAngle', 'dynamicLoft', 'lowPoint', 'impactOffset',
      'impactHeight', 'clubSpeed', 'smash']
SEQ = ['hips', 'torso', 'arms', 'club']
DRIFT = {0: 'matches', 1: 'slight', 2: 'clear', 3: 'large'}

# Putting: one clip of several putts from one spot, measured against the golfer's own stroke.
PUTTING = 'course-caddie/putting-analysis/1'
MEASURES = {'back_s': 'Backstroke time', 'forward_s': 'Forward-stroke time', 'ratio': 'Tempo ratio',
            'back_len': 'Backstroke length', 'head': 'Head movement', 'lower_body': 'Lower-body movement',
            'face_address': 'Face at address', 'face_impact': 'Face through impact'}
MOVE = {0: 'still', 1: 'slight', 2: 'clear'}
FACE = ['square', 'open', 'closed', 'unclear']
LENGTH_UNITS = ['in', 'cm', 'putter_heads']
SPREAD = {0: 'repeats', 1: 'varies slightly', 2: 'varies clearly'}
MIN_STROKES = 5
# Spread (standard deviation as a percent of the mean) up to which a measure repeats, and up to which it varies slightly.
# Starting values, to be set from real clips.
CV_LIMITS = {'back_s': (6, 12), 'forward_s': (6, 12), 'ratio': (8, 16), 'back_len': (8, 16)}
# Share of strokes with the most common face reading: at or above the first it repeats, at or above the second it varies slightly.
FACE_LIMITS = (100, 80)


def club_group(club, swing=None):
    """Club group for a TrackMan or plain club name. swing: 'partial' or 'chip' for a less-than-full wedge."""
    c = re.sub(r'[\s_-]+', '', str(club or '')).lower()
    if not c:
        return None
    if 'putt' in c:
        return 'putter'
    if c in ('driver', 'dr', '1wood', '1w'):
        return 'driver'
    if 'wood' in c or 'hybrid' in c or re.fullmatch(r'\d+[wh]', c):
        return 'woods_hybrids'
    if 'wedge' in c or re.fullmatch(r'(pw|gw|aw|sw|lw|uw|\d\d)', c):
        return 'wedges_partial' if swing in ('partial', 'chip', 'half', '3q') else 'wedges_full'
    m = re.fullmatch(r'(\d+)(iron|i)', c)
    if m:
        n = int(m.group(1))
        return 'long_irons' if n <= 4 else 'mid_irons' if n <= 7 else 'short_irons'
    return None


def home():
    return os.path.expanduser(os.environ.get('COURSE_CADDIE_HOME') or '~/.course-caddie')


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', str(s or '').lower()).strip('-')


def _text(d, k, errs, need=True, where=''):
    v = d.get(k)
    if v is None or v == '':
        if need:
            errs.append(f'{where}{k}: required')
        return
    if not isinstance(v, str):
        errs.append(f'{where}{k}: must be text')


def _one_of(d, k, allowed, errs, need=True, where=''):
    v = d.get(k)
    if v is None:
        if need:
            errs.append(f'{where}{k}: required, one of {", ".join(map(str, allowed))}')
        return
    if v not in allowed:
        errs.append(f'{where}{k}: {v!r} is not one of {", ".join(map(str, allowed))}')


def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _common(d, errs):
    if not isinstance(d, dict):
        errs.append('must be an object')
        return False
    _text(d, 'club', errs)
    _one_of(d, 'view', list(VIEWS), errs)
    _one_of(d, 'handed', ['right', 'left'], errs, need=False)
    _text(d, 'model', errs)
    g = d.get('club_group') or club_group(d.get('club'), d.get('swing'))
    if g not in GROUPS:
        errs.append(f'club_group: could not tell the group for club {d.get("club")!r}; set one of {", ".join(GROUPS)}')
    t = d.get('tempo')
    if t is not None:
        if not isinstance(t, dict) or not all(_num(t.get(k)) and t[k] > 0 for k in ('backswing_s', 'downswing_s')):
            errs.append('tempo: needs backswing_s and downswing_s in real seconds, both above 0')
    q = d.get('sequence')
    if q is not None and (not isinstance(q, list) or sorted(q) != sorted(SEQ)):
        errs.append(f'sequence: list {", ".join(SEQ)} in the order they start the downswing')
    return True


def _segments(d, errs, drift):
    s = d.get('segments')
    if not isinstance(s, list) or not s:
        errs.append('segments: required, a list with at least one entry')
        return
    for i, e in enumerate(s):
        w = f'segments[{i}].'
        if not isinstance(e, dict):
            errs.append(w[:-1] + ': must be an object')
            continue
        _one_of(e, 'segment', SEGMENTS, errs, where=w)
        _one_of(e, 'phase', PHASES, errs, where=w)
        if e.get('t') is not None and not (_num(e['t']) and e['t'] >= 0):
            errs.append(w + 't: seconds from first movement, 0 or more')
        if e.get('value') is not None and (not _num(e['value']) or not e.get('unit')):
            errs.append(w + 'value: must be a number and come with a unit')
        if drift:
            _text(e, 'observed', errs, where=w)
            _one_of(e, 'drift', list(DRIFT), errs, need=False, where=w)
            _one_of(e, 'confidence', CONF, errs, where=w)
            _one_of(e, 'tm_link', TM, errs, need=False, where=w)
            if e.get('drift') not in (None, 0):
                _text(e, 'baseline', errs, where=w)
                _text(e, 'direction', errs, where=w)
        else:
            _text(e, 'movement', errs, where=w)


def _clip(d, errs):
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', str(d.get('date') or '')):
        errs.append('date: required, YYYY-MM-DD')
    if not isinstance(d.get('saw_video'), bool):
        errs.append('saw_video: required, true if you watched the clip as video, false if you only had stills')
    c = d.get('capture')
    if not isinstance(c, dict) or not isinstance(c.get('camera_ok'), bool):
        errs.append('capture: required, with camera_ok true or false (and fps, slow_motion, issues when known)')


def check_analysis(d):
    """List of problems with a swing analysis document; empty when it is fine."""
    errs = []
    if not _common(d, errs):
        return errs
    _clip(d, errs)
    _segments(d, errs, drift=True)
    segs = [e for e in d.get('segments') or [] if isinstance(e, dict)]
    graded = [e for e in segs if e.get('drift') is not None]
    if graded and not d.get('baseline_id'):
        errs.append('baseline_id: required when segments carry a drift grade')
    missing = [p for p in PHASES if p not in {e.get('phase') for e in segs}]
    if missing:
        errs.append('segments: no entry for phase ' + ', '.join(missing) + ' (cover every phase; drift 0 is a valid entry)')
    _text(d, 'summary', errs)
    p = d.get('priority')
    if p is not None:
        if not isinstance(p, dict):
            errs.append('priority: must be an object with segment and phase')
        else:
            _one_of(p, 'segment', SEGMENTS, errs, where='priority.')
            _one_of(p, 'phase', PHASES, errs, where='priority.')
    return errs


def check_baseline(d):
    errs = []
    if not _common(d, errs):
        return errs
    _text(d, 'golfer', errs)
    _text(d, 'source', errs)
    _text(d, 'rights', errs)
    _segments(d, errs, drift=False)
    return errs


def finish(d, kind):
    """Fill the derived fields of a checked document."""
    d = dict(d)
    d['schema'] = ANALYSIS if kind == 'analysis' else BASELINE
    d['club_group'] = d.get('club_group') or club_group(d.get('club'), d.get('swing'))
    d.setdefault('handed', 'right')
    t = d.get('tempo')
    if t:
        t = dict(t)
        t['ratio'] = round(t['backswing_s'] / t['downswing_s'], 2)
        d['tempo'] = t
    return d


def drift_summary(d):
    """Worst drift per segment and per phase, and the earliest clear drift."""
    g = [e for e in d.get('segments', []) if e.get('drift') is not None]
    by_seg, by_ph = {}, {}
    for e in g:
        by_seg[e['segment']] = max(by_seg.get(e['segment'], 0), e['drift'])
        by_ph[e['phase']] = max(by_ph.get(e['phase'], 0), e['drift'])
    clear = sorted((e for e in g if e['drift'] >= 2),
                   key=lambda e: (PHASES.index(e['phase']), e['t'] if e.get('t') is not None else 1e9))
    first = clear[0] if clear else None
    return dict(graded=len(g), max=max((e['drift'] for e in g), default=None),
                by_segment={s: by_seg[s] for s in SEGMENTS if s in by_seg},
                by_phase={p: by_ph[p] for p in PHASES if p in by_ph},
                first_clear=first and dict(segment=first['segment'], phase=first['phase'], drift=first['drift'],
                                           direction=first.get('direction')))


def is_putting(d):
    """A putting analysis is told from a swing analysis by its list of strokes."""
    return isinstance(d, dict) and 'strokes' in d


def check_putting(d):
    """List of problems with a putting analysis document; empty when it is fine."""
    errs = []
    if not isinstance(d, dict):
        return ['must be an object']
    _text(d, 'club', errs)
    if d.get('club') and (d.get('club_group') or club_group(d['club'])) != 'putter':
        errs.append(f'club: {d["club"]!r} is not a putter; strokes are for a putting clip')
    _one_of(d, 'view', list(VIEWS), errs)
    _one_of(d, 'handed', ['right', 'left'], errs, need=False)
    _text(d, 'model', errs)
    _clip(d, errs)
    c = d.get('capture')
    if isinstance(c, dict) and c.get('fps') is not None and not (_num(c['fps']) and c['fps'] > 0):
        errs.append('capture.fps: frames captured per real second, above 0')
    if not (_num(d.get('distance_ft')) and d['distance_ft'] > 0):
        errs.append('distance_ft: required, the length of the putts in feet')
    _one_of(d, 'length_unit', LENGTH_UNITS, errs, need=False)
    S = d.get('strokes')
    if not isinstance(S, list) or len(S) < MIN_STROKES:
        errs.append(f'strokes: required, one entry per putt, at least {MIN_STROKES} (about 10 is the aim)')
        S = S if isinstance(S, list) else []
    for i, e in enumerate(S):
        w = f'strokes[{i}].'
        if not isinstance(e, dict):
            errs.append(w[:-1] + ': must be an object')
            continue
        if e.get('n') != i + 1:
            errs.append(w + f'n: must be {i + 1} (number the putts in the order they are hit)')
        for k in ('back_s', 'forward_s'):
            if e.get(k) is not None and not (_num(e[k]) and e[k] > 0):
                errs.append(w + k + ': real seconds, above 0, or leave it out when the stroke is hidden')
        if e.get('back_len') is not None:
            if not (_num(e['back_len']) and e['back_len'] > 0):
                errs.append(w + 'back_len: a number above 0, or leave it out when the view does not show it')
            elif not d.get('length_unit'):
                errs.append(w + 'back_len: set length_unit, one of ' + ', '.join(LENGTH_UNITS))
        for k in ('head', 'lower_body'):
            if isinstance(e.get(k), bool):
                errs.append(w + f'{k}: {e[k]!r} is not one of {", ".join(map(str, MOVE))}')
            else:
                _one_of(e, k, list(MOVE), errs, need=False, where=w)
        for k in ('face_address', 'face_impact'):
            _one_of(e, k, FACE, errs, need=False, where=w)
        _one_of(e, 'result', ['made', 'missed'], errs, need=False, where=w)
        _text(e, 'miss', errs, need=False, where=w)
        _text(e, 'note', errs, need=False, where=w)
    o = d.get('outcome')
    if o is not None and not isinstance(o, dict):
        errs.append('outcome: must be an object with made (and misses, source)')
        o = None
    o = o or {}
    _one_of(o, 'source', ['golfer', 'video'], errs, need=False, where='outcome.')
    _text(o, 'misses', errs, need=False, where='outcome.')
    res = [e.get('result') for e in S if isinstance(e, dict)]
    made = o.get('made')
    if made is not None and not (isinstance(made, int) and not isinstance(made, bool) and 0 <= made <= len(S)):
        errs.append(f'outcome.made: a whole number from 0 to {len(S)}, the putts that went in')
    elif made is None and (not res or None in res):
        errs.append('outcome: ask the golfer how many went in; give result for every stroke or outcome.made')
    elif made is not None and None not in res and res.count('made') != made:
        errs.append(f'outcome.made: {made} does not match the strokes, {res.count("made")} of which have result made')
    _text(d, 'summary', errs)
    if errs:
        return errs
    rep = repeatability(d)
    worst = [m for m, x in rep['measures'].items() if x['grade'] == rep['worst_grade']]
    p = d.get('priority')
    if p is not None and not isinstance(p, dict):
        errs.append('priority: must be an object with measure and why')
    elif p is not None:
        _one_of(p, 'measure', list(MEASURES), errs, where='priority.')
    if rep['worst_grade']:
        if not isinstance(p, dict) or p.get('measure') not in worst:
            errs.append('priority.measure: name the least repeatable piece; from these strokes it is '
                        + ' or '.join(worst) + f' ({SPREAD[rep["worst_grade"]]})')
        k = d.get('drill')
        if not isinstance(k, dict):
            errs.append('drill: required, with name, how and a goal that can be measured on the next clip')
        else:
            for f in ('name', 'how', 'goal'):
                _text(k, f, errs, where='drill.')
    return errs


def _sd(v):
    m = sum(v) / len(v)
    return m, math.sqrt(sum((x - m) ** 2 for x in v) / (len(v) - 1))


def _ratio(e):
    return e['back_s'] / e['forward_s'] if e.get('back_s') and e.get('forward_s') else None


def repeatability(d):
    """Spread across the strokes for each measure, graded, with the least repeatable one named."""
    S = [dict(e, ratio=_ratio(e)) for e in d['strokes']]
    fps = (d.get('capture') or {}).get('fps')
    out, score, frame = {}, {}, {}
    for k in MEASURES:
        v = [e[k] for e in S if e.get(k) is not None and e[k] != 'unclear']
        if len(v) < MIN_STROKES:
            continue
        if k in CV_LIMITS:
            m, sd = _sd(v)
            cv = 100 * sd / m
            x = dict(n=len(v), mean=round(m, 3), sd=round(sd, 3), min=round(min(v), 3), max=round(max(v), 3), cv_pct=round(cv, 1))
            if fps and k in ('back_s', 'forward_s'):  # a time read off frames is only good to about 0.41 of a frame
                frame[k] = 100 * .41 / fps / m
            if k == 'ratio' and fps:  # from the strokes that have both times
                P = [e for e in S if e['ratio']]
                frame[k] = 100 * .41 / fps * math.hypot(len(P) / sum(e['back_s'] for e in P), len(P) / sum(e['forward_s'] for e in P))
            if k in frame:
                x['frame_pct'] = round(frame[k], 1)
                cv = math.sqrt(max(0, cv ** 2 - frame[k] ** 2))
            lo, hi = CV_LIMITS[k]
            x['grade'], score[k] = (0 if cv <= lo else 1 if cv <= hi else 2), cv / hi
        elif k in ('head', 'lower_body'):
            r = max(v) - min(v)
            x = dict(n=len(v), typical=sorted(v)[len(v) // 2], min=min(v), max=max(v), grade=r)
            score[k] = r / 2
        else:
            counts = {f: v.count(f) for f in FACE if f in v}
            top = max(counts, key=counts.get)
            share = 100 * counts[top] / len(v)
            x = dict(n=len(v), typical=top, counts=counts, same_pct=round(share),
                     grade=0 if share >= FACE_LIMITS[0] else 1 if share >= FACE_LIMITS[1] else 2)
            score[k] = (100 - share) / (100 - FACE_LIMITS[1])
        x['spread'] = SPREAD[x['grade']]
        out[k] = x
    worst = max((x['grade'] for x in out.values()), default=None)
    least = max((k for k in out if out[k]['grade'] == worst), key=lambda k: score[k]) if worst else None
    res = [e.get('result') for e in S]
    made = (d.get('outcome') or {}).get('made')
    made = res.count('made') if made is None else made
    return dict(strokes=len(S), measures=out, worst_grade=worst, least_repeatable=least,
                made=made, of=len(S), make_pct=round(100 * made / len(S)))


def finish_putting(d):
    d = dict(d, schema=PUTTING, club_group='putter')
    d.setdefault('handed', 'right')
    d['strokes'] = [dict(e, ratio=round(_ratio(e), 2)) if _ratio(e) else e for e in d['strokes']]
    d['repeatability'] = repeatability(d)
    return d


def putting_change(new, old):
    """What moved between two putting analyses of the same clip or the same distance."""
    a, b = old['repeatability'], new['repeatability']
    rows = {}
    for k in MEASURES:
        x, y = a['measures'].get(k), b['measures'].get(k)
        if x and y:
            rows[k] = dict(before=x['spread'], after=y['spread'],
                           change='narrower' if y['grade'] < x['grade'] else 'wider' if y['grade'] > x['grade'] else 'same')
            for f in ('cv_pct', 'same_pct'):
                if f in x:
                    rows[k][f] = [x[f], y[f]]
    return dict(id=old['id'], date=old.get('date'), distance_ft=old.get('distance_ft'), measures=rows,
                make_pct=[a['make_pct'], b['make_pct']])


class Store:
    def __init__(self, root=None):
        self.root = root or home()

    def _dir(self, kind):
        return os.path.join(self.root, kind)

    def _path(self, kind, id_):
        if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', str(id_ or '')):
            raise ValueError(f'bad id {id_!r}')
        return os.path.join(self._dir(kind), id_ + '.json')

    def put(self, kind, base, doc, replace=False):
        os.makedirs(self._dir(kind), exist_ok=True)
        id_, n = base, 1
        while not replace:
            try:  # claim the id, so two sessions saving at once cannot pick the same one
                os.close(os.open(self._path(kind, id_), os.O_CREAT | os.O_EXCL | os.O_WRONLY))
                break
            except FileExistsError:
                n += 1
                id_ = f'{base}-{n}'
        doc = dict(doc, id=id_)
        tmp = self._path(kind, id_) + '.tmp'
        with open(tmp, 'w') as f:
            json.dump(doc, f, indent=1)
        os.replace(tmp, self._path(kind, id_))
        return doc

    def get(self, kind, id_):
        try:
            with open(self._path(kind, id_)) as f:
                return json.load(f)
        except (OSError, ValueError):
            return None

    def all(self, kind):
        try:
            names = sorted(n for n in os.listdir(self._dir(kind)) if n.endswith('.json'))
        except OSError:
            return []
        out = []
        for n in names:
            d = self.get(kind, n[:-5])
            if isinstance(d, dict):
                out.append(d)
        return out
