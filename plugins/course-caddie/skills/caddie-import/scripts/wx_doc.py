#!/usr/bin/env python3
"""Turn an Open-Meteo hourly forecast into Course Caddie's weather doc (db lists/weather/<courseId>).

Fetch (one point, or several with comma-separated latitude/longitude, which returns a JSON array):
  https://api.open-meteo.com/v1/forecast?latitude=LAT&longitude=LON
    &hourly=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation_probability,precipitation
    &wind_speed_unit=mph&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=America%2FNew_York
    &start_date=<day before the round>&end_date=<round day>

Usage:
  python3 wx_doc.py forecast.json --course cabot-karoo --name "Cabot Citrus Farms: Karoo" --date 2026-12-13 --tee 08:12 [--index 0] [--fetched ISO]
Prints the doc as JSON; write it with db_write (op set) to data/users/<uid>/lists/weather/<courseId>.
"""
import argparse, json, sys
from datetime import datetime, timezone

ap = argparse.ArgumentParser()
ap.add_argument('file'); ap.add_argument('--course', required=True); ap.add_argument('--name', default='')
ap.add_argument('--date', required=True); ap.add_argument('--tee', default='08:00')
ap.add_argument('--index', type=int, default=0, help='which point when the file holds an array')
ap.add_argument('--fetched', default=None); ap.add_argument('--source', default='Open-Meteo forecast')
ap.add_argument('--before', type=int, default=2, help='hours kept before the tee time')
ap.add_argument('--after', type=int, default=7, help='hours kept after the tee time')
a = ap.parse_args()

d = json.load(open(a.file))
if isinstance(d, list): d = d[a.index]
H = d['hourly']; T = H['time']
th, tm = map(int, a.tee.split(':'))
tee_i = next((i for i, t in enumerate(T) if t.startswith(a.date + 'T%02d' % th)), None)
if tee_i is None: sys.exit('tee time not in the forecast')
g = lambda k, i, dflt=0: (H.get(k) or [dflt] * len(T))[i]
rain24 = round(sum((g('precipitation', i) or 0) for i in range(max(0, tee_i - 24), tee_i)), 2)
hours = []
for i in range(max(0, tee_i - a.before), min(len(T), tee_i + a.after + 1)):
    hours.append({'t': T[i], 'temp': round(g('temperature_2m', i), 1), 'mph': round(g('wind_speed_10m', i), 1),
                  'gust': round(g('wind_gusts_10m', i), 1), 'from': int(g('wind_direction_10m', i)),
                  'pop': int(g('precipitation_probability', i) or 0), 'rain': round(g('precipitation', i) or 0, 3)})
doc = {'course': a.course, 'name': a.name, 'lat': d.get('latitude'), 'lon': d.get('longitude'),
       'tz': d.get('timezone', ''), 'utcOff': int(d.get('utc_offset_seconds', 0) // 60),
       'date': a.date, 'tee': a.tee, 'source': a.source,
       'fetched': a.fetched or datetime.now(timezone.utc).isoformat(timespec='minutes'),
       'rain24': rain24, 'hours': hours}
print(json.dumps(doc, separators=(',', ':')))
