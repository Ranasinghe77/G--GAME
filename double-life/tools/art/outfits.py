"""Ten outfits for women and ten for men, cut from shells over the body. Skin is only ever drawn where a neckline or a sleeve ends."""
from bodies import *
S1 = None
def smooth(x, a=0., b=1.): return C.smooth((x - a) / (b - a))

def frame(b):
    r = b.r; X, Y, Z, T = r[:, 0], r[:, 1], r[:, 2], b.T; fz = smooth(b.N[:, 2], -.15, .35); return X, Y, Z, T, fz
def crew(b, r=.66, y=4.82):
    X, Y, Z, T, fz = frame(b); return np.maximum(np.hypot(X, (Z - .2) * .9) - r, y + .2 * (1 - fz) - Y)
def vee(b, y0, k, back=None):
    X, Y, Z, T, fz = frame(b); v = np.where(Y > y0, (np.abs(X) - (Y - y0) * k) / np.hypot(1, k), np.hypot(X, y0 - Y)); return v * fz + (crew(b) if back is None else back) * (1 - fz)
def sleeve(b, t): return np.where(b.T >= 0, (t - b.T) * 4.2, 9.)
def straight(b, y, dip=0., back=None):
    X, Y, Z, T, fz = frame(b); s = y + dip * (np.cos(np.clip(np.abs(X), 0, 1.1) * 5.2) * -.5) - Y; s = s * fz + ((y if back is None else back) - Y) * (1 - fz); return np.minimum(s, .06 - T * 4.2 * (T >= 0) - .3 * smooth(T, 0, .03))
def opening(b, y0, w0, w1):
    """the open front of a jacket: half width w0 at height y0 and below, w1 at the shoulder"""
    X, Y, Z, T, fz = frame(b); w = w0 + (w1 - w0) * np.clip((Y - y0) / (4.95 - y0), 0, 1); v = np.abs(X) - w; return v * fz + crew(b, .60, 4.9) * (1 - fz)
def panel(b, pts, mirror=True):
    """a flat shape on the front, drawn in the front view"""
    X, Y, Z, T, fz = frame(b); d = poly_sd(X, Y, pts)
    if mirror: d = np.maximum(d, poly_sd(-X, Y, pts))
    return np.where(b.N[:, 2] > .02, d, -.3)

def neck(b, y):
    r = b.r; m = (np.abs(r[:, 1] - y) < .09) & (np.abs(r[:, 0]) < 1.0); return np.abs(r[m, 0]).max(), r[m, 2].max(), r[m, 2].min()
def band(b, name, mat, rows, gap=0., n=64, front=0.):
    """rings around the neck: rows = [(radius factor, y in front, y at the back, forward push)]. gap = opening in front in degrees"""
    rx, zf, zb = neck(b, 5.36); zc, rz = (zf + zb) / 2, (zf - zb) / 2; g = np.radians(gap / 2); a = np.linspace(g, 2 * np.pi - g, n); P = []
    for k, yf, yb, push in rows:
        c = (1 + np.cos(a)) / 2; yy = yb + (yf - yb) * c ** 1.5
        if callable(k): k = k(a)
        P.append(np.stack([rx * k * np.sin(a), yy + (push(a) if callable(push) else push), zc + rz * k * np.cos(a) + .12 * (5.36 - yy)], 1))
    P = np.array(P); m = len(rows); f = np.array([(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(m - 1) for j in range(n - 1)] + ([(i * n + n - 1, i * n, (i + 1) * n, (i + 1) * n + n - 1) for i in range(m - 1)] if gap == 0 else []))
    W = np.zeros((m * n, len(H.BONES))); W[:, H.BONES.index('spine01')] = 1
    return mesh(name, b.post(P.reshape(-1, 3), W), f, mat, attrs={'cut': np.ones(m * n), 'ribx': np.tile(a, m) * rx}, subsurf=2)
def shirt_collar(b, mat, gap=26., tip=.55, spread=1.62):
    tipf = lambda a: -tip * np.exp(-((np.minimum(a, 2 * np.pi - a) - np.radians(gap / 2)) / .42) ** 2)
    fr = lambda a: np.exp(-(np.minimum(a, 2 * np.pi - a) / .75) ** 2)
    band(b, 'collar', mat, [(1.10, 5.0, 5.28, 0), (1.09, 5.36, 5.58, 0), (1.15, 5.40, 5.62, 0), (lambda a: 1.20 + (spread - 1.38) * .45 * fr(a), 5.26, 5.46, 0), (lambda a: 1.24 + (spread - 1.38) * fr(a), 5.16, 5.32, tipf)], gap)
def turtleneck(b, mat, top=5.58): band(b, 'neck', mat, [(1.20, 4.94, 5.18, 0), (1.17, 5.10, 5.32, 0), (1.15, 5.26, 5.44, 0), (1.17, top - .04, top + .10, 0), (1.09, top, top + .14, 0), (1.02, top - .06, top + .08, 0)])
def stand(b, mat, gap=9., top=5.5): band(b, 'stand', mat, [(1.17, 4.98, 5.20, 0), (1.14, 5.15, 5.34, 0), (1.12, top, top + .14, 0), (1.05, top, top + .14, 0)], gap)
def lapels(b, p, mat, y0, inner, shape='notch', w=.62):
    """x is measured from the edge of the opening"""
    e = lambda y: inner[0] + (inner[1] - inner[0]) * np.clip((y - y0) / (4.95 - y0), 0, 1); t = 4.98
    pts = {'notch': [(e(y0) - .01, y0), (e(3.6), 3.6), (e(4.2), 4.2), (e(t), t), (e(t) + .34, t + .02), (e(4.62) + .60 * w / .62, 4.56), (e(4.5) + .46 * w / .62, 4.43), (e(4.42) + w + .16, 4.40), (e(4.0) + w * .82, 4.0), (e(3.5) + w * .42, 3.5)],
           'peak': [(e(y0) - .01, y0), (e(4.2), 4.2), (e(t), t), (e(t) + .32, t + .02), (e(4.55) + w * .72, 4.52), (e(4.5) + w * .66, 4.42), (e(4.66) + w + .34, 4.72), (e(4.1) + w + .04, 4.1), (e(3.5) + w * .45, 3.5)],
           'shawl': [(e(y0) - .01, y0), (e(4.2), 4.2), (e(t), t), (e(t) + .34, t + .04), (e(4.5) + w * .95, 4.45), (e(4.0) + w * .92, 4.0), (e(3.4) + w * .55, 3.4)],
           'wide': [(e(y0) - .01, y0), (e(4.2), 4.2), (e(t), t), (e(t) + .46, t + .04), (e(4.6) + w * 1.2, 4.62), (e(4.3) + w * 1.35, 4.28), (e(3.6) + w * .75, 3.6)]}[shape]
    b.layer('lapel', p, panel(b, pts), mat)
def buttons(b, p, pts, mat, r=.045): b.on(p, pts, 'buttons', mat, r, .03, dots=True)
def necklace(b, mat, y=4.62, drop=0, r=.014, pearls=False):
    a = np.linspace(-1, 1, 34); P = np.stack([a * .72, y + (5.10 - y) * (np.cosh(2 * a) - 1) / (np.cosh(2) - 1)], 1); sk = b.r
    if pearls: b.on(sk, P, 'neckl', mat, .05, .05, dots=True)
    else: b.on(sk, P, 'neckl', mat, r, .03)
    if drop: b.on(sk, [(0, y - .06 - .1 * i) for i in range(drop)], 'drop', mat, .045, .05, dots=True)
def tie(b, p, mat, bow=False, loose=False):
    if bow:
        for sg in (1, -1): b.layer('bow', p, panel(b, [(0, 4.88), (sg * .40, 5.05), (sg * .46, 4.88), (sg * .40, 4.69), (0, 4.84)], False), mat)
        b.layer('knot', p + b.N * .05, panel(b, [(-.08, 4.96), (.08, 4.96), (.08, 4.77), (-.08, 4.77)], False), mat); return
    b.layer('tie', p, panel(b, [(-.085, 4.76), (.085, 4.76), (.20, 2.5), (0, 2.2), (-.20, 2.5)], False), mat)
    b.layer('knot', p + b.N * .05, panel(b, [(-.15, 4.99), (.15, 4.99), (.085, 4.73), (-.085, 4.73)], False), mat)

def tee(b, r=.72, y=4.76, t=.22): return np.minimum(crew(b, r, y), sleeve(b, t))
def shoulders(b, amt):
    X, Y, Z, T, fz = frame(b); return amt * smooth(np.abs(X), .8, 1.5) * smooth(Y, 4.2, 4.7) * (1 - smooth(T, .05, .35))

BARE = {}
def dress(b, name):
    w = b.sex == 'w'; X, Y, Z, T, fz = frame(b); BARE.clear(); LAYER[0] = 0; rib = {'ribx': np.where(T >= 0, Y * 1.1 + Z, X * 1.0 + 0 * Y)}
    inf = np.full(len(X), 9.); m1 = lambda *a, **k: cloth('c1', 0, *a, **k); m2 = lambda *a, **k: cloth('c2', 1, *a, **k); mt = cloth('metal', 2, (.2, 1.), sheen=.5, cut=False, fold=.01)
    satin, wool, leather, cotton = (.28, .6), (.75, .15), (.24, .75), (.65, .2)
    def top(sd): BARE['sd'] = sd
    def jacket(mat, off, y0, inner, tl=.98, pad=.12, inside=None):
        p = b.shell(off, 9, pad=pad); sd = np.minimum(opening(b, y0, *inner), sleeve(b, tl)); b.layer('jacket', p, sd, mat); return p, sd
    def shirt(mat, y0=4.9, k=.2, off=.035, collar=True, gap=20., tl=.95, tip=.5, sp=1.62):
        p = b.shell(off, 5); sd = np.minimum(vee(b, y0, k), sleeve(b, tl)); b.layer('shirt', p, sd, mat)
        if collar: shirt_collar(b, mat, gap, tip, sp)
        return p, sd
    if w:
        if name == 'evening':
            p = b.shell(.03, 8); sd = straight(b, 4.10, .16, 3.5); b.layer('gown', p, sd, m1(satin, fold=.3, scale=1.5)); b.layer('edge', p + b.N * .03, np.minimum(sd, .055 - sd), m2(satin, fold=.05)); top(sd); necklace(b, mt, 4.60, 3)
        elif name == 'cocktail':
            p = b.shell(.03, 6); sd = np.minimum(vee(b, 3.72, .62, straight(b, 3.8)), 9); sd = np.where(T >= .0, -.3, np.minimum(sd, 1.16 - np.abs(X) + .5 * smooth(-(Y - 4.3), 0, .5) * 3)); b.layer('dress', p, sd, m1((.3, .8), sequins, .12)); top(sd); necklace(b, mt, 4.72, 1, .014)
        elif name == 'suit':
            p0 = b.shell(.03, 6); s0 = straight(b, 4.02, .06); b.layer('top', p0, s0, m2(satin, fold=.15)); p, sd = jacket(m1(wool, fold=.16), .10, 2.9, (.10, .72)); lapels(b, p + b.N * .05, m1(wool, fold=.06), 2.9, (.10, .72), 'peak', .56); top(np.maximum(s0, sd)); necklace(b, mt, 4.66, 0, .016); buttons(b, p, [(.16, 2.8)], mt, .06)
        elif name == 'open':
            p, sd = shirt(m1(satin, fold=.3, scale=1.8), 3.95, .42, .06, True, 58., .93, .42, 1.75); buttons(b, p, [(0, 3.72), (0, 3.3), (0, 2.88)], mt, .032); b.on(p, [(.0, y) for y in np.linspace(3.9, 2.4, 12)], 'placket', m1(satin), .012, .012); top(sd); necklace(b, mt, 4.55, 1, .014)
        elif name == 'leather':
            p0 = b.shell(.025, 6); s0 = tee(b, .8, 4.55, .05); b.layer('top', p0, s0, m2(cotton, fold=.1)); p, sd = jacket(m1(leather, fold=.3, scale=2.6, sheen=.35), .09, 2.6, (.34, .78), pad=.06); lapels(b, p + b.N * .05, m1(leather, fold=.1, sheen=.35), 2.6, (.34, .78), 'wide', .52); top(np.maximum(s0, sd))
            for sg in (1, -1): b.on(p, [(sg * (.36 + .03 * i), 2.6 + .16 * i) for i in range(9)], 'zip', mt, .022, .055)
            b.on(p, [(-1.0, 3.5), (-.95, 3.42), (-.62, 3.3)], 'zip2', mt, .02, .05); buttons(b, p, [(.95, 4.45), (-.95, 4.45)], mt, .035)
        elif name == 'coat':
            p0 = b.shell(.03, 6); s0 = tee(b, .78, 4.6); b.layer('top', p0, s0, m2(cotton, fold=.1)); p, sd = jacket(m1((.6, .25), fold=.26, scale=1.6), .16, 3.2, (.06, .74), pad=.08); lapels(b, p + b.N * .06, m1((.6, .25), fold=.08), 3.2, (.06, .74), 'wide', .60); top(np.maximum(s0, sd))
            band(b, 'up', m1((.6, .25), fold=.08), [(1.55, 4.75, 5.12, 0), (1.42, 5.0, 5.36, 0), (1.52, 5.2, 5.60, 0), (1.74, 5.1, 5.42, 0)], 84.); buttons(b, p, [(.42, 3.1), (-.30, 3.1), (.42, 2.75), (-.30, 2.75)], mt, .055); b.layer('belt', p + b.N * .06, np.where(T < 0, .13 - np.abs(Y - 2.45), -.3), m2(leather, fold=.05))
        elif name == 'knit':
            p = b.shell(.10, 12); sd = np.minimum(4.34 + .12 * smooth(np.abs(X), .6, 1.7) - Y, sleeve(b, 1.0)); b.layer('knit', p, sd, m1((.85, .1), ribs(26), .22), extra=rib); b.layer('fold', p + b.N * .07, np.minimum(sd, .42 - sd), m1((.85, .1), ribs(26), .1), extra=rib); top(sd); necklace(b, mt, 4.68, 1, .014)
        elif name == 'uniform':
            p = b.shell(.06, 7, pad=.08); sd = np.minimum(crew(b, .5, 5.05), sleeve(b, .97)); b.layer('tunic', p, sd, m1(wool, fold=.12)); stand(b, m2(satin, fold=.02), 14, 5.42); top(sd)
            buttons(b, p, [(sg * (.26 + .05 * i), 2.7 + .42 * i) for i in range(5) for sg in (1, -1)], mt, .06); b.layer('epaulette', p + b.N * .06, np.where((np.abs(X) > .95) & (T < .12), .20 - np.abs(Z - .28), -.3) * 1., m2(satin, fold=.03)); b.on(p, [(0, y) for y in np.linspace(4.75, 2.4, 14)], 'seam', m2(satin), .02, .02); b.layer('cuff', p + b.N * .04, np.where(T > .5, np.minimum((.98 - T) * 4.2, (T - .88) * 4.2), -.3), m2(satin, fold=.03))
        elif name == 'stage':
            p = b.shell(.035, 6); sd = straight(b, 4.06, .20, 3.7); b.layer('corset', p, sd, m1((.25, .9), sequins, .06)); b.layer('edge', p + b.N * .04, np.minimum(sd, .16 - sd), m2(satin, fold=.03)); top(sd); gl = b.shell(.018, 1); b.layer('glove', gl, np.where(T >= 0, (T - .36) * 4.2, -.3), m2(satin, fold=.10)); necklace(b, mt, 4.70, 0, .03, True)
            BARE['glove'] = .38
            for i, sg in enumerate((1, -1)): b.on(p, [(sg * x, 4.02 - .55 * x * x) for x in np.linspace(.05, .75, 10)], 'trim', mt, .02, .05)
        else:  # street
            p0 = b.shell(.03, 6); s0 = tee(b, .74, 4.70); b.layer('tee', p0, s0, m2(cotton, fold=.16)); p, sd = jacket(m1((.4, .4), fold=.34, scale=1.9), .15, 2.5, (.36, .62), pad=.02); top(np.maximum(s0, sd)); band(b, 'rib', m1((.8, .1), ribs(30), .05), [(1.52, 4.70, 5.08, 0), (1.36, 4.98, 5.30, 0), (1.40, 5.10, 5.42, 0), (1.52, 5.02, 5.34, 0)], 70.)
            for sg in (1, -1): b.on(p, [(sg * (.38 + .02 * i), 2.5 + .22 * i) for i in range(10)], 'zip', mt, .02, .05)
    else:
        if name in ('evening', 'suit'):
            ps, s0 = shirt(m2(cotton, fold=.05), 4.95, .1, .03, True, 16., .97, .28 if name == 'evening' else .36, 1.46); tux = name == 'evening'
            tie(b, ps + b.N * .05, m1(satin, fold=.03), bow=tux) if tux else tie(b, ps + b.N * .05, m2(satin, fold=.04) if False else cloth('tie', 0, satin, fold=.05))
            p, sd = jacket(m1(wool, fold=.14), .11, 2.75, (.06, .74), pad=.16); lapels(b, p + b.N * .05, m1(satin if tux else wool, fold=.04), 2.75, (.06, .74), 'peak' if tux else 'notch', .62); top(np.full(len(X), 1.))
            if tux: buttons(b, ps, [(0, 4.35), (0, 4.0), (0, 3.65)], mt, .03)
            b.layer('square', p + b.N * .05, panel(b, [(1.02, 3.98), (1.42, 4.02), (1.36, 4.18), (1.24, 4.10), (1.12, 4.2)], False), m2(satin, fold=.02)); buttons(b, p, [(.07, 2.72)], mt, .05)
        elif name == 'cocktail':
            ps, s0 = shirt(m2(satin, fold=.14), 4.0, .26, .03, True, 46., .97, .42, 1.7); p, sd = jacket(m1((.45, .5), fold=.18, scale=1.5), .11, 2.75, (.08, .80), pad=.14); lapels(b, p + b.N * .05, m1(satin, fold=.04), 2.75, (.08, .80), 'shawl', .58); top(np.maximum(s0, -9)); BARE['sd'] = np.maximum(s0, sd); buttons(b, p, [(.08, 2.72)], mt, .05)
        elif name == 'open':
            p, sd = shirt(m1(cotton, fold=.26, scale=1.9), 3.80, .30, .06, True, 54., .60, .46, 1.78); b.layer('roll', p + b.N * .05, np.where(T > .3, np.minimum((.63 - T) * 4.2, (T - .54) * 4.2), -.3), m1(cotton, fold=.1)); buttons(b, p, [(0, 3.5), (0, 3.1), (0, 2.7)], mt, .035); b.on(p, [(0, y) for y in np.linspace(3.76, 2.4, 12)], 'placket', m1(cotton), .014, .012); top(sd)
        elif name == 'leather':
            p0 = b.shell(.03, 6); s0 = tee(b, .70, 4.78); b.layer('tee', p0, s0, m2(cotton, fold=.14)); p, sd = jacket(m1(leather, fold=.3, scale=2.4, sheen=.35), .11, 2.5, (.42, .70), pad=.06); lapels(b, p + b.N * .05, m1(leather, fold=.08, sheen=.35), 2.6, (.42, .70), 'wide', .50); top(np.maximum(s0, sd))
            for sg in (1, -1): b.on(p, [(sg * (.44 + .02 * i), 2.55 + .18 * i) for i in range(10)], 'zip', mt, .022, .055)
            b.on(p, [(-1.35, 3.6), (-1.2, 3.52), (-.85, 3.42)], 'zip2', mt, .02, .05); buttons(b, p, [(1.05, 4.5), (-1.05, 4.5)], mt, .035)
        elif name == 'coat':
            p0 = b.shell(.05, 6); s0 = tee(b, .74, 4.72); b.layer('knit', p0, s0, m2((.85, .1), fold=.1)); band(b, 'scarf', m2((.85, .1), fold=.2, scale=3), [(1.62, 4.45, 5.05, 0), (1.55, 4.75, 5.25, .02), (1.35, 5.02, 5.45, 0), (1.12, 5.16, 5.5, 0), (1.04, 5.02, 5.4, 0)]); p, sd = jacket(m1((.7, .2), fold=.24, scale=1.5), .18, 2.9, (.14, .84), pad=.12); lapels(b, p + b.N * .06, m1((.7, .2), fold=.06), 2.9, (.14, .84), 'wide', .62); top(np.full(len(X), 1.))
            band(b, 'up', m1((.7, .2), fold=.08), [(1.78, 4.8, 5.12, 0), (1.66, 5.05, 5.36, 0), (1.70, 5.2, 5.58, 0), (1.92, 5.1, 5.40, 0)], 96.); buttons(b, p, [(.40, 2.85), (-.26, 2.85)], mt, .055)
        elif name == 'knit':
            p = b.shell(.09, 10); sd = np.minimum(crew(b, .55, 5.0), sleeve(b, .99)); mm = m1((.85, .1), ribs(24), .16); b.layer('knit', p, sd, mm, extra=rib); turtleneck(b, cloth('tn', 0, (.85, .1), ribs(34), .05)); top(np.full(len(X), 1.))
        elif name == 'uniform':
            p = b.shell(.07, 7, pad=.12); sd = np.minimum(crew(b, .55, 5.05), sleeve(b, .97)); b.layer('tunic', p, sd, m1(wool, fold=.12)); stand(b, m2(satin, fold=.02), 12, 5.42); top(np.full(len(X), 1.))
            buttons(b, p, [(sg * (.30 + .06 * i), 2.7 + .42 * i) for i in range(5) for sg in (1, -1)], mt, .065); b.layer('epaulette', p + b.N * .06, np.where((np.abs(X) > 1.15) & (T < .10), .24 - np.abs(Z - .25), -.3) * 1., m2(satin, fold=.03)); b.on(p, [(0, y) for y in np.linspace(4.75, 2.4, 14)], 'seam', m2(satin), .02, .02); b.layer('cuff', p + b.N * .04, np.where(T > .5, np.minimum((.98 - T) * 4.2, (T - .88) * 4.2), -.3), m2(satin, fold=.03))
        elif name == 'stage':
            ps, s0 = shirt(m2(satin, fold=.24, scale=1.8), 3.9, .28, .06, True, 50., .93, .44, 1.7); pw = b.shell(.10, 8); sv = np.where(T >= .0, -.3, np.minimum(np.minimum(vee(b, 3.0, .46, crew(b, .7, 4.9)), 1.45 - np.abs(X)), 9)); b.layer('vest', pw, sv, m1(satin, sequins, .08)); buttons(b, pw, [(0, 2.85), (0, 2.6)], mt, .045); top(s0); b.layer('garter', ps + b.N * .03, np.where(T > .1, .07 - np.abs(T - .30) * 4.2, -.3), m1(satin))
            for sg in (1, -1): b.on(ps, [(sg * (.30 + .10 * np.sin(i * .5)), 4.95 - .13 * i) for i in range(8)], 'tieend', m1(satin), .05, .05)
        else:  # street
            p0 = b.shell(.035, 6); s0 = tee(b, .72, 4.76); b.layer('tee', p0, s0, m2(cotton, fold=.18)); p, sd = jacket(m1((.75, .15), fold=.3, scale=1.8), .15, 2.5, (.34, .60), pad=.03); top(np.maximum(s0, sd)); band(b, 'hood', m1((.8, .1), fold=.2, scale=3), [(1.70, 4.50, 5.05, 0), (1.62, 4.80, 5.32, 0), (1.72, 5.0, 5.50, 0), (1.98, 4.86, 5.36, 0), (2.02, 4.6, 5.1, 0)], 64.)
            for sg in (1, -1): b.on(p, [(sg * (.36 + .02 * i), 2.5 + .2 * i) for i in range(11)], 'zip', mt, .018, .05); b.on(p, [(sg * (.46 + .01 * i), 4.6 - .14 * i) for i in range(8)], 'cord', m2(cotton), .025, .05)
    BARE.setdefault('tl', None)

def bare(b, name):
    """where skin may be drawn: above the neckline and beyond the sleeve, nothing else"""
    X, Y, Z, T, fz = frame(b); sd = BARE['sd']; torso = np.where(T < 0, np.where(Y > 3.4, .30 - sd, -.3), 0)
    sl = {'open': .60 if b.sex == 'm' else .93, 'evening': -.1 if b.sex == 'w' else .97, 'cocktail': -.1 if b.sex == 'w' else .97, 'stage': -.1 if b.sex == 'w' else .93, 'leather': .98}.get(name, .97)
    torso = np.maximum(torso, np.minimum(np.minimum(Y - 4.86, .86 - np.hypot(X, Z - .2)), 9)); arm = np.maximum((T - sl) * 4.2 + .10, .25 - sd)
    if sl < 0: arm = np.maximum(arm, np.abs(X) - 1.06); torso = np.maximum(torso, np.abs(X) - 1.10)
    if 'glove' in BARE: torso = np.where(T > .3, -.3, torso)
    if 'glove' in BARE: arm = np.minimum(arm, (BARE['glove'] - T) * 4.2)
    return np.where(T >= 0, arm, torso)
