"""Dressed bodies, three builds per sex: blender -b --factory-startup -P bodies.py -- jobs.json (jobs = [{sex, build, outfit, pose, out}])"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render import *
import hair as A, stage as G
from hair import curves, balls

NY = 5.5
LAYER = [0]
def poly_sd(px, py, pts):
    """signed distance to a polygon, positive inside"""
    P = np.asarray(pts, float); d = np.full(px.shape, 1e9); ins = np.zeros(px.shape, bool)
    for a, b in zip(P, np.roll(P, -1, 0)):
        e = b - a; w = np.stack([px - a[0], py - a[1]], -1); t = np.clip((w @ e) / (e @ e), 0, 1); q = w - t[..., None] * e; d = np.minimum(d, np.hypot(q[..., 0], q[..., 1]))
        c = (a[1] > py) != (b[1] > py)
        with np.errstate(divide='ignore', invalid='ignore'): x = (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]
        ins ^= c & (px < x)
    return np.where(ins, d, -d)

def arms(g, pose, sex):
    """directions of upper and lower arms, before the body turns"""
    P = {'stand': (((.20, -1, -.02), (.08, -1, .30)), ((-.24, -1, -.10), (-.12, -1, .18))),
         'cross': (((.20, -.93, .42), (-.90, .10, .42)), ((-.20, -.93, .36), (.92, -.02, .52))),
         'hand': (((.52, -.80, -.22), (-.62, -.70, .30)), ((-.16, -.94, .34), (.66, .52, .56)))}[pose]
    out = {}
    for s, (u, l) in zip(('L', 'R'), P):
        J = {k: H.joint(g, H.RIG[f'{k}.{s}']['head']) for k in ('upperarm01', 'lowerarm01', 'wrist')}
        R = H.aim(J['lowerarm01'] - J['upperarm01'], u); out[f'upperarm01.{s}'] = R
        l0 = J['wrist'] - J['lowerarm01']; out[f'lowerarm01.{s}'] = H.aim(l0, R.T @ np.asarray(l, float))
        sg = 1 if s == 'L' else -1; drop = {'stand': 7, 'cross': 3, 'hand': 5 if s == 'L' else -2}[pose]; out[f'clavicle.{s}'] = [((0, 0, 1), -sg * drop)]
        for f in range(1, 6):
            for k in range(1, 4):
                b = f'finger{f}-{k}.{s}'; h, t = (H.joint(g, H.RIG[b][e]) for e in ('head', 'tail'))
                if f == 1: continue
                ax = H.joint(g, H.RIG[f'finger2-1.{s}']['head']) - H.joint(g, H.RIG[f'finger5-1.{s}']['head'])
                out[b] = [(ax * sg, {'stand': 14, 'cross': 10, 'hand': 26}[pose] * (1 if k > 1 else .7))]
    return out

class CC:
    """one Catmull-Clark step as index arrays, usable on any per-vertex data"""
    def __init__(self, F, n):
        self.n, self.F = n, F; k = len(F); e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]); s = np.sort(e, 1)
        key = s[:, 0].astype(np.int64) * n + s[:, 1]; u, inv = np.unique(key, return_inverse=True); self.E = np.stack([u // n, u % n], 1); self.ef = inv; self.fi = np.tile(np.arange(k), 4)
        self.cnt = np.bincount(inv, minlength=len(u)); ei = inv.reshape(4, k); fp = n + np.arange(k); ep = n + k + ei
        self.out = np.concatenate([np.stack([F[:, i], ep[i], fp, ep[(i + 3) % 4]], 1) for i in range(4)]); self.m = n + k + len(u)
        self.val = np.maximum(np.bincount(F.ravel(), minlength=n), 1); self.bd = np.zeros(n, bool); self.bd[self.E[self.cnt < 2].ravel()] = True
    def __call__(self, x):
        flat = x.ndim == 1; x = x[:, None] if flat else x; f = x[self.F].mean(1); es = np.zeros((len(self.E), x.shape[1]), x.dtype); np.add.at(es, self.ef, f[self.fi]); mid = (x[self.E[:, 0]] + x[self.E[:, 1]]) / 2
        e = np.where((self.cnt == 2)[:, None], (mid * 2 + es) / 4, mid); Q = np.zeros_like(x); np.add.at(Q, self.F.ravel(), np.repeat(f, 4, 0)); R = np.zeros_like(x); c = np.zeros(self.n)
        np.add.at(R, self.E.ravel(), np.repeat(mid, 2, 0)); np.add.at(c, self.E.ravel(), 1); n = self.val[:, None]; v = (Q / n + 2 * R / np.maximum(c, 1)[:, None] + (n - 3) * x) / n
        v = np.where(self.bd[:, None] | (n < 3), x, v); o = np.concatenate([v, f, e]); return o[:, 0] if flat else o

class Body:
    def __init__(self, sex, build, pose):
        self.sex, self.build = sex, build; self.g = C.body(sex, build); n = self.g[C.NECK].mean(0); self.o = np.array([0, NY, .3]) - n
        r0 = self.g + self.o; self.r0 = r0            # neutral pose, neck at a fixed point
        yaw = 28. if sex == 'w' else 24.; p = arms(self.g, pose, sex); p['root'] = [((0, 1, 0), yaw)]
        self.M = H.pose_matrices(self.g, p); self.shift = np.array([0, NY, .3]) - H.skin(self.g, H.WEIGHTS, self.M)[C.NECK].mean(0)
        self.F0 = H.BASE['f'][H.group_faces('body')]; T = np.full(len(r0), -.25)
        for s in 'LR':
            a, b, c = (H.joint(self.g, H.RIG[f'{k}.{s}']['head']) + self.o for k in ('upperarm01', 'lowerarm01', 'wrist')); sg = 1 if s == 'L' else -1
            la, lb = np.linalg.norm(b - a), np.linalg.norm(c - b); ta = (r0 - a) @ (b - a) / la; tb = (r0 - b) @ (c - b) / lb
            t = np.where(tb > 0, la + tb, ta) / (la + lb); m = r0[:, 0] * sg > .9; m &= (H.WEIGHTS[:, [i for i, x in enumerate(H.BONES) if x.endswith('.' + s) and ('arm' in x or 'wrist' in x or 'finger' in x or 'metacarp' in x)]].sum(1) > .25)
            T[m] = np.maximum(t[m], 0)
        # the part that can carry cloth, twice refined
        k = (r0[self.F0, 1].mean(1) > .6) & (r0[self.F0, 1].mean(1) < 5.95); u, inv = np.unique(self.F0[k], return_inverse=True); self.u = u; F = inv.reshape(-1, 4); n0 = H.normals(r0, self.F0)
        self.Fc = F; self.rc, self.Nc = r0[u], n0[u]; self.c1 = CC(F, len(u)); self.c2 = CC(self.c1.out, self.c1.m); self.F = self.c2.out; self.use = np.nonzero(H.WEIGHTS[u].max(0) > 0)[0]
        fine = self.fine = lambda x: self.c2(self.c1(x)); self.r = fine(self.rc); N = fine(self.Nc); self.N = N / np.linalg.norm(N, axis=1)[:, None]; self.T = fine(T[u]); self.W = fine(H.WEIGHTS[u][:, self.use]); self.W /= self.W.sum(1)[:, None]
        E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]), 1), axis=0); self.E = E; self.deg = np.bincount(E.ravel(), minlength=len(u)).astype(float); self.T0 = T
        self.used = np.ones(len(self.r), bool)
    def post0(self, p): return H.skin(p - self.o, H.WEIGHTS, self.M) + self.shift
    def post(self, p, W=None): return H.skin(p - self.o, self.W if W is None else W, self.M[self.use] if W is None else self.M) + self.shift
    def lap(self, x):
        s = np.zeros_like(x); np.add.at(s, self.E[:, 0], x[self.E[:, 1]]); np.add.at(s, self.E[:, 1], x[self.E[:, 0]]); return s / np.maximum(self.deg, 1)[:, None]
    def shell(self, off, relax=6, tight=.6, pad=0.):
        """cloth over the body: keeps its distance, forgets the small forms underneath"""
        X, Y = np.abs(self.rc[:, 0]), self.rc[:, 1]; off = off + pad * C.smooth((X - .8) / .7) * C.smooth((Y - 4.2) / .5) * (1 - C.smooth((self.T0[self.u] - .05) / .3)); p = self.rc + self.Nc * off[:, None]
        for _ in range(relax): p = p * .35 + self.lap(p) * .65; d = ((p - self.rc) * self.Nc).sum(1); p = p + self.Nc * np.clip(off * tight - d, 0, None)[:, None]
        return self.fine(p)
    def layer(self, name, p, sd, mat, sub=0, extra=None):
        """sd = signed distance on the neutral body: the cloth is where it is positive"""
        F = self.F; sd = np.minimum(sd, 5.46 - self.r[:, 1]); k = sd[F].max(1) > -.02; at = {'cut': sd}; at.update(extra or {}); return mesh(name, self.post(p), F[k], mat, attrs=at)
    def on(self, p, pts, name, mat, radius, lift=.02, dots=False):
        """lines or dots lying on a shell p, given by points of the neutral front view (x, y) or (x, y, z)"""
        F = self.F; c = p[F].mean(1); n = self.N[F].mean(1); out = []; front = n[:, 2] > -.1
        for q in pts:
            q = np.asarray(q, float); d = np.where(front, np.hypot(c[:, 0] - q[0], c[:, 1] - q[1]), 9) if len(q) == 2 else np.linalg.norm(c - q, axis=1)
            i = np.argpartition(d, 4)[:4]; w = 1 / (d[i] + .01); w /= w.sum(); pos = (c[i] * w[:, None]).sum(0); nn = (n[i] * w[:, None]).sum(0); W = np.einsum('i,ijk->k', w, self.W[F[i]])
            out.append(H.skin((pos + nn / np.linalg.norm(nn) * lift - self.o)[None], (W / W.sum())[None], self.M[self.use])[0] + self.shift)
        out = np.array(out)
        if dots: return balls(name, out, radius, mat)
        for _ in range(2): out[1:-1] = (out[:-2] + 2 * out[1:-1] + out[2:]) / 4
        return curves(name, out[None], radius, mat)

def cloth(name, which, gloss=(.55, .3), pattern=None, fold=.25, scale=2.2, sheen=0., cut=True):
    """which: 0 main cloth, 1 second cloth, 2 metal"""
    ids = {'idC': tuple(1. if i == which else 0. for i in range(3))}; LAYER[0] += 1; lay = (LAYER[0] * 3 % 8) / 8 + .06
    m = material(name, ids, gloss, .72, alpha=(lambda nt: math(nt, 'GREATER_THAN', attr(nt, 'cut'), 0.)) if cut else None, tex=lambda nt, p: combine(nt, pattern(nt) if pattern else .5, lay), coat=sheen)
    nt = m.node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); g = nt.nodes.new('ShaderNodeNewGeometry')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.1, 1., .55); mp.inputs['Rotation'].default_value = (0, .6, 0); nt.links.new(g.outputs['Position'], mp.inputs['Vector'])
    no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 2.5; no.inputs['Distortion'].default_value = .9; nt.links.new(mp.outputs[0], no.inputs['Vector'])
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = min(1, fold * 2); b.inputs['Distance'].default_value = fold; nt.links.new(no.outputs['Fac'], b.inputs['Height'])
    if pattern:
        b2 = nt.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .35; b2.inputs['Distance'].default_value = .02; nt.links.new(pattern(nt), b2.inputs['Height']); nt.links.new(b.outputs[0], b2.inputs['Normal']); b = b2
    nt.links.new(b.outputs[0], p.inputs['Normal']); return m

def sequins(nt):
    v = nt.nodes.new('ShaderNodeTexVoronoi'); g = nt.nodes.new('ShaderNodeNewGeometry'); v.inputs['Scale'].default_value = 17.; nt.links.new(g.outputs['Position'], v.inputs['Vector']); s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(v.outputs['Color'], s.inputs[0]); return s.outputs[0]
def ribs(freq=20.):
    def f(nt):
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'ribx'; return math(nt, 'ADD', math(nt, 'MULTIPLY', math(nt, 'SINE', math(nt, 'MULTIPLY', a.outputs['Fac'], freq)), .28), .5)
    return f

def run():
    import outfits as O
    for job in json.load(open(sys.argv[sys.argv.index('--') + 1])):
        s = setup(100, 100, job.get('samples', 32)); G.camera(s, job.get('h', 1200)); G.lights(); fo = outputs(s, job['out'])
        b = Body(job['sex'], job['build'], job['pose']); O.dress(b, job['outfit'])
        # the neck and the hands, and an invisible head that throws its shadow on them
        v0 = b.post0(b.r0); Y0 = b.r0[:, 1]; up = Y0[b.F0].min(1) > 5.62; v = b.post(b.r)
        m = material('skin', {'idA': (1, 0, 0)}, (.42, .35), .72, alpha=lambda nt: math(nt, 'GREATER_THAN', attr(nt, 'cut'), 0.)); keep = np.minimum(O.bare(b, job['outfit']), 5.90 - b.r[:, 1]); k = keep[b.F].max(1) > 0
        mesh('skin', v, b.F[k], m, attrs={'cut': keep})
        hd = mesh('shade', v0, b.F0[Y0[b.F0].min(1) > 5.9], material('shade', {}), subsurf=1); hd.visible_camera = False
        q = np.array([0, 1.45, .0]) + v0[C.NECK].mean(0); a, bb = np.meshgrid(np.linspace(0, np.pi, 14), np.linspace(0, 2 * np.pi, 24, endpoint=False), indexing='ij'); e = np.stack([.9 * np.sin(a) * np.cos(bb), 1.12 * np.cos(a), 1.02 * np.sin(a) * np.sin(bb)], -1).reshape(-1, 3) + q
        f = [(i * 24 + j, i * 24 + (j + 1) % 24, (i + 1) * 24 + (j + 1) % 24, (i + 1) * 24 + j) for i in range(13) for j in range(24)]; hh = mesh('skull', e, np.array(f), material('shade2', {}), subsurf=1); hh.visible_camera = False
        shoot(s, fo, f'{job["sex"]}_{job["build"]}_{job["outfit"]}_{job["pose"]}')
if __name__ == "__main__": run()
