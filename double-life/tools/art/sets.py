"""Eighty places as small lit sets: blender -b --factory-startup -t 2 -P sets.py -- <out folder> <height> <samples> [ids...]
Everything is built from simple shapes; the paint pass (places.py) turns the light into an illustration."""
import bpy, math, os, sys, zlib, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
R = None; GEO = {}; MATS = {}; CAM = {}
def hexl(h): h = h.lstrip('#'); return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
def add(m, v, f): GEO.setdefault(m, []).append((np.asarray(v, float), f))
def M(col, rough=.6, metal=0., emit=0., alpha=1., img=None): return (col, rough, metal, emit, alpha, img)
WOOD, DARK, GOLD, STEEL, WHITE, BLACK = M('#4a2c1c', .45), M('#17131c', .5), M('#c89a4a', .28, 1.), M('#7c8594', .3, 1.), M('#d8cfc2', .6), M('#08070b', .4)
WARM, COOL, PINK = M('#ffc98a', emit=9), M('#9fc8ff', emit=6), M('#ff4f9a', emit=9)
def rot(v, rz, c=(0, 0)):
    a = math.radians(rz); x, y = v[:, 0] - c[0], v[:, 1] - c[1]; v = v.copy(); v[:, 0] = c[0] + x * math.cos(a) - y * math.sin(a); v[:, 1] = c[1] + x * math.sin(a) + y * math.cos(a); return v
def box(x, y, z, w, d, h, m, rz=0):
    v = np.array([(x + i * w / 2, y + j * d / 2, z + k * h) for k in (0, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); add(m, rot(v, rz, (x, y)) if rz else v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
def cyl(x, y, z, r, h, m, r2=None, n=20):
    r2 = r if r2 is None else r2; a = np.linspace(0, 2 * np.pi, n, endpoint=False); c, s = np.cos(a), np.sin(a)
    v = np.concatenate([np.stack([x + c * r, y + s * r, np.full(n, z)], 1), np.stack([x + c * r2, y + s * r2, np.full(n, z + h)], 1)]); add(m, v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))])
def sph(x, y, z, r, m, sx=1, sy=1, sz=1, n=14):
    a, b = np.meshgrid(np.linspace(0, np.pi, n // 2 + 1), np.linspace(0, 2 * np.pi, n, endpoint=False), indexing='ij'); v = np.stack([x + r * sx * np.sin(a) * np.cos(b), y + r * sy * np.sin(a) * np.sin(b), z + r * sz * np.cos(a)], -1).reshape(-1, 3)
    add(m, v, [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for i in range(n // 2) for j in range(n)])
def quad(m, *p): add(m, np.array(p, float), [(0, 1, 2, 3)])
def tube(m, pts, r, n=7):
    p = np.array(pts, float); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; u = np.cross(t, (0, 0, 1.)); bad = np.linalg.norm(u, axis=1) < .1; u[bad] = np.cross(t[bad], (0, 1., 0)); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(t, u); a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    v = (p[:, None] + r * (u[:, None] * np.cos(a)[None, :, None] + w[:, None] * np.sin(a)[None, :, None])).reshape(-1, 3); add(m, v, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(p) - 1) for j in range(n)])
def grid(m, fn, nu, nv):
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); p = np.stack(fn(u, v), -1).reshape(-1, 3); add(m, p, [(i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1) for i in range(nu - 1) for j in range(nv - 1)])
def curtain(x0, x1, y, z0, z1, m, amp=.07, waves=7, along='x'):
    ph = R.random() * 6; f = lambda u, v: (x0 + (x1 - x0) * u, y + amp * np.sin(u * waves * 6.28 + ph) * (.45 + .55 * (1 - v)) + .3 * amp * np.sin(u * waves * 15), z0 + (z1 - z0) * v); grid(m, (lambda u, v: f(u, v)) if along == 'x' else (lambda u, v: (f(u, v)[1], f(u, v)[0], f(u, v)[2])), int(waves * 14), 5)
def leaves(x, y, z, r, n, m, size=.12, sz=1.):
    p = R.normal(size=(n, 3)); p /= np.linalg.norm(p, axis=1)[:, None]; p *= r * R.random((n, 1)) ** .4; p[:, 2] *= sz; p += (x, y, z); a, b = R.normal(size=(n, 3)), R.normal(size=(n, 3)); a /= np.linalg.norm(a, axis=1)[:, None]; b -= (a * b).sum(1)[:, None] * a; b /= np.linalg.norm(b, axis=1)[:, None]; s = size * (.6 + .8 * R.random((n, 1)))
    v = np.stack([p - a * s, p - b * s * .45, p + a * s, p + b * s * .45], 1).reshape(-1, 3); add(m, v, [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(n)])
def light(kind, x, y, z, power, col='#ffd9a8', to=None, size=.5, angle=50, blend=.4):
    d = bpy.data.lights.new('l', kind.upper()); o = bpy.data.objects.new('l', d); bpy.context.collection.objects.link(o); o.location = (x, y, z); o.visible_glossy = False; d.energy = power; d.color = hexl(col)
    if kind == 'area': d.size = size
    else: d.shadow_soft_size = size * .3
    if kind == 'spot': d.spot_size = math.radians(angle); d.spot_blend = blend
    if to is not None:
        from mathutils import Vector
        o.rotation_euler = (Vector(to) - Vector((x, y, z))).to_track_quat('-Z', 'Y').to_euler()
    return o
def cam(z=1.55, pitch=0, fov=62, x=0, y=0, yaw=0, roll=0): CAM.update(z=z, pitch=pitch, fov=fov, x=x, y=y, yaw=yaw, roll=roll)
def world(col, s=.05): w = bpy.context.scene.world; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*hexl(col), 1); w.node_tree.nodes['Background'].inputs[1].default_value = s

# ---------------------------------------------------------------- larger pieces
def room(w, d, h, wall, floor, ceil='#1b1620', back=True, rough=.22, y0=-1.5):
    f, wl, c = M(floor, rough), M(wall, .7), M(ceil, .8); quad(f, (-w / 2, y0, 0), (w / 2, y0, 0), (w / 2, d, 0), (-w / 2, d, 0)); quad(c, (-w / 2, y0, h), (-w / 2, d, h), (w / 2, d, h), (w / 2, y0, h)); quad(wl, (-w / 2, y0, 0), (-w / 2, d, 0), (-w / 2, d, h), (-w / 2, y0, h)); quad(wl, (w / 2, y0, 0), (w / 2, y0, h), (w / 2, d, h), (w / 2, d, 0))
    if back: quad(wl, (-w / 2, d, 0), (w / 2, d, 0), (w / 2, d, h), (-w / 2, d, h))
def panels(w, d, h, col, n=5, y=None):
    y = d if y is None else y
    for i in range(n): x = -w / 2 + (i + .5) * w / n; box(x, y - .03, .25, w / n * .8, .05, h * .27, M(col, .5)); box(x, y - .03, h * .38, w / n * .8, .05, h * .5, M(col, .5))
def city(y=30, w=70, h=38, z=-6, sky=('#0b1030', '#5a2a5c', '#e0764a'), lit=.32, x=0, strength=1.1, seed=None, moon=False, water=False, dens=1.):
    """painted skyline on a large glowing card"""
    r = np.random.default_rng(seed if seed is not None else int(R.integers(9999))); W, Hh = 2200, 1280; t = np.linspace(1, 0, Hh)[:, None]; s = [np.array(hexl(c)) for c in sky]; im = np.where(t[..., None] > .45, s[1] + (s[0] - s[1]) * np.clip((t[..., None] - .45) / .4, 0, 1), s[2] + (s[1] - s[2]) * np.clip((t[..., None] - .2) / .25, 0, 1)) * np.ones((Hh, W, 3)) * .55
    if moon: yy, xx = np.mgrid[0:Hh, 0:W]; d = np.hypot(xx - W * .68, yy - Hh * .2); im += np.exp(-(d / 120) ** 2)[..., None] * .25; im[d < 52] = (1.2, 1.15, 1.)
    base = int(Hh * (.62 if water else .97))
    for layer in range(3):
        px = 0; shade = np.array(hexl(sky[1])) * (.30 - .10 * layer) + .004
        while px < W:
            bw = int(r.integers(48, 156) * (1 + .3 * layer)); bh = int(Hh * (.62 - .14 * layer) * (.35 + .65 * r.random()) * (.62 if water else 1)); x1 = min(W, px + bw)
            if r.random() < .93 * dens:
                im[base - bh:base, px:x1] = shade; sx, sy = int(r.integers(11, 20)), int(r.integers(15, 26)); warm = r.random() < .7
                for a in range(base - bh + 12, base - 8, sy):
                    for b in range(px + 8, x1 - 10, sx):
                        if r.random() < lit * (.5 + .5 * layer / 2 + .2): im[a:a + sy // 2, b:b + sx // 2] = np.array((1.5, .86, .34) if warm else (.62, .88, 1.3)) * (.35 + r.random())
            px = x1 + int(r.integers(0, 14))
    if water: m = im[2 * base - Hh:base][::-1]; k = Hh - base; m = m[:k]; q = np.stack([np.roll(m[i], int(9 * math.sin(i * .45) + r.integers(-5, 6)), 0) for i in range(len(m))]); im[base:base + len(q)] = q * .55
    img = bpy.data.images.new('city', W, Hh, float_buffer=True); img.pixels.foreach_set(np.dstack([im, np.ones((Hh, W))])[::-1].astype(np.float32).ravel()); m = M('#ffffff', emit=strength, img=img.name); quad(m, (x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h))
def window(x, y, z, w, h, nx=2, nz=3, frame='#1c1720', side=0):
    m = M(frame, .4); t = .06
    put = lambda a, b, c, d: box(x + a, y, z + b, c, .09, d, m) if not side else box(y, x + a, z + b, .09, c, d, m)
    for i in range(nx + 1): put(-w / 2 + i * w / nx, 0, t, h)
    for j in range(nz + 1): put(0, j * h / nz - t / 2, w, t)
def wall_with_hole(y, w, h, x0, x1, z0, z1, m):
    for a, b, c, d in ((-w / 2, x0, 0, h), (x1, w / 2, 0, h), (x0, x1, 0, z0), (x0, x1, z1, h)):
        if b - a > .01 and d - c > .01: box((a + b) / 2, y, c, b - a, .12, d - c, m)
def lamp(x, y, z=.0, h=.55, shade='#e8b878', on=1., s=1.):
    cyl(x, y, z, .09 * s, .03, GOLD); cyl(x, y, z, .015 * s, h, GOLD); cyl(x, y, z + h * .8, .19 * s, .24 * s, M(shade, emit=3.2 * on), .12 * s); light('point', x, y, z + h + .28 * s, 16 * on, '#ffc27d', size=.5)
def floorlamp(x, y, h=1.55): cyl(x, y, 0, .16, .03, DARK); cyl(x, y, 0, .015, h, GOLD); cyl(x, y, h - .05, .24, .3, M('#f0c288', emit=3.4), .16); light('point', x, y, h + .35, 30, '#ffc27d', size=.6)
def pendant(x, y, z, r=.2, col='#ffc98a', top=3.2, power=22): tube(BLACK, [(x, y, z), (x, y, top)], .008); cyl(x, y, z - .05, r, r * .9, M('#1a1418', .4), r * .25); sph(x, y, z - .03, r * .38, M(col, emit=16)); light('spot', x, y, z - .05 - r * .42, power * 2.8, col, (x, y, 0), .25, 140)
def sconce(x, y, z=1.9, col='#ffc27d', power=9): cyl(x, y, z, .06, .22, M(col, emit=8), .09); light('point', x, y - .16 if y > 0 else y, z + .3, power, col, size=.4)
def chandelier(x, y, z, r=.6, n=12, top=5., power=120):
    tube(GOLD, [(x, y, z), (x, y, top)], .02)
    for k, (q, dz) in enumerate(((r, 0), (r * .6, .3))):
        a = np.linspace(0, 2 * np.pi, 25); tube(GOLD, np.stack([x + q * np.cos(a), y + q * np.sin(a), np.full(25, z + dz)], 1), .02)
        for i in range(n if k == 0 else n // 2): b = 2 * np.pi * i / (n if k == 0 else n // 2); cx, cy = x + q * np.cos(b), y + q * np.sin(b); cyl(cx, cy, z + dz, .015, .12, WHITE, n=6); sph(cx, cy, z + dz + .17, .04, M('#ffd9a0', emit=26), n=8); sph(cx, cy, z + dz - .12, .03, M('#fff2dd', .05, emit=1.2), sz=2, n=6)
    light('point', x, y, z - .3, power, '#ffcf95', size=1.2)
def chair(x, y, m=WOOD, rz=0, seat='#6a1f2f', h=.46):
    c = M(seat, .7); a = math.radians(rz); f = lambda dx, dy: (x + dx * math.cos(a) - dy * math.sin(a), y + dx * math.sin(a) + dy * math.cos(a)); box(x, y, h, .46, .46, .07, c, rz)
    for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)): cyl(*f(i * .19, j * .19), 0, .022, h, m, n=6)
    px, py = f(0, .21); box(px, py, h, .44, .05, .52, c, rz)
def armchair(x, y, col='#7a2434', rz=0, w=.9):
    c = M(col, .55); a = math.radians(rz); f = lambda dx, dy: (x + dx * math.cos(a) - dy * math.sin(a), y + dx * math.sin(a) + dy * math.cos(a)); box(x, y, .12, w, .85, .32, c, rz); box(*f(0, .36), .3, w, .2, .7, c, rz); box(*f(-w / 2 + .07, 0), .3, .16, .8, .34, c, rz); box(*f(w / 2 - .07, 0), .3, .16, .8, .34, c, rz)
def table(x, y, r=.45, h=.74, m=WOOD, cloth=None): cyl(x, y, h - .04, r, .05, M(cloth, .8) if cloth else m); cyl(x, y, 0, .05, h, m); cyl(x, y, 0, r * .55, .03, m)
def glass(x, y, z, col='#e8a35c'): cyl(x, y, z, .03, .01, WHITE, n=10); cyl(x, y, z, .006, .09, WHITE, n=6); cyl(x, y, z + .08, .025, .09, M(col, .1, emit=.7), .042, n=10)
def bottles(x0, x1, y, z, n, glow=1.2):
    for i in range(n): x = x0 + (i + .5) * (x1 - x0) / n + (R.random() - .5) * .03; r, h = .03 + R.random() * .015, .19 + R.random() * .12; m = M(('#c4742a', '#7c2b1a', '#1f6a4d', '#d9a441', '#efe2c4', '#28508a', '#8a1f3a')[int(R.integers(7))], .08, emit=glow * (.4 + R.random())); cyl(x, y, z, r, h, m, n=9); cyl(x, y, z + h, r * .9, .05, m, r * .3, n=9); cyl(x, y, z + h + .05, r * .3, .07, m, n=8)
def shelf_books(x, y, w, h, side=0, rows=6, d=.3, col='#3a2418'):
    put = lambda a, b, c, q, e, m: box(x + a, y + b, c, q, e[0], e[1], m) if not side else box(x + b, y + a, c, e[0], q, e[1], m)
    put(0, .12 if not side else .12 * side, 0, w, (.04, h), M(col, .6)); rh = h / rows; tone = ['#6e1f28', '#24405c', '#7a5a2a', '#2f4a36', '#8c7a5c', '#40244a', '#a4532c', '#1f2230', '#b99b6b']
    for j in range(rows + 1): put(0, 0, j * rh, w, (d, .035), M(col, .5))
    for i in range(int(w / 1.1) + 2): put(-w / 2 + i * w / (int(w / 1.1) + 1), 0, 0, .05, (d, h), M(col, .5))
    for j in range(rows):
        q = -w / 2 + .06
        while q < w / 2 - .06:
            t = .035 + R.random() * .05
            if R.random() < .93: put(q + t / 2, 0, j * rh + .035, t * .92, (d * (.55 + .25 * R.random()), rh * (.55 + .3 * R.random())), M(tone[int(R.integers(9))], .7))
            q += t
def frame_pic(x, y, z, w, h, cols=('#c07a45', '#5a2a48'), side=0):
    a, b = (lambda q, r, s, t, e, m: box(x + q, y - e, z + r, s, .05, t, m)) if not side else (lambda q, r, s, t, e, m: box(x - e * side, y + q, z + r, .05, s, t, m)), None; a(0, 0, w + .16, h + .16, 0, GOLD); a(0, .08, w, h, .02, M(cols[0], .8, emit=.10)); a(-w * .12, .08 + h * .1, w * .45, h * .5, .035, M(cols[1], .8)); a(w * .2, .08 + h * .45, w * .3, h * .35, .035, M('#e2b26a', .8, emit=.12))
def rail(y, x0, x1, h=1.05, m=None, n=26, glass_=False, z=0):
    m = m or M('#221c26', .3, .8); box((x0 + x1) / 2, y, z + h, x1 - x0, .07, .05, m); box((x0 + x1) / 2, y, z + .08, x1 - x0, .04, .03, m)
    for i in range(n + 1): cyl(x0 + (x1 - x0) * i / n, y, z, .012, h, m, n=6)
def water(z=0, y0=2, y1=60, col='#0d2b3c', x=60, amp=.05, freq=1.5):
    ph = R.random(8) * 6; grid(M(col, .08), lambda u, v: ((u - .5) * x, y0 + (y1 - y0) * v ** 1.8, z + amp * (np.sin(u * x * freq + ph[0] + 9 * v) + .6 * np.sin(v ** 1.8 * (y1 - y0) * 2.2 * freq + ph[1]) + .5 * np.sin(u * x * freq * 2.3 + v * 70 + ph[2]))), 170, 170)
def tree(x, y, h=4, r=1.3, m=M('#1f3b2a', .8), n=700): tube(M('#2a1c16', .9), [(x, y, 0), (x + .1, y, h * .5), (x, y + .1, h * .8)], .1); leaves(x, y, h, r, n, m, .17)
def palm(x, y, h=1.2, m=M('#23503a', .5), pot=True, n=11, L=.8):
    if pot: cyl(x, y, 0, .16, .34, M('#5a3a2c', .5), .22)
    for i in range(n): a = i * 2.4; b = np.linspace(0, 1, 7); q = L * (.7 + .5 * R.random()); px = x + np.cos(a) * b * q; py = y + np.sin(a) * b * q; pz = .3 + h * .5 * np.sin(b * 2.2) + h * .35; w = .06 * np.sin(np.clip(b * 1.1 + .05, 0, 1) * 3.1) + .004; v = np.concatenate([np.stack([px - np.sin(a) * w, py + np.cos(a) * w, pz], 1), np.stack([px + np.sin(a) * w, py - np.cos(a) * w, pz], 1)]); add(m, v, [(k, k + 1, k + 8, k + 7) for k in range(6)])
def bulbs(p0, p1, n=12, sag=.35, col='#ffc98a', e=14):
    p0, p1 = np.array(p0, float), np.array(p1, float); t = np.linspace(0, 1, n * 2 + 1); q = p0 + (p1 - p0) * t[:, None]; q[:, 2] -= sag * 4 * t * (1 - t); tube(BLACK, q, .008, 5)
    for i in range(1, len(q), 2): sph(q[i, 0], q[i, 1], q[i, 2] - .06, .045, M(col, emit=e), n=8)
def beam(x, y, z, tx, ty, r=.7, col='#ffe2b0', a=.10, z1=0):
    n = 28; b = np.linspace(0, 2 * np.pi, n, endpoint=False)
    for q in (.35, .55, .72, .87, 1.): v = np.concatenate([np.stack([x + .06 * q * np.cos(b), y + .06 * q * np.sin(b), np.full(n, z)], 1), np.stack([tx + q * r * np.cos(b), ty + q * r * np.sin(b), np.full(n, z1)], 1)]); add(M(col, emit=1.3, alpha=round(a / 4, 4)), v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
def door(x, y, w=.95, h=2.15, col='#4a2417', side=0, num=True):
    if not side: box(x, y, 0, w + .2, .1, h + .1, M('#2a1712', .5)); box(x, y - .05, 0, w, .06, h, M(col, .4)); box(x, y - .09, .3, w * .7, .02, .7, M(col, .3)); box(x, y - .09, 1.15, w * .7, .02, .8, M(col, .3)); sph(x + w * .4, y - .13, 1.02, .035, GOLD, n=8)
    else: box(x, y, 0, .1, w + .2, h + .1, M('#2a1712', .5)); box(x - .05 * side, y, 0, .06, w, h, M(col, .4)); box(x - .09 * side, y, .3, .02, w * .7, .7, M(col, .3)); box(x - .09 * side, y, 1.15, .02, w * .7, .8, M(col, .3)); sph(x - .13 * side, y - w * .4, 1.02, .035, GOLD, n=8); num and box(x - .1 * side, y, 1.62, .01, .16, .09, M('#f0c66e', .3, emit=.5))
def column(x, y, h, r=.22, col='#a89a8c'): m = M(col, .5); cyl(x, y, 0, r * 1.4, .18, m); cyl(x, y, .18, r, h - .4, m, r * .88); cyl(x, y, h - .22, r * 1.0, .22, m, r * 1.45)
def arch(x, y, w, h, m, d=.5, t=.35):
    for s in (-1, 1): box(x + s * (w / 2 + t / 2), y, 0, t, d, h - w / 2, m)
    a = np.linspace(0, np.pi, 17)
    for i in range(16): p = [(x + (w / 2 + q) * math.cos(a[k]), h - w / 2 + (w / 2 + q) * math.sin(a[k])) for q, k in ((0, i), (t, i), (t, i + 1), (0, i + 1))]; v = [(px, y + e, pz) for e in (-d / 2, d / 2) for px, pz in p]; add(m, v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 3, 7, 4), (1, 5, 6, 2)])
def crowd(n, x0, x1, y0, y1, m=BLACK, h=1.7, z=0):
    for _ in range(n): x, y, q = x0 + (x1 - x0) * R.random(), y0 + (y1 - y0) * R.random(), h * (.92 + .16 * R.random()); cyl(x, y, z, .2, q * .82, m, .17, n=10); sph(x, y, z + q * .92, .11, m, sz=1.2, n=10); sph(x, y, z + q * .78, .22, m, sy=.6, sz=.4, n=10)

def build(objname='geo'):
    k = 0
    for m, parts in GEO.items():
        V, F, n = [], [], 0
        for v, f in parts: V.append(v); F += [tuple(i + n for i in q) for q in f]; n += len(v)
        me = bpy.data.meshes.new(f'{objname}{k}'); me.from_pydata(np.concatenate(V).tolist(), [], F); me.update(); o = bpy.data.objects.new(f'{objname}{k}', me); bpy.context.collection.objects.link(o); me.materials.append(shader(m, me)); k += 1
def shader(m, me):
    if m in MATS and m[5] is None: return MATS[m]
    col, rough, metal, emit, alpha, img = m; t = bpy.data.materials.new('m'); t.use_nodes = True; nt = t.node_tree; p = nt.nodes['Principled BSDF']; out = nt.nodes['Material Output']; p.inputs['Base Color'].default_value = (*hexl(col), 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if img:
        uv = me.uv_layers.new(); uv.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images[img]; e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(tx.outputs[0], e.inputs[0]); e.inputs[1].default_value = emit; nt.links.new(e.outputs[0], out.inputs[0])
    elif alpha < 1: a = nt.nodes.new('ShaderNodeAddShader'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*hexl(col), 1); e.inputs[1].default_value = emit * alpha; nt.links.new(tr.outputs[0], a.inputs[0]); nt.links.new(e.outputs[0], a.inputs[1]); nt.links.new(a.outputs[0], out.inputs[0])
    elif emit: e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*hexl(col), 1); e.inputs[1].default_value = emit; nt.links.new(e.outputs[0], out.inputs[0]); t.cycles.emission_sampling = 'NONE'
    MATS[m] = t; return t

def shoot(name, out, h, samples):
    from mathutils import Euler
    s = bpy.context.scene; build(); c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); s.camera = o; c.sensor_fit = 'VERTICAL'; c.angle = math.radians(CAM['fov']); c.clip_end = 400; o.location = (CAM['x'], CAM['y'], CAM['z']); o.rotation_euler = Euler((math.radians(90 + CAM['pitch']), math.radians(CAM['roll']), math.radians(-CAM['yaw'])), 'XYZ')
    s.render.engine = 'CYCLES'; cy = s.cycles; cy.device = 'CPU'; cy.samples = samples; cy.use_denoising = False; cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 2; cy.transparent_max_bounces = 12; cy.sample_clamp_indirect = 2.5; cy.sample_clamp_direct = 12; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .04; cy.caustics_reflective = cy.caustics_refractive = False
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = int(h * .75), h, 100; s.view_layers[0].use_pass_normal = True; s.view_layers[0].use_pass_z = True; s.use_nodes = True; nt = s.node_tree; nt.nodes.clear(); rl = nt.nodes.new('CompositorNodeRLayers'); f = nt.nodes.new('CompositorNodeOutputFile'); f.base_path = out; f.format.file_format = 'OPEN_EXR'; f.format.color_depth = '16'; f.format.exr_codec = 'ZIP'; f.file_slots.clear()
    for k, q in (('rgb', 'Image'), ('nor', 'Normal'), ('z', 'Depth')): f.file_slots.new(f'{name}.{k}'); nt.links.new(rl.outputs[q], f.inputs[-1])
    s.frame_set(1); bpy.ops.render.render(write_still=False)

if __name__ == '__main__':
    import time, scenes; a = sys.argv[sys.argv.index('--') + 1:]; out, h, sm = a[0], int(a[1]), int(a[2]); ids = a[3:] or list(scenes.SCENES)
    for i in ids:
        t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.world = bpy.data.worlds.new('w'); GEO.clear(); MATS.clear(); sys.modules[__name__].R = scenes.kit.R = np.random.default_rng(zlib.crc32(i.encode())); scenes.kit.GEO.clear(); scenes.kit.MATS.clear(); scenes.kit.world('#141022', .05); scenes.kit.cam(); scenes.SCENES[i](); scenes.kit.shoot(i, out, h, sm); print('SHOT', i, round(time.time() - t, 1), flush=True)
