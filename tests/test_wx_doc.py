#!/usr/bin/env python3
"""wx_doc.py turns an Open-Meteo hourly forecast into the app's weather doc (synthetic numbers).

Run from the repo root: python3 -I tests/test_wx_doc.py
"""
import json, os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = os.path.join(ROOT, 'plugins/course-caddie/skills/caddie-import/scripts/wx_doc.py')
T = ['2026-01-0%dT%02d:00' % (1 + i // 24, i % 24) for i in range(48)]
F = {'latitude': 28.7, 'longitude': -82.5, 'utc_offset_seconds': -18000, 'timezone': 'America/New_York',
     'hourly': {'time': T, 'temperature_2m': [60 + i % 24 for i in range(48)], 'wind_speed_10m': [5 + i % 10 for i in range(48)],
                'wind_direction_10m': [(i * 15) % 360 for i in range(48)], 'wind_gusts_10m': [12] * 48,
                'precipitation_probability': [10] * 48, 'precipitation': [0.02] * 24 + [0] * 24}}
with tempfile.TemporaryDirectory() as d:
    p = os.path.join(d, 'f.json'); json.dump([F, F], open(p, 'w'))
    out = subprocess.run([sys.executable, '-I', S, p, '--course', 'x', '--date', '2026-01-02', '--tee', '08:12', '--index', '1', '--fetched', 'F'],
                         capture_output=True, text=True, check=True).stdout
doc = json.loads(out)
assert doc['utcOff'] == -300 and doc['tee'] == '08:12' and doc['fetched'] == 'F'
assert doc['hours'][0]['t'] == '2026-01-02T06:00' and doc['hours'][-1]['t'] == '2026-01-02T15:00', doc['hours']
assert doc['rain24'] == 0.32, doc['rain24']  # 16 wet hours (08:00-23:00 on day 1) before 08:00 on day 2
h = doc['hours'][2]; assert (h['mph'], h['from'], h['temp']) == (5 + 32 % 10, (32 * 15) % 360, 60 + 8), h
print('wx_doc ok')
