#!/usr/bin/env python3
"""Course Caddie MCP server: protocol, baselines, TrackMan delivery and swing analysis checks.

Run from the repo root: python3 -I tests/test_swing_mcp.py
Synthetic data only (this repo is public).
"""
import copy, json, os, random, shutil, subprocess, sys, tempfile

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MCP = os.path.join(ROOT, 'plugins/course-caddie/mcp')
sys.path.insert(0, MCP)
import server, swing_model as sm

CSV = 'Club,Carry,Total,Carry Side,Ball Speed,Launch Angle,Spin Rate,Club Path,Face Angle,Face To Path,Attack Angle,Impact Offset\n'


def csv_rows(rng):
    out = CSV
    for club, bs, la, rpm, n in (('7Iron', 112, 17, 6400, 24), ('Driver', 150, 12, 2600, 12)):
        for _ in range(n):
            path = rng.gauss(-3, 1); face = path + rng.gauss(3, 1.5)
            out += f'{club},{bs * 1.3 + rng.gauss(0, 3):.1f},{bs * 1.4:.1f},{(face - path) * 3 + rng.gauss(0, 2):.1f},{bs + rng.gauss(0, 2):.1f},' \
                   f'{la + rng.gauss(0, 1):.1f},{rpm + rng.gauss(0, 200):.0f},{path:.1f},{face:.1f},{face - path:.1f},-4.2,{rng.gauss(10, 3):.1f}\n'
    return out


def baseline():
    return dict(golfer='Example Pro', club='7Iron', view='dtl', model='test-model', source='filmed for this test',
                rights='synthetic', tempo=dict(backswing_s=.75, downswing_s=.25), sequence=['hips', 'torso', 'arms', 'club'],
                segments=[dict(segment='hips', phase=p, movement='Hips stay back and turn.') for p in sm.PHASES])


def analysis(bid):
    segs = [dict(segment='spine', phase=p, observed='Like the baseline.', drift=0, confidence='medium') for p in sm.PHASES]
    segs.append(dict(segment='hips', phase='downswing', t=.95, observed='Hips move toward the ball.',
                     baseline='Hips stay back.', drift=2, direction='toward the ball', confidence='high', tm_link='impactOffset'))
    segs.append(dict(segment='head', phase='impact', observed='Head rises.', baseline='Head level.', drift=3,
                     direction='up', confidence='medium'))
    return dict(date='2026-12-18', club='7Iron', view='dtl', model='test-model', saw_video=True, baseline_id=bid,
                capture=dict(fps=240, slow_motion=True, camera_ok=True, issues=[]),
                tempo=dict(backswing_s=.84, downswing_s=.28), sequence=['torso', 'hips', 'arms', 'club'], segments=segs,
                summary='Hips move toward the ball.', priority=dict(segment='hips', phase='downswing', why='first'))


def putting(rng, date='2026-12-01', spread=.08, n=10, made=5, **kw):
    """n putts from 8 feet, face on: steady backstroke, forward-stroke time spread by `spread` seconds."""
    S = [dict(n=i + 1, back_s=round(.62 + rng.uniform(-.01, .01), 3), forward_s=round(.31 + rng.uniform(-spread, spread), 3),
              back_len=round(2 + rng.uniform(-.05, .05), 2), head=0, lower_body=0, face_address='square',
              face_impact='unclear', result='made' if i < made else 'missed') for i in range(n)]
    d = dict(date=date, club='Putter', view='fo', model='test-model', saw_video=True, source='putts-a.mov',
             capture=dict(fps=120, slow_motion=True, camera_ok=True, issues=[]), distance_ft=8, length_unit='putter_heads',
             strokes=S, summary='Forward stroke varies.', priority=dict(measure='forward_s', why='worst spread'),
             drill=dict(name='Metronome', how='Stroke to a beat.', goal='Forward stroke varies slightly; 7 of 10 made'))
    d.update(kw)
    return d


def putting_checks(call, store):
    assert sm.check_putting(server.PUTTING_EXAMPLE) == [] and sm.is_putting(server.PUTTING_EXAMPLE)
    r = sm.repeatability(server.PUTTING_EXAMPLE)
    assert r['least_repeatable'] == server.PUTTING_EXAMPLE['priority']['measure'] == 'forward_s' and r['make_pct'] == 70
    assert r['measures']['forward_s']['spread'] == 'varies clearly' and r['measures']['back_s']['spread'] == 'repeats'
    g, _ = call('get_analysis_guide', club='Putter')
    assert g['club_group'] == 'putter' and g['putting'] == [] and g['putting_example']['strokes'][0]['n'] == 1
    for n in list(sm.MEASURES) + list(sm.SPREAD.values()) + sm.FACE + sm.LENGTH_UNITS:
        if n != 'ratio':  # worked out from the two times
            assert f'`{n}`' in g['guide'], f'guide does not name {n}'
    assert 'putting' not in call('get_analysis_guide', club='7Iron')[0]

    a = putting(random.Random(5))
    for change, want in ((lambda x: x.update(club='7Iron'), "club: '7Iron' is not a putter"),
                         (lambda x: x.pop('distance_ft'), 'distance_ft: required'),
                         (lambda x: x.update(strokes=x['strokes'][:4]), 'strokes: required, one entry per putt, at least 5'),
                         (lambda x: x['strokes'][2].update(n=7), 'strokes[2].n: must be 3'),
                         (lambda x: x['strokes'][0].update(forward_s=0), 'strokes[0].forward_s: real seconds'),
                         (lambda x: x['strokes'][0].update(head=3), 'strokes[0].head: 3 is not one of'),
                         (lambda x: x['strokes'][0].update(head=True), 'strokes[0].head: True is not one of'),
                         (lambda x: x['strokes'][0].update(face_impact='shut'), "face_impact: 'shut'"),
                         (lambda x: x['strokes'][0].update(result='in'), "result: 'in'"),
                         (lambda x: x.pop('length_unit'), 'strokes[0].back_len: set length_unit'),
                         (lambda x: x['strokes'][0].pop('result'), 'outcome: ask the golfer how many went in'),
                         (lambda x: x.update(outcome=dict(made=6)), 'outcome.made: 6 does not match the strokes, 5'),
                         (lambda x: x.update(outcome=dict(made=11)), 'outcome.made: a whole number from 0 to 10'),
                         (lambda x: x.update(priority=dict(measure='back_s')), 'priority.measure: name the least repeatable piece; from these strokes it is forward_s'),
                         (lambda x: x.pop('drill'), 'drill: required'),
                         (lambda x: x['drill'].pop('goal'), 'drill.goal: required'),
                         (lambda x: x['capture'].update(fps=0), 'capture.fps'),
                         (lambda x: x.pop('saw_video'), 'saw_video: required'),
                         (lambda x: x.update(view='side'), "view: 'side'")):
        x = copy.deepcopy(a); change(x)
        t, err = call('save_swing_analysis', analysis=x)
        assert err and t.startswith('putting analysis not saved') and want in t, (want, t)
    assert store.all('putting') == []

    before = len(store.all('analyses'))
    s, err = call('save_swing_analysis', analysis=a)
    assert not err and s['saved'] == 'putting-2026-12-01-8ft-fo' and 'compared_with' not in s and 'same_clip' not in s, s
    r = s['repeatability']
    m = r['measures']
    assert (r['strokes'], r['made'], r['make_pct'], r['worst_grade'], r['least_repeatable']) == (10, 5, 50, 2, 'forward_s'), r
    assert [m[k]['spread'] for k in ('back_s', 'forward_s', 'back_len', 'head', 'face_address')] == \
        ['repeats', 'varies clearly', 'repeats', 'repeats', 'repeats'], m
    assert 'face_impact' not in m  # unclear on every stroke: not graded
    assert abs(m['back_s']['mean'] - .62) < .01 and m['forward_s']['frame_pct'] == 1.1 and m['forward_s']['cv_pct'] > 12
    assert len(store.all('analyses')) == before and len(store.all('putting')) == 1  # swing analyses are left alone
    full, _ = call('get_swing_analysis', id=s['saved'])
    assert full['schema'] == sm.PUTTING and full['club_group'] == 'putter' and full['handed'] == 'right'
    assert full['strokes'][0]['ratio'] == round(a['strokes'][0]['back_s'] / a['strokes'][0]['forward_s'], 2)

    # the same clip read again with slightly different times: grades agree
    b = copy.deepcopy(a)
    for e in b['strokes']:
        e['forward_s'] = round(e['forward_s'] + .004, 3)
    s2, _ = call('save_swing_analysis', analysis=b)
    assert s2['saved'] == 'putting-2026-12-01-8ft-fo-2' and 'compared_with' not in s2
    assert s2['same_clip']['grades_agree'] and s2['same_clip']['mean_gap_s'] == dict(back_s=0, forward_s=.004), s2
    # and read again with the timing off: reported as not agreeing
    c = putting(random.Random(6), date='2026-11-20', spread=.004, priority=None, drill=None)
    sc = call('save_swing_analysis', analysis=c)[0]['same_clip']
    assert not sc['grades_agree'] and 'forward_s' in sc['differ'], sc

    # after the drill: a later clip from 8.5 feet, forward stroke steadier, more made
    later = putting(random.Random(7), date='2026-12-15', spread=.02, made=8, distance_ft=8.5, source='putts-b.mov')
    for e in later['strokes']:
        del e['result']
    later['outcome'] = dict(made=8, misses='two short', source='golfer')
    later['strokes'][1]['head'] = 1
    later['priority'] = dict(measure='head', why='moves on one')
    s3, err = call('save_swing_analysis', analysis=later)
    assert not err and s3['saved'] == 'putting-2026-12-15-8-5ft-fo' and 'same_clip' not in s3, s3
    cw = s3['compared_with']
    assert cw['id'] == 'putting-2026-12-01-8ft-fo-2' and cw['make_pct'] == [50, 80], cw
    assert cw['measures']['forward_s']['change'] == 'narrower' and cw['measures']['forward_s']['before'] == 'varies clearly'
    assert cw['measures']['back_s']['change'] == 'same' and cw['measures']['head']['change'] == 'wider'
    assert cw['measures']['forward_s']['cv_pct'][0] > cw['measures']['forward_s']['cv_pct'][1]
    # one impact hidden: the other nine are still graded
    hid = putting(random.Random(9), date='2026-12-16', distance_ft=30, source='putts-c.mov')
    hid['strokes'][4]['forward_s'] = None
    sh, err = call('save_swing_analysis', analysis=hid)
    assert not err and [sh['repeatability']['measures'][k]['n'] for k in ('back_s', 'forward_s', 'ratio')] == [10, 9, 9], sh
    assert 'ratio' not in call('get_swing_analysis', id=sh['saved'])[0]['strokes'][4]
    # a second read of that clip that counts 9 putts: reported as not agreeing
    assert call('save_swing_analysis', analysis=dict(hid, date='2026-11-01'))[0]['same_clip']['grades_agree']  # same read again
    hid['strokes'] = hid['strokes'][:9]
    for e in hid['strokes']:
        e['result'] = 'made'
    sc = call('save_swing_analysis', analysis=hid)[0]
    assert sc['same_clip']['strokes'] == [10, 9] and not sc['same_clip']['grades_agree'] and 'compared_with' not in sc, sc
    # a read that times only 4 strokes: forward stroke graded in one read only, so the reads do not agree
    few = copy.deepcopy(hid)
    for e in few['strokes'][4:]:
        e.pop('forward_s')
    few.update(priority=None, drill=None)
    sf = call('save_swing_analysis', analysis=dict(few, date='2026-11-02'))[0]['same_clip']
    assert not sf['grades_agree'] and sf['differ'] == ['forward_s', 'ratio'], sf
    # before and after a drill on the same day: a different clip, so it is compared
    hid.update(source='putts-d.mov')
    sd = call('save_swing_analysis', analysis=hid)[0]
    assert sd['compared_with']['id'] == sc['saved'] and 'same_clip' not in sd, sd
    # nothing varies: no priority or drill needed; a low frame rate is allowed for in the grade
    calm = putting(random.Random(8), date='2026-12-16', spread=.008, distance_ft=20, view='dtl', priority=None, drill=None)
    calm['capture']['fps'] = 30
    for e in calm['strokes']:
        del e['back_len']
    s4, err = call('save_swing_analysis', analysis=calm)
    assert not err and s4['repeatability']['worst_grade'] == 0 and s4['repeatability']['least_repeatable'] is None, s4
    assert 'back_len' not in s4['repeatability']['measures'] and 'compared_with' not in s4
    assert s4['repeatability']['measures']['forward_s']['frame_pct'] > 4

    L, _ = call('list_swing_analyses')
    assert [x['id'] for x in L['putting']] == ['putting-2026-12-16-30ft-fo-3', 'putting-2026-12-16-30ft-fo-2', 'putting-2026-12-16-30ft-fo',
                                              'putting-2026-12-16-20ft-dtl', 'putting-2026-12-15-8-5ft-fo',
                                              'putting-2026-12-01-8ft-fo-2', 'putting-2026-12-01-8ft-fo', 'putting-2026-11-20-8ft-fo',
                                              'putting-2026-11-02-30ft-fo', 'putting-2026-11-01-30ft-fo']
    assert len(L['analyses']) == before and L['putting'][4]['repeatability']['make_pct'] == 80 and L['putting'][1]['drill']
    assert len(call('list_swing_analyses', club='Putter', distance_ft=8)[0]['putting']) == 4
    assert len(call('list_swing_analyses', club_group='putter', view='dtl')[0]['putting']) == 1
    assert call('list_swing_analyses', club='7 Iron')[0]['putting'] == [] and call('list_swing_analyses', club_group='driver')[0]['putting'] == []
    assert len(call('get_analysis_guide', club='Putter', view='fo')[0]['putting']) == 9


def main():
    G = sm.club_group
    assert [G(c) for c in ('Driver', '3Wood', '4Hybrid', '4Iron', '5Iron', '7Iron', '8Iron', 'PitchingWedge', '60Wedge', 'Putter', 'x')] == \
        ['driver', 'woods_hybrids', 'woods_hybrids', 'long_irons', 'mid_irons', 'mid_irons', 'short_irons', 'wedges_full',
         'wedges_full', 'putter', None]
    assert G('56 Wedge', 'partial') == 'wedges_partial' and G('7 iron') == 'mid_irons'
    # the example in the guide tool follows the rules, apart from showing only two of the phases
    e = sm.check_analysis(server.EXAMPLE)
    assert len(e) == 1 and e[0].startswith('segments: no entry for phase'), e

    d = tempfile.mkdtemp()
    try:
        os.makedirs(os.path.join(d, 'trackman'))
        open(os.path.join(d, 'trackman', 'range-2026-12-01.csv'), 'w').write(csv_rows(random.Random(3)))
        # over stdio, as a client would
        msgs = [dict(jsonrpc='2.0', id=1, method='initialize', params=dict(protocolVersion='2025-03-26', capabilities={})),
                dict(jsonrpc='2.0', method='notifications/initialized'),
                dict(jsonrpc='2.0', id=2, method='tools/list'),
                dict(jsonrpc='2.0', id=3, method='tools/call', params=dict(name='get_club_delivery', arguments=dict(club='7 iron'))),
                dict(jsonrpc='2.0', id=4, method='nope')]
        r = subprocess.run([sys.executable, '-I', os.path.join(MCP, 'server.py')], input='\n'.join(map(json.dumps, msgs)) + '\nnot json\n',
                           capture_output=True, text=True, env=dict(os.environ, COURSE_CADDIE_HOME=d), timeout=60)
        out = [json.loads(x) for x in r.stdout.splitlines()]
        assert [o.get('id') for o in out] == [1, 2, 3, 4, None], r.stdout + r.stderr
        assert out[0]['result']['protocolVersion'] == '2025-03-26' and out[0]['result']['capabilities'] == {'tools': {}}
        names = [t['name'] for t in out[1]['result']['tools']]
        assert names == list(server.TOOLS) and len(names) == 8
        assert all(t['inputSchema']['type'] == 'object' for t in out[1]['result']['tools'])
        tm = json.loads(out[2]['result']['content'][0]['text'])
        assert not out[2]['result']['isError'] and tm['club'] == '7Iron' and tm['club_group'] == 'mid_irons'
        assert tm['metrics']['clubPath']['med'] < -2 and tm['metrics']['faceToPath']['med'] > 1.5 and tm['look_for']
        assert tm['side_driven_by']['faceToPath'] > .5, tm['side_driven_by']
        assert out[3]['error']['code'] == -32601 and out[4]['error']['code'] == -32700

        store = sm.Store(d)
        def call(name, **a):
            r = server.handle(dict(jsonrpc='2.0', id=9, method='tools/call', params=dict(name=name, arguments=a)), store)['result']
            return (r['content'][0]['text'] if r['isError'] else json.loads(r['content'][0]['text'])), r['isError']

        g, err = call('get_analysis_guide', club='7Iron', view='dtl')
        assert not err and '## Grading drift' in g['guide'] and g['club_group'] == 'mid_irons' and g['baselines'] == []
        for n in sm.PHASES + sm.SEGMENTS:
            assert f'`{n}`' in g['guide'], f'guide does not name {n}'

        lb, _ = call('list_baselines')
        assert lb['baselines'] == [] and len(lb['missing']) == len(sm.GROUPS) * 2
        bad = baseline(); del bad['rights']; bad['segments'][0]['phase'] = 'backstroke'
        t, err = call('add_baseline', baseline=bad)
        assert err and 'rights: required' in t and "segments[0].phase: 'backstroke'" in t
        b, err = call('add_baseline', baseline=baseline())
        assert not err and b['saved'] == 'mid-irons-dtl-example-pro', b
        assert call('add_baseline', baseline=baseline())[0]['saved'] == 'mid-irons-dtl-example-pro-2'
        assert call('add_baseline', baseline=baseline(), replace=True)[0]['saved'] == 'mid-irons-dtl-example-pro'
        gb, _ = call('get_baseline', id=b['saved'])
        assert gb['tempo']['ratio'] == 3.0 and gb['schema'] == sm.BASELINE and gb['handed'] == 'right'
        assert call('get_baseline', id='../x')[1] and call('get_baseline')[1]
        lb, _ = call('list_baselines', club='6Iron', view='dtl')
        assert len(lb['baselines']) == 2 and lb['missing'] == []

        a = analysis(b['saved'])
        for change, want in ((lambda x: x.pop('saw_video'), 'saw_video: required'),
                             (lambda x: x.update(baseline_id='nope'), "no baseline 'nope'"),
                             (lambda x: x.update(club='Driver'), 'is mid_irons dtl, this swing is driver dtl'),
                             (lambda x: x.update(view='fo'), 'this swing is mid_irons fo'),
                             (lambda x: x.pop('baseline_id'), 'baseline_id: required when segments carry a drift grade'),
                             (lambda x: x['segments'].pop(0), 'no entry for phase address'),
                             (lambda x: x['segments'][-1].pop('direction'), 'segments[10].direction: required'),
                             (lambda x: x['segments'][-1].update(drift=4), 'segments[10].drift: 4 is not one of'),
                             (lambda x: x['segments'][-1].update(value=12), 'value: must be a number and come with a unit'),
                             (lambda x: x['segments'][-1].update(tm_link='spin'), "tm_link: 'spin'"),
                             (lambda x: x.update(view='side'), "view: 'side'"),
                             (lambda x: x.update(club='Mallet'), 'club_group: could not tell'),
                             (lambda x: x['tempo'].update(downswing_s=0), 'tempo: needs'),
                             (lambda x: x.update(date='Dec 18'), 'date: required')):
            x = copy.deepcopy(a); change(x)
            t, err = call('save_swing_analysis', analysis=x)
            assert err and want in t, (want, t)
        assert store.all('analyses') == []
        s, err = call('save_swing_analysis', analysis=a)
        assert not err and s['saved'] == '2026-12-18-7iron-dtl', s
        ds = s['drift_summary']
        assert ds['max'] == 3 and ds['by_segment'] == {'head': 3, 'spine': 0, 'hips': 2} and ds['by_phase']['downswing'] == 2
        assert ds['first_clear'] == dict(segment='hips', phase='downswing', drift=2, direction='toward the ball')
        assert call('save_swing_analysis', analysis=a)[0]['saved'] == '2026-12-18-7iron-dtl-2'
        # no baseline: movement only, no grades
        n = copy.deepcopy(a); del n['baseline_id']; n['club'] = 'Driver'
        n['segments'] = [dict(segment='head', phase=p, observed='Steady.', confidence='low') for p in sm.PHASES]
        assert call('save_swing_analysis', analysis=n)[0]['drift_summary']['max'] is None
        L, _ = call('list_swing_analyses')
        assert [x['id'] for x in L['analyses']] == ['2026-12-18-driver-dtl', '2026-12-18-7iron-dtl-2', '2026-12-18-7iron-dtl']
        assert [x['id'] for x in call('list_swing_analyses', club_group='driver')[0]['analyses']] == ['2026-12-18-driver-dtl']
        assert len(call('list_swing_analyses', club='7 Iron')[0]['analyses']) == 2
        assert call('list_swing_analyses', view='fo')[0]['analyses'] == []
        # a partial wedge goes with the partial-wedge baseline, without club_group being given
        w = dict(baseline(), club='56Wedge', swing='partial')
        wb = call('add_baseline', baseline=w)[0]
        assert wb['club_group'] == 'wedges_partial', wb
        pw = dict(analysis(wb['saved']), club='56Wedge', swing='partial', date='2026-12-01')
        assert call('save_swing_analysis', analysis=pw)[0]['club_group'] == 'wedges_partial'
        assert 'this swing is wedges_full dtl' in call('save_swing_analysis', analysis=dict(pw, swing='full'))[0]
        assert [x['club_group'] for x in call('list_swing_analyses', club='56 Wedge')[0]['analyses']] == ['wedges_partial']
        full, _ = call('get_swing_analysis', id='2026-12-18-7iron-dtl')
        assert full['tempo']['ratio'] == 3.0 and full['club_group'] == 'mid_irons' and full['schema'] == sm.ANALYSIS

        putting_checks(call, store)

        # the same export as session docs and as a CSV counts once
        doc = server.trackman_to_docs.parse(open(os.path.join(d, 'trackman', 'range-2026-12-01.csv')).read(), 'range-2026-12-01.csv')
        one = call('get_club_delivery', club='7Iron')[0]
        json.dump([doc], open(os.path.join(d, 'sessions.json'), 'w'))
        assert call('get_club_delivery', club='7Iron')[0]['shots'] == one['shots']
        os.remove(os.path.join(d, 'sessions.json'))
        t, err = call('get_club_delivery', club='Putter')
        assert err and 'clubs with data: 7Iron, Driver' in t
        shutil.rmtree(os.path.join(d, 'trackman'))
        t, err = call('get_club_delivery', club='7Iron')
        assert err and 'no TrackMan data found' in t
    finally:
        shutil.rmtree(d)
    print('swing mcp: ok')


if __name__ == '__main__':
    main()
