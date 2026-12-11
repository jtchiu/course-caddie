#!/usr/bin/env python3
"""Club check: the plugin's Python port must match the app's js/club-check.js.

Run from the repo root: python3 -I tests/test_club_check.py   (needs node for the JS comparison)
Uses synthetic shots only (this repo is public): eight clubs from their typical launch and spin,
plus runs of 7-irons and 3-woods logged under the wrong club.
"""
import filecmp, json, os, random, shutil, subprocess, sys, tempfile

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SK = os.path.join(ROOT, 'plugins/course-caddie/skills')
COPIES = [os.path.join(SK, d, 'scripts/club_check.py') for d in ('caddie-ask', 'caddie-import', 'caddie-swing')]
JS = os.path.join(SK, 'caddie-setup/app/js/club-check.js')
sys.path.insert(0, os.path.dirname(COPIES[0]))
import club_check as cc

COLS = ['club', 'carry', 'total', 'carrySide', 'totalSide', 'ballSpeed', 'launchAngle', 'spinRate']
BS = {'Driver': 150, '3Wood': 138, '4Hybrid': 128, '5Iron': 122, '7Iron': 112, '9Iron': 100, 'PitchingWedge': 92, '60Wedge': 70}


def shot(rng, club, tag=None):
    la, rpm = cc._prior(club); bs = BS[club] * rng.uniform(.9, 1.04)
    la += rng.gauss(0, 1.5); sp = (rpm + rng.gauss(0, rpm * .07)) * bs
    if club == '60Wedge' and rng.random() < .3: bs *= .7; sp *= .7  # half swings: slower, same launch and spin per mph
    return [tag or club, round(bs * 1.3, 1), round(bs * 1.4, 1), round(rng.gauss(0, 8), 1), None, round(bs, 1), round(la, 1), round(sp)]


def sessions():
    rng = random.Random(7); out = []
    for k in range(6):
        rows = [shot(rng, c) for c in BS for _ in range(rng.randint(4, 9))]
        if k == 2: rows += [shot(rng, '7Iron', '60Wedge') for _ in range(7)]
        if k == 4: rows += [shot(rng, '3Wood', 'Driver') for _ in range(4)] + [shot(rng, '9Iron', '7Iron') for _ in range(3)]
        rows.append(['7Iron', 150.0, 160.0, 2.0, None, None, None, None])  # no launch data: kept
        out.append(dict(id=f's{k}', date=f'2026-11-0{k + 1}', columns=COLS, rows=rows))
    return out


def js_decisions(S):
    d = tempfile.mkdtemp()
    try:
        json.dump(S, open(os.path.join(d, 's.json'), 'w'))
        code = """const fs=require('fs');global.window={};eval(fs.readFileSync(process.argv[1],'utf8'));
const S=JSON.parse(fs.readFileSync(process.argv[2]));
for(const s of S){const c=s.columns,ix=k=>c.indexOf(k);s.shots=s.rows.map(r=>[String(r[ix('club')]),r[ix('carry')],r[ix('total')],r[ix('carrySide')],r[ix('totalSide')],null,null,r[ix('ballSpeed')]??null,r[ix('launchAngle')]??null,r[ix('spinRate')]??null])}
const fn=window.__ccTagCheck(S),o=[];for(const s of S)for(const r of s.shots)o.push(r[1]>0?(fn(r)?1:0):-1);console.log(JSON.stringify(o))"""
        return json.loads(subprocess.check_output(['node', '-e', code, JS, os.path.join(d, 's.json')], text=True))
    finally:
        shutil.rmtree(d)


def main():
    for p in COPIES[1:]:
        assert filecmp.cmp(COPIES[0], p, shallow=False), f'{p} differs from {COPIES[0]}'
    S = sessions(); t = cc.tag_check(S)
    py = [(1 if t(c, carry, bs, la, sp) else 0) if carry and carry > 0 else -1 for c, carry, bs, la, sp in cc._shots(S)]
    rep = cc.tag_check_report(S)
    assert rep['by'].get('60Wedge', 0) >= 6, rep  # the 7-irons logged as a 60 wedge go
    assert rep['by'].get('7Iron', 0) >= 2, rep     # and the 9-irons logged as a 7 iron
    assert sum(py) > len(py) - 20, rep              # real shots stay
    if shutil.which('node'):
        js = js_decisions(S)
        bad = [i for i, (a, b) in enumerate(zip(py, js)) if a != b]
        assert len(js) == len(py) and not bad, f'Python and JS disagree on {len(bad)} shots'
        print(f'ok: {len(py)} shots, {rep["n"]} wrong-club, Python matches js/club-check.js')
    else:
        print(f'ok: {len(py)} shots, {rep["n"]} wrong-club (node not found: JS comparison skipped)')


if __name__ == '__main__':
    main()
