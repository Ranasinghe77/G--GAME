"""One person: skin, eyes, brows, lashes, hair and beard."""
from render import *

EYE = {'brown': .33, 'dark': .2, 'hazel': .5, 'green': .6, 'blue': .72, 'grey': .7, 'ice': .9}
BROWS_W = ['eyebrow005', 'eyebrow007', 'eyebrow009', 'eyebrow012']
BROWS_M = ['eyebrow001', 'eyebrow012', 'eyebrow011', 'eyebrow008']
STYLE = {  # mesh, bend, drawn strands, painted scalp, short fur
    'slick': ('short04',), 'swept': ('short04', 'swept'), 'eyepatch': ('short04', 'swept'), 'receding': ('short04', 'receding'), 'sidepart': ('short01',), 'quiff': ('short01', 'quiff'),
    'wavy': ('short01', 'wavy'), 'tousled': ('short02',), 'undercut': ('short02', '', '', .55), 'curtain': ('short03', 'curtain'), 'long': ('long01', 'longm'), 'fade': (None, '', '', .85, .055), 'buzz': (None, '', '', .7, .05),
    'locs': (None, '', 'locs', .8), 'twists': (None, '', 'twists', .8), 'bald': (None,), 'curlsm': (None, '', 'curlsm', .8), 'manbun': ('cap', '', 'manbun', .5),
    'bob': ('bob01', 'bob'), 'fringe': ('bob02', 'fringe'), 'fingerwaves': ('bob01', 'fingerwaves'), 'waves': ('long01', 'waves'), 'straight': ('long01', 'straight'), 'braid': ('braid01', 'braid'), 'pixie': ('short03', 'pixie'), 'ponytail': ('ponytail01',),
    'afro': (None, '', 'afro', .8), 'shaved': (None, '', '', .7, .035), 'chignon': ('cap', '', 'chignon', .5), 'bun': ('cap', '', 'bun', .5), 'boxbraids': (None, '', 'boxbraids', .8), 'curls': (None, '', 'curls', .8), 'headwrap': (None,),
}

def card_alpha(path, gain=1.6):
    return lambda nt: math(nt, 'MINIMUM', math(nt, 'MULTIPLY', img_node(nt, path).outputs['Alpha'], gain), 1.)
def card_tex(path, scale=1.):
    def f(nt, p):
        i = img_node(nt, path); b = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(i.outputs['Color'], b.inputs[0])
        return combine(nt, math(nt, 'MULTIPLY', b.outputs[0], scale))
    return f

def clo_part(path, base, W, M, shift, name, ids, gloss, subsurf=0, texscale=1., gain=1.6, bend=None, only=None):
    c = H.load_clo(path); v = H.fit(c, base)
    if bend: v = bend(v)
    if only is not None:
        k = only(v, c); c['f'], c['fuv'] = c['f'][k], c['fuv'][k]
    w = np.einsum('ij,ijk->ik', c['w'], W[c['ref']])
    s = w.sum(1); w = w / np.where(s == 0, 1, s)[:, None]
    pv = H.skin(v, w, M) + shift
    png = [f for f in os.listdir(c['dir']) if f.endswith('.png') and 'normal' not in f and '_ao' not in f][0]
    m = material(name, ids, gloss, alpha=card_alpha(f'{c["dir"]}/{png}', gain), tex=card_tex(f'{c["dir"]}/{png}', texscale))
    o = mesh(name, pv, c['f'], m, c['vt'], c['fuv'], subsurf=subsurf)
    return o, c, w

class Figure:
    def __init__(self, p, head_yaw=0., tilt=0., nod=0., yaw=24.):
        self.p = p; self.v, self.g = C.shape(p['id'])
        pose = {'root': [((0, 1, 0), yaw)], 'neck01': [((0, 1, 0), head_yaw * .4)], 'neck02': [((0, 1, 0), head_yaw * .3)],
                'head': [((0, 1, 0), head_yaw * .3), ((0, 0, 1), tilt), ((1, 0, 0), nod)]}
        self.M = H.pose_matrices(self.g, pose); self.scalp = np.zeros(len(self.v))
        n = H.skin(self.g, H.WEIGHTS, self.M)[C.NECK].mean(0)
        self.shift = np.array([0, 5.5, .3]) - n
        # hair and props are made for one standing height, the head bone carries them to the real one
        self.dy = (self.v[C.TOP].mean(0) - C.TOPREF) if len(C.TOP) else np.zeros(3)
    def posed(self, v): return H.skin(v, H.WEIGHTS, self.M) + self.shift
    def head(self, pts):
        m = self.M[H.BONES.index('head')]; return pts @ m[:3, :3].T + m[:3, 3] + self.shift

def cap_only(v, c):
    """the ponytail mesh without its tail"""
    par = np.arange(c['n'])
    for _ in range(60):
        m = par[c['f']].min(1); q = par.copy(); np.minimum.at(q, c['f'].ravel(), np.repeat(m, 4))
        if (q == par).all(): break
        par = q
    low = np.full(c['n'], 99.); np.minimum.at(low, par, v[:, 1]); return low[par[c['f'][:, 0]]] > v[:, 1].max() - 2.35

def build(s, p, job, fo, eyeballs):
    import hair as A
    r = C.rng_for('look' + p['id']); w = p['sex'] == 'w'
    fig = Figure(p, head_yaw=-10 + r.uniform(-4, 4), tilt=(4 if w else -2) + r.uniform(-2, 2), nod=r.uniform(-1, 3), yaw=28. if w else 24.)
    v0 = fig.v; faces = H.group_faces('body'); F = H.BASE['f'][faces]; UV = H.BASE['fuv'][faces]
    # head centre follows the person, so that strands wrap the real skull
    top = v0[C._body][:, 1].max(); A.CEN[:] = [0, top - .96, v0[C.SKULL][:, 2].mean()]; A.RAD[:] = [np.abs(v0[C.SKULL][:, 0]).max() * .99, 1.0, np.ptp(v0[C.SKULL][:, 2]) / 2 * 1.0]
    style = {'curls': 'curls' if w else 'curlsm', 'bun': 'bun' if w else 'manbun'}.get(p['hair'], p['hair'])
    card, bend, drawn, paint, fur = (STYLE[style] + (None,) * 5)[:5]
    fig.scalp = A.scalp_mask() * (paint or 0); parts, live = [], []
    if drawn: A.strands(fig, drawn, r)
    if fur: A.Fur(fig, v0, A.scalp_mask(), 26000, fur, r, A.hair_mat('furhair', scale=.5), lay=(0, -.2, .35), spread=.25, radius=.008, k=3, power=1.5)
    if card:
        n = 'ponytail01' if card == 'cap' else card
        off = np.array([0, top - 7.98, 0]); bf = (lambda q: A.deform(bend, q - off) + off) if bend else None
        only = cap_only if card == 'cap' else (lambda q, c: q[c['f'], 1].mean(1) > top - .78) if style == 'undercut' else None
        clo_part(f'{H.MH}/hair/{n}/{n}.mhclo', v0, H.WEIGHTS, fig.M, fig.shift, 'hair', {'idA': (0, 1, 0)}, (.38, .5), subsurf=1, bend=bf, only=only)
    k = p['beard']; bm = C.beard_mask(p)
    if k in ('short', 'full', 'goatee', 'moustache'):
        n, L, lay = {'short': (15000, .06, (0, -.7, .15)), 'full': (17000, .12, (0, -1.3, .25)), 'goatee': (9000, .09, (0, -.9, .2)), 'moustache': (5000, .10, (0, -.9, .3))}[k]
        live.append(A.Fur(fig, v0, bm, n, L, r, A.hair_mat('beard', scale=.5), lay=lay, spread=.3, radius=.0085, k=4, power=1.3))
    e = p['extra']; lm = C.LM
    if 'freckles' in e:
        m = C.smooth((.62 - np.abs(C._b[:, 0])) / .2) * C.smooth((C._b[:, 1] - lm['nose'][1] + .02) / .15) * C.smooth((lm['brow'][1] - .28 - C._b[:, 1]) / .12) * C.smooth((C._b[:, 2] - .7) / .3) * (1 - C.smooth(C.LID * 3)) * (np.isin(np.arange(len(v0)), C._body))
        live.append(A.Decal(fig, v0, A.Roots(v0, m, 130, r), A.prop_mat('mark'), .0085 * np.ones(2), False))
    if 'beautymark' in e: live.append(A.Decal(fig, v0, A.Nearest(v0, [v0[C.LIPV].mean(0) + np.array([.27, .11, .2])]), A.prop_mat('mark'), .017 * np.ones(2), False, .006))
    if 'scar' in e:
        t = np.linspace(0, 1, 14)[:, None]; eb = v0[H.group_verts('helper-r-eye')].mean(0); a, b = (eb + np.array([-.06, .42, .4]), eb + np.array([-.20, -.50, .3])) if p['id'] == 'm10' else (eb + np.array([-.2, -.22, .3]), eb + np.array([-.02, -.72, .4]))
        live.append(A.Decal(fig, v0, A.Nearest(v0, a * (1 - t) + b * t), A.prop_mat('mark'), .013 * np.sin(np.linspace(.35, np.pi - .35, 14)), True, .004))
    if 'tattoo' in e:
        n0 = v0[C.NECK].mean(0); t = np.linspace(0, 1, 16)
        for q in range(4):
            a = -2.2 + .0 * t; x = -.44 - .10 * q * .4 + .05 * np.sin(t * 6.3 + q); y = n0[1] - .28 + .62 * t + .03 * q; z = n0[2] + .30 - .13 * q + .05 * np.sin(t * 9 + q * 2)
            live.append(A.Decal(fig, v0, A.Nearest(v0, np.stack([x, y, z], 1)), A.prop_mat('ink'), .011 * np.ones(16), True, .004))
    yc = C.ylow(fig.g); keep = v0[F, 1].mean(1) > yc + .1; fade = C.smooth((fig.posed(v0)[:, 1] - 5.60) / .22)
    skinmat = material('skin', {'idA': (1, 0, 0), 'idC': lambda nt: combine(nt, 0, 0, attr(nt, 'nofade')), 'idB': lambda nt: combine(nt, 0, 0, attr(nt, 'lips'))}, (.42, .35), .72, tex=lambda nt, b: combine(nt, attr(nt, 'scalp'), attr(nt, 'lid'), attr(nt, 'beard')))
    skin_o = mesh('skin', fig.posed(v0), F[keep], skinmat, H.BASE['vt'], UV[keep], {'lips': C.LIPS, 'lid': C.LID, 'beard': bm, 'scalp': fig.scalp, 'nofade': 1 - fade}, subsurf=2)
    mesh('hold', fig.posed(fig.g), F[~keep], material('hold', {}, holdout=True), subsurf=1)
    # eyes
    ev, ef, ang, phi = eyeballs(fig.posed(v0), np.array([0., 6.4, 17.]))
    iris = np.clip((.56 - ang) / .03, 0, 1); pupil = np.clip((ang - .24) / .04, 0, 1); ring = np.clip((.55 - ang) / .1, 0, 1); streak = .75 + .25 * np.sin(phi * 13 + 3 * np.sin(phi * 5))
    eyem = material('eye', {'idA': lambda nt: combine(nt, 0, 0, math(nt, 'SUBTRACT', 1., attr(nt, 'iris'))), 'idB': lambda nt: combine(nt, attr(nt, 'iris'))}, (.08, .5), .85, coat=1., tex=lambda nt, b: combine(nt, 0, attr(nt, 'pat')))
    eye_o = mesh('eye', ev, ef, eyem, attrs={'iris': iris, 'pat': pupil * (.35 + .65 * ring) * streak * (.6 + .8 * np.clip((ang - .2) / .3, 0, 1))})
    # brows and lashes
    bn = (BROWS_W if w else BROWS_M)[int(r.integers(4))]
    parts.append(clo_part(f'{H.MH}/eyebrows/{bn}/{bn}.mhclo', v0, H.WEIGHTS, fig.M, fig.shift, 'brow', {'idB': (0, 1, 0)}, (.6, .1), gain=(.85 + .5 * p['f'][6]) if w else 1.3 + p['f'][6]))
    ln = 'eyelashes02' if w else 'eyelashes01'
    parts.append(clo_part(f'{H.MH}/eyelashes/{ln}/{ln}.mhclo', v0, H.WEIGHTS, fig.M, fig.shift, 'lash', {'idB': (0, 1, 0), 'idC': (0, 0, 1)}, (.6, .1), gain=1.7 if w else 1.1))
    A.wear(fig, p, r, fig.head)
    for ex in job['expr']:
        if ex == 'mask': mask_layer(s, fo, p, fig, v0, r, A); continue
        v = C.express(v0.copy(), ex, sex=p['sex']); pv = fig.posed(v); move(skin_o, pv)
        gaze = {'sad': (-1.6, 4.2, 17.), 'worried': (2.6, 6.6, 17.), 'soft': (0, 6.1, 17.), 'smirk': (0, 6.4, 17.)}.get(ex, (0., 6.4, 17.))
        move(eye_o, eyeballs(pv, np.array(gaze))[0])
        for o, c, cw in parts: move(o, H.skin(H.fit(c, v), cw, fig.M) + fig.shift)
        for x in live: x.update(v)
        shoot(s, fo, f'{p["id"]}_{ex}')

def mask_layer(s, fo, p, fig, v0, r, A):
    from bodies import CC, poly_sd
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVES') and o.data.materials: o.data.materials[0] = material('gone', {}, holdout=True)
    F = A.BF; c = v0[F].mean(1); eye = {q: v0[H.group_verts(f'helper-{q}-eye')].mean(0) for q in 'lr'}; ey = (eye['l'][1] + eye['r'][1]) / 2; ex = (eye['l'][0] - eye['r'][0]) / 2; k = (np.abs(c[:, 1] - ey) < .85) & (c[:, 2] > eye['l'][2] - .75) & (np.abs(c[:, 0]) < .98)
    u, inv = np.unique(F[k], return_inverse=True); f = inv.reshape(-1, 4); n = H.normals(v0, F)[u]; q = v0[u] + n * .055; a = CC(f, len(u)); b = CC(a.out, a.m); d = CC(b.out, b.m)
    for _ in range(3): pass
    w0 = v0[u]; fine = lambda x: d(b(a(x))); P = fine(q); N = fine(n); X, Y = np.abs(P[:, 0]), P[:, 1] - ey; w = p['sex'] == 'w'
    kind = int(r.integers(3)); up = (.34, .52, .42)[kind]; tip = (.50, .72, .38)[kind] if w else (.36, .40, .34)[kind]
    pts = [(-.02, up * .72), (.24, up * .92), (.55, up * 1.02), (.86, tip), (.82, .02), (.62, -.26), (.34, -.33), (.14, -.24), (.09, -.36 if kind == 1 else -.20), (-.02, -.40 if kind == 1 else -.16)]
    hole = 1 - np.hypot((X - ex - .03) / .245, (Y - .015 - .10 * (X - ex)) / .135); sd = np.minimum(poly_sd(X, Y, pts), -hole * .16); band = lambda t, z: np.minimum(sd, t - sd)
    at = {'cut': sd, 'ribx': X}; al = lambda nt: math(nt, 'GREATER_THAN', attr(nt, 'cut'), 0.)
    mesh('mask', fig.head(P + N * .012), d.out[sd[d.out].max(1) > -.02], material('mask', {'idB': (0, 1, 0), 'idC': (0, 0, 1)}, (.3, .6), .7, alpha=al, coat=.4), attrs=at)
    mesh('trim', fig.head(P + N * .03), d.out[sd[d.out].max(1) > -.02], material('trim', {'idC': (0, 1, 0)}, (.25, 1.), .8, alpha=al), attrs={'cut': band(.030, 0)})
    shoot(s, fo, f'{p["id"]}_mask')
