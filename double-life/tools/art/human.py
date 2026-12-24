"""Shapes, expressions, poses and fitted clothes for the drawn cast.
Geometry comes from the open MakeHuman / MPFB data set (see fetch-figures.sh).
Everything here is plain numpy, so it runs inside Blender and outside of it."""
import gzip, json, os, re
import numpy as np

ROOT = os.environ.get('FIGURES', '/opt/figures')
MP = f'{ROOT}/anny/anny/data/mpfb2'
FU = f'{ROOT}/anny/anny/data/faceunits01/targets/faceunits'
MH = f'{ROOT}/mh/usr/share/makehuman/data'
CACHE = f'{ROOT}/cache'
os.makedirs(CACHE, exist_ok=True)

# ---------------------------------------------------------------- base mesh
def _load_base():
    f = f'{CACHE}/base.npz'
    if not os.path.exists(f):
        v, vt, faces, uvs, grp, names = [], [], [], [], [], []
        g = -1
        for line in open(f'{MP}/3dobjs/base.obj'):
            p = line.split()
            if not p: continue
            if p[0] == 'v': v.append([float(x) for x in p[1:4]])
            elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
            elif p[0] == 'g':
                if p[1] not in names: names.append(p[1])
                g = names.index(p[1])
            elif p[0] == 'f':
                q = [x.split('/') for x in p[1:]]
                if len(q) == 3: q.append(q[2])
                faces.append([int(x[0]) - 1 for x in q]); uvs.append([int(x[1]) - 1 for x in q]); grp.append(g)
        np.savez(f, v=np.array(v), vt=np.array(vt), f=np.array(faces), fuv=np.array(uvs), g=np.array(grp), names=np.array(names))
    d = np.load(f)
    return {k: d[k] for k in d.files}

BASE = _load_base()
NAMES = [str(n) for n in BASE['names']]
def group_faces(name): return np.nonzero(BASE['g'] == NAMES.index(name))[0]
def group_verts(name): return np.unique(BASE['f'][group_faces(name)])

# ---------------------------------------------------------------- targets
_tcache = {}
def target(path):
    """(indices, deltas) of a .target file"""
    if path in _tcache: return _tcache[path]
    f = path if os.path.exists(path) else path + '.gz'
    if not os.path.exists(f): raise FileNotFoundError(path)
    op = gzip.open if f.endswith('.gz') else open
    idx, d = [], []
    for line in op(f, 'rt'):
        p = line.split()
        if len(p) < 4 or line[0] == '#': continue
        idx.append(int(p[0])); d.append([float(p[1]), float(p[2]), float(p[3])])
    _tcache[path] = (np.array(idx, int), np.array(d, float).reshape(-1, 3))
    return _tcache[path]

def add(v, path, w):
    if abs(w) < 1e-4: return
    i, d = target(path)
    v[i] += d * w

LOCAL = {}
for sub in ('head', 'eyes', 'mouth', 'nose', 'chin', 'cheek', 'forehead', 'eyebrows', 'ears', 'neck', 'torso', 'arms', 'hands', 'hip', 'stomach', 'pelvis'):
    for fn in os.listdir(f'{MP}/targets/{sub}'):
        if '.target' in fn: LOCAL[fn.split('.target')[0]] = f'{MP}/targets/{sub}/{fn.split(".target")[0]}.target'

PAIRS = [('incr', 'decr'), ('up', 'down'), ('forward', 'backward'), ('out', 'in'), ('convex', 'concave'), ('uncompress', 'compress')]
def local(v, name, w):
    """name like 'nose-scale-horiz' with a signed weight, 'eye-scale' does both sides"""
    if abs(w) < 1e-4: return
    names = [name] if not name.startswith(('eye-', 'cheek-')) else [f'l-{name}', f'r-{name}']
    for n in names:
        if n in LOCAL: add(v, LOCAL[n], w); continue
        for a, b in PAIRS:
            if f'{n}-{a}' in LOCAL or f'{n}-{b}' in LOCAL:
                t = f'{n}-{a}' if w > 0 else f'{n}-{b}'
                if t in LOCAL: add(v, LOCAL[t], abs(w))
                break
        else: raise KeyError(name)

def macro(sex, age, race=(1, 0, 0), muscle=.5, weight=.5, height=0., prop=0.):
    """MakeHuman's macro model. race = caucasian, asian, african. height -1..1, prop 0..1 (ideal)"""
    v = BASE['v'].copy()
    old = min(max((age - 25) / 65, 0), 1)
    ages = {'young': 1 - old, 'old': old}
    mus = {'minmuscle': max(0, 1 - 2 * muscle), 'averagemuscle': 1 - abs(2 * muscle - 1), 'maxmuscle': max(0, 2 * muscle - 1)}
    wei = {'minweight': max(0, 1 - 2 * weight), 'averageweight': 1 - abs(2 * weight - 1), 'maxweight': max(0, 2 * weight - 1)}
    s = 'male' if sex == 'm' else 'female'
    m = f'{MP}/targets/macrodetails'
    for a, wa in ages.items():
        if wa <= 0: continue
        for r, wr in zip(('caucasian', 'asian', 'african'), race): add(v, f'{m}/{r}-{s}-{a}.target', wa * wr)
        for mu, wm in mus.items():
            for we, ww in wei.items():
                w = wa * wm * ww
                if w <= 0: continue
                add(v, f'{m}/universal-{s}-{a}-{mu}-{we}.target', w)
                h = 'maxheight' if height > 0 else 'minheight'
                if height: add(v, f'{m}/height/{s}-{a}-{mu}-{we}-{h}.target', w * abs(height))
                if prop: add(v, f'{m}/proportions/{s}-{a}-{mu}-{we}-idealproportions.target', w * prop)
    return v

def face_unit(v, name, w): add(v, f'{FU}/{name}.target', w)

# ---------------------------------------------------------------- clothes, hair, brows, lashes
def load_clo(path):
    """a MakeHuman .mhclo with its mesh"""
    d = os.path.dirname(path)
    clo = {'scale': {}, 'ref': [], 'w': [], 'd': [], 'del': []}
    mode = None
    for line in open(path, errors='replace'):
        p = line.split()
        if not p or p[0].startswith('#'): continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): clo['scale']['xyz'.index(p[0][0])] = (int(p[1]), int(p[2]), float(p[3])); continue
        if p[0] == 'obj_file': clo['obj'] = p[1]; continue
        if p[0] == 'material': clo['mat'] = p[1]; continue
        if p[0] == 'verts': mode = 'v'; continue
        if p[0] in ('weights', 'delete_verts'): mode = p[0]; continue
        if mode == 'v':
            if not re.match(r'^-?\d+$', p[0]): mode = None; continue
            if len(p) == 1: clo['ref'].append([int(p[0])] * 3); clo['w'].append([1, 0, 0]); clo['d'].append([0, 0, 0])
            else:
                clo['ref'].append([int(x) for x in p[:3]]); clo['w'].append([float(x) for x in p[3:6]])
                clo['d'].append([float(x) for x in p[6:9]] if len(p) >= 9 else [0, 0, 0])
        elif mode == 'delete_verts':
            q = [x for x in p]
            i = 0
            while i < len(q):
                if i + 2 < len(q) and q[i + 1] == '-': clo['del'] += list(range(int(q[i]), int(q[i + 2]) + 1)); i += 3
                else: clo['del'].append(int(q[i])); i += 1
    for k in ('ref', 'w', 'd'): clo[k] = np.array(clo[k])
    n = np.load(f'{d}/{clo["obj"].replace(".obj", ".npz")}', allow_pickle=True)
    clo['vt'] = n['texco']; clo['f'] = n['fvert'].astype(int); clo['fuv'] = n['fuvs'].astype(int); clo['n'] = len(n['coord']); clo['dir'] = d
    return clo

def fit(clo, v):
    s = np.ones(3)
    for ax, (a, b, den) in clo['scale'].items(): s[ax] = abs(v[a, ax] - v[b, ax]) / den
    return (v[clo['ref']] * clo['w'][:, :, None]).sum(1) + clo['d'] * s

# ---------------------------------------------------------------- skeleton
RIG = json.load(open(f'{MP}/rigs/standard/rig.default.json'))
RIG = RIG.get('bones', RIG)
_w = json.load(open(f'{MP}/rigs/standard/weights.default.json'))
_w = _w.get('weights', _w)
BONES = list(RIG)
def _weights():
    W = np.zeros((len(BASE['v']), len(BONES)), np.float32)
    for b, l in _w.items():
        if b in RIG:
            for i, w in l: W[int(i), BONES.index(b)] = w
    s = W.sum(1); W[s > 0] /= s[s > 0][:, None]
    W[s == 0, BONES.index('head') if 'head' in RIG else 0] = 1
    return W
WEIGHTS = _weights()

def joint(v, spec):
    if 'cube_name' in spec and spec.get('strategy', 'CUBE') == 'CUBE' and spec['cube_name'] in NAMES: return v[group_verts(spec['cube_name'])].mean(0)
    if 'vertex_indices' in spec and spec['vertex_indices']: return v[spec['vertex_indices']].mean(0)
    if 'vertex_index' in spec: return v[spec['vertex_index']]
    return np.array(spec['default_position'])

def rot(axis, deg):
    a = np.asarray(axis, float); a = a / np.linalg.norm(a); t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K

def pose_matrices(v, pose):
    """pose = {bone: [(axis, degrees), ...]} in world axes, applied around the bone's head, children follow"""
    M = {}
    def mat(b):
        if b in M: return M[b]
        p = RIG[b].get('parent') or ''
        P = mat(p) if p in RIG else np.eye(4)
        L = np.eye(4)
        if b in pose:
            h = joint(v, RIG[b]['head'])
            if isinstance(pose[b], np.ndarray): R = pose[b]
            else:
                R = np.eye(3)
                for ax, deg in pose[b]: R = rot(ax, deg) @ R
            L[:3, :3] = R; L[:3, 3] = h - R @ h
        M[b] = P @ L
        return M[b]
    return np.stack([mat(b) for b in BONES])

def aim(a, b):
    """the smallest rotation that turns direction a into direction b"""
    a = np.asarray(a, float) / np.linalg.norm(a); b = np.asarray(b, float) / np.linalg.norm(b); c = np.cross(a, b); s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-7 else rot(c, np.degrees(np.arctan2(s, a @ b)))

def skin(points, W, M):
    T = np.einsum('ij,jkl->ikl', W, M)
    return np.einsum('ikl,il->ik', T[:, :3, :3], points) + T[:, :3, 3]

def normals(v, f):
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    n = np.cross(b - a, c - a)
    if f.shape[1] == 4: n = n + np.cross(c - a, v[f[:, 3]] - a)
    out = np.zeros_like(v)
    for k in range(f.shape[1]): np.add.at(out, f[:, k], n)
    l = np.linalg.norm(out, axis=1); l[l == 0] = 1
    return out / l[:, None]
