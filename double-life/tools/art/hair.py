"""Hairstyles, beards, freckles, glasses and other things that sit on a head."""
from render import *

BF = H.BASE['f'][H.group_faces('body')]
SCALP = None
def scalp_mask():
    """0..1 on the base mesh, taken from the area an afro is fitted to"""
    global SCALP
    if SCALP is None:
        ref = np.unique(H.load_clo(f'{H.MH}/hair/afro01/afro01.mhclo')['ref']); m = np.zeros(len(H.BASE['v'])); m[ref] = 1
        for _ in range(2):
            n = np.zeros_like(m); c = np.zeros_like(m)
            for k in range(4):
                for j in range(4): np.add.at(n, BF[:, k], m[BF[:, j]]); np.add.at(c, BF[:, k], 1)
            m = np.where(c > 0, n / np.maximum(c, 1), 0) * .5 + m * .5
        SCALP = C.smooth((m - .25) / .5)
    return SCALP

class Roots:
    """points glued to the skin: they follow every pose and expression"""
    def __init__(self, v, mask, n, r, power=1.):
        f = BF; w = mask[f].mean(1) ** power
        area = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1)
        p = w * area; self.f = r.choice(len(f), n, p=p / p.sum())
        a, b = r.random(n), r.random(n)
        self.w = np.stack([(1 - a) * (1 - b), a * (1 - b), a * b, (1 - a) * b], 1); self.m = w[self.f]
    def at(self, v): return (v[BF[self.f]] * self.w[..., None]).sum(1)
    def normal(self, v):
        n = H.normals(v, BF); q = (n[BF[self.f]] * self.w[..., None]).sum(1); return q / np.linalg.norm(q, axis=1)[:, None]

class Nearest(Roots):
    """a polyline drawn on the skin through given points of the neutral face"""
    def __init__(self, v, pts):
        c = v[BF].mean(1); self.f = np.array([np.argmin(((c - p) ** 2).sum(1)) for p in np.asarray(pts, float)]); self.w = np.full((len(self.f), 4), .25); self.m = np.ones(len(self.f))

def curves(name, paths, radius, mat, var=None):
    """paths: (n, k, 3) array or list of arrays. radius: scalar, (k,) or (n, k)"""
    d = bpy.data.hair_curves.new(name); sizes = [len(p) for p in paths]; d.add_curves(sizes)
    o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o); d.materials.append(mat)
    set_curves(o, paths)
    k = sizes[0]; R = np.broadcast_to(np.asarray(radius, np.float32), (len(paths), k)) if np.ndim(radius) != 1 or len(radius) == k else np.repeat(np.asarray(radius)[:, None], k, 1)
    a = d.attributes.get('radius') or d.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.ascontiguousarray(R, np.float32).ravel())
    if var is not None: d.attributes.new('var', 'FLOAT', 'CURVE').data.foreach_set('value', np.asarray(var, np.float32))
    return o
def balls(name, pts, r, mat, flat=None):
    """small round things: buttons, pearls, studs"""
    a, b = np.meshgrid(np.linspace(0, np.pi, 7), np.linspace(0, 2 * np.pi, 10, endpoint=False), indexing='ij'); u = np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], -1).reshape(-1, 3)
    f = np.array([(i * 10 + j, i * 10 + (j + 1) % 10, (i + 1) * 10 + (j + 1) % 10, (i + 1) * 10 + j) for i in range(6) for j in range(10)]); pts = np.asarray(pts); n = len(pts); r = np.broadcast_to(r, (n,))
    v = (pts[:, None] + u[None] * r[:, None, None] * np.array([1, 1, .55])).reshape(-1, 3); return mesh(name, v, (f[None] + np.arange(n)[:, None, None] * len(u)).reshape(-1, 4), mat)
def set_curves(o, paths):
    p = np.concatenate([np.asarray(q) for q in paths]); o.data.attributes['position'].data.foreach_set('vector', bl(p).ravel()); o.data.update_tag()

def hair_mat(name='strand', ids=None, gloss=(.4, .45), scale=.55):
    return material(name, ids or {'idA': (0, 1, 0)}, gloss, tex=lambda nt, p: combine(nt, math(nt, 'MULTIPLY', attr(nt, 'var'), scale)))

class Fur:
    """many short hairs on a masked region: beards, buzz cuts, fades"""
    def __init__(self, fig, v, mask, n, length, r, mat, lay=(0, -.5, .1), spread=.35, radius=.009, k=4, power=1.):
        self.r = Roots(v, mask, n, r, power); self.L = length * (.55 + .6 * r.random(n)) * (.35 + .65 * np.clip(self.r.m, 0, 1)); self.lay = np.array(lay, float); self.j = r.normal(0, spread, (n, 3)); self.k = k; self.fig = fig
        self.o = curves('fur', self.paths(v), radius * np.linspace(1, .45, k), mat, .8 + .5 * r.random(n))
    def paths(self, v):
        p, n = self.r.at(v), self.r.normal(v); d = n + self.j + self.lay; d /= np.linalg.norm(d, axis=1)[:, None]
        t = np.linspace(0, 1, self.k)[None, :, None]; q = p[:, None] + d[:, None] * t * self.L[:, None, None] + (np.array(self.lay) * .35)[None, None] * (t ** 2) * self.L[:, None, None]
        s = q.shape; return self.fig.head(q.reshape(-1, 3)).reshape(s)
    def update(self, v): set_curves(self.o, self.paths(v))

class Decal:
    """dots or lines lying on the skin: freckles, scar, beauty mark, ink"""
    def __init__(self, fig, v, roots, mat, radius, line, lift=.004):
        self.fig, self.r, self.line, self.lift = fig, roots, line, lift; self.o = curves('decal', self.paths(v), radius, mat, None)
    def paths(self, v):
        p, n = self.r.at(v), self.r.normal(v); q = self.fig.head(p + n * self.lift)
        if self.line:
            for _ in range(2): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
            return q[None]
        e = self.fig.head(p + n * self.lift + np.array([.012, 0, 0])); return np.stack([q, e], 1)
    def update(self, v): set_curves(self.o, self.paths(v))

# ---------------------------------------------------------------- long strands
CEN, RAD = np.array([0, 7.02, .28]), np.array([.80, 1.0, .98])
def grow(root, nrm, length, r, k=22, lift=.5, fall=1., out=.10, wind=None, face=True):
    """polyline that leaves the scalp, bends down and never enters the head"""
    n = len(root); step = (length / (k - 1))[:, None]; p = root.copy(); d = nrm * lift + np.array([0, .25 * lift, 0]); d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]
    out = np.broadcast_to(out, (n,)) if np.ndim(out) else np.full(n, out); path = [p.copy()]
    g = np.array([0, -1., 0])
    for i in range(1, k):
        d = d + g * fall * .32 + (wind if wind is not None else 0); d /= np.linalg.norm(d, axis=1)[:, None]
        p = p + d * step; q = (p - CEN) / (RAD + out[:, None]); l = np.linalg.norm(q, axis=1); ins = (l < 1) & (p[:, 1] > CEN[1] - 1.12)
        p = np.where(ins[:, None], CEN + q / np.maximum(l, 1e-6)[:, None] * (RAD + out[:, None]), p); 
        if face:  # nothing hangs in front of the eyes
            f = (p[:, 2] > CEN[2] + .30) & (p[:, 1] < CEN[1] + .42); p[f, 0] = np.where(p[f, 0] >= 0, 1, -1) * np.maximum(np.abs(p[f, 0]), .70 + .10 * np.clip(p[f, 2] - CEN[2] - .3, 0, 1))
        path.append(p.copy())
        d = p - path[-2]; d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]
    return np.stack(path, 1)

def combed(root, L, r, k, off):
    """braids and locs: swept over the skull to the back and the sides, then hanging"""
    n = len(root); u0 = (root - CEN) / RAD; u0 /= np.linalg.norm(u0, axis=1)[:, None]; side = np.where(root[:, 0] + r.normal(0, .06, n) > 0, 1, -1); b = np.clip(r.uniform(.05, 1.1, n) - .3 * np.abs(root[:, 0]), .1, 1)
    u1 = np.stack([side * (1.02 - .8 * b), np.full(n, -.02) - .2 * r.random(n), -b * .9 - .12], 1); u1 /= np.linalg.norm(u1, axis=1)[:, None]
    ang = np.arccos(np.clip((u0 * u1).sum(1), -1, 1)); step = L / (k - 1); s1 = np.minimum(ang * .95 / step, k * .6); out = []
    for i in range(k):
        t = np.clip(i / np.maximum(s1, 1), 0, 1)[:, None]; w = np.sin(np.maximum(ang, 1e-3))[:, None]; q = (np.sin((1 - t) * ang[:, None]) * u0 + np.sin(t * ang[:, None]) * u1) / w
        lift = 1 + off * np.minimum(1, i / 4) + .10 * np.sin(np.clip(t[:, 0], 0, 1) * np.pi); p = CEN + q * RAD * lift[:, None]; h = np.clip(i - s1, 0, None) * step
        p = p + np.stack([side * .10 * np.minimum(h, 1), -h, -.04 * h], 1); out.append(p)
    return np.stack(out, 1)

def curl(paths, amp, turns, r, start=.12):
    n, k, _ = paths.shape; t = np.linspace(0, 1, k)[None, :]; T = np.gradient(paths, axis=1); T /= np.maximum(np.linalg.norm(T, axis=2), 1e-6)[..., None]
    a = np.cross(T, np.array([.3, .2, 1.])); a /= np.maximum(np.linalg.norm(a, axis=2), 1e-6)[..., None]; b = np.cross(T, a)
    ph = r.random((n, 1)) * 6.28 + t * np.broadcast_to(turns, (n,))[:, None] * 6.28; A = np.broadcast_to(amp, (n,))[:, None] * np.clip(t / start, 0, 1)
    return paths + (a * np.cos(ph)[..., None] + b * np.sin(ph)[..., None]) * A[..., None]

def strands(fig, style, r):
    """the styles that no ready mesh covers"""
    v = fig.v; S = scalp_mask(); up = v[:, 1]
    m = hair_mat()
    def put(paths, radius, name='strand', var=None):
        s = paths.shape; return curves(name, fig.head(paths.reshape(-1, 3)).reshape(s), radius, m, (.65 + .7 * r.random(s[0])) if var is None else var)
    if style in ('curls', 'curlsm'):
        short = style == 'curlsm'
        n = 1500 if not short else 1300; R = Roots(v, S, n, r); L = (.40 if short else 1.55) * (.75 + .5 * r.random(n)); q0, nn = R.at(v), R.normal(v)
        fr = np.clip((q0[:, 2] - CEN[2]) / .5, 0, 1); side = np.where(q0[:, 0] >= .10, 1, -1); nn = nn + np.stack([side * .9 * fr, .45 * fr, -.8 * fr], 1)
        g = grow(q0, nn, L, r, 30 if not short else 14, lift=1.0, fall=.5 if not short else .3, out=.05 + (.24 if not short else .14) * r.random(n))
        if not short:  # the face stays free and in the light
            low = C.smooth((CEN[1] + .62 - g[..., 1]) / .35); g[..., 2] -= np.clip(g[..., 2] - (CEN[2] + .22), 0, None) * low; g[..., 0] += np.sign(g[..., 0]) * .10 * low
        put(curl(g, (.062 if not short else .05) * (.7 + .6 * r.random(n)), (5 if not short else 2.2) * (.8 + .4 * r.random(n)), r), .026 if not short else .024)
        n = 1800; R = Roots(v, S * C.smooth((v[:, 1] - CEN[1] + .2) / .3), n, r); q0, nn = R.at(v), R.normal(v); fr = np.clip((q0[:, 2] - CEN[2]) / .5, 0, 1)
        put(grow(q0, nn + np.stack([0 * fr, .4 * fr, -.8 * fr], 1), .24 + .14 * r.random(n), r, 6, lift=.5, fall=.4, out=.03), .022)
    elif style == 'afro':
        n = 5200; R = Roots(v, S, n, r); d = R.at(v) - (CEN + np.array([0, -.1, -.05])); d /= np.linalg.norm(d, axis=1)[:, None]
        L = .62 * (.82 + .2 * r.random(n)); t = np.linspace(0, 1, 14)[None, :, None]; q = R.at(v)[:, None] + d[:, None] * t * L[:, None, None]
        put(curl(q, .035, 4.5, r), .019)
    elif style == 'twists':
        n = 460; R = Roots(v, S, n, r); put(curl(grow(R.at(v), R.normal(v), .30 * (.75 + .5 * r.random(n)), r, 12, lift=1.0, fall=.45, out=.05), .018, 3, r), .036 * np.linspace(1, .6, 12))
        fig.scalp = np.maximum(fig.scalp, S * .9)
    elif style in ('locs', 'boxbraids'):
        lo = style == 'locs'; n = 150 if lo else 230; k = 44; R = Roots(v, S, n, r); L = (1.75 if lo else 2.7) * (.85 + .25 * r.random(n))
        g = combed(R.at(v), L, r, k, .03 + .13 * r.random(n))
        s = np.linspace(0, 1, k); bead = 1 + (.12 if lo else .2) * np.sin(s * (70 if lo else 150)); put(g, (.052 if lo else .036) * bead * np.linspace(1, .72, k)); fig.scalp = np.maximum(fig.scalp, S * .9)
    elif style in ('bun', 'chignon', 'manbun'):
        c = CEN + {'bun': np.array([0, .98, -.62]), 'chignon': np.array([0, -.55, -1.12]), 'manbun': np.array([0, .62, -.98])}[style]; R0 = {'bun': .36, 'chignon': .38, 'manbun': .25}[style]
        n, k = 260, 26; a = r.random(n) * 6.28; t = np.linspace(0, 1, k)[None]; tilt = r.normal(0, .45, n)[:, None]; ph = a[:, None] + t * 5.2; rr = R0 * (.12 + .88 * r.random(n) ** .5)[:, None]
        x = rr * np.cos(ph); y = rr * np.sin(ph) * np.cos(tilt); z = rr * np.sin(ph) * np.sin(tilt) + (r.random(n)[:, None] - .5) * R0 * .9
        q = np.stack([x, y * .85, z], 2) + c; put(q, .03)
    elif style in ('waves', 'fingerwaves', 'longm', 'fringe', 'curtain'):
        pass
    return m

def deform(style, p):
    """bends the ready made hair meshes into other cuts (neutral head space)"""
    p = p.copy()
    if style in ('fingerwaves', 'braid', 'pixie', 'bob', 'curtain', 'fringe'): p[:, 0] *= -1  # the parting lies on the side that faces the viewer
    side = {'bob': .60, 'fringe': .56, 'pixie': .50, 'curtain': .50, 'fingerwaves': .40, 'braid': .45}.get(style)
    if side:  # the long front strands move aside, so that both eyes can be seen
        f = C.smooth((p[:, 2] - CEN[2] - .25) / .45) * C.smooth((CEN[1] + .46 - p[:, 1]) / .35); s = np.where(p[:, 0] > -.42, 1, -1); p[:, 0] += s * np.clip(side - p[:, 0] * s, 0, None) * f
    x, y, z = p[:, 0].copy(), p[:, 1].copy(), p[:, 2].copy(); c = CEN
    if style == 'waves':
        d = np.clip((7.5 - y) / 1.6, 0, 1); s = np.sign(x) * np.clip(np.abs(x) / .5, 0, 1); y2 = np.where(y < 6.2, 6.2 - (6.2 - y) * .52, y)
        p[:, 1] = y2; w = np.sin(y2 * 5.2 + z * 1.1) * .13 * d; p[:, 0] += w * (.4 + .6 * np.abs(s)) + s * .16 * d; p[:, 2] += np.cos(y2 * 5.2 + x * 1.5) * .10 * d + .05 * d
    elif style == 'straight':
        p[:, 1] = np.where(y < 6.2, 6.2 - (6.2 - y) * .62, y)
    elif style == 'longm':
        p[:, 1] = np.where(y < 6.4, 6.4 - (6.4 - y) * .24, y); d = np.clip((7.3 - y) / 1.2, 0, 1); p[:, 0] += np.sin(p[:, 1] * 6 + z) * .07 * d; p[:, 2] += np.cos(p[:, 1] * 6 + x) * .06 * d
    elif style == 'fingerwaves':
        q = (p - c); l = np.linalg.norm(q / RAD, axis=1)[:, None]; w = np.sin(y * 9 + np.abs(x) * 2 + z * 1.5) * .055; p = c + q * (1 + w[:, None] / np.maximum(l, .5)) * np.array([.96, 1, .96])
    elif style == 'quiff':
        f = np.clip((z - .35) / .8, 0, 1) * np.clip((y - 7.35) / .4, 0, 1); p[:, 1] += .26 * f; p[:, 2] += .05 * f
    elif style == 'swept':
        f = np.clip((y - 6.9) / .8, 0, 1); p = c + (p - c) * (1 + .07 * f)[:, None]; p[:, 1] += .05 * f
    elif style == 'receding':
        f = np.clip((z - .3) / .9, 0, 1) * np.clip((y - 7.0) / .3, 0, 1); p[:, 2] -= .27 * f; p[:, 1] += .02 * f; p[:, 0] *= 1 - .03 * f
    elif style == 'wavy':
        p[:, 1] += np.sin(x * 8 + z * 7) * .035 * np.clip((y - 7) / .4, 0, 1) + .05 * np.clip((y - 7.3) / .4, 0, 1); p[:, 0] += np.sin(z * 9 + y * 4) * .03
    return p

# ---------------------------------------------------------------- things people wear on the head
def prop_mat(kind):
    return {'metal': lambda: material('metal', {'idC': (0, 1, 0)}, (.18, 1.), .8, coat=.6), 'frame': lambda: material('frame', {'idB': (0, 1, 0), 'idC': (0, 0, 1)}, (.25, .7), .5, coat=.5),
            'cloth': lambda: material('wrap', {'idC': (1, 1, 0)}, (.5, .4), .75), 'patch': lambda: material('patch', {'idB': (0, 1, 0), 'idC': (0, 0, 1)}, (.5, .5), .6),
            'mark': lambda: material('mark', {'idA': (1, 0, 0), 'idC': (1, 0, 0)}, (.6, .1), .7), 'ink': lambda: material('inkmark', {'idA': (1, 0, 0), 'idC': (1, 0, 0)}, (.6, .1), .7)}[kind]()

def loop(c, rx, ry, k=40, z=None, power=2.6):
    a = np.linspace(0, 2 * np.pi, k); s = lambda t: np.sign(t) * np.abs(t) ** (2 / power); return np.stack([c[0] + rx * s(np.cos(a)), c[1] + ry * s(np.sin(a)), np.full(k, c[2]) + (0 if z is None else z(a))], 1)

def wear(fig, p, r, rigid):
    """glasses, earrings, eyepatch, headwrap. rigid(points) puts them on the posed head"""
    v = fig.v; ex = p['extra']; up = []
    eye = {s: v[H.group_verts(f'helper-{s}-eye')].mean(0) for s in 'lr'}
    lobe = {}
    for s in 'lr':
        i, d = H.target(H.LOCAL[f'{s}-ear-lobe-incr']); w = np.linalg.norm(d, axis=1); lobe[s] = (v[i] * w[:, None]).sum(0) / w.sum()
    if 'glasses' in ex:
        m = prop_mat('frame'); z = max(eye['l'][2], eye['r'][2]) + .30
        for s, sg in (('l', 1), ('r', -1)):
            c = np.array([eye[s][0] + sg * .03, eye[s][1] - .03, z]); q = loop(c, .235, .17, z=lambda a: -.05 * np.cos(a) * sg)
            curves('rim', rigid(q)[None], .016, m)
            a = np.array([eye[s][0] + sg * .26, eye[s][1] + .04, z - .05]); b = np.array([lobe[s][0] * 1.02, lobe[s][1] + .42, lobe[s][2] + .02]); t = np.linspace(0, 1, 12)[:, None]
            curves('temple', rigid(a * (1 - t) + b * t + np.array([sg * .05, 0, 0]) * np.sin(t * np.pi))[None], .014, m)
        t = np.linspace(-1, 1, 12); curves('bridge', rigid(np.stack([t * (eye['l'][0] - .2), eye['l'][1] + .02 + .04 * (1 - t * t), np.full(12, z)], 1))[None], .015, m)
    if 'earring' in ex or (p['sex'] == 'w' and p['hair'] not in ('waves', 'straight', 'curls') and r.random() < .75):
        m = prop_mat('metal'); big = p['sex'] == 'w'
        for s, sg in (('l', 1), ('r', -1)):
            if not big and s == 'l': continue
            c = lobe[s] + np.array([sg * .03, -(.13 if big else .05), .02]); a = np.linspace(0, 2 * np.pi, 24); R = .12 if big else .05
            curves('hoop', rigid(np.stack([np.full(24, c[0]), c[1] + R * np.sin(a), c[2] + R * np.cos(a)], 1))[None], .014, m)
    if 'eyepatch' in ex:
        m = prop_mat('patch'); c = eye['l'] + np.array([.01, -.02, .24]); n = 26; a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        ring = [np.concatenate([[c + np.array([0, 0, .03])], np.stack([c[0] + q * .27 * np.cos(a), c[1] + q * .23 * np.sin(a) - .03 * q, c[2] - .09 * q ** 2 - .10 * q * np.clip(np.cos(a), 0, 1)], 1)]) for q in (1.,)][0]
        f = np.array([[0, 1 + i, 1 + (i + 1) % n, 1 + (i + 1) % n] for i in range(n)]); mesh('patch', rigid(ring), f, m, subsurf=1)
        for (a0, b0) in ((c + np.array([-.2, .16, -.03]), CEN + np.array([-.55, .62, .25])), (c + np.array([.24, .05, -.12]), CEN + np.array([.80, .10, 0]))):
            t = np.linspace(0, 1, 14)[:, None]; q = a0 * (1 - t) + b0 * t; d = (q - CEN) / (RAD * np.array([1, 1.02, 1.02])); l = np.linalg.norm(d, axis=1); q = np.where((l < 1.02)[:, None], CEN + d / l[:, None] * RAD * np.array([1, 1.02, 1.02]) * 1.02, q)
            curves('strap', rigid(q)[None], .022, m)
    if p['hair'] == 'headwrap':
        m = prop_mat('cloth'); S = scalp_mask(); keep = S[BF].mean(1) > .3; u, inv = np.unique(BF[keep], return_inverse=True); n = H.normals(v, BF)[u]; q = v[u]
        e = C.smooth((S[u] - .3) / .5); w = e * (.12 + .035 * np.sin(q[:, 1] * 16 + q[:, 0] * 7) + .22 * np.clip((q[:, 1] - CEN[1] - .3) / .6, 0, 1)) + .015; mesh('wrap', rigid(q + n * w[:, None]), inv.reshape(-1, 4), m, subsurf=2)
        n, k = 90, 30; a = r.random(n) * 6.28; t = np.linspace(0, 1, k)[None]; ph = a[:, None] + t * 5; rr = .42 * (.7 + .3 * r.random(n))[:, None]; tl = r.normal(0, .5, n)[:, None]
        q = np.stack([rr * np.cos(ph), .75 * rr * np.sin(ph) * np.cos(tl), rr * np.sin(ph) * np.sin(tl)], 2) + CEN + np.array([.05, 1.32, 0]); s = q.shape; curves('knot', rigid(q.reshape(-1, 3)).reshape(s), .07, m)
