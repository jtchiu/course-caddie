"""js/swing-coach.js: the TrackMan numbers sent with a swing critique match caddie-swing's swing_tm.py, and what Claude
answers is checked before it is saved. Synthetic data only. Run: python3 tests/test_swing_coach.py (needs node)."""
import json, os, random, subprocess, sys, unittest
sys.dont_write_bytecode = True
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'plugins', 'course-caddie', 'skills')
JS = os.path.abspath(os.path.join(ROOT, 'caddie-setup', 'app', 'js', 'swing-coach.js'))
sys.path.insert(0, os.path.join(ROOT, 'caddie-swing', 'scripts'))
import swing_tm

COLS = ['date', 'club', 'clubSpeed', 'smash', 'attackAngle', 'clubPath', 'faceAngle', 'faceToPath', 'launchDir', 'impactOffset', 'carry', 'carrySide']


def node(expr, arg=None):
    code = f"require({json.dumps(JS)});const C=globalThis.__ccCoach,A=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(JSON.stringify({expr}??null))"
    r = subprocess.run(['node', '-e', code], input=json.dumps(arg), capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def session(day, n, club='7Iron', seed=1):
    g, rows = random.Random(seed), []
    for i in range(n):
        face, path = g.gauss(.5, 2.7), g.gauss(1.8, 2)
        rows.append([day, club, 80 + g.gauss(0, 2), 1.38, g.gauss(-6, 1), path, face, face - path, face * .8,
                     g.gauss(1, 10), 60 if i == 3 else 160 + g.gauss(0, 6), face * 5 + g.gauss(0, 2)])
    return dict(date=day, surface='Mat', columns=COLS, rows=rows)


class Delivery(unittest.TestCase):
    def test_matches_python(self):
        s = [session('2026-12-01', 60), session('2026-12-01', 20, 'Driver', 2)]
        js = node("C.delivery(A,'7Iron',{today:new Date('2026-12-20')})", s)
        py = swing_tm.analyse([dict(zip(COLS, r)) for r in s[0]['rows']], '7Iron')
        self.assertEqual(js['shots'], py['good'])
        for k in ('faceAngle', 'clubPath', 'faceToPath', 'attackAngle', 'impactOffset'):
            self.assertAlmostEqual(js['metrics'][k]['med'], py['metrics'][k]['med'], delta=.11)
            self.assertAlmostEqual(js['metrics'][k]['sd'], py['metrics'][k]['sd'], delta=.11)
        for side in ('right', 'left'):
            self.assertEqual(js[side]['pct'], py['misses'][side]['pct'])
        self.assertAlmostEqual(js['sideFollows']['face'], py['side_driven_by']['faceAngle'], delta=.011)

    def test_old_sessions_only_when_recent_are_few(self):
        s = [session('2026-08-01', 30), session('2026-12-01', 4, seed=3)]
        self.assertEqual(node("C.delivery(A,'7Iron',{today:new Date('2026-12-20')}).span", s), 'all sessions')
        s[1] = session('2026-12-01', 30, seed=3)
        d = node("C.delivery(A,'7Iron',{today:new Date('2026-12-20')})", s)
        self.assertEqual(d['span'], 'last 60 days')
        self.assertLessEqual(d['shots'], 30)

    def test_no_shots(self):
        self.assertIsNone(node("C.delivery(A,'9Iron')", [session('2026-12-01', 5)]))
        self.assertIsNone(node("C.noteTm(null)"))


class Answers(unittest.TestCase):
    T = dict(address=1.9, takeaway=3, top=4.3, downswing=4.8, impact=5, finish=6.2)

    def test_locate(self):
        r = node("C.readLocate(A,9.7)", dict(swing=True, times=self.T, views=[dict(view='fo', box=[.4, .1, .05, .9])]))
        self.assertEqual(r['times'], self.T)
        self.assertLess(r['views'][0]['box'][0], .05)  # turned round and padded
        self.assertIsNone(node("C.readLocate(A,9)", dict(swing=False)))
        self.assertIsNone(node("C.readLocate(A,9)", dict(times=dict(top=5, impact=4))))
        r = node("C.readLocate(A,9)", dict(times=dict(top=2, impact=2.3), views=[dict(view='x', box=[0, 0, 0, 0])]))
        t = r['times']
        self.assertTrue(t['address'] < t['takeaway'] < t['top'] < t['downswing'] < t['impact'] < t['finish'])
        self.assertEqual(r['views'], [dict(view=None, box=[0, 0, 1, 1])])

    def test_moments_cover_impact(self):
        m = node("C.moments(A,.4)", self.T)
        self.assertEqual([len(x) for x in m], [6, 6, 6])
        self.assertTrue(m[1][0] < self.T['downswing'] and m[2][-1] > self.T['impact'] + .2)

    def test_marks_map_to_whole_frame(self):
        j = dict(pictures=[dict(picture=1, shapes=[dict(kind='ring', now=True, p=[0, 0, .5, .5]), dict(kind='arrow', now=False, p=[.5, .5, .5, 1]),
                                                   dict(kind='star', p=[0, 0, 1, 1]), dict(kind='line', p=[.1, .1, 1.4, .2]), dict(kind='line', p=[.1, .1, .1, .1])]),
                           dict(picture=2, shapes='x')])
        r = node("C.readMarks(A,[[.2,.4,.6,.8],[0,0,1,1]])", j)
        self.assertEqual(r[0], [dict(k='ring', p=[.2, .4, .4, .6]), dict(k='arrow', p=[.4, .6, .4, .8], want=True)])
        self.assertEqual(r[1], [])
        self.assertEqual(node("C.readMarks(A,[[0,0,1,1]])", None), [[]])

    def test_critique_is_cleaned(self):
        good = dict(summary='S', findings=[dict(pos='top', t=2, text='a', conf='likely', better='b'), dict(pos='<b>', t=99, text='c', conf='certain'), dict(text=5)],
                    fix='F', drills=[dict(how='h'), dict(name='no how')], strengths='x', extra='dropped')
        r = node("C.readCritique(A,9)", good)
        self.assertEqual(r['findings'], [dict(text='a', pos='top', t=2, conf='likely', better='b'), dict(text='c', conf='watch')])
        self.assertEqual(r['drills'], [{'name': 'Drill', 'how': 'h', 'goal': '', 'for': ''}])
        self.assertEqual(r['strengths'], [])
        self.assertNotIn('extra', r)
        self.assertIsNone(node("C.readCritique(A,9)", dict(summary='only this')))


if __name__ == '__main__':
    unittest.main()
