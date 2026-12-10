#!/usr/bin/env python3
"""Pull the key positions out of a golf swing clip as still frames.

Claude cannot watch video, but it can read still images. This script finds
address, takeaway, top, downswing, impact and finish in one swing and writes
each as a JPEG, plus one labelled contact sheet and an impact close-up strip.

How positions are found (no pose model, so it runs anywhere ffmpeg does):
  * motion energy: mean pixel change between frames, on a small grey copy
  * impact sound: the sharpest audio click, when the clip has sound
  impact = the click if it is clear and sits near a motion peak, else the peak
           of motion; top = the quietest moment in the second before impact,
           after the backswing; address = last still moment before the swing
           starts; finish = first still moment after impact.
The positions are a best guess. Always look at the overview sheet too and,
if a label is wrong, re-run with --at to set the times yourself.

Usage:
  python3 -I swing_frames.py CLIP.mp4 --out DIR [--swing 1] [--max-edge 900]
         [--at address=1.20,top=2.05,impact=2.31,finish=3.4]
         [--start 0 --end 12]   (only look at this part of the clip, seconds)

Writes to DIR: positions.jpg (labelled sheet), overview.jpg (16 evenly spaced
frames over the swing, for checking), impact_strip.jpg (8 frames around
impact), one JPEG per position, and positions.json (times, method, warnings).
Needs ffmpeg and ffprobe on PATH, numpy and Pillow.
"""
import argparse, json, os, shutil, subprocess, sys

try:
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
except ImportError as e:  # pragma: no cover
    sys.exit(f'needs numpy and Pillow: {e}')

POS = ['address', 'takeaway', 'top', 'downswing', 'impact', 'finish']
LABEL = {'address': 'Address', 'takeaway': 'Takeaway (club parallel, approx.)', 'top': 'Top',
         'downswing': 'Downswing (approx.)', 'impact': 'Impact', 'finish': 'Finish'}


def run(cmd, binary=False):
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if p.returncode:
        raise RuntimeError(p.stderr.decode('utf8', 'replace')[-600:])
    return p.stdout if binary else p.stdout.decode('utf8', 'replace')


def probe(path):
    j = json.loads(run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', path]))
    v = next((s for s in j['streams'] if s.get('codec_type') == 'video'), None)
    if not v:
        raise SystemExit('no video stream in that file')
    a = next((s for s in j['streams'] if s.get('codec_type') == 'audio'), None)
    num, den = (v.get('avg_frame_rate') or v.get('r_frame_rate') or '30/1').split('/')
    fps = float(num) / float(den or 1) if float(den or 1) else 30.0
    dur = float(v.get('duration') or j['format'].get('duration') or 0)
    # capture rate of slow-motion phone clips, when the file records it
    tags = {**j['format'].get('tags', {}), **v.get('tags', {})}
    cap = None
    for k, val in tags.items():
        if 'capture' in k.lower() and 'fps' in k.lower():
            try:
                cap = float(val)
            except ValueError:
                pass
    return dict(fps=fps, dur=dur, w=int(v['width']), h=int(v['height']), audio=bool(a), capture_fps=cap)


def motion(path, start, end, width=160):
    """Grey frames at `width` px; returns (times, energy, frames)."""
    vf = f'scale={width}:-2,format=gray'
    cmd = ['ffmpeg', '-v', 'error']
    if start:
        cmd += ['-ss', str(start)]
    cmd += ['-i', path]
    if end:
        cmd += ['-t', str(end - (start or 0))]
    cmd += ['-vf', vf, '-vsync', '0', '-f', 'rawvideo', '-']
    raw = run(cmd, binary=True)
    # height comes from the scale; ask ffprobe-free: decode one frame size
    one = run(['ffmpeg', '-v', 'error', '-ss', str(start or 0), '-i', path, '-frames:v', '1', '-vf', vf,
               '-f', 'image2pipe', '-vcodec', 'pgm', '-'], binary=True)
    hdr = one.split(b'\n', 3)
    w, h = map(int, hdr[1].split())
    n = len(raw) // (w * h)
    if n < 8:
        raise SystemExit('clip too short to find a swing')
    fr = np.frombuffer(raw[:n * w * h], dtype=np.uint8).reshape(n, h, w).astype(np.int16)
    d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))
    e = np.concatenate([[d[0]], d])
    return fr, e


def audio_click(path, start, end, rate=8000):
    cmd = ['ffmpeg', '-v', 'error']
    if start:
        cmd += ['-ss', str(start)]
    cmd += ['-i', path]
    if end:
        cmd += ['-t', str(end - (start or 0))]
    cmd += ['-vn', '-ac', '1', '-ar', str(rate), '-f', 's16le', '-']
    try:
        raw = run(cmd, binary=True)
    except RuntimeError:
        return None
    a = np.frombuffer(raw, dtype=np.int16).astype(np.float32)
    if len(a) < rate // 4:
        return None
    # high-pass by differencing, then 5 ms energy windows
    hp = np.abs(np.diff(a))
    win = max(1, rate // 200)
    m = len(hp) // win
    en = hp[:m * win].reshape(m, win).mean(axis=1)
    i = int(en.argmax())
    base = float(np.median(en)) + 1e-6
    return dict(t=(i + .5) * win / rate, strength=float(en[i] / base))


def smooth(x, k):
    if k <= 1:
        return x
    k = int(k) | 1
    pad = np.pad(x, (k // 2, k // 2), mode='edge')
    return np.convolve(pad, np.ones(k) / k, mode='valid')


def find_positions(e, fps, click, warn):
    n = len(e)
    s = smooth(e, max(3, round(fps / 30) * 3))
    quiet = np.percentile(s, 20)
    peak = s.max()
    thr = quiet + .12 * (peak - quiet)
    # impact: motion peak, or the click when it is clear and near a peak
    imp = int(s.argmax())
    method = 'motion peak'
    if click and click['strength'] > 8:
        ci = int(round(click['t'] * fps))
        lo, hi = max(0, ci - int(.25 * fps)), min(n, ci + int(.25 * fps) + 1)
        if 0 <= ci < n and s[lo:hi].max() > quiet + .45 * (peak - quiet):
            imp, method = ci, 'impact sound'
    # top: quietest point 0.12-1.2 s before impact, after the backswing has moved
    a, b = max(0, imp - int(1.2 * fps)), max(1, imp - int(.12 * fps))
    if b - a < 3:
        warn.append('swing starts too close to the beginning of the clip; top is a guess')
        top = max(0, imp - int(.3 * fps))
    else:
        seg = s[a:b]
        # the backswing must show motion before the pause: search after the first busy frame
        busy = np.where(seg > thr)[0]
        a2 = a + (int(busy[0]) if len(busy) else 0)
        seg2 = s[a2:b] if b - a2 >= 3 else seg
        top = (a2 if b - a2 >= 3 else a) + int(seg2.argmin())
    # address: walk back from top to the last frame that stayed quiet for 0.2 s
    run_need = max(2, int(.2 * fps))
    adr, cnt = None, 0
    for i in range(top - 1, -1, -1):
        cnt = cnt + 1 if s[i] < thr else 0
        if cnt >= run_need:
            adr = i + cnt - 1
            break
    if adr is None:
        adr = max(0, top - int(1.0 * fps))
        warn.append('no still address found before the swing; address is a guess (start the clip a second earlier)')
    # finish: first frame after impact that stays quiet for 0.25 s
    fin, cnt = None, 0
    need = max(2, int(.25 * fps))
    for i in range(imp + 1, n):
        cnt = cnt + 1 if s[i] < thr else 0
        if cnt >= need:
            fin = i - cnt + 1
            break
    if fin is None:
        fin = min(n - 1, imp + int(1.0 * fps))
        warn.append('the clip ends before the golfer holds the finish; finish is a guess')
    if not adr < top < imp < fin:
        warn.append('positions came out of order; check the overview sheet and use --at')
    tk = adr + int((top - adr) * .4)
    dn = top + int((imp - top) * .6)
    return dict(address=adr, takeaway=tk, top=top, downswing=dn, impact=imp, finish=fin), method


def grab(path, t, out, edge):
    vf = f"scale='if(gt(iw,ih),min({edge},iw),-2)':'if(gt(iw,ih),-2,min({edge},ih))'"
    run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{max(0, t):.4f}', '-i', path, '-frames:v', '1', '-vf', vf, '-q:v', '3', out])
    return out


def font(sz):
    for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/System/Library/Fonts/Helvetica.ttc',
              'C:/Windows/Fonts/arialbd.ttf']:
        if os.path.exists(f):
            try:
                return ImageFont.truetype(f, sz)
            except OSError:
                pass
    return ImageFont.load_default()


def sheet(items, out, cols, cell=420):
    ims = [(Image.open(p).convert('RGB'), lab) for p, lab in items]
    w0, h0 = ims[0][0].size
    cw = cell
    ch = int(cell * h0 / w0)
    rows = (len(ims) + cols - 1) // cols
    bar = 30
    S = Image.new('RGB', (cols * cw, rows * (ch + bar)), 'white')
    d = ImageDraw.Draw(S)
    f = font(17)
    for k, (im, lab) in enumerate(ims):
        r, c = divmod(k, cols)
        x, y = c * cw, r * (ch + bar)
        S.paste(im.resize((cw, ch)), (x, y + bar))
        d.text((x + 8, y + 6), lab, fill='black', font=f)
    S.save(out, quality=85)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('clip')
    ap.add_argument('--out', default='swing_frames')
    ap.add_argument('--start', type=float, default=0)
    ap.add_argument('--end', type=float, default=0)
    ap.add_argument('--max-edge', type=int, default=900)
    ap.add_argument('--at', default='', help='set times yourself: address=1.2,top=2.0,impact=2.3,finish=3.3 (seconds in the clip)')
    o = ap.parse_args()
    for exe in ('ffmpeg', 'ffprobe'):
        if not shutil.which(exe):
            sys.exit(f'{exe} not found. Install ffmpeg, or send still screenshots of address, top, impact and finish instead.')
    os.makedirs(o.out, exist_ok=True)
    info = probe(o.clip)
    warn = []
    if info['dur'] and info['dur'] > 30 and not o.end:
        warn.append('clip is over 30 s; only the first 30 s were searched (use --start/--end to pick the swing)')
        o.end = (o.start or 0) + 30
    fr, e = motion(o.clip, o.start, o.end)
    fps = info['fps']
    click = audio_click(o.clip, o.start, o.end) if info['audio'] else None
    if o.at:
        given = {k.strip(): float(v) for k, v in (p.split('=') for p in o.at.split(',') if '=' in p)}
        auto, method = find_positions(e, fps, click, [])
        idx = {k: int(round((given[k] - o.start) * fps)) if k in given else v for k, v in auto.items()}
        if 'takeaway' not in given:
            idx['takeaway'] = idx['address'] + int((idx['top'] - idx['address']) * .4)
        if 'downswing' not in given:
            idx['downswing'] = idx['top'] + int((idx['impact'] - idx['top']) * .6)
        method = 'set by hand (--at)'
    else:
        idx, method = find_positions(e, fps, click, warn)
    t = {k: o.start + v / fps for k, v in idx.items()}
    slow = info['capture_fps'] and info['capture_fps'] > fps * 1.5
    if fps < 59 and not slow:
        warn.append(f'{fps:.0f} fps: the club moves about 8-15 inches per frame near impact, so the impact frame can be a frame early or late and the shaft blurred. Slow-motion (120/240 fps) helps.')
    files = {}
    for k in POS:
        files[k] = grab(o.clip, t[k], os.path.join(o.out, f'{POS.index(k) + 1}_{k}.jpg'), o.max_edge)
    sheet([(files[k], f'{LABEL[k]}  {t[k]:.2f}s') for k in POS], os.path.join(o.out, 'positions.jpg'), 3)
    # overview: 16 evenly spaced frames from just before address to just after finish
    a0 = max(o.start, t['address'] - .3)
    a1 = t['finish'] + .3
    if info['dur']:
        a1 = min(a1, info['dur'] - .02)
    ov = []
    for i in range(16):
        tt = a0 + (a1 - a0) * i / 15
        ov.append((grab(o.clip, tt, os.path.join(o.out, f'ov_{i:02d}.jpg'), 480), f'{tt:.2f}s'))
    sheet(ov, os.path.join(o.out, 'overview.jpg'), 4, 300)
    st = []
    for j in range(-4, 4):
        tt = t['impact'] + j / fps
        st.append((grab(o.clip, tt, os.path.join(o.out, f'imp_{j + 4}.jpg'), 600), f'{"+" if j >= 0 else ""}{j} fr  {tt:.3f}s'))
    sheet(st, os.path.join(o.out, 'impact_strip.jpg'), 4, 360)
    for p, _ in ov + st:
        os.remove(p)
    res = dict(clip=os.path.basename(o.clip), fps=round(fps, 2), capture_fps=info['capture_fps'],
               size=[info['w'], info['h']], duration=round(info['dur'], 2), method=method,
               impact_sound=round(click['t'] + o.start, 3) if click else None,
               impact_sound_strength=round(click['strength'], 1) if click else None,
               times={k: round(v, 3) for k, v in t.items()}, files={k: os.path.basename(v) for k, v in files.items()},
               sheets=['positions.jpg', 'overview.jpg', 'impact_strip.jpg'], warnings=warn)
    json.dump(res, open(os.path.join(o.out, 'positions.json'), 'w'), indent=1)
    print(json.dumps(res, indent=1))


if __name__ == '__main__':
    main()
