"""Draw the loading journal's valley: the pencil's strokes and the brush's washes (art/loading/journal-valley-strokes-v1.bin).

Rock, shore and skyline follow the reference view's own lines (paint_loading_valley.py); the trees are drawn one by one where
the view has its darkest upright marks. Needs numpy and ffmpeg; run only when the view changes:
python3 client/web/tools/trace_loading_valley.py

File: 'TSK1', uint32 count of strokes, then for each: uint8 points, uint8 weight (0 faint .. 255 heavy), then points as uint16 x, y
in the picture's own pixels (1334 x 556). Then uint32 count of washes, each uint16 x0, y0, x1, y1, brush radius. All in drawing order.
"""
import struct
import subprocess
from pathlib import Path

import numpy as np

import paint_loading_valley as paint

ART = Path(__file__).resolve().parents[1] / 'art/loading'
W, H = 1334, 556


def blur(a, sigma):
    r = int(3 * sigma + 1)
    k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * sigma * sigma))
    k /= k.sum()
    for axis in (0, 1):
        pad = [(r, r) if i == axis else (0, 0) for i in (0, 1)]
        a = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), axis, np.pad(a, pad, 'edge'))
    return a


def strokes_of(ink, tone, seed_at, keep_at, longest, shortest, taken, clear):
    """Follow the ink's grain from its darkest points outward, both ways, never over ground another stroke has taken."""
    gy, gx = np.gradient(blur(tone, .8))
    xx, yy, xy = blur(gx * gx, 2.2), blur(gy * gy, 2.2), blur(gx * gy, 2.2)
    along = .5 * np.arctan2(2 * xy, xx - yy) + np.pi / 2
    out = []
    ys, xs = np.nonzero(ink > seed_at)
    for i in np.argsort(-ink[ys, xs], kind='stable'):
        x0, y0 = float(xs[i]), float(ys[i])
        if taken[ys[i], xs[i]]:
            continue
        halves = []
        for way in (1, -1):
            x, y, a, points = x0, y0, along[ys[i], xs[i]] + (0 if way > 0 else np.pi), []
            for _ in range(longest):
                x, y = x + np.cos(a), y + np.sin(a)
                c, r = int(x + .5), int(y + .5)
                if not (0 <= c < W and 0 <= r < H) or ink[r, c] < keep_at or taken[r, c]:
                    break
                b = along[r, c]
                if np.cos(b - a) < 0:
                    b += np.pi
                if np.cos(b - a) < .6:
                    break
                a = np.arctan2(np.sin(a) * .5 + np.sin(b) * .5, np.cos(a) * .5 + np.cos(b) * .5)
                points.append((x, y))
            halves.append(points)
        line = halves[1][::-1] + [(x0, y0)] + halves[0]
        if len(line) < shortest:
            continue
        p = np.array(line)
        c, r = (p + .5).astype(int).T
        for dy in range(-clear, clear + 1):
            for dx in range(-clear, clear + 1):
                taken[np.clip(r + dy, 0, H - 1), np.clip(c + dx, 0, W - 1)] = True
        out.append((p[np.unique(np.linspace(0, len(p) - 1, max(2, min(60, len(p) // 5 + 1))).astype(int))], float(ink[r, c].mean())))
    return out


def hatching(tone, dark, angle, gap, rng):
    """Shade as a pencil does: slanted strokes side by side wherever the painting is darker than `dark`, each a little off true."""
    out, dx, dy = [], np.cos(angle), np.sin(angle)
    for off in np.arange(-W - H, W + H, gap):
        # Along the slant from the top edge to the bottom, through (off, 0).
        t = np.arange(0, H / abs(dy))
        x, y = off + dx * t + rng.normal(0, .5), dy * t
        ok = (x >= 0) & (x < W - 1) & (y >= 0) & (y < H - 1)
        value = np.zeros(len(t))
        value[ok] = tone[y[ok].astype(int), x[ok].astype(int)]
        start, reach = None, 0
        for k in range(len(t)):
            if value[k] > dark and start is None:
                start, reach = k, rng.integers(14, 44)
            elif start is not None and (value[k] <= dark or k - start >= reach):
                if k - start >= 8:
                    a, b, m = start, k, (start + k) // 2
                    bow = rng.normal(0, .8)
                    p = np.array([(x[a], y[a]), (x[m] + bow * dy, y[m] - bow * dx), (x[b - 1], y[b - 1])])
                    out.append((np.clip(p, 0, (W - 1, H - 1)), float(value[a:b].mean())))
                start = None
    return out


def main():
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(paint.REFERENCE), '-vf', f'crop=1920:800:0:24,scale={W}:{H}:flags=area',
                          '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], check=True, capture_output=True).stdout
    light = np.frombuffer(raw, np.uint8).reshape(H, W).astype(float) / 255
    around = blur(light, 34)                       # the evening's dark corners drawn as lightly as its bright walls
    tone = np.clip(1 - .62 * light / np.clip(around, .06, 1), 0, 1) * .75 + np.clip(.5 - around, 0, 1) * .35
    y, x = np.mgrid[0:H, 0:W]
    fade = np.clip(np.minimum(np.minimum(x, W - x), np.minimum(y * 2 + 30, H - y)) / 46, 0, 1)
    tone *= fade
    line = np.clip((blur(tone, .9) - blur(tone, 3.2)) * 7, 0, 1)      # drawn lines: darker than what lies round them
    form = np.clip((blur(tone, 2.4) - blur(tone, 11)) * 5, 0, 1)      # the big shapes, for the first loose pass
    first = strokes_of(form, blur(tone, 2), .34, .12, 160, 34, np.zeros((H, W), bool), 5)
    lines = strokes_of(line, tone, .16, .035, 170, 8, np.zeros((H, W), bool), 1)
    rng, soft = np.random.default_rng(7), blur(tone, 3)
    # Slanted shade on the rock's dark sides only; the woods are drawn as trees, the lake with a few level lines.
    view = paint.load(str(paint.REFERENCE), 'crop=1920:800:0:24')
    whole = paint.regions(view)
    k = whole[(np.arange(H) * 800 // H)[:, None], (np.arange(W) * 1920 // W)[None]]
    cut = np.quantile(soft[(k == 1) & (fade > .9)], [.5, .8])
    rock = np.where(k == 1, soft, 0)
    shade = hatching(rock, cut[0], 2.05, 4.4, rng) + hatching(rock, cut[1], 1.62, 4.0, rng)
    lines = [s for s in lines if k[int(s[0][:, 1].mean()), int(s[0][:, 0].mean())] in (0, 1, 3) or np.ptp(s[0][:, 0]) > 24]
    lines = [(p, min(1, w * (1.9 if k[int(p[:, 1].mean()), int(p[:, 0].mean())] != 0 else .8))) for p, w in lines]
    water = k == 3
    for yy in range(300, H - 30, 7):
        xs = np.nonzero(water[yy])[0]
        for _ in range(2 if len(xs) > 60 else 0):
            x0, n = rng.choice(xs), rng.integers(16, 60)
            q = np.array([(x0 + d, yy + rng.normal(0, .5)) for d in np.linspace(0, n, 4)])
            if q[-1, 0] < W - 40 and water[yy, int(q[-1, 0])]:
                lines.append((q, .22))
    woods = []
    for x, f, h in paint.trees(view, whole, np.random.default_rng(4)) * (W / 1920):
        if fade[min(H - 1, int(f)), min(W - 1, int(x))] < .25:
            continue
        lean, near = rng.normal(0, .03), min(1, h / 34)
        top = (x + lean * h, f - h)
        woods.append((np.array([(x, f), (x + lean * h * .5, f - h * .5), top]), .22 + .36 * near))
        rows = int(np.clip(h / 3.2, 4, 13))
        for side in (-1, 1):
            zig = [top]
            for r in range(1, rows + 1):
                u = r / rows
                cx, cy = x + lean * h * (1 - u), f - h + h * .92 * u
                reach = h * .22 * u * rng.uniform(.75, 1.2)
                zig += [(cx + side * reach, cy + h * .02), (cx + side * reach * .35, cy - h * .015)]
            woods.append((np.array(zig), .20 + .42 * near))
        if h > 16:       # the shaded side
            for r in range(int(h / 4)):
                u = rng.uniform(.3, .95)
                cy = f - h + h * u
                woods.append((np.array([(x + h * .02, cy), (x + h * .17 * u, cy + h * .06)]), .4))
    print(len(woods), 'marks for trees')
    craft = []
    for bx, by, n, gx, gy in np.array(paint.BLIMPS, float) * (W / 1920):
        a = np.linspace(.35, .35 + 2 * np.pi, 22)
        sq = lambda v: np.sign(v) * np.abs(v) ** .5
        craft.append((np.stack([bx + n * .5 * sq(np.cos(a)), by + n * .29 * sq(np.sin(a))], 1), .8))
        if n > 14:
            for u in (-.62,):
                b = np.linspace(-1, 1, 6)
                craft.append((np.stack([bx + n * .52 * u + n * .05 * (1 - b * b), by + n * .28 * b * np.sqrt(1 - u * u)], 1), .35))
            for side in (-1, 1):   # tail fins
                craft.append((np.array([(bx + n * .22, by + side * n * .29), (bx + n * .42, by + side * n * .42), (bx + n * .47, by + side * n * .26)]), .7))
        craft.append((np.linspace((bx - n * .1, by + n * .3), (gx, gy), 9) + np.array([[0, 1.5 * np.sin(v)] for v in np.linspace(0, np.pi, 9)]), .4))
    near_craft = lambda p: any(abs(p[:, 0].mean() - b[0] * W / 1920) < b[2] * .5 and abs(p[:, 1].mean() - b[1] * W / 1920) < b[2] * .35 for b in paint.BLIMPS)
    lines = [s for s in lines if not near_craft(s[0])]
    print(len(shade), 'hatches,', len(first), 'loose strokes,', len(lines), 'lines')

    # As a person would: loose shapes lightly, then the lines, back to front (what stands higher on the page is farther
    # off), working across the page a patch at a time.
    def order(s):
        x, y = s[0].mean(0)
        return (int(y // 120), int(x // 90) if int(y // 120) % 2 == 0 else -int(x // 90), -len(s[0]))
    first.sort(key=lambda s: s[0][:, 0].mean())
    lines.sort(key=order)
    shade.sort(key=order)
    woods = [w for _, w in sorted(enumerate(woods), key=lambda e: (int(e[1][0][:, 1].max() // 60), int(e[1][0][:, 0].mean() // 60), e[0]))]
    long = [s for s in lines if len(s[0]) >= 7]
    short = [s for s in lines if len(s[0]) < 7]
    data = [b'TSK1', struct.pack('<I', sum(map(len, (first, long, craft, woods, shade, short))))]
    for group, gain in ((first, .32), (long, 1.), (craft, 1.), (woods, 1.), (shade, .5), (short, .85)):
        for p, w in group:
            data.append(struct.pack('<BB', len(p), int(np.clip(w * 1.5 * gain, .05, 1) * 255)))
            data.append(np.clip(np.round(p), 0, (W - 1, H - 1)).astype('<u2').tobytes())
    # The brush: broad washes in a painter's order, far to near, each kind of thing the way it lies. Second pass a glaze.
    washes = []
    for kind, r, slant, passes in ((0, 40, .06, 1), (1, 30, 1.25, 2), (2, 26, -.05, 2), (3, 24, 0, 2)):
        m = blur((k == kind).astype(float), 3) > .4
        c, s = np.cos(slant), np.sin(slant)
        for turn in range(passes):
            rows = []
            for off in np.arange(-W, W + H, r * 1.15) + turn * r * .55:
                d = np.arange(-W, W + H, 6.)
                x, y = c * d - s * off, s * d + c * off
                ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
                on = np.zeros(len(d), bool)
                on[ok] = m[y[ok].astype(int), x[ok].astype(int)]
                start = None
                for i in range(len(d) + 1):
                    if i < len(d) and on[i]:
                        start = i if start is None else start
                        if (i - start) * 6 < 300:
                            continue
                    if start is not None:
                        rows.append((x[start], y[start], x[i - 1], y[i - 1]))
                        start = None
            rows.sort(key=lambda q: (int((q[0] + q[2]) / 2 // 230), (q[1] + q[3]) / 2) if kind == 1 else (int((q[1] + q[3]) / 2 // 70), (q[0] + q[2]) / 2))
            washes += [(q, int(r * rng.uniform(.85, 1.2))) for q in rows]
    data.append(struct.pack('<I', len(washes)))
    for q, r in washes:
        data.append(np.clip(np.round(q), 0, (W - 1, H - 1, W - 1, H - 1)).astype('<u2').tobytes() + struct.pack('<H', r))
    print(len(washes), 'washes')
    out = ART / 'journal-valley-strokes-v1.bin'
    out.write_bytes(b''.join(data))
    print(out.name, out.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
