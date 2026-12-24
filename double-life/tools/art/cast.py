"""Turns the traits in src/art/people.ts into mesh shapes. Traits in, vertex positions out."""
import json, zlib
import numpy as np
import human as H

PEOPLE = {p['id']: p for p in json.load(open(f'{H.CACHE}/people.json'))}

RACE = {'porcelain': (1, 0, 0), 'fair': (1, 0, 0), 'peach': (.9, .1, 0), 'olive': (.75, .1, .15), 'tan': (.6, .15, .25),
        'brown': (.45, .2, .35), 'deep': (.1, .05, .85), 'ebony': (0, 0, 1)}
BUILD = {  # muscle, weight, height
    'slim': (.45, .32, .1), 'athletic': (.68, .42, .15), 'broad': (.78, .62, .15), 'soft': (.4, .68, 0),
    'curvy': (.45, .55, 0), 'petite': (.42, .36, -.35), 'tall': (.5, .38, .5)}
# bodies are shared: three per sex, so that ten outfits in three poses stay small
GROUP = {'m': {'slim': 'slim', 'tall': 'slim', 'athletic': 'athletic', 'broad': 'broad', 'soft': 'broad'},
         'w': {'slim': 'slim', 'tall': 'slim', 'petite': 'slim', 'athletic': 'athletic', 'curvy': 'curvy'}}

def rng_for(pid): return np.random.default_rng(zlib.crc32(('face' + pid).encode()))

def body(sex, build, age=30, race=(.8, .1, .1)):
    mu, we, _ = BUILD[build]
    return H.macro(sex, age, race, mu, we, 0, .75)

def shape(pid):
    """neutral face of one person on the body of his or her group"""
    p = PEOPLE[pid]
    sex = p['sex']; f = p['f']; r = rng_for(pid)
    race = RACE[p['skin']]
    if f[7] >= .4: race = (.15, .85, 0)
    mu, we, he = BUILD[p['build']]
    v = H.macro(sex, p['age'] * (.94 if sex == 'w' else 1), race, mu, we * .8 + .1, 0, .9)
    jaw, flen, nlen, nwid, lip, eye, brow, tilt = f
    w = sex == 'w'
    L = lambda n, x: H.local(v, n, x)
    # what the traits say
    L('chin-width', jaw * .8 - (.35 if w else -.15))
    if jaw > 0: L('head-square', jaw * .6)
    else: L('head-invertedtriangular', -jaw * .5)
    L('head-oval', .25 if w else .1)
    L('head-scale-vert', flen * .6)
    L('chin-height', flen * .4 + (.0 if w else .15))
    L('nose-scale-vert', nlen * .7 - (.1 if w else 0))
    L('nose-scale-depth', nlen * .3 - (.15 if w else 0))
    L('nose-scale-horiz', nwid * .5 - (.35 if w else .1))
    L('nose-nostrils-width', nwid * .3 - .1)
    L('mouth-upperlip-volume', lip * .7 + (.3 if w else 0)); L('mouth-lowerlip-volume', lip * .7 + (.35 if w else .05))
    L('mouth-scale-vert', lip * .4 + (.1 if w else 0)); L('mouth-cupidsbow', .3 if w else .1)
    L('eye-scale', eye * .5 + (.35 if w else .1)); L('eye-corner2', tilt * .6 + (.2 if w else 0))
    L('eye-height2', .15 if w else -.05)
    L('eyebrows-trans', .45 if w else .15); L('eyebrows-angle', .25 if w else -.2); L('mouth-angles', .22)
    # what makes a face glamorous
    L('cheek-bones', .55 if w else .4); L('cheek-inner', -.15 if w else -.25)
    L('chin-prominent', .1 if w else .35); L('head-fat', -.25 if w else -.2)
    L('eye-bag', -.4 if p['age'] < 45 else .1)
    # what makes it his or hers alone
    for n, s in (('nose-hump', .35), ('nose-point', .4), ('nose-point-width', .35), ('nose-curve', .35), ('nose-base', .3), ('nose-width2', .3),
                 ('chin-cleft', .5), ('chin-triangle', 0), ('chin-prognathism', .2), ('chin-jaw-drop', .3), ('cheek-volume', .35), ('cheek-trans', .4),
                 ('forehead-scale-vert', .35), ('forehead-nubian', .3), ('forehead-temple', .3), ('mouth-scale-horiz', .45), ('mouth-angles', .25),
                 ('mouth-trans', .0), ('mouth-philtrum-volume', .3), ('eye-trans', .0), ('eye-height1', .3), ('eye-height3', .3), ('eye-eyefold-angle', .5),
                 ('eyebrows-angle', .5), ('head-scale-horiz', .3), ('head-scale-depth', .2)):
        if s: L(n, float(np.clip(r.normal(0, .55), -1, 1)) * s)
    # the neck and everything below belongs to the group body, so that head and body pictures meet exactly
    g = body(sex, GROUP[sex][p['build']])
    pin = lambda x: x[NECK].mean(0)
    v = v + (pin(g) - pin(v))
    t = smooth((v[:, 1] - ylow(g) - .22) / .55)[:, None]
    front = v[:, 2] > pin(v)[2] - 5
    return np.where(front[:, None], g * (1 - t) + v * t, v), g

def smooth(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)

_b = H.BASE['v']; _body = H.group_verts('body')
NECK = _body[(np.abs(_b[_body, 1] - 5.95) < .12) & (np.abs(_b[_body, 0]) < .8)]
def ylow(g): return g[NECK, 1].mean() - .3

X = {  # face units per expression; L and R are added by name
    'calm': {'browInnerUp': .1, 'mouthSmile': .06},
    'smile': {'mouthSmile': .62, 'cheekSquint': .4, 'eyeSquint': .25, 'mouthDimple': .2, 'browOuterUp': .12, 'mouthUpperUp': .12},
    'smirk': {'mouthSmileLeft': .8, 'mouthDimpleLeft': .4, 'mouthSmileRight': .12, 'cheekSquintLeft': .35, 'eyeSquint': .3, 'browOuterUpLeft': .5, 'browDownRight': .3, 'mouthLeft': .12},
    'cold': {'browDown': .35, 'eyeSquint': .3, 'eyeBlink': .12, 'mouthPress': .4, 'mouthFrown': .18, 'mouthRollUpper': .15},
    'angry': {'browDown': 1., 'noseSneer': .55, 'eyeSquint': .45, 'mouthFrown': .35, 'mouthPress': .45, 'mouthUpperUp': .15, 'jawForward': .2},
    'worried': {'browInnerUp': .95, 'mouthFrown': .35, 'eyeWide': .18, 'mouthStretch': .3, 'mouthShrugUpper': .1},
    'shocked': {'eyeWide': .85, 'browInnerUp': .7, 'browOuterUp': .85, 'jawOpen': .3, 'mouthFunnel': .2},
    'soft': {'eyeBlink': .2, 'mouthSmile': .32, 'browInnerUp': .3, 'cheekSquint': .15, 'mouthDimple': .1},
    'sad': {'browInnerUp': .9, 'mouthFrown': .55, 'eyeBlink': .28, 'mouthShrugLower': .35},
    'intense': {'browDown': .55, 'eyeSquint': .35, 'eyeBlink': .1, 'mouthPress': .12, 'jawOpen': .035},
}
# men keep heavier, lower brows: lift them where the mood is warm or open
X_M = {'calm': {'browInnerUp': .42, 'browOuterUp': .10}, 'smile': {'browInnerUp': .55, 'browOuterUp': .25, 'mouthSmile': .85}, 'soft': {'browInnerUp': .80, 'mouthSmile': .45}, 'worried': {'browInnerUp': 1.35}, 'sad': {'browInnerUp': 1.35}, 'shocked': {'browInnerUp': 1.15}, 'smirk': {'browInnerUp': .2}}
def express(v, name, strength=1., sex='w'):
    for u, w in {**X[name], **(X_M.get(name, {}) if sex == 'm' else {})}.items():
        both = not (u.endswith(('Left', 'Right')) or u in ('browInnerUp', 'jawOpen', 'jawForward', 'mouthFunnel', 'mouthPucker', 'mouthRollUpper', 'mouthRollLower', 'mouthShrugUpper', 'mouthShrugLower', 'mouthClose', 'mouthLeft', 'mouthRight'))
        for s in (('Left', 'Right') if both else ('',)): H.face_unit(v, u + s, w * strength)
    return v

# region masks from the way the targets move the skin
def _mask(names, lo, hi):
    m = np.zeros(len(_b))
    for n in names:
        i, d = H.target(H.LOCAL[n]); q = np.zeros(len(_b)); q[i] = np.linalg.norm(d, axis=1); m = np.maximum(m, q / q.max())
    return smooth((m - lo) / (hi - lo))
LIPS = _mask(['mouth-lowerlip-volume-incr', 'mouth-upperlip-volume-incr'], .22, .5)
_lm = lambda n: (lambda i, d: (_b[i] * np.linalg.norm(d, axis=1)[:, None]).sum(0) / np.linalg.norm(d, axis=1).sum())(*H.target(H.LOCAL[n]))
LM = {'nose': _lm('nose-base-up'), 'brow': _lm('eyebrows-trans-up'), 'chin': _lm('chin-prominent-incr')}
LIPV = np.nonzero(LIPS > .5)[0]
SKULL = _body[(_b[_body, 1] > _b[_body, 1].max() - 1.0) & (np.abs(_b[_body, 0]) < .95)]
TOP = np.zeros(0, int); TOPREF = np.zeros(3)
LID = _mask([f'{s}-eye-{t}' for s in 'lr' for t in ('eyefold-up', 'eyefold-convex')], .15, .8)

def beard_mask(p):
    """where a beard grows, on the androgynous base face"""
    if p['beard'] == 'none': return np.zeros(len(_b))
    lm = lambda n: (lambda i, d: (_b[i] * np.linalg.norm(d, axis=1)[:, None]).sum(0) / np.linalg.norm(d, axis=1).sum())(*H.target(H.LOCAL[n]))
    chin, nose = lm('chin-prominent-incr'), lm('nose-base-up')
    lip = (_b * LIPS[:, None]).sum(0) / LIPS.sum()
    x, y, z = np.abs(_b[:, 0]), _b[:, 1], _b[:, 2]
    u = (y - chin[1]) / (nose[1] - chin[1])            # 0 chin, 1 nose
    line = .55 + 1.1 * np.clip((x - .3) / .45, 0, 1.4)  # the cheek line climbs towards the ears
    jaw = smooth((line - u) / .18) * smooth((u + .30) / .25) * smooth((z + .1) / .45) * smooth((.80 - x) / .1)
    chinpart = smooth((.25 - x) / .08) * smooth((.55 - u) / .1) * smooth((u + .16) / .14)
    lipy = (lip[1] - chin[1]) / (nose[1] - chin[1])
    tache = smooth((x * -1 + .36) / .08) * smooth((u - lipy) / .1) * smooth((.97 - u) / .1) * smooth((z - .9) / .2)
    side = smooth((x - .26) / .08) * smooth((.4 - x) / .08) * smooth((u + .2) / .2) * smooth((lipy + .25 - u) / .12)
    k = p['beard']
    m = {'stubble': np.maximum(jaw, tache), 'short': np.maximum(jaw, tache), 'full': np.maximum(jaw, tache),
         'goatee': np.maximum(np.maximum(chinpart, tache), side), 'moustache': tache}[k]
    head = np.zeros(len(_b)); head[_body] = 1
    return m * (1 - LIPS) * head
