"""Swing analysis and baseline documents: names, checks and the local store.

The store is a folder (COURSE_CADDIE_HOME, default ~/.course-caddie):
  baselines/<id>.json   professional baseline profiles
  analyses/<id>.json    the golfer's swing analyses
  sessions.json         optional: the golfer's Course Caddie session docs
  trackman/*.csv        optional: TrackMan range exports
"""
import json, os, re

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


def check_analysis(d):
    """List of problems with a swing analysis document; empty when it is fine."""
    errs = []
    if not _common(d, errs):
        return errs
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', str(d.get('date') or '')):
        errs.append('date: required, YYYY-MM-DD')
    if not isinstance(d.get('saw_video'), bool):
        errs.append('saw_video: required, true if you watched the clip as video, false if you only had stills')
    c = d.get('capture')
    if not isinstance(c, dict) or not isinstance(c.get('camera_ok'), bool):
        errs.append('capture: required, with camera_ok true or false (and fps, slow_motion, issues when known)')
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
