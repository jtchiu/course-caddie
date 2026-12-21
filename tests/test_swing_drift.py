#!/usr/bin/env python3
"""Swing drift card: the app's js/swing-drift.js must read what the MCP server saves.

Run from the repo root: python3 -I tests/test_swing_drift.py   (needs node)
Saves synthetic analyses through the server's own save tool, then checks in node that the app accepts the saved
files unchanged, gives the same drift summary as swing_model.drift_summary, and leaves out what it cannot show.
Synthetic data only (this repo is public).
"""
import json, os, random, shutil, subprocess, sys, tempfile

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MCP = os.path.join(ROOT, 'plugins/course-caddie/mcp')
JS = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app/js/swing-drift.js')
sys.path.insert(0, MCP)
import server, swing_model as sm

NODE = """const fs=require('fs');global.window={};eval(fs.readFileSync(process.argv[1],'utf8'));
const D=window.__ccDrift,inp=JSON.parse(fs.readFileSync(process.argv[2]));
console.log(JSON.stringify({names:[D.SCHEMA,D.PHASES,D.SEGMENTS],
  files:inp.files.map(j=>{const r=D.pick(j);return{ids:r.docs.map(D.idOf),sums:r.docs.map(D.summary),skipped:r.skipped,
    order:r.docs.map(d=>D.clearOrder(d).map(e=>[e.segment,e.phase])),cells:r.docs.map(d=>Object.entries(D.cells(d)).map(([k,c])=>[k,c.g,c.list.length]))}})}))"""


def analysis(rng, club, view, date, bid):
    segs = [dict(segment='spine', phase=p, observed='Like the baseline.', drift=0, confidence='medium') for p in sm.PHASES]
    for _ in range(rng.randint(8, 30)):
        e = dict(segment=rng.choice(sm.SEGMENTS), phase=rng.choice(sm.PHASES), observed='Seen.', confidence=rng.choice(sm.CONF))
        g = rng.choice([None, 0, 1, 1, 2, 2, 3])
        if g is not None:
            e['drift'] = g
        if g:
            e.update(baseline='Baseline.', direction=rng.choice(['earlier', 'later', 'steeper']))
        if rng.random() < .6:
            e['t'] = round(rng.uniform(0, 1.4), 2)
        if rng.random() < .3:
            e['tm_link'] = rng.choice(sm.TM)
        segs.append(e)
    return dict(date=date, club=club, view=view, model='test-model', saw_video=True, baseline_id=bid,
                capture=dict(fps=240, slow_motion=True, camera_ok=True, issues=[]), segments=segs, summary='Synthetic.',
                priority=dict(segment='hips', phase='downswing', why='first'))


def main():
    if not shutil.which('node'):
        print('skipped: node not found')
        return
    rng, d = random.Random(11), tempfile.mkdtemp()
    try:
        store, saved = sm.Store(d), []
        for club, view in (('7Iron', 'dtl'), ('Driver', 'fo'), ('56Wedge', 'dtl')):
            b = dict(golfer='Example Pro', club=club, view=view, model='test-model', source='synthetic', rights='synthetic',
                     segments=[dict(segment='hips', phase=p, movement='Turns.') for p in sm.PHASES])
            bid = server.t_add_baseline(dict(baseline=b), store)['saved']
            for k in range(4):
                saved.append(server.t_save(dict(analysis=analysis(rng, club, view, f'2026-12-{10 + k // 2:02d}', bid)), store)['saved'])
        assert len(set(saved)) == 12, saved
        docs = [json.load(open(os.path.join(d, 'analyses', i + '.json'))) for i in saved]  # the files the golfer picks
        ungraded = dict(docs[0], id='x-ungraded', segments=[{k: v for k, v in e.items() if k != 'drift'} for e in docs[0]['segments']])
        putting = dict(schema='course-caddie/putting-analysis/1', id='putt-1', club='Putter', date='2026-12-10', strokes=[])
        listed = server.t_list({}, store)
        files = docs + [docs,                                                # 12: several in one file
                        dict(listed, putting=[putting]),                     # 13: a list result has no segment entries
                        dict(analyses=docs[:2], putting=[putting]),          # 14: full documents beside a putting key
                        putting, {'myData': {}}, [1, 'x'], dict(docs[0], view='side'), dict(docs[0], segments=[]),  # 15-19
                        ungraded, server.EXAMPLE]                            # 20, 21
        json.dump(dict(files=files), open(os.path.join(d, 'in.json'), 'w'))
        out = json.loads(subprocess.check_output(['node', '-e', NODE, JS, os.path.join(d, 'in.json')], text=True))
    finally:
        shutil.rmtree(d)

    assert out['names'] == [sm.ANALYSIS, sm.PHASES, sm.SEGMENTS], 'names differ from swing_model.py'
    F = out['files']
    for doc, f in zip(docs, F):
        assert f['ids'] == [doc['id']] and not f['skipped'], f
        assert f['sums'][0] == sm.drift_summary(doc) == doc['drift_summary'], doc['id']
        clear = [e for e in doc['segments'] if (e.get('drift') or 0) >= 2]
        assert len(f['order'][0]) == len(clear) and (not clear or f['order'][0][0] == [f['sums'][0]['first_clear'][k] for k in ('segment', 'phase')])
        worst = {}
        for e in doc['segments']:
            k = e['segment'] + '|' + e['phase']
            worst[k] = e.get('drift') if worst.get(k) is None else max(worst[k], e.get('drift') or 0)
        assert {k: g for k, g, n in f['cells'][0]} == worst and sum(n for k, g, n in f['cells'][0]) == len(doc['segments'])
    assert any(s['first_clear'] for f in F[:12] for s in f['sums'])
    assert F[12]['ids'] == saved and not F[12]['skipped']
    assert not F[13]['ids'] and len(F[13]['skipped']) == 12 and all('summary' in why for _, why in F[13]['skipped'])
    assert F[14]['ids'] == saved[:2] and not F[14]['skipped']
    assert not F[15]['ids'] and 'putting' in F[15]['skipped'][0][1]
    assert F[16] == dict(ids=[], sums=[], skipped=[], order=[], cells=[]) == F[17]
    assert not F[18]['ids'] and 'view' in F[18]['skipped'][0][1]
    assert not F[19]['ids'] and 'entries' in F[19]['skipped'][0][1]
    assert F[20]['ids'] == ['x-ungraded'] and F[20]['sums'][0] == sm.drift_summary(ungraded) and F[20]['sums'][0]['max'] is None
    assert F[21]['ids'] == ['2026-12-18-7iron-dtl'] and F[21]['sums'][0] == sm.drift_summary(server.EXAMPLE)
    print(f'ok: {len(docs)} saved analyses read by js/swing-drift.js, drift summary matches swing_model.py, {len(F) - 12} import cases')


if __name__ == '__main__':
    main()
