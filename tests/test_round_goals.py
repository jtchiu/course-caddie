#!/usr/bin/env python3
"""Hole targets, round goals and the score worked out from the logs: the app's js/round-goals.js.

Run from the repo root: python3 -I tests/test_round_goals.py   (needs node). Synthetic data only.
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app/js/round-goals.js')
RUN = "const G=require(process.argv[1]),I=JSON.parse(process.argv[2]);console.log(JSON.stringify(I.map(([f,...a])=>G[f](...a))))"


def call(*items):
    r = subprocess.run(['node', '-e', RUN, JS, json.dumps(items)], capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr)
    return json.loads(r.stdout)


PARS = [4, 4, 3, 5, 4, 5, 3, 4, 4, 3, 4, 4, 4, 5, 4, 3, 5, 4]
EXP = [4.4, 5.0, 3.8, 4.8, 4.1, 5.0, 3.4, 4.2, 4.3, 3.4, 4.2, 4.7, 4.3, 5.1, 4.1, 3.6, 4.5, 4.6]
H = [{'n': i + 1, 'par': p, 'exp': e} for i, (p, e) in enumerate(zip(PARS, EXP))]
KEYS = [{'n': 2, 'kind': 'danger'}, {'n': 3, 'kind': 'danger'}, {'n': 17, 'kind': 'chance'}]


def rnd(target, scores, holes=H):
    t = call(['split', holes, target])[0]
    return {'target': target, 'keys': KEYS, 'scores': scores, 'holes': [{**h, 't': x} for h, x in zip(holes, t)]}


# whole-number hole targets always add up to the round target, hard holes first
targets = [62, 70, 72, 77, 92, 120]
for tg, t in zip(targets, call(*[['split', H, tg] for tg in targets])):
    assert sum(t) == tg and all(isinstance(x, int) for x in t), (tg, t)
t77 = call(['split', H, 77])[0]
assert [i + 1 for i, x in enumerate(t77) if x > PARS[i]] == [2, 3, 12, 16, 18], t77
t92 = call(['split', H, 92])[0]
assert t92[1] == 6 and t92[2] == 5 and t92[0] == 5 and t92[16] == 5, t92
assert sum(call(['split', H[9:], 40])[0]) == 40

# goals: words, order and states
G = call(['goals', rnd(92, {})], ['goals', rnd(77, {})])
assert [g['text'] for g in G[0]] == ['Double or better on 2 and 3', 'Par or better on 17', '5 doubles or fewer'], G[0]
assert [g['text'] for g in G[1]] == ['Bogey or better on 2 and 3', 'Par or better on 17', '1 double or fewer'], G[1]
assert all(g['state'] == 'open' for x in G for g in x)
par = {str(h['n']): h['par'] for h in H}
full = {**par, '2': 6, '3': 5}
half, bad, done, over = call(['goals', rnd(92, {'2': 6})], ['goals', rnd(92, {'2': 7})], ['goals', rnd(92, full)],
                             ['goals', rnd(77, {'2': 6, '5': 6})])
assert half[0]['state'] == 'open' and half[0]['note'] == '1 of 2 done'
assert bad[0]['state'] == 'missed' and bad[2]['note'] == '1 so far'
assert [g['state'] for g in done] == ['done'] * 3
assert over[2]['state'] == 'missed'
# a course with no key holes on the nine being played still gets the doubles goal; no round gives none
nine = {**rnd(45, {}, H[:9]), 'keys': [KEYS[2]]}
assert [g['kind'] for g in call(['goals', nine])[0]] == ['doubles']
assert call(['goals', None])[0] == []

# score from the logs
tee = {'n': 1, 'lie': 'tee', 'end': {'lie': 'fairway', 'd': 150}}
two = {'n': 2, 'lie': 'fairway', 'end': {'lie': 'green', 'd': 5}}
L = call(['logged', [tee, two], {'putts': 2}], ['logged', [tee, two], None], ['logged', [two], {'putts': 2}],
         ['logged', [tee, {**two, 'end': {'holed': True}}], None],
         ['logged', [{**tee, 'end': {'lie': 'water', 'd': 9}, 'pen': 1}, two], {'putts': 2}],
         ['logged', [tee, {**two, 'n': 3}], {'putts': 1}], ['logged', [], {'putts': 2}],
         ['logged', [two, tee], {'putts': 1}])
assert L[0] == {'score': 4, 'shots': 2, 'pen': 0, 'putts': 2}
assert L[1] is None and L[2] is None and L[5] is None and L[6] is None
assert L[3]['score'] == 2 and L[4]['score'] == 5 and L[4]['pen'] == 1 and L[7]['score'] == 3
print('round goals: all checks passed')
