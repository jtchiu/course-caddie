"""js/swing-focus.js (swing thoughts and drills across clubs) and js/swing-overlay.js (stops on the video).
Synthetic data only. Run: python3 tests/test_swing_focus.py (needs node)."""
import json, os, subprocess, sys, unittest
sys.dont_write_bytecode = True
JS = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'plugins/course-caddie/skills/caddie-setup/app/js'))


def node(expr, arg=None):
    code = f"require({json.dumps(JS + '/swing-focus.js')});require({json.dumps(JS + '/swing-overlay.js')});const F=__ccFocus,O=__ccOver," \
           f"A=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(JSON.stringify({expr}??null))"
    r = subprocess.run(['node', '-e', code], input=json.dumps(arg), capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    return json.loads(r.stdout)


def note(i, club, date, says, drills, **k):
    return dict(id=i, club=club, date=date, fix='f', thoughts=[dict(say=s, pos='top', why='w') for s in says],
                drills=[dict(name=d, how='h', goal=f'{club} goal') for d in drills], **k)


class Focus(unittest.TestCase):
    def test_shared_first_and_newest_per_club(self):
        N = [note('a', '7Iron', '2026-01-01', ['Old one'], ['Old']), note('b', '7Iron', '2026-02-01', ['Alone', 'Stay tall'], ['X', 'Gate']),
             note('c', 'Driver', '2026-02-02', ['Other', 'stay  tall!'], ['Gate', 'Y', 'Z'])]
        r = node("F.pick(A)", N)
        self.assertEqual(r['thoughts'][0]['clubs'], ['Driver', '7Iron'])
        self.assertEqual(len(r['thoughts']), 2)
        self.assertNotIn('Old one', json.dumps(r))
        self.assertEqual(r['drills'][0]['name'], 'Gate')
        self.assertEqual(len(r['drills']), 3)
        b = node("F.brief(F.pick(A))", N)
        self.assertIn('driver: Driver goal', b['drills'][0]['goal'])
        self.assertIn('7iron: 7Iron goal', b['drills'][0]['goal'])

    def test_older_notes_and_none(self):
        old = dict(id='a', club='7Iron', date='2026-01-01', findings=[dict(text='t', cue='Stay tall', pos='downswing')], drill=dict(name='D', how='h'))
        r = node("F.pick(A)", [old])
        self.assertEqual((r['thoughts'][0]['say'], r['thoughts'][0]['when'], r['drills'][0]['name']), ('Stay tall', 'coming down', 'D'))
        self.assertIsNone(node("F.brief(F.pick(A))", []))
        self.assertIsNone(node("F.brief(F.pick(A))", [dict(id='x', club='7Iron', date='2026-01-01', media=[])]))


class Overlay(unittest.TestCase):
    def test_stops_in_order_and_checked(self):
        n = dict(findings=[dict(t=5, cue='B', text='x', marks=[dict(k='ring', p=[0, 0, 2, 1]), dict(k='line', p=[0, 0, 1, 1]), None]),
                           dict(t=4, better='A', text='y', box=[.5, 0, .1, 1]), dict(text='no time', cue='C'), dict(t=3, text='nothing to do')])
        r = node("O.stops(A)", n)
        self.assertEqual([x['cue'] for x in r], ['A', 'B'])
        self.assertEqual(len(r[1]['marks']), 1)
        self.assertIsNone(r[0]['box'])
        self.assertEqual(node("O.stops(A)", None), [])

    def test_crop_stays_inside_and_keeps_shape(self):
        for box in ([.09, .2, .26, .68], [.8, .6, 1, 1], None):
            for W, H in ((358, 201), (300, 500)):
                q = node(f"O.crop(A,1280,720,{W},{H})", box)
                self.assertTrue(q['x'] >= 0 and q['y'] >= 0 and q['x'] + q['w'] <= 1280.01 and q['y'] + q['h'] <= 720.01)
                self.assertTrue(q['w'] * q['k'] <= W + .01 and q['h'] * q['k'] <= H + .01)

    def test_near_keeps_marks_in_view(self):
        m = dict(box=[.1, .2, .26, .68], marks=[dict(p=[.13, .27, .16, .3]), dict(p=[.1, .62, .14, .66])])
        for marks in (m['marks'][:1], m['marks'][1:], m['marks']):
            b = node("O.near(A,true)", dict(box=m['box'], marks=marks))
            for k in marks:
                self.assertTrue(b[1] <= k['p'][1] and b[3] >= k['p'][3], (b, k))
        self.assertEqual(node("O.near(A,false)", m), m['box'])


if __name__ == '__main__':
    unittest.main()
