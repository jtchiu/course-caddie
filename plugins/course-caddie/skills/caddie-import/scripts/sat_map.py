#!/usr/bin/env python3
"""Line up a Course Caddie course with satellite imagery, so GPS works on it.

The app turns a phone fix into course yards with one flat-earth formula around the
course's `origin` [lat, lon]: x = east, y = north, both in yards. This script builds
that frame from a satellite picture of the course (Esri World Imagery tiles) and
points picked on it: each hole's tee and green, optional bend points and hazard
outlines. Everything is plain math on a Web Mercator mosaic; no service is called
except the tile server, and only by `fetch`.

Steps (see the caddie-import SKILL.md, "Line a course up with satellite imagery"):

  plan     LAT LON [--radius 900] [--zoom 17] --dir WORK
           Work out the tiles that cover the course. Writes WORK/meta.json and
           WORK/browser_mosaic.js (the snippet for a browser on the tile server).
  fetch    --dir WORK
           Download the tiles straight from the tile server and write WORK/mosaic.jpg.
           Works wherever the network allows the tile server (most home machines).
  join     --dir WORK CHUNK_FILE...
           Where only a browser can reach the tile server: join the chunks the
           browser snippet returned into WORK/mosaic.jpg.
  grid     --dir WORK [--crop X0,Y0,X1,Y1] [--step 50] [--scale 2] [--out grid.png]
           Draw a labelled pixel grid (mosaic pixels) on the mosaic or a crop of it,
           so points can be read off by eye. Labels are always full-mosaic pixels.
  fit      COURSE.json PICKS.json --dir WORK [--out OUT.json] [--global]
           Build the lined-up course. Per hole (default): the hole is laid from the
           picked tee to the picked green (through any `via` bends); the back tee sits
           on the picked tee and the others forward of it by their card difference; the course's own
           hazards for that hole are rotated and moved onto it; picked outlines are
           added. --global: one rotation + scale + shift for the whole course from
           control points (for layouts traced from a to-scale plan), with its rms.
  check    OUT.json --dir WORK [--out check.png] [--hole N]
           Draw the result on the imagery to check it by eye.
  where    OUT.json LAT LON
           Which hole and course yards a GPS fix lands on (the app's own formula).

PICKS.json (pixels are full-mosaic pixels, as `grid` labels them):
  {"holes": [{"n": 1, "tee": [x, y], "green": [x, y],
              "via": [[x, y]],                       # optional dogleg bends, tee to green order
              "features": {"bunker": [[[x, y], ...]], "water": [...], "fairway": [...],
                           "green": [[...]], "trees": [...]}},   # optional outlines
             ...],
   "control": [{"xy": [course x, course y], "px": [x, y]}, ...]}   # --global only

COURSE.json: one course object as the app holds it (from data/courses.json or a
lists/courses document), or {"courses": [...]} with --id.

Imagery: Esri World Imagery (Esri, Maxar, Earthstar Geographics). Use it for the
golfer's own map; keep the credit in the course note.
"""
import base64, io, json, math, os, re, sys, time, urllib.request

TILE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
YD = 1.09361
CREDIT = 'Imagery: Esri, Maxar, Earthstar Geographics.'


# ---------- Web Mercator ----------
def ll2world(lat, lon, z):
    n = 256 * 2 ** z
    s = math.sin(math.radians(lat))
    return (lon + 180) / 360 * n, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n


def world2ll(x, y, z):
    n = 256 * 2 ** z
    lon = x / n * 360 - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    return lat, lon


def px2ll(meta, p):
    return world2ll(meta['x0'] * 256 + p[0], meta['y0'] * 256 + p[1], meta['z'])


def ll2px(meta, lat, lon):
    wx, wy = ll2world(lat, lon, meta['z'])
    return wx - meta['x0'] * 256, wy - meta['y0'] * 256


# ---------- the app's course frame (index.html GPS: same constants) ----------
def ll2xy(origin, lat, lon):
    lat0, lon0 = origin
    return ((lon - lon0) * 111320 * math.cos(math.radians(lat0)) * YD, (lat - lat0) * 110574 * YD)


def xy2ll(origin, x, y):
    lat0, lon0 = origin
    return lat0 + y / (110574 * YD), lon0 + x / (111320 * math.cos(math.radians(lat0)) * YD)


def yd_per_px(meta):
    lat = px2ll(meta, (meta['w'] / 2, meta['h'] / 2))[0]
    return 156543.03392 * math.cos(math.radians(lat)) / 2 ** meta['z'] * YD


# ---------- small geometry ----------
def dist(a, b):
    return math.hypot(b[0] - a[0], b[1] - a[1])


def r1(v):
    return round(v, 1)


def walk_back(line, d):
    """Point d yards back from the end of a polyline (tee end first), extending its first segment."""
    pts = line[::-1]
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        L = dist(a, b)
        if d <= L or i == len(pts) - 2:
            t = d / L if L else 0
            return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
        d -= L
    return pts[-1]


def along(line, p):
    """Distance from p (nearest point on the line) to the end of the line."""
    best, acc, tot = None, 0, sum(dist(line[i], line[i + 1]) for i in range(len(line) - 1))
    for i in range(len(line) - 1):
        a, b = line[i], line[i + 1]
        L = dist(a, b) or 1e-9
        t = max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L / L))
        q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
        e = dist(p, q)
        if best is None or e < best[0]:
            best = (e, tot - acc - t * L)
        acc += L
    return best[1]


def similarity(src, dst, scale=True):
    """Least squares x' = s*R*x + t (2D). Returns f(p), s, angle(deg), rms."""
    n = len(src)
    sx = sum(p[0] for p in src) / n; sy = sum(p[1] for p in src) / n
    dx = sum(p[0] for p in dst) / n; dy = sum(p[1] for p in dst) / n
    a = b = den = 0
    for (x, y), (u, v) in zip(src, dst):
        x -= sx; y -= sy; u -= dx; v -= dy
        a += x * u + y * v; b += x * v - y * u; den += x * x + y * y
    ang = math.atan2(b, a)
    s = math.hypot(a, b) / den if (scale and den) else 1.0
    c, si = math.cos(ang) * s, math.sin(ang) * s

    def f(p):
        x, y = p[0] - sx, p[1] - sy
        return [c * x - si * y + dx, si * x + c * y + dy]
    rms = math.sqrt(sum(dist(f(p), q) ** 2 for p, q in zip(src, dst)) / n)
    return f, s, math.degrees(ang), rms


# ---------- commands ----------
SNIPPET = r"""// Run this on a page of the tile server itself (open %(origin)s/ArcGIS/rest/services first),
// so the canvas is not tainted. It builds the mosaic once and returns part 0 of the JPEG.
// Then run  ccPart(1), ccPart(2) ... until a result ends with "done". Every part is padded to the
// same length so each result is saved to a file; pass those files to `sat_map.py join`.
window.ccPart = async (part) => {
  const M = %(meta)s, CH = 240000;
  if (!window.__ccMosaic) {
    const c = document.createElement('canvas'); c.width = M.w; c.height = M.h;
    const g = c.getContext('2d'), jobs = [];
    for (let ty = M.y0; ty <= M.y1; ty++) for (let tx = M.x0; tx <= M.x1; tx++) jobs.push((async () => {
      const r = await fetch(M.url.replace('{z}', M.z).replace('{y}', ty).replace('{x}', tx));
      const im = await createImageBitmap(await r.blob());
      g.drawImage(im, (tx - M.x0) * 256, (ty - M.y0) * 256);
    })());
    await Promise.all(jobs);
    window.__ccMosaic = c.toDataURL('image/jpeg', 0.85);
  }
  const s = window.__ccMosaic, n = Math.ceil(s.length / CH), body = s.slice(part * CH, (part + 1) * CH);
  return '#i#' + part + '/' + n + '#' + body + '#END#' + ' '.repeat(CH - body.length) + (part + 1 >= n ? ' done' : ' more: ccPart(' + (part + 1) + ')');
};
ccPart(0)
"""


def cmd_plan(a):
    lat, lon = float(a[0]), float(a[1])
    rad = float(opt(a, '--radius', 900)); z = int(opt(a, '--zoom', 17)); d = need_dir(a)
    m_per_px = 156543.03392 * math.cos(math.radians(lat)) / 2 ** z
    cx, cy = ll2world(lat, lon, z)
    r = rad / m_per_px
    x0, x1 = int((cx - r) // 256), int((cx + r) // 256)
    y0, y1 = int((cy - r) // 256), int((cy + r) // 256)
    meta = dict(z=z, x0=x0, x1=x1, y0=y0, y1=y1, w=(x1 - x0 + 1) * 256, h=(y1 - y0 + 1) * 256,
                center=[lat, lon], url=TILE)
    os.makedirs(d, exist_ok=True)
    json.dump(meta, open(os.path.join(d, 'meta.json'), 'w'))
    open(os.path.join(d, 'browser_mosaic.js'), 'w').write(
        SNIPPET % dict(meta=json.dumps(meta), origin='https://server.arcgisonline.com'))
    n = (x1 - x0 + 1) * (y1 - y0 + 1)
    print(f'{n} tiles at zoom {z}, mosaic {meta["w"]}x{meta["h"]} px, {yd_per_px(meta):.2f} yd/px. '
          f'Wrote {d}/meta.json and {d}/browser_mosaic.js', file=sys.stderr)
    if n > 120:
        print('That is a lot of tiles: use a smaller --radius, or --zoom 16 for a first look.', file=sys.stderr)


def cmd_fetch(a):
    from PIL import Image
    d = need_dir(a); meta = load_meta(d)
    im = Image.new('RGB', (meta['w'], meta['h']))
    for ty in range(meta['y0'], meta['y1'] + 1):
        for tx in range(meta['x0'], meta['x1'] + 1):
            url = meta['url'].format(z=meta['z'], y=ty, x=tx)
            req = urllib.request.Request(url, headers={'User-Agent': 'course-caddie/1'})
            data = urllib.request.urlopen(req, timeout=30).read()
            im.paste(Image.open(io.BytesIO(data)).convert('RGB'), ((tx - meta['x0']) * 256, (ty - meta['y0']) * 256))
            time.sleep(0.05)
    im.save(os.path.join(d, 'mosaic.jpg'), quality=90)
    print(f'Wrote {d}/mosaic.jpg ({meta["w"]}x{meta["h"]})', file=sys.stderr)


def cmd_join(a):
    from PIL import Image
    d = need_dir(a); meta = load_meta(d)
    parts = {}
    for f in [x for x in a if os.path.isfile(x)]:
        for m in re.finditer(r'#i#(\d+)/(\d+)#(.*?)#END#', open(f, errors='ignore').read(), re.S):
            parts[int(m.group(1))] = (int(m.group(2)), re.sub(r'\s', '', m.group(3)))
    if not parts:
        sys.exit('No #i#...#END# chunks found in those files.')
    n = next(iter(parts.values()))[0]
    miss = [i for i in range(n) if i not in parts]
    if miss:
        sys.exit(f'Missing chunks {miss} of {n}: run the snippet again with those part numbers.')
    s = ''.join(parts[i][1] for i in range(n))
    raw = base64.b64decode(s.split(',', 1)[1])
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    if im.size != (meta['w'], meta['h']):
        sys.exit(f'Mosaic is {im.size}, meta says {meta["w"]}x{meta["h"]}: wrong meta.json?')
    im.save(os.path.join(d, 'mosaic.jpg'), quality=90)
    print(f'Joined {n} chunks into {d}/mosaic.jpg {im.size}', file=sys.stderr)


def cmd_grid(a):
    from PIL import Image, ImageDraw
    d = need_dir(a); meta = load_meta(d)
    im = Image.open(os.path.join(d, 'mosaic.jpg')).convert('RGB')
    x0, y0, x1, y1 = [int(v) for v in opt(a, '--crop', f'0,0,{meta["w"]},{meta["h"]}').split(',')]
    step = int(opt(a, '--step', 50)); sc = float(opt(a, '--scale', 1 if (x1 - x0) > 900 else 2))
    im = im.crop((x0, y0, x1, y1)).resize((int((x1 - x0) * sc), int((y1 - y0) * sc)))
    g = ImageDraw.Draw(im)
    for gx in range((x0 // step + 1) * step, x1, step):
        X = (gx - x0) * sc; big = gx % (step * 2) == 0
        g.line([(X, 0), (X, im.height)], fill=(255, 255, 0) if big else (255, 255, 255), width=1)
        if big:
            g.text((X + 2, 2), str(gx), fill=(255, 255, 0))
    for gy in range((y0 // step + 1) * step, y1, step):
        Y = (gy - y0) * sc; big = gy % (step * 2) == 0
        g.line([(0, Y), (im.width, Y)], fill=(255, 255, 0) if big else (255, 255, 255), width=1)
        if big:
            g.text((2, Y + 2), str(gy), fill=(255, 255, 0))
    out = opt(a, '--out', os.path.join(d, 'grid.png'))
    im.save(out)
    print(f'Wrote {out}: mosaic px {x0}-{x1} x {y0}-{y1}, grid every {step} px '
          f'({step * yd_per_px(meta):.0f} yds), labels every {step * 2}', file=sys.stderr)


def load_course(path, a):
    d = json.load(open(path))
    if isinstance(d, dict) and 'courses' in d:
        cid = opt(a, '--id', None)
        if not cid:
            sys.exit('COURSE.json holds several courses: pass --id')
        d = next(c for c in d['courses'] if c['id'] == cid)
    if isinstance(d, list):  # a make_course.py / db_write list
        d = d[0]['data']
    return d


def card_yds(h):
    """Yards per tee: the card's `yds`, else from the hole's own geometry."""
    if h.get('yds'):
        return {t: v for t, v in h['yds'].items() if v}
    return {t: along(h['line'], p) for t, p in (h.get('tees') or {}).items()}


def cmd_fit(a):
    src = load_course(a[0], a); picks = json.load(open(a[1])); d = need_dir(a); meta = load_meta(d)
    c = json.loads(json.dumps(src))
    PH = {p['n']: p for p in picks.get('holes', [])}
    allpx = [p['tee'] for p in PH.values()] + [p['green'] for p in PH.values()] + \
        [q['px'] for q in picks.get('control', [])]
    if not allpx:
        sys.exit('PICKS.json has no holes or control points.')
    mid = px2ll(meta, (sum(p[0] for p in allpx) / len(allpx), sum(p[1] for p in allpx) / len(allpx)))
    origin = [round(mid[0], 6), round(mid[1], 6)]
    P = lambda p: list(ll2xy(origin, *px2ll(meta, p)))
    feats = c.get('features') if isinstance(c.get('features'), dict) else {}
    report = []

    if '--global' in a:
        ctl = picks.get('control') or []
        if len(ctl) < 3:
            sys.exit('--global needs at least 3 control points (course xy <-> mosaic px), 6+ spread out is better.')
        f, s, ang, rms = similarity([q['xy'] for q in ctl], [P(q['px']) for q in ctl])
        T = lambda p: [r1(v) for v in f(p)]
        for h in c['holes']:
            h['line'] = [T(p) for p in h['line']]; h['pin'] = T(h['pin'])
            h['tees'] = {t: T(p) for t, p in (h.get('tees') or {}).items()}
        for k, L in feats.items():
            for ft in L:
                ft['p'] = [T(p) for p in ft['p']]
        report.append(f'global fit: scale {s:.3f}, turn {ang:.1f} deg, rms {rms:.1f} yds over {len(ctl)} points')
        for q in ctl:
            e = dist(f(q['xy']), P(q['px']))
            if e > 2.5 * max(rms, 4):
                report.append(f'  control point {q} is {e:.0f} yds off: check it')
    else:
        for h in c['holes']:
            pk = PH.get(h['n'])
            if not pk:
                report.append(f'hole {h["n"]}: no pick, left as it was (it will not line up with GPS)')
                continue
            yds = card_yds(h)
            back = max(yds.values()) if yds else dist(h['line'][0], h['pin'])
            tee, grn = P(pk['tee']), P(pk['green'])
            via = [P(v) for v in pk.get('via', [])]
            pts = [tee] + via + [grn]
            span = sum(dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
            # old hole frame -> new: pin onto the picked green, old tee->pin direction onto picked tee->green
            old_tee = walk_back(h['line'], back)
            ang = math.atan2(grn[1] - tee[1], grn[0] - tee[0]) - math.atan2(h['pin'][1] - old_tee[1], h['pin'][0] - old_tee[0])
            ca, sa, op = math.cos(ang), math.sin(ang), h['pin']
            f = lambda p, ca=ca, sa=sa, op=op, g=grn: [ca * (p[0] - op[0]) - sa * (p[1] - op[1]) + g[0],
                                                       sa * (p[0] - op[0]) + ca * (p[1] - op[1]) + g[1]]
            ang = (math.degrees(ang) + 180) % 360 - 180
            for k, L in feats.items():
                for ft in L:
                    if ft.get('h') == h['n']:
                        ft['p'] = [[r1(v) for v in f(p)] for p in ft['p']]
            line = pts
            # put the line's start back at the back tee by card yards (extends or trims the tee end)
            # the picked tee is what the imagery shows: the back tee goes there, the other tees
            # forward of it by their card difference (card yards run along the dogleg; add `via`
            # bends when the picked length and the card disagree)
            h['line'] = [[r1(v) for v in p] for p in line]
            h['pin'] = [r1(grn[0]), r1(grn[1])]
            h['tees'] = {t: [r1(v) for v in walk_back(line, max(0, span - (back - y)))] for t, y in yds.items()} \
                or {'Tees': h['line'][0]}
            for k, L in (pk.get('features') or {}).items():
                feats.setdefault(k, [])
                for poly in L:
                    feats[k].append(dict(h=h['n'], p=[[r1(v) for v in P(p)] for p in poly]))
            if not any(ft.get('h') == h['n'] for ft in feats.get('green', [])):
                feats.setdefault('green', []).append(dict(h=h['n'], p=ellipse(line[-2], grn, 15, 13)))
            off = span - back
            report.append(f'hole {h["n"]}: picked tee-green {span:.0f} yds vs card {back:.0f} ({off:+.0f}), turned {ang:.0f} deg'
                          + ('  <- check the picks' if abs(off) > max(25, 0.08 * back) else ''))
    c['features'] = feats
    c['origin'] = origin; c['center'] = origin; c['geo'] = 'imagery'
    c.pop('demo', None)
    note = c.get('note') or ''
    add = f'Holes lined up with satellite imagery so GPS works; expect greens within about 10-15 yds. {CREDIT}'
    if 'satellite' not in note:
        c['note'] = (note + ' ' + add).strip()
    meta_note = dict(z=meta['z'], x0=meta['x0'], y0=meta['y0'], w=meta['w'], h=meta['h'])
    c['geoSrc'] = dict(how='imagery picks' + (' (global)' if '--global' in a else ''), date=time.strftime('%Y-%m-%d'), mosaic=meta_note)
    if not c.get('user'):  # a built-in course: the golfer's own copy replaces it in their app
        c['from'] = c['id']; c['id'] = 'u-map-' + c['id']; c['user'] = True
        if '(my map)' not in c['name']:
            c['name'] += ' (my map)'
    out = opt(a, '--out', os.path.join(d, 'course_geo.json'))
    json.dump(c, open(out, 'w'), separators=(',', ':'))
    docs = os.path.join(os.path.dirname(out) or '.', 'docs.json')
    json.dump([dict(path_suffix='lists/courses/' + c['id'], data=c)], open(docs, 'w'), separators=(',', ':'))
    print(f'wrote {docs} (write it at data/users/<id>/lists/courses/{c["id"]}, {len(json.dumps(c)) // 1024} KB)', file=sys.stderr)
    print('\n'.join(report), file=sys.stderr)
    print(f'origin {origin}; wrote {out}', file=sys.stderr)


def ellipse(prev, g, along_yd, across_yd):
    ang = math.atan2(g[1] - prev[1], g[0] - prev[0])
    pts = []
    for i in range(16):
        t = i / 16 * 2 * math.pi
        u, v = along_yd / 2 * math.cos(t), across_yd / 2 * math.sin(t)
        pts.append([r1(g[0] + u * math.cos(ang) - v * math.sin(ang)), r1(g[1] + u * math.sin(ang) + v * math.cos(ang))])
    return pts


def cmd_check(a):
    from PIL import Image, ImageDraw
    c = load_course(a[0], a); d = need_dir(a); meta = load_meta(d)
    im = Image.open(os.path.join(d, 'mosaic.jpg')).convert('RGB')
    g = ImageDraw.Draw(im, 'RGBA')
    X = lambda p: ll2px(meta, *xy2ll(c['origin'], *p))
    only = opt(a, '--hole', None)
    col = dict(green=(60, 255, 90, 255), bunker=(255, 240, 160, 255), water=(60, 160, 255, 255),
               fairway=(180, 255, 120, 160), trees=(30, 120, 30, 200), tee=(255, 255, 255, 220))
    feats = c.get('features') if isinstance(c.get('features'), dict) else {}
    box = []
    for k, L in feats.items():
        for ft in L:
            if only and str(ft.get('h')) != only:
                continue
            pts = [X(p) for p in ft['p']]; box += pts
            g.line(pts + pts[:1], fill=col.get(k, (255, 0, 255, 255)), width=2)
    for h in c['holes']:
        if only and str(h['n']) != only:
            continue
        pts = [X(p) for p in h['line']]; box += pts
        g.line(pts, fill=(255, 40, 40, 255), width=2)
        for t, p in (h.get('tees') or {}).items():
            q = X(p); g.ellipse([q[0] - 3, q[1] - 3, q[0] + 3, q[1] + 3], fill=(255, 255, 255, 255))
        q = X(h['pin']); g.ellipse([q[0] - 4, q[1] - 4, q[0] + 4, q[1] + 4], outline=(255, 0, 0, 255), width=2)
        q0 = pts[0]; g.text((q0[0] + 5, q0[1] - 12), str(h['n']), fill=(255, 255, 0, 255))
    if only and box:
        x0 = max(0, min(p[0] for p in box) - 60); x1 = min(im.width, max(p[0] for p in box) + 60)
        y0 = max(0, min(p[1] for p in box) - 60); y1 = min(im.height, max(p[1] for p in box) + 60)
        im = im.crop((int(x0), int(y0), int(x1), int(y1)))
        im = im.resize((im.width * 2, im.height * 2))
    out = opt(a, '--out', os.path.join(d, 'check.png' if not only else f'check-{only}.png'))
    im.save(out)
    print(f'Wrote {out}. Red = hole lines, white dots = tees, red ring = pin, green = greens.', file=sys.stderr)


def cmd_where(a):
    c = load_course(a[0], a); lat, lon = float(a[1]), float(a[2])
    p = ll2xy(c['origin'], lat, lon)
    best = min(c['holes'], key=lambda h: min(seg_d(p, h['line'][i], h['line'][i + 1]) for i in range(len(h['line']) - 1)))
    e = min(seg_d(p, best['line'][i], best['line'][i + 1]) for i in range(len(best['line']) - 1))
    print(json.dumps(dict(xy=[r1(p[0]), r1(p[1])], hole=best['n'], off_line_yds=r1(e),
                          to_pin_yds=r1(dist(p, best['pin'])))))


def seg_d(p, a, b):
    L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 or 1e-9
    t = max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2))
    return dist(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])


# ---------- args ----------
def opt(a, k, dflt):
    return a[a.index(k) + 1] if k in a else dflt


def need_dir(a):
    d = opt(a, '--dir', None)
    if not d:
        sys.exit('Pass --dir WORK (the folder plan wrote).')
    return d


def load_meta(d):
    return json.load(open(os.path.join(d, 'meta.json')))


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in CMDS:
        sys.exit(__doc__)
    a = sys.argv[2:]
    flags_with_val = {'--radius', '--zoom', '--dir', '--crop', '--step', '--scale', '--out', '--id', '--hole'}
    pos, i = [], 0
    while i < len(a):
        if a[i] in flags_with_val:
            i += 2
        elif a[i].startswith('--'):
            i += 1
        else:
            pos.append(a[i]); i += 1
    CMDS[sys.argv[1]](pos + [x for x in a if x not in pos])


CMDS = dict(plan=cmd_plan, fetch=cmd_fetch, join=cmd_join, grid=cmd_grid, fit=cmd_fit, check=cmd_check, where=cmd_where)
if __name__ == '__main__':
    main()
