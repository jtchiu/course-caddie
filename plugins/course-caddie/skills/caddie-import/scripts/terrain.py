#!/usr/bin/env python3
"""Real ground and tree heights for the 3D hole view (js/hole-3d.js) from public USGS lidar.

  python3 -I terrain.py <courses.json> <course id> <out.json> --dem URL [URL...] --ept NAME [--pad 90] [--also id id]

--dem  1 m bare-earth GeoTIFFs under https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/ (every tile the course touches)
--ept  a point cloud under https://s3-us-west-2.amazonaws.com/usgs-lidar-public/ (only the top of the trees is read from it)
--also other courses on the same origin that share the file (the Bethpage courses)

The course needs an origin (GPS) in courses.json. Needs: numpy rasterio pyproj laspy[lazrs].
Output: {x0,y0,step,w,h,g0,ground,trees,src,flown}. x east / y north in yards, rows south to north. ground = centimetres above g0 (metres),
uint16; trees = height above the ground in half yards, uint8, 0 = open. Both are differenced along each row, deflated (raw) and base64ed.
Then add the course id to TERRAIN in js/hole-3d.js.
"""
import argparse, base64, concurrent.futures as cf, io, json, math, os, urllib.request, zlib
import numpy as np

YD, R, EPT = 1.09361, 6378137.0, 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/'


def to_ll(o, x, y):  # same small-area conversion as toLocal() in js/gps-check.js, the other way round
    return o[1] + x / YD / (111320 * math.cos(math.radians(o[0]))), o[0] + y / YD / 110574


def fetch(u, tries=4):
    for i in range(tries):
        try:
            return urllib.request.urlopen(u, timeout=90).read()
        except Exception:
            if i == tries - 1:
                raise


def merc(lon, lat):
    return R * math.radians(lon), R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def cloud(name, o, bb, maxd=10):
    """Points of an EPT set inside bb: x, y (yards), z (m), class, returns in the pulse."""
    import laspy
    base = EPT + name
    b = json.loads(fetch(base + '/ept.json'))['bounds']
    span = b[3] - b[0]
    x0, y0 = merc(*to_ll(o, bb[0], bb[1]))
    x1, y1 = merc(*to_ll(o, bb[2], bb[3]))

    def hit(k):
        d, x, y, _ = map(int, k.split('-'))
        c = span / 2 ** d
        return b[0] + x * c <= x1 and b[0] + (x + 1) * c >= x0 and b[1] + y * c <= y1 and b[1] + (y + 1) * c >= y0
    todo, seen, nodes = ['0-0-0-0'], set(), []
    while todo:
        k = todo.pop()
        seen.add(k)
        for a, c in json.loads(fetch(f'{base}/ept-hierarchy/{k}.json')).items():
            if not hit(a) or int(a.split('-')[0]) > maxd:
                continue
            if c == -1:
                if a not in seen:
                    todo.append(a)
            elif c > 0:
                nodes.append(a)

    def one(k):
        q = laspy.read(io.BytesIO(fetch(f'{base}/ept-data/{k}.laz')))
        x, y = np.asarray(q.x), np.asarray(q.y)
        m = (x >= x0) & (x <= x1) & (y >= y0) & (y <= y1)
        return np.stack([x[m], y[m], np.asarray(q.z)[m], np.asarray(q.classification)[m], np.asarray(q.number_of_returns)[m]], 1)
    with cf.ThreadPoolExecutor(8) as ex:
        P = np.concatenate(list(ex.map(one, sorted(set(nodes)))))
    lon = np.degrees(P[:, 0] / R)
    lat = np.degrees(2 * np.arctan(np.exp(P[:, 1] / R)) - math.pi / 2)
    return (lon - o[1]) * 111320 * math.cos(math.radians(o[0])) * YD, (lat - o[0]) * 110574 * YD, P[:, 2], P[:, 3], P[:, 4]


def dem(o, X, Y, urls):
    import rasterio
    from pyproj import Transformer
    from rasterio.windows import from_bounds
    os.environ['GDAL_DISABLE_READDIR_ON_OPEN'] = 'EMPTY_DIR'
    lon, lat = to_ll(o, X, Y)
    G = np.full(X.shape, np.nan)
    for u in urls:
        with rasterio.open('/vsicurl/' + u) as d:
            E, N = Transformer.from_crs(4326, d.crs, always_xy=True).transform(lon, lat)
            w = from_bounds(E.min() - 3, N.min() - 3, E.max() + 3, N.max() + 3, d.transform).round_offsets().round_lengths()
            A = d.read(1, window=w, boundless=True, fill_value=d.nodata).astype('f8')
            A[A == d.nodata] = np.nan
            t = d.window_transform(w)
            c, r = (E - t.c) / t.a - .5, (N - t.f) / t.e - .5
            i, j = np.floor(r).astype(int), np.floor(c).astype(int)
            fr, fc = r - i, c - j
            V = A[i, j] * (1 - fr) * (1 - fc) + A[i + 1, j] * fr * (1 - fc) + A[i, j + 1] * (1 - fr) * fc + A[i + 1, j + 1] * fr * fc
            G = np.where(np.isnan(G), V, G)
    return G


def canopy(G, bb, S, pts):
    """Tallest thing over each square in metres. Roofs go: a lidar pulse goes partly through a tree (several returns), never through a roof."""
    x, y, z, c, n = pts
    ix = np.round((x - bb[0]) / S).astype(int)
    iy = np.round((y - bb[1]) / S).astype(int)
    m = (ix >= 0) & (iy >= 0) & (ix < G.shape[1]) & (iy < G.shape[0]) & (c != 7)
    ix, iy, z, n = ix[m], iy[m], z[m], n[m]
    h = z - G[iy, ix]
    k = (h > 2.5) & (h < 45)
    C, a, b = np.zeros(G.shape), np.zeros(G.shape), np.zeros(G.shape)
    np.maximum.at(C, (iy[k], ix[k]), h[k])
    np.add.at(a, (iy[k], ix[k]), 1)
    np.add.at(b, (iy[k], ix[k]), n[k] > 1)
    box = lambda A: sum(np.roll(np.roll(A, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1))
    C[(box(b) < .3 * box(a)) | (a < 2)] = 0
    return C


def pack(A, dt):
    A = A.astype(dt)
    D = A.copy()
    D[:, 1:] = A[:, 1:] - A[:, :-1]  # wraps, and the reader adds it back the same way
    z = zlib.compressobj(9, zlib.DEFLATED, -15)
    return base64.b64encode(z.compress(D.tobytes()) + z.flush()).decode()


def main():
    p = argparse.ArgumentParser()
    p.add_argument('courses')
    p.add_argument('id')
    p.add_argument('out')
    p.add_argument('--dem', nargs='+', required=True)
    p.add_argument('--ept', required=True)
    p.add_argument('--also', nargs='*', default=[])
    p.add_argument('--pad', type=float, default=90)
    p.add_argument('--step', type=float, default=4)
    p.add_argument('--src', default='USGS 3DEP lidar')
    p.add_argument('--flown', default='')
    a = p.parse_args()
    cs = [c for c in json.load(open(a.courses))['courses'] if c['id'] in [a.id] + a.also]
    o = cs[0]['origin']
    assert all(c['origin'] == o for c in cs), 'courses sharing a file need the same origin'
    P = np.array([q for c in cs for h in c['holes'] for q in h['line'] + list(h['tees'].values()) + [h['pin']]])
    x0, y0 = np.floor(P.min(0) - a.pad)
    x1, y1 = np.ceil(P.max(0) + a.pad)
    gx, gy = np.arange(x0, x1 + a.step, a.step), np.arange(y0, y1 + a.step, a.step)
    X, Y = np.meshgrid(gx, gy)
    G = dem(o, X, Y, a.dem)
    miss = np.isnan(G).mean()
    assert miss < .02, f'{miss:.0%} of the course is outside these DEM tiles'
    G = np.where(np.isnan(G), np.nanmin(G), G)
    pts = cloud(a.ept, o, [x0 - 4, y0 - 4, x1 + 4, y1 + 4])
    C = canopy(G, [x0, y0], a.step, pts)
    g0 = float(np.floor(G.min()))
    json.dump({'x0': float(x0), 'y0': float(y0), 'step': a.step, 'w': len(gx), 'h': len(gy), 'g0': g0,
               'ground': pack(np.round((G - g0) * 100), '<u2'), 'trees': pack(np.round(C * YD * 2).clip(0, 255), 'u1'),
               'src': a.src, 'flown': a.flown}, open(a.out, 'w'), separators=(',', ':'))
    t = C[C > 0] * 3.281
    print(a.id, G.shape, f'ground {G.min():.1f} to {G.max():.1f} m, trees on {len(t) / C.size:.0%}, median {np.median(t):.0f} ft, tallest 5% over {np.percentile(t, 95):.0f} ft, {os.path.getsize(a.out) // 1024} KB')


if __name__ == '__main__':
    main()
