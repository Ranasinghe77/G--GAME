"""Light passes in, noir fashion illustration out. Runs in normal Python with OpenCV."""
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import cv2, numpy as np

def read(folder, name, k):
    i = cv2.imread(f'{folder}/{name}.{k}1.exr', cv2.IMREAD_UNCHANGED)
    if i is None: raise FileNotFoundError(f'{folder}/{name}.{k}1.exr')
    return np.nan_to_num(i[..., [2, 1, 0, 3]] if i.shape[2] == 4 else i[..., ::-1]).astype(np.float32)

def smooth(x, a=0., b=1.):
    x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)

def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255

def lut(*stops):
    """stops = (position, '#rrggbb'), blended in linear light so that the middle stays rich"""
    x = np.linspace(0, 1, 256); p = [s[0] for s in stops]; c = np.array([hexc(s[1]) ** 2.2 for s in stops])
    return (np.stack([np.interp(x, p, c[:, k]) for k in range(3)], 1) ** (1 / 2.2)).astype(np.float32)

def look(t, L):
    f = np.clip(t, 0, 1) * 255; i = f.astype(np.int32); j = np.minimum(i + 1, 255); w = (f - i)[..., None]
    return L[i] * (1 - w) + L[j] * w

# shadow, dusk, half light, light, bright, highlight
SKIN = {
    'porcelain': lut((0, '#1b0d1c'), (.2, '#4a2233'), (.42, '#a45f58'), (.62, '#e2ab92'), (.82, '#f8dcc4'), (1, '#fff6e6')),
    'fair': lut((0, '#1b0c1a'), (.2, '#4b202c'), (.42, '#a65a4a'), (.62, '#e2a381'), (.82, '#f6d2b0'), (1, '#fff1d8')),
    'peach': lut((0, '#1a0c18'), (.2, '#4a2128'), (.42, '#a45c42'), (.62, '#dfa273'), (.82, '#f3cd9f'), (1, '#ffefd0')),
    'olive': lut((0, '#170b17'), (.2, '#402023'), (.42, '#8f5136'), (.62, '#cd915f'), (.82, '#ebc18c'), (1, '#ffe9c2')),
    'tan': lut((0, '#150a15'), (.2, '#3b1c1f'), (.42, '#83462b'), (.62, '#bd7f4c'), (.82, '#e2b078'), (1, '#fcdfb0')),
    'brown': lut((0, '#130914'), (.2, '#33181c'), (.42, '#6f3a24'), (.62, '#a3683c'), (.82, '#d09a64'), (1, '#f6cf9c')),
    'deep': lut((0, '#100812'), (.2, '#29131a'), (.42, '#552b1f'), (.62, '#834c30'), (.82, '#b57c50'), (1, '#eebd8a')),
    'ebony': lut((0, '#0c0711'), (.2, '#1f1019'), (.42, '#3f2120'), (.62, '#66392b'), (.82, '#975f45'), (1, '#dda37a')),
}
HAIR = {
    'black': ('#08070d', '#14121d', '#2b2a3a', '#5a6078'), 'espresso': ('#0e080a', '#25151a', '#4b2e29', '#95694f'), 'brown': ('#120a0b', '#342019', '#6b432b', '#b98a5b'),
    'chestnut': ('#150a0a', '#421d16', '#83412a', '#d08a56'), 'auburn': ('#1a090c', '#551a18', '#9c3a24', '#e88550'), 'copper': ('#210c0a', '#74260f', '#c65a1e', '#ffb264'),
    'honey': ('#1f110c', '#6b431d', '#b98238', '#f6cf82'), 'blond': ('#26170f', '#83602f', '#d0a659', '#fbe6ac'), 'platinum': ('#231c22', '#83767a', '#cfc4ba', '#fffaf0'),
    'pepper': ('#0c0b10', '#2b2a31', '#66666f', '#c4c6cc'), 'silver': ('#17161c', '#565762', '#a3a6af', '#f3f5f8'), 'white': ('#26242a', '#85858c', '#d0d1d4', '#ffffff'),
    'plum': ('#14071a', '#3f1445', '#7d2f7c', '#d883c4'),
}
HAIR = {k: lut((0, a), (.33, b), (.66, c), (1, d)) for k, (a, b, c, d) in HAIR.items()}
IRIS = {'brown': ('#1c0a05', '#7a3d17', '#d18a3e'), 'dark': ('#0d0604', '#3f1f10', '#8a5530'), 'hazel': ('#1a1006', '#7a6320', '#cfb256'), 'green': ('#07150c', '#2f7a4d', '#9be0a0'),
        'blue': ('#060f1e', '#2563a8', '#8fd0ff'), 'grey': ('#0c1016', '#5a6f82', '#c8dbe8'), 'ice': ('#0b1720', '#6aa6bd', '#dcfaff')}
IRIS = {k: lut((0, a), (.5, b), (1, c)) for k, (a, b, c) in IRIS.items()}
LIP_W = ['#a3132f', '#8c1230', '#b3303a', '#7d1a3c', '#a8443f', '#c02f45']
RIM = hexc('#9fd4ff')

def kuwahara(img, r):
    """eight soft sectors: flattens areas like a brush and keeps the edges sharp"""
    if r < 1: return img
    n = 2 * r + 1; y, x = np.mgrid[-r:r + 1, -r:r + 1].astype(np.float32); d = np.sqrt(x * x + y * y); a = np.arctan2(y, x)
    g = np.exp(-(d / (r * .62)) ** 2) * (d <= r + .3)
    num = np.zeros_like(img); den = np.zeros(img.shape[:2], np.float32)
    for k in range(8):
        da = np.abs((a - k * np.pi / 4 + np.pi) % (2 * np.pi) - np.pi)
        w = g * np.clip(1.25 - da / (np.pi / 4), 0, 1); w[r, r] = g[r, r]; w /= w.sum()
        m = cv2.filter2D(img, -1, w, borderType=cv2.BORDER_REPLICATE); v = cv2.filter2D(img * img, -1, w, borderType=cv2.BORDER_REPLICATE) - m * m
        v = np.clip(v, 0, None); v = v.sum(2) if v.ndim == 3 else v
        q = 1 / (1 + (v * 2.2e3) ** 2.); num += m * (q[..., None] if img.ndim == 3 else q); den += q
    return num / (den[..., None] if img.ndim == 3 else den)

def steps(t, n=7, soft=.55):
    """gentle posterising: flat plates of tone with soft borders"""
    f = t * n; i = np.floor(f); w = smooth(f - i, .5 - soft / 2, .5 + soft / 2); return (i + w) / n

def blur(x, s): return cv2.GaussianBlur(x, (0, 0), s) if s > 0 else x

def ink(normal, ids, alpha, px):
    """contour and fold lines from the normals and region borders"""
    n = blur(normal[..., :3], .6 * px); e = np.zeros(n.shape[:2], np.float32)
    for k in range(3): e += cv2.Sobel(n[..., k], cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(n[..., k], cv2.CV_32F, 0, 1) ** 2
    e = np.sqrt(e)
    l = smooth(e, 1.1, 3.0) * .6
    for i in ids:
        s = blur(i, .5 * px); b = np.sqrt(cv2.Sobel(s, cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(s, cv2.CV_32F, 0, 1) ** 2); l = np.maximum(l, smooth(b, .5, 2.2) * .8)
    return np.clip(l, 0, 1)

def tone(key, fill, gain=1., wrap=.16):
    """scene light to a 0..1 drawing tone: deep flat shadow, quick turn, long light plate"""
    k = np.clip(key * gain, 0, None); t = 1 - np.exp(-1.9 * k)
    return np.clip(wrap * np.clip(fill * 1.6, 0, 1) + (1 - wrap * .5) * t, 0, 1)

def head(folder, name, p, seed=0):
    R = lambda k: read(folder, name, k)
    a = R('rgba')[..., 3]; key = R('key')[..., 0]; rim = R('rim')[..., 0]; fill = R('fill')[..., 0]; nor = R('nor') * 2 - 1
    A, B, Cc, T = R('idA'), R('idB'), R('idC'), R('tex')
    h = a.shape[0]; px = h / 1200
    skin, hair, white = A[..., 0], A[..., 1], A[..., 2]; iris, lash, lips = B[..., 0], B[..., 1], B[..., 2]; lashes = Cc[..., 2] * (skin < .5); a = a * np.where(skin > .02, 1 - np.clip(Cc[..., 2] / np.maximum(skin, .02), 0, 1) * np.clip(skin / np.maximum(a, .02), 0, 1), 1)
    woman = p['sex'] == 'w' or p['id'][0] == 'h'
    rs = np.random.default_rng(abs(hash(p['id'])) % 9999 if False else sum(map(ord, p['id'])) * 7)
    un = np.maximum(a, 1e-3)
    k = key / un; f = fill / un; r = rim / un
    k = cv2.bilateralFilter(k.astype(np.float32), 0, .06, 2.2 * px); f = blur(f, 2.5 * px); r = cv2.bilateralFilter(r.astype(np.float32), 0, .08, 1.6 * px)
    dark = {'deep': 1.15, 'ebony': 1.25}.get(p['skin'], 1.)
    t = tone(k, f, 1.35 * dark)
    t = kuwahara(t.astype(np.float32), max(1, round(3 * px))); t = t * .45 + steps(t, 6) * .55
    L = SKIN[p['skin']]
    col = look(t, L)
    # make-up, beard shadow
    lid = T[..., 1] * (skin > .5)
    if woman: col *= 1 - {'deep': .22, 'ebony': .2, 'brown': .3}.get(p['skin'], .36) * np.clip(blur(lid, 1.5 * px), 0, 1)[..., None] * np.array([.75, 1., .8], np.float32)
    beard = blur(T[..., 2] * (skin > .3), 1.2 * px)
    if p['beard'] != 'none':
        dens = {'stubble': .46, 'short': .6, 'full': .8, 'goatee': .6, 'moustache': .6}[p['beard']]
        m = np.clip(beard * dens, 0, .95)[..., None]
        hc = look(np.clip(t * .8 + .05, 0, 1), HAIR[p['color']]); hc = hc * .8 + col * .2 * (1 if p['beard'] != 'stubble' else 1.6)
        col = col * (1 - m) + hc * m
    scalp = blur(T[..., 0] * (skin > .5) * (hair < .5), 1.5 * px)[..., None]
    col = col * (1 - scalp * .8) + look(t * .8, HAIR[p['color']]) * scalp * .8
    marks = Cc[..., 0] * (skin > .3) * (Cc[..., 1] < .5)
    ink_ = 'tattoo' in p['extra']
    mk = np.clip(marks, 0, 1)[..., None]; col = col * (1 - mk) + (col * (hexc('#39424f') if ink_ else hexc('#a8604a') if 'scar' not in p['extra'] else hexc('#d08a7c'))) * mk
    lipc = hexc(LIP_W[int(rs.integers(len(LIP_W)))]) if woman else None
    lm = smooth(blur(lips, .8 * px), .25, .75)[..., None]
    if woman:
        base = look(t, lut((0, '#1c0612'), (.35, '#4a0d20'), (.7, '#%02x%02x%02x' % tuple(int(x * 255) for x in lipc)), (1, '#ff9d92')))
        shine = smooth(k, .75, 1.15)[..., None] * .5
        col = col * (1 - lm * .92) + (base + shine * np.array([1, .8, .75], np.float32)) * lm * .92
    else: col = col * (1 - lm * .45) + col * np.array([.9, .62, .6], np.float32) * lm * .45
    # hair: cards bring the strands, light brings the gloss
    st = T[..., 0]; stn = st / np.maximum(blur(st, 9 * px), .02); stn = np.clip(stn ** 1.5 - .12, .15, 2.)
    ht = np.clip(tone(k, f, 1.15, .12) * (.35 + .55 * stn), 0, 1); ht = kuwahara(ht.astype(np.float32), max(1, round(2 * px))); ht = ht * .5 + steps(ht, 5) * .5
    hcol = look(ht, HAIR[p['color']])
    # eyes
    pat = T[..., 1]
    ey = np.clip(t * 1.15 + .12, 0, 1)
    wcol = look(ey, lut((0, '#1a1220'), (.4, '#6d5a66'), (.75, '#d9ccc8'), (1, '#fffaf2')))
    icol = look(np.clip(pat * (.55 + .6 * ey), 0, 1), IRIS[p['eyes']])
    bcol = look(np.clip(t * .5, 0, 1), HAIR['black' if p['color'] in ('platinum', 'white', 'silver', 'blond', 'pepper', 'plum') and False else p['color']]) * .75
    if p['color'] in ('platinum', 'white', 'silver', 'blond', 'copper', 'honey'): bcol = bcol * .55 + hexc('#3a2418') * .3
    lcol = np.zeros_like(col) + hexc('#0a0610')
    out = np.zeros_like(col); w = np.zeros(a.shape, np.float32)
    metal = np.clip(Cc[..., 1] * (1 - Cc[..., 0]), 0, 1); wrap = np.clip(Cc[..., 1] * Cc[..., 0], 0, 1)
    mcol = look(np.clip(k * .8 + .12, 0, 1), lut((0, '#1c0f08'), (.4, '#8a5a1e'), (.75, '#f0c25a'), (1, '#fffbe0')))
    ccol = look(ht * 1.25, lut((0, '#1d0716'), (.35, '#6d1440'), (.7, '#c93a5b'), (1, '#ffc27a')))
    for m, c in ((metal, mcol), (wrap, ccol), (skin * (1 - wrap), col), (hair, hcol), (white, wcol), (iris, icol), (np.clip(lash - lashes, 0, 1), bcol), (lashes, lcol)): out += c * m[..., None]; w += m
    out /= np.maximum(w, 1e-3)[..., None]
    # rim light, ink, eye glint
    rr = smooth(r, .10, .75) * .85; rr = rr * .5 + steps(rr, 4) * .5
    out = 1 - (1 - np.clip(out, 0, 1)) * (1 - rr[..., None] * RIM * np.where(hair[..., None] > .5, .75, .62))
    l = ink(nor, [np.clip(white + iris, 0, 1)], a, px) * np.clip(1.1 - rr, 0, 1)
    out = out * (1 - .72 * l[..., None]) + hexc('#0c0712') * .72 * l[..., None]
    g = smooth(k, 1.2, 2.2) * smooth(white + iris, .5, .9); out = out * (1 - g[..., None]) + g[..., None]
    # one light in each eye keeps the look alive
    n_, lab, st_, cen = cv2.connectedComponentsWithStats((iris > .5).astype(np.uint8), connectivity=8)
    for i in range(1, n_):
        if st_[i, 4] > 26 * px * px:
            w_, h_ = st_[i, 2], st_[i, 3]; cx, cy = cen[i][0] - .20 * w_, cen[i][1] - .20 * h_; y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32)
            g2 = np.exp(-(((x - cx) ** 2 + (y - cy) ** 2) / (2 * (1.7 * px) ** 2))) * (iris > .2); out = out * (1 - g2[..., None]) + g2[..., None]
    return np.clip(out, 0, 1), a

def save(path, rgb, a, q=82):
    im = (np.dstack([rgb[..., ::-1], a]) * 255 + .5).clip(0, 255).astype(np.uint8); cv2.imwrite(path, im, [cv2.IMWRITE_WEBP_QUALITY, q] if path.endswith('webp') else [])

def body(folder, name):
    """tone and region planes of a dressed body. Colours are added in the app: skin of the person, fabric of the moment"""
    R = lambda k: read(folder, name, k)
    a = R('rgba')[..., 3]; un = np.maximum(a, 1e-3); k = R('key')[..., 0] / un; r = R('rim')[..., 0] / un; f = R('fill')[..., 0] / un; nor = R('nor') * 2 - 1; Cc, T = R('idC'), R('tex')
    h = a.shape[0]; px = h / 1200; skin = np.clip(R('idA')[..., 0], 0, 1); c1, c2, me = (np.clip(Cc[..., i], 0, 1) for i in range(3))
    k = cv2.bilateralFilter(k.astype(np.float32), 0, .06, 2.2 * px); f = blur(f, 2.5 * px); r = cv2.bilateralFilter(r.astype(np.float32), 0, .08, 1.6 * px)
    t = tone(k, f, 1.35); pat = np.where(c1 + c2 > .5, np.clip(T[..., 0], 0, 1), .5); t = np.clip(t * (.62 + .76 * pat), 0, 1); t = np.where(skin > .5, t, blur(t, 1.3 * px))
    t = kuwahara(t.astype(np.float32), max(1, round(3.4 * px))); t = t * .45 + steps(t, 6) * .55
    rr = smooth(r, .10, .75) * .85; rr = rr * .5 + steps(rr, 4) * .5
    l = np.maximum(ink(nor, [c1, c2, skin], a, px), smooth(np.hypot(cv2.Sobel(blur(T[..., 1], .5 * px), cv2.CV_32F, 1, 0), cv2.Sobel(blur(T[..., 1], .5 * px), cv2.CV_32F, 0, 1)), .10, .45) * .8) * np.clip(1.1 - rr, 0, 1)
    return t, rr, l, a, skin, c2, me

def cloth_lut(c):
    c = hexc(c) if isinstance(c, str) else np.asarray(c, np.float32); s = c * .16 + hexc('#140a1c') * .75; hi = 1 - (1 - c) * .52
    return (np.stack([np.interp(np.linspace(0, 1, 256), [0, .3, .62, .85, 1], [s[i] * .8, s[i] * .55 + c[i] * .32, c[i], c[i] * .55 + hi[i] * .45, hi[i]]) for i in range(3)], 1)).astype(np.float32)
METAL = lut((0, '#1c0f08'), (.4, '#8a5a1e'), (.75, '#f0c25a'), (1, '#fffbe0'))

def dress(planes, skin, c1, c2):
    t, r, l, a, s, m2, me = planes; out = look(t, cloth_lut(c1)); out = out * (1 - m2[..., None]) + look(t, cloth_lut(c2)) * m2[..., None]
    out = out * (1 - me[..., None]) + look(np.clip(t * 1.35 + .12, 0, 1), METAL) * me[..., None]; out = out * (1 - s[..., None]) + look(t, SKIN[skin]) * s[..., None]
    out = 1 - (1 - np.clip(out, 0, 1)) * (1 - r[..., None] * RIM * .62); return np.clip(out * (1 - .72 * l[..., None]) + hexc('#0c0712') * .72 * l[..., None], 0, 1)
