#!/usr/bin/env python3
"""Map a US golf course nobody has drawn, from a public USGS point cloud. The laser's brightness shows mown grass, greens, sand, paths and
water almost like a photo, so holes can be read off it and matched to the scorecard.

  python3 lidar_map.py points  EPT LAT LON X0 Y0 X1 Y1 pts.npy [--depth 11]    get the points (yards east and north of LAT LON, which becomes the origin)
  python3 lidar_map.py picture pts.npy X0 Y0 X1 Y1 out.png [--step .75] [--routes R.json]    look, with a 100-yd grid and the routes drawn on it
  python3 lidar_map.py build   courses.json ID pts.npy R.json LAT LON out.json    the course again with its real holes and outlines
                                                                                 (--keep green bunker ... leaves those as they were drawn)

R.json: {"1": [[x, y] back tee, bends..., [x, y] green], ...}. Work out which hole is which from the card: every line's length must fit its hole's
yardage, and each green must sit by the next tee. build prints both checks. Other tees go forward from the back tee by their card difference.
Outlines (greens are ovals; sand, water, trees and fairways come from the points) are good to about 5 yds; ponds are where no light came back.
Then run terrain.py for the heights. Needs: numpy scipy scikit-image pillow laspy[lazrs].
"""
import argparse, concurrent.futures as cf, io, json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import terrain as T


def points(a):
    import laspy
    base, o, bb = T.EPT + a.ept, [a.lat, a.lon], a.box
    b = json.loads(T.fetch(base + '/ept.json'))['bounds']
    span = b[3] - b[0]
    x0, y0 = T.merc(*T.to_ll(o, bb[0], bb[1]))
    x1, y1 = T.merc(*T.to_ll(o, bb[2], bb[3]))

    def hit(k):
        d, x, y, _ = map(int, k.split('-'))
        c = span / 2 ** d
        return d <= a.depth and b[0] + x * c <= x1 and b[0] + (x + 1) * c >= x0 and b[1] + y * c <= y1 and b[1] + (y + 1) * c >= y0
    todo, seen, nodes = ['0-0-0-0'], set(), set()
    while todo:
        k = todo.pop()
        seen.add(k)
        for q, n in json.loads(T.fetch(f'{base}/ept-hierarchy/{k}.json')).items():
            if hit(q):
                if n > 0:
                    nodes.add(q)
                elif n == -1 and q not in seen:
                    todo.append(q)

    def one(k):
        q = laspy.read(io.BytesIO(T.fetch(f'{base}/ept-data/{k}.laz')))
        x, y = np.asarray(q.x), np.asarray(q.y)
        m = (x >= x0) & (x <= x1) & (y >= y0) & (y <= y1)
        lon, lat = np.degrees(x[m] / T.R), np.degrees(2 * np.arctan(np.exp(y[m] / T.R)) - math.pi / 2)
        return np.stack([(lon - o[1]) * 111320 * math.cos(math.radians(o[0])) * T.YD, (lat - o[0]) * 110574 * T.YD, np.asarray(q.z)[m],
                         np.asarray(q.classification)[m], np.asarray(q.number_of_returns)[m], np.asarray(q.intensity)[m]], 1).astype('f4')
    with cf.ThreadPoolExecutor(12) as ex:
        P = np.concatenate(list(ex.map(one, sorted(nodes))))
    np.save(a.out, P)
    print(len(P), 'points')


def grids(f, bb, s):
    """Rows north to south: brightness of the ground, its height (m), height of what stands on it (m), and where any ground was hit."""
    from scipy import ndimage as nd
    P = np.load(f, mmap_mode='r')
    P = np.array(P[(P[:, 0] > bb[0]) & (P[:, 0] < bb[2]) & (P[:, 1] > bb[1]) & (P[:, 1] < bb[3])])
    W, H = int((bb[2] - bb[0]) / s), int((bb[3] - bb[1]) / s)
    ix, iy = ((P[:, 0] - bb[0]) / s).astype(int).clip(0, W - 1), ((bb[3] - P[:, 1]) / s).astype(int).clip(0, H - 1)
    g = P[:, 3] == 2
    n, b, z = np.zeros((3, H, W))
    np.add.at(n, (iy[g], ix[g]), 1)
    np.add.at(b, (iy[g], ix[g]), P[g, 5])
    np.add.at(z, (iy[g], ix[g]), P[g, 2])
    q = .7 / s
    m = nd.gaussian_filter(n, q)
    i = tuple(nd.distance_transform_edt(m < .02, return_distances=False, return_indices=True))
    b, z = (nd.gaussian_filter(b, q) / np.maximum(m, 1e-3))[i], (nd.gaussian_filter(z, q) / np.maximum(m, 1e-3))[i]
    top, k = np.full((H, W), -1e9), (P[:, 3] != 7) & (P[:, 3] != 6)
    np.maximum.at(top, (iy[k], ix[k]), P[k, 2])
    h = np.where(top < -1e8, 0, top - z)
    return b, z, np.where((h > 2.5) & (h < 45), h, 0), m


def picture(a):
    from PIL import Image, ImageDraw
    from scipy import ndimage as nd
    bb, s = a.box, a.step
    b, z, h, _ = grids(a.pts, bb, s)
    lo, hi = np.percentile(b[h == 0], (35, 99.7))
    J = np.clip((b - lo) / (hi - lo), 0, 1) ** 1.3 * 255
    gy, gx = np.gradient(nd.gaussian_filter(z, 1.2 / s), s)
    J = J + np.clip(260 * (gx + gy), -60, 60)
    im = np.stack([J, J, J * .85], 2)
    im[h > 0] = im[h > 0] * .25 + np.array([10, 90, 20])
    I = Image.fromarray(im.clip(0, 255).astype('u1'))
    D = ImageDraw.Draw(I)
    P = lambda p: ((p[0] - bb[0]) / s, (bb[3] - p[1]) / s)
    for x in range(math.ceil(bb[0] / 100) * 100, int(bb[2]), 100):
        D.line([P((x, bb[1])), P((x, bb[3]))], fill=(170, 60, 60))
        D.text((P((x, 0))[0] + 2, 1), str(x), fill='yellow', font_size=16)
    for y in range(math.ceil(bb[1] / 100) * 100, int(bb[3]), 100):
        D.line([P((bb[0], y)), P((bb[2], y))], fill=(170, 60, 60))
        D.text((1, P((0, y))[1] + 1), str(y), fill='yellow', font_size=16)
    if a.features:
        c = json.load(open(a.features))
        for k, col in dict(trees='#c060ff', fairway='#b0ff80', water='#44aaff', bunker='#ff9a20', green='#ffffff').items():
            for f in c['features'][k]:
                D.line([P(q) for q in f['p'] + f['p'][:1]], fill=col, width=2)
    for n, L in (json.load(open(a.routes)) if a.routes else {}).items():
        q = [P(p) for p in L]
        D.line(q, fill='#ff3030', width=2)
        D.ellipse([q[-1][0] - 5, q[-1][1] - 5, q[-1][0] + 5, q[-1][1] + 5], outline='#ff3030', width=2)
        D.text((q[0][0] + 6, q[0][1] - 8), n, fill='#ff40ff', font_size=20)
    I.save(a.out)


def seg(X, Y, L):
    """Distance of every square to a line, and how far along the line that is."""
    D, A, s = np.full(X.shape, 1e9), np.zeros(X.shape), 0
    for p, q in zip(L, L[1:]):
        dx, dy = q[0] - p[0], q[1] - p[1]
        n = math.hypot(dx, dy)
        t = (((X - p[0]) * dx + (Y - p[1]) * dy) / n ** 2).clip(0, 1)
        d = np.hypot(X - p[0] - t * dx, Y - p[1] - t * dy)
        A, D, s = np.where(d < D, s + t * n, A), np.minimum(D, d), s + n
    return D, A


def shapes(M, bb, s, least, tol, most=1e9):
    from skimage import measure
    out = []
    for r in measure.regionprops(measure.label(M, connectivity=1)):
        if least <= r.area * s * s <= most:
            m = np.pad(r.image_filled, 1).astype(float)
            c = max(measure.find_contours(m, .5), key=len)
            c = measure.approximate_polygon(c, tol / s)
            if len(c) > 3:
                out.append((r, [[round(bb[0] + (r.bbox[1] + x - .5) * s), round(bb[3] - (r.bbox[0] + y - .5) * s)] for y, x in c[:-1]]))
    return out


def woods(M, bb, s, x, y, n):
    """Trees as plain outlines. An outline can't have a hole in it, so a square with a clearing inside is cut in four."""
    from skimage import measure
    m = M[y:y + n, x:x + n]
    if m.sum() < 40:
        return []
    if n > 16 and any(r.area_filled - r.area > 120 for r in measure.regionprops(measure.label(m, connectivity=1))):
        h = n // 2
        return [p for i in (0, h) for j in (0, h) for p in woods(M, bb, s, x + j, y + i, h)]
    b = [bb[0] + x * s, 0, 0, bb[3] - y * s]
    return [p for _, p in shapes(m, b, s, 50, 2)]


def build(a):
    from scipy import ndimage as nd
    c = next(c for c in json.load(open(a.courses))['courses'] if c['id'] == a.id)
    R, s = {int(k): v for k, v in json.load(open(a.routes)).items()}, 1.
    A = np.array([p for L in R.values() for p in L])
    bb = [*np.floor(A.min(0) - 90), *np.ceil(A.max(0) + 90)]
    b, z, h, hits = grids(a.pts, bb, s)
    Y, X = np.mgrid[:b.shape[0], :b.shape[1]]
    X, Y = bb[0] + (X + .5) * s, bb[3] - (Y + .5) * s
    lines = {n: seg(X, Y, L) for n, L in R.items()}
    near = np.min([d for d, _ in lines.values()], 0)
    owner = np.array(list(lines))[np.argmin([d for d, _ in lines.values()], 0)]
    open_ = h == 0
    trees = nd.binary_opening(nd.binary_closing(~open_, iterations=3), iterations=2)
    mown = np.median(b[open_ & (near < 12)])
    # nothing or next to nothing came back over water
    wet = nd.uniform_filter(hits, 7)
    water = nd.binary_opening((wet < .25 * np.median(hits[open_ & (near < 12)])) & ~trees, iterations=3) | nd.binary_opening((b < .22 * mown) & (nd.generic_gradient_magnitude(z, nd.sobel) < .15) & ~trees, iterations=6)
    F = {k: [] for k in ('water', 'bunker', 'green', 'tee', 'fairway', 'trees')}
    F['water'] = [{'p': p} for r, p in shapes(nd.binary_dilation(water, iterations=1) & (near < 85), bb, s, 250, 1.5)
                  if r.area > 900 or near[tuple(map(int, r.centroid))] < 45]  # small ones farther out are pools and roofs
    F['trees'] = [{'p': p} for y in range(0, trees.shape[0], 256) for x in range(0, trees.shape[1], 256) for p in woods(trees & (near < 85) & (near > 4), bb, s, x, y, 256)]
    # sand: duller than the grass around it and sunk in it; cart paths are far darker and long
    local = nd.median_filter(b, 31)
    path = nd.binary_dilation(nd.binary_opening(b < .45 * local, np.ones((2, 2))), iterations=2)
    sand = (b < .89 * local) & (nd.grey_closing(z, 23) - z > .3) & open_ & ~water & ~path & (near < 48)
    for r, p in shapes(nd.binary_opening(sand), bb, s, 25, .8, 700):
        y, x = map(int, r.centroid)
        ring = nd.binary_dilation(np.pad(r.image, 6), iterations=5) & ~np.pad(r.image, 6)
        w = (slice(max(0, r.bbox[0] - 6), r.bbox[2] + 6), slice(max(0, r.bbox[1] - 6), r.bbox[3] + 6))
        if b[w].shape != ring.shape or r.solidity < .72 or r.eccentricity > .97 or (b[w][ring] > .8 * mown).mean() < .7 or (~open_[w][ring]).mean() > .3:
            continue
        F['bunker'].append({'p': p, 'h': int(owner[y, x])})
    holes, card = [], {h_['n']: h_ for h_ in c['holes']}
    for n in sorted(R):
        L, o = [list(map(float, p)) for p in R[n]], card[n]
        back = max(o['yds'].values())
        run = sum(math.dist(p, q) for p, q in zip(L, L[1:]))
        gap = back - run
        if -25 <= gap <= a.reach:  # the tee is a long pad: put the marker where the card says
            k = math.dist(L[0], L[1])
            L[0] = [L[0][i] + (L[0][i] - L[1][i]) / k * gap for i in (0, 1)]
        tees = {}
        for t, yd in o['yds'].items():
            d, i, p = back - yd, 0, L
            while d > math.dist(p[i], p[i + 1]) and i < len(p) - 2:
                d, i = d - math.dist(p[i], p[i + 1]), i + 1
            k = d / math.dist(p[i], p[i + 1])
            tees[t] = [round(p[i][j] + (p[i + 1][j] - p[i][j]) * k, 1) for j in (0, 1)]
        L = [[round(v, 1) for v in p] for p in L]
        holes.append({**o, 'tees': tees, 'line': L, 'pin': L[-1]})
        g, u = L[-1], math.atan2(L[-1][1] - L[-2][1], L[-1][0] - L[-2][0])
        F['green'].append({'h': n, 'p': [[round(g[0] + 15 * math.cos(q) * math.cos(u) - 12 * math.sin(q) * math.sin(u), 1),
                                          round(g[1] + 15 * math.cos(q) * math.sin(u) + 12 * math.sin(q) * math.cos(u), 1)] for q in np.linspace(0, 2 * math.pi, 14)[:-1]]})
        for q in tees.values():
            F['tee'].append({'p': [[q[0] - 4, q[1] - 4], [q[0] + 4, q[1] - 4], [q[0] + 4, q[1] + 4], [q[0] - 4, q[1] + 4]]})
        if o['par'] > 3:
            D, along = lines[n]
            m = (D < 17) & (along > min(150, run * .4)) & (along < run - 18) & ~trees & ~water & (b > .8 * mown)
            m = nd.binary_opening(nd.binary_closing(m, iterations=3), iterations=4)
            F['fairway'] += [{'h': n, 'p': p} for _, p in shapes(m, bb, s, 700, 2)]
        nxt = R.get(n + 1)
        print(f'{n:2} par {o["par"]} card {back} map {run:.0f}' + (f', next tee {math.dist(R[n][-1], nxt[0]):.0f} yds off' if nxt else '') + ('  CHECK' if abs(gap) > max(25, .08 * back) else ''))
    for k in a.keep:
        F[k] = c['features'].get(k, [])
    lon, lat = T.to_ll([a.lat, a.lon], *(np.array([h_['pin'] for h_ in holes]).mean(0)))
    c.update(origin=[a.lat, a.lon], center=[round(lat, 5), round(lon, 5)], holes=holes, features=F, src=c.get('src') if a.keep else 'lidar')
    json.dump(c, open(a.out, 'w'), separators=(',', ':'))
    print({k: len(v) for k, v in F.items()}, os.path.getsize(a.out) // 1024, 'KB')


def main():
    p = argparse.ArgumentParser()
    q = p.add_subparsers(dest='cmd', required=True)
    e = q.add_parser('points')
    e.add_argument('ept'); e.add_argument('lat', type=float); e.add_argument('lon', type=float); e.add_argument('box', type=float, nargs=4); e.add_argument('out')
    e.add_argument('--depth', type=int, default=11)
    e = q.add_parser('picture')
    e.add_argument('pts'); e.add_argument('box', type=float, nargs=4); e.add_argument('out'); e.add_argument('--step', type=float, default=.75)
    e.add_argument('--routes'); e.add_argument('--features')
    e = q.add_parser('build')
    e.add_argument('courses'); e.add_argument('id'); e.add_argument('pts'); e.add_argument('routes'); e.add_argument('lat', type=float); e.add_argument('lon', type=float); e.add_argument('out')
    e.add_argument('--keep', nargs='*', default=[], help='outlines to leave as the course has them, e.g. water bunker green tee fairway')
    e.add_argument('--reach', type=float, default=25, help='how far behind the drawn tee the card may put the back marker, yds')
    a = p.parse_args()
    {'points': points, 'picture': picture, 'build': build}[a.cmd](a)


if __name__ == '__main__':
    main()
