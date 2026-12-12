"""Alvis type engine: skeleton strokes swept by a broad elliptical nib.

A glyph is a list of strokes; a stroke is a dense centre line. The nib (an
ellipse, long axis tilted like a pen held for writing) is swept along each
centre line; the union of all sweeps is the outline. That gives the thick and
thin of calligraphy and rounded terminals from one rule. Outlines are then
fitted with cubic curves and converted to TrueType quadratics.
"""

import math

import pathops
from fontTools.cu2qu import curve_to_quadratic

Pt = tuple[float, float]


# ---------- skeleton primitives (all return dense point lists) ----------

def line(x0, y0, x1, y1, step=4.0) -> list[Pt]:
    n = max(2, int(math.hypot(x1 - x0, y1 - y0) / step))
    return [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n + 1)]


def poly(*xy, step=4.0) -> list[Pt]:
    pts: list[Pt] = []
    for i in range(0, len(xy) - 2, 2):
        seg = line(xy[i], xy[i + 1], xy[i + 2], xy[i + 3], step)
        pts += seg if not pts else seg[1:]
    return pts


def arc(cx, cy, rx, ry, a0, a1, step=4.0) -> list[Pt]:
    span = abs(a1 - a0) * math.pi / 180 * (rx + ry) / 2
    n = max(6, int(span / step))
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def oval(cx, cy, rx, ry, squish=2.15) -> list[Pt]:
    """Closed superellipse; squish > 2 gives the fuller, typographic oval."""
    n = max(48, int(math.pi * (rx + ry) / 4))
    pts = []
    for i in range(n + 1):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        pts.append((cx + rx * math.copysign(abs(c) ** (2 / squish), c), cy + ry * math.copysign(abs(s) ** (2 / squish), s)))
    return pts


def curve(*xy, step=4.0) -> list[Pt]:
    """Chained cubic Béziers: x0 y0, then (x1 y1 x2 y2 x3 y3) per segment."""
    pts: list[Pt] = [(xy[0], xy[1])]
    p0 = (xy[0], xy[1])
    for i in range(2, len(xy), 6):
        p1, p2, p3 = (xy[i], xy[i + 1]), (xy[i + 2], xy[i + 3]), (xy[i + 4], xy[i + 5])
        approx = math.dist(p0, p1) + math.dist(p1, p2) + math.dist(p2, p3)
        n = max(6, int(approx / step))
        for j in range(1, n + 1):
            t = j / n
            m = 1 - t
            pts.append((m ** 3 * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t ** 3 * p3[0],
                        m ** 3 * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t ** 3 * p3[1]))
        p0 = p3
    return pts


def join(*parts: list[Pt]) -> list[Pt]:
    out: list[Pt] = []
    for p in parts:
        out += p if not out or math.dist(out[-1], p[0]) > 0.5 else p[1:]
    return out


def transform(pts: list[Pt], sx=1.0, sy=1.0, dx=0.0, dy=0.0, rot=0.0, cx=0.0, cy=0.0) -> list[Pt]:
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    out = []
    for x, y in pts:
        x, y = (x - cx) * sx, (y - cy) * sy
        out.append((cx + x * c - y * s + dx, cy + x * s + y * c + dy))
    return out


# ---------- filled shapes (no nib): dots and ink drops ----------

def disc(cx, cy, r) -> list[Pt]:
    return [(cx + r * math.cos(2 * math.pi * i / 64), cy + r * math.sin(2 * math.pi * i / 64)) for i in range(64)]


def drop(tail: Pt, head: Pt, r: float, tip: float = 0.12) -> list[Pt]:
    """Ink drop: round head of radius r at `head`, tapering to a point at `tail`."""
    length = math.dist(tail, head)
    ux, uy = (head[0] - tail[0]) / length, (head[1] - tail[1]) / length
    vx, vy = -uy, ux
    tc = length - r
    side = []
    for i in range(40):
        t = i / 39
        side.append((tc * t, max(r * tip, r * math.sin(math.pi / 2 * t) ** 1.25)))
    for i in range(1, 24):
        a = math.pi / 2 * i / 24
        side.append((tc + r * math.sin(a), r * math.cos(a)))
    ring = side + [(length, 0)] + [(s, -h) for s, h in reversed(side)]
    return [(tail[0] + ux * s + vx * h, tail[1] + uy * s + vy * h) for s, h in ring]


# ---------- the nib sweep ----------

class Nib:
    def __init__(self, a: float, b: float, angle: float, sides: int = 28):
        t = math.radians(angle)
        self.a, self.b, self.angle = a, b, angle
        self.pts = [(a * math.cos(2 * math.pi * i / sides) * math.cos(t) - b * math.sin(2 * math.pi * i / sides) * math.sin(t),
                     a * math.cos(2 * math.pi * i / sides) * math.sin(t) + b * math.sin(2 * math.pi * i / sides) * math.cos(t))
                    for i in range(sides)]

    def thickness(self, direction_deg: float) -> float:
        """Stroke thickness for a stroke travelling in this direction."""
        phi = math.radians(direction_deg + 90 - self.angle)
        return 2 * math.sqrt((self.a * math.cos(phi)) ** 2 + (self.b * math.sin(phi)) ** 2)


def hull(points: list[Pt]) -> list[Pt]:
    pts = sorted(set(points))
    if len(pts) < 3:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]  # counter-clockwise


def _add(path: pathops.Path, ring: list[Pt]):
    area = sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring)))
    if area < 0:
        ring = ring[::-1]
    pen = path.getPen()
    pen.moveTo(ring[0])
    for p in ring[1:]:
        pen.lineTo(p)
    pen.closePath()


def _area(ring):
    return sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring))) / 2


def _rings(path):
    rings, cur = [], []
    for verb, pts in path.segments:
        if verb == "moveTo":
            cur = [pts[0]]
        elif verb == "closePath":
            if len(cur) > 2:
                if math.dist(cur[0], cur[-1]) < 0.01:
                    cur.pop()
                rings.append(cur)
        else:
            cur.append(pts[-1])
    return rings


def _union(pieces):
    """Skia occasionally returns a wrong union without raising: slivers, or a ring that has
    lost part of its area. Compute it at full precision and on a coarse grid; if they
    disagree, try every grid and keep the clean result with the largest area."""
    def attempt(grid):
        path = pathops.Path()
        for ring in pieces:
            _add(path, ring if grid is None else [(round(x * grid) / grid, round(y * grid) / grid) for x, y in ring])
        try:
            path.simplify(fix_winding=True, clockwise=True)
        except pathops.PathOpsError:
            return None
        rings = _rings(path)
        return rings if all(abs(_area(r)) > 40 for r in rings) else None

    total = lambda rs: sum(abs(_area(r)) for r in rs)
    fine, coarse = attempt(None), attempt(4.0)
    if fine and coarse and abs(total(fine) - total(coarse)) < 0.01 * total(coarse):
        return fine
    found = [r for r in (fine, coarse, attempt(64.0), attempt(16.0), attempt(2.0)) if r]
    return max(found, key=total) if found else []


def sweep(strokes: list[list[Pt]], nib: Nib, fills: list[list[Pt]] = ()) -> list[list[Pt]]:
    """Union of the nib swept along every stroke, plus filled shapes. Returns polygons."""
    pieces = []
    for s in strokes:
        if len(s) == 1:
            pieces.append([(s[0][0] + x, s[0][1] + y) for x, y in nib.pts])
        for p, q in zip(s, s[1:]):
            pieces.append(hull([(p[0] + x, p[1] + y) for x, y in nib.pts] + [(q[0] + x, q[1] + y) for x, y in nib.pts]))
    pieces += list(fills)
    return _union(pieces)


# ---------- curve fitting (Schneider) ----------

def _bez(ctrl, t):
    m = 1 - t
    return (m ** 3 * ctrl[0][0] + 3 * m * m * t * ctrl[1][0] + 3 * m * t * t * ctrl[2][0] + t ** 3 * ctrl[3][0],
            m ** 3 * ctrl[0][1] + 3 * m * m * t * ctrl[1][1] + 3 * m * t * t * ctrl[2][1] + t ** 3 * ctrl[3][1])


def _bez_d(ctrl, t):
    m = 1 - t
    return (3 * m * m * (ctrl[1][0] - ctrl[0][0]) + 6 * m * t * (ctrl[2][0] - ctrl[1][0]) + 3 * t * t * (ctrl[3][0] - ctrl[2][0]),
            3 * m * m * (ctrl[1][1] - ctrl[0][1]) + 6 * m * t * (ctrl[2][1] - ctrl[1][1]) + 3 * t * t * (ctrl[3][1] - ctrl[2][1]))


def _bez_dd(ctrl, t):
    m = 1 - t
    return (6 * m * (ctrl[2][0] - 2 * ctrl[1][0] + ctrl[0][0]) + 6 * t * (ctrl[3][0] - 2 * ctrl[2][0] + ctrl[1][0]),
            6 * m * (ctrl[2][1] - 2 * ctrl[1][1] + ctrl[0][1]) + 6 * t * (ctrl[3][1] - 2 * ctrl[2][1] + ctrl[1][1]))


def _norm(v):
    l = math.hypot(*v) or 1
    return (v[0] / l, v[1] / l)


def _chord(pts):
    u = [0.0]
    for i in range(1, len(pts)):
        u.append(u[-1] + math.dist(pts[i], pts[i - 1]))
    return [x / u[-1] for x in u] if u[-1] else u


def _generate(pts, u, t1, t2):
    p0, p3 = pts[0], pts[-1]
    c = [[0.0, 0.0], [0.0, 0.0]]
    x = [0.0, 0.0]
    for p, t in zip(pts, u):
        m = 1 - t
        a1 = (t1[0] * 3 * m * m * t, t1[1] * 3 * m * m * t)
        a2 = (t2[0] * 3 * m * t * t, t2[1] * 3 * m * t * t)
        c[0][0] += a1[0] * a1[0] + a1[1] * a1[1]
        c[0][1] += a1[0] * a2[0] + a1[1] * a2[1]
        c[1][1] += a2[0] * a2[0] + a2[1] * a2[1]
        b = (m ** 3 + 3 * m * m * t, t ** 3 + 3 * m * t * t)
        tmp = (p[0] - (p0[0] * b[0] + p3[0] * b[1]), p[1] - (p0[1] * b[0] + p3[1] * b[1]))
        x[0] += a1[0] * tmp[0] + a1[1] * tmp[1]
        x[1] += a2[0] * tmp[0] + a2[1] * tmp[1]
    c[1][0] = c[0][1]
    det = c[0][0] * c[1][1] - c[1][0] * c[0][1]
    seg = math.dist(p0, p3)
    if abs(det) > 1e-12:
        al = (x[0] * c[1][1] - x[1] * c[0][1]) / det
        ar = (c[0][0] * x[1] - c[1][0] * x[0]) / det
    else:
        al = ar = seg / 3
    if al < 1e-6 * seg or ar < 1e-6 * seg:
        al = ar = seg / 3
    return [p0, (p0[0] + t1[0] * al, p0[1] + t1[1] * al), (p3[0] + t2[0] * ar, p3[1] + t2[1] * ar), p3]


def _maxerr(pts, ctrl, u):
    worst, idx = 0.0, len(pts) // 2
    for i, (p, t) in enumerate(zip(pts, u)):
        d = math.dist(_bez(ctrl, t), p)
        if d > worst:
            worst, idx = d, i
    return worst, idx


def _reparam(pts, ctrl, u):
    out = []
    for p, t in zip(pts, u):
        q, d1, d2 = _bez(ctrl, t), _bez_d(ctrl, t), _bez_dd(ctrl, t)
        num = (q[0] - p[0]) * d1[0] + (q[1] - p[1]) * d1[1]
        den = d1[0] ** 2 + d1[1] ** 2 + (q[0] - p[0]) * d2[0] + (q[1] - p[1]) * d2[1]
        out.append(min(1, max(0, t - num / den)) if abs(den) > 1e-12 else t)
    return out


def fit(pts, t1, t2, tol, out):
    if len(pts) == 2:
        d = math.dist(*pts) / 3
        out.append([pts[0], (pts[0][0] + t1[0] * d, pts[0][1] + t1[1] * d), (pts[1][0] + t2[0] * d, pts[1][1] + t2[1] * d), pts[1]])
        return
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    pad = max(4.0, 0.25 * math.dist(pts[0], pts[-1]))
    box = (min(xs) - pad, min(ys) - pad, max(xs) + pad, max(ys) + pad)

    def sane(c):
        return all(box[0] <= x <= box[2] and box[1] <= y <= box[3] for x, y in c[1:3])

    u = _chord(pts)
    ctrl = _generate(pts, u, t1, t2)
    err, split = _maxerr(pts, ctrl, u)
    if err < tol and sane(ctrl):
        out.append(ctrl)
        return
    if err < tol * 4:
        for _ in range(6):
            u = _reparam(pts, ctrl, u)
            ctrl = _generate(pts, u, t1, t2)
            err, split = _maxerr(pts, ctrl, u)
            if err < tol and sane(ctrl):
                out.append(ctrl)
                return
    if len(pts) <= 3:
        d = math.dist(pts[0], pts[-1]) / 3
        out.append([pts[0], (pts[0][0] + t1[0] * d, pts[0][1] + t1[1] * d), (pts[-1][0] + t2[0] * d, pts[-1][1] + t2[1] * d), pts[-1]])
        return
    split = min(max(split, 1), len(pts) - 2)
    tc = _norm((pts[split - 1][0] - pts[split + 1][0], pts[split - 1][1] - pts[split + 1][1]))
    fit(pts[: split + 1], t1, tc, tol, out)
    fit(pts[split:], (-tc[0], -tc[1]), t2, tol, out)


def corners(ring, angle=38.0, reach=3):
    n = len(ring)
    out = []
    for i in range(n):
        a, b, c = ring[(i - reach) % n], ring[i], ring[(i + reach) % n]
        v1, v2 = _norm((b[0] - a[0], b[1] - a[1])), _norm((c[0] - b[0], c[1] - b[1]))
        turn = math.degrees(math.acos(max(-1, min(1, v1[0] * v2[0] + v1[1] * v2[1]))))
        if turn > angle:
            out.append((turn, i))
    keep = []
    for turn, i in sorted(out, reverse=True):
        if all(min(abs(i - j), n - abs(i - j)) > reach * 2 for j in keep):
            keep.append(i)
    return sorted(keep)


def tangent(pts, i, forward, reach=4):
    j = min(len(pts) - 1, i + reach) if forward else max(0, i - reach)
    v = (pts[j][0] - pts[i][0], pts[j][1] - pts[i][1])
    if math.hypot(*v) < 1e-6:
        j = len(pts) - 1 if forward else 0
        v = (pts[j][0] - pts[i][0], pts[j][1] - pts[i][1])
    return _norm(v)


def resample(ring, step=3.0):
    """Keep every vertex, add points along long edges so tangents stay local."""
    out = []
    n = len(ring)
    for i in range(n):
        p, q = ring[i], ring[(i + 1) % n]
        out.append(p)
        k = int(math.dist(p, q) / step)
        for j in range(1, k):
            out.append((p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k))
    return out


def to_quadratic_contours(rings, tol=0.6):
    """Fit each polygon ring with cubics (split at corners) and convert to quadratic splines."""
    result = []
    for ring in rings:
        ring = resample(ring)
        cs = corners(ring)
        if not cs:
            cs = [0]
            smooth = True
        else:
            smooth = False
        n = len(ring)
        segs = []
        for k, start in enumerate(cs):
            end = cs[(k + 1) % len(cs)]
            run = [ring[(start + j) % n] for j in range(((end - start) % n or n) + 1)]
            if len(run) < 2:
                continue
            t1 = tangent(run, 0, True)
            t2 = tangent(run, len(run) - 1, False)
            if smooth:
                prev = ring[(start - 3) % n]
                nxt = ring[(start + 3) % n]
                t1 = _norm((nxt[0] - prev[0], nxt[1] - prev[1]))
                t2 = (-t1[0], -t1[1])
            fit(run, t1, t2, tol, segs)
        contour = []
        for ctrl in segs:
            q = curve_to_quadratic(ctrl, tol * 0.6)
            contour.append(("q", [tuple(p) for p in q]))
        result.append(contour)
    return result
