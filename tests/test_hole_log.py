#!/usr/bin/env python3
"""The hole log's own arithmetic (js/hole-log.js): greens in regulation, misses, what the first putt came after, round totals.

Run from the repo root: python3 -I tests/test_hole_log.py   (needs node). Made-up numbers only.
"""
import json, os, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-setup/app/js/hole-log.js')


def run(expr):
    src = open(JS, encoding='utf-8').read() + f"\nconst c=globalThis.__ccHoleCalc;process.stdout.write(JSON.stringify({expr}))"
    return json.loads(subprocess.run(['node', '-e', src], capture_output=True, text=True, check=True).stdout)


# green in regulation
assert run("[c.onIn(4,2,4),c.onIn(5,2,4),c.onIn(3,2,3),c.onIn(5,2,5),c.onIn(5,null,4)]") == [True, False, True, True, False]
# tidy follows score and putts
assert run("c.tidy({g:'short'},4,2,4)") == {"g": "hit"}
assert run("c.tidy({g:'hit'},5,2,4)") is None  # corrected from a par: the green was not hit after all
assert run("c.tidy({f:'left',g:'short',b:undefined},5,2,4)") == {"f": "left", "g": "short"}
assert run("c.tidy({f:'left'},3,2,3)") == {"g": "hit"}  # no tee-shot row on a par 3
# before only when certain
assert run("c.before(4,2,4,{})") == "app"
assert run("c.before(5,2,4,{g:'short'})") == "chip"
assert run("c.before(5,2,4,{g:'short',b:1})") == "sand"
assert run("c.before(6,2,4,{g:'short'})") is None  # two shots around the green, or one lost earlier
assert run("c.before(5,2,4,{g:'short',x:1})") is None
assert run("c.before(5,2,4,{})") is None
# columns start one under par
assert run("[c.cols(3),c.cols(5)]") == [[2, 3, 4, 5, 6, 7], [4, 5, 6, 7, 8, 9]]
# round totals
L = {"holes": [{"n": 1, "par": 4}, {"n": 2, "par": 3}, {"n": 3, "par": 5}, {"n": 4, "par": 4}],
     "scores": {"1": 5, "2": 3, "3": 8}, "putts": {"1": 2, "2": 2, "3": 3},
     "miss": {"1": {"f": "left", "g": "short"}, "2": {"g": "hit"}, "3": {"f": "hit", "g": "right", "x": 1}}}
o = run(f"c.sum({json.dumps(L)})")
assert o["f"] == [1, 2] and o["g"] == [1, 3] and o["fm"] == {"left": 1} and o["gm"] == {"short": 1, "right": 1}
assert (o["putts"], o["pn"], o["three"], o["pen"]) == (7, 3, 1, 1)
print('hole log: ok')
