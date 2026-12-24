"""Paints every render and packs the pictures for the app: python3 pack_art.py heads|bodies|places|sheet|all [ids...]
Each person becomes one picture: the calm head, then only the parts of the face that change with the mood, then the ball mask."""
import json, os, sys, time, cv2, numpy as np
from concurrent.futures import ProcessPoolExecutor
import paint as P
SRC = os.environ.get('RENDERS', '/opt/figures/out'); ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); OUT = ROOT + '/public/art'; META = os.environ.get('META', '/opt/figures/meta'); PLACES = os.environ.get('PLACES', '/opt/figures/places')
W, H = 720, 900; EX = ['smile', 'smirk', 'cold', 'angry', 'worried', 'shocked', 'soft', 'sad', 'intense']
G = {'m': {'slim': 'slim', 'tall': 'slim', 'athletic': 'athletic', 'broad': 'broad', 'soft': 'broad'}, 'w': {'slim': 'slim', 'tall': 'slim', 'petite': 'slim', 'athletic': 'athletic', 'curvy': 'curvy', 'soft': 'curvy'}}
PEOPLE = {p['id']: p for p in json.load(open('/opt/figures/cache/people.json'))}

def small(rgb, a):
    """to app size, colours weighted by coverage so that edges stay clean"""
    q = cv2.resize(np.dstack([rgb * a[..., None], a]).astype(np.float32), (W, H), interpolation=cv2.INTER_AREA); al = q[..., 3:]; return np.dstack([q[..., :3] / np.maximum(al, 1e-3), al]).clip(0, 1)

def shelf(rects, width):
    """places rectangles row by row, returns positions and the total height"""
    x = y = row = 0; out = []
    for w, h in rects:
        if x + w > width: x, y, row = 0, y + row, 0
        out.append((x, y)); x += w; row = max(row, h)
    return out, y + row

def write(path, img, q=78):
    os.makedirs(os.path.dirname(path), exist_ok=True); im = (img * 255 + .5).clip(0, 255).astype(np.uint8); im = im[..., [2, 1, 0, 3]] if im.shape[2] == 4 else im[..., ::-1]
    cv2.imwrite(path, im, [cv2.IMWRITE_WEBP_QUALITY, q]); return os.path.getsize(path)

def box(m, pad):
    y, x = np.nonzero(m); return max(0, x.min() - pad), max(0, y.min() - pad), min(W, x.max() + 1 + pad), min(H, y.max() + 1 + pad)

def one_head(pid):
    p = PEOPLE[pid]; calm = small(*P.head(SRC, pid + '_calm', p)); cells = []; info = {}
    for ex in EX:
        q = small(*P.head(SRC, f'{pid}_{ex}', p)); d = np.abs(np.dstack([q[..., :3] * q[..., 3:], q[..., 3:]]) - np.dstack([calm[..., :3] * calm[..., 3:], calm[..., 3:]])).max(2); d = cv2.blur(d.astype(np.float32), (7, 7)) > .045
        n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(d.astype(np.uint8), np.ones((15, 15))), connectivity=8); keep = np.zeros_like(d)
        for i in range(1, n):
            if st[i, 4] > 900: keep |= (lab == i) & d
        if keep.any(): x0, y0, x1, y1 = box(keep, 7); cells.append((ex, q[y0:y1, x0:x1], x0, y0))
    m = small(*P.head(SRC, pid + '_mask', p)); x0, y0, x1, y1 = box(m[..., 3] > .02, 2); cells.append(('mask', m[y0:y1, x0:x1], x0, y0))
    x0, y0, x1, y1 = box(calm[..., 3] > .01, 1); cells.insert(0, ('calm', calm[y0:y1, x0:x1], x0, y0)); order = [cells[0]] + sorted(cells[1:], key=lambda c: -c[1].shape[0])
    width = max(960, cells[0][1].shape[1]); pos, h = shelf([(c[1].shape[1], c[1].shape[0]) for c in order], width); sheet = np.zeros((h, width, 4), np.float32)
    for (k, im, fx, fy), (ax, ay) in zip(order, pos): sheet[ay:ay + im.shape[0], ax:ax + im.shape[1]] = im; info[k] = [int(v) for v in (ax, ay, im.shape[1], im.shape[0], fx, fy)]
    # transparent pixels take the colour of their neighbours, which compresses better and leaves no dark rim
    size = write(f'{OUT}/p/{pid}.webp', sheet)
    B = P.read(SRC, pid + '_calm', 'idB'); y, x = np.nonzero(B[..., 0] > .5); k = W / B.shape[1]; cx, cy = x.mean() * k, y.mean() * k + 14; r = 172
    big = cv2.copyMakeBorder(calm, r, r, r, r, cv2.BORDER_CONSTANT); f = big[int(cy):int(cy) + 2 * r, int(cx):int(cx) + 2 * r]; f = cv2.resize(f * np.dstack([f[..., 3:]] * 3 + [np.ones_like(f[..., 3:])]), (150, 150), interpolation=cv2.INTER_AREA); f[..., :3] /= np.maximum(f[..., 3:], 1e-3)
    os.makedirs(META, exist_ok=True); np.save(f'{META}/{pid}.npy', f.astype(np.float32)); json.dump(dict(s=p['skin'], b=f"{p['sex']}_{G[p['sex']][p['build']]}", c=info), open(f'{META}/{pid}.json', 'w')); return pid, size

def one_body(key):
    t, r, l, a, s, c2, me = P.body(SRC, key); f = lambda x, w=W, h=H: cv2.resize(x.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
    al = f(a); t = f(t * (1 - .86 * l) * a) / np.maximum(al, 1e-3); y0 = 250; hh = H - y0; w2, h2 = W // 2, hh // 2; un = lambda x: f(x * a, w2, H // 2) / np.maximum(f(a, w2, H // 2), 1e-3)
    out = np.zeros((hh + h2, W, 4), np.float32); out[:hh, :, :3] = t[y0:, :, None]; out[:hh, :, 3] = al[y0:]; out[hh:, :w2, :3] = un(r)[y0 // 2:][:h2, :, None]; out[hh:, :w2, 3] = 1
    n = write(f'{OUT}/b/{key}.webp', out.clip(0, 1), 74); m = np.dstack([un(s), un(c2), un(me)])[y0 // 2:][:h2]; m = np.round(m.clip(0, 1) * 15) / 15
    n += write(f'{OUT}/b/{key}m.webp', m, 101); return key, n

def newer(out, srcs):
    """true if a picture must be packed (again): missing, or older than one of its renders; renders written this minute wait for the next round"""
    if time.time() - max(os.path.getmtime(x) for x in srcs) < 45: return False
    return not os.path.exists(out) or os.path.getmtime(out) < max(os.path.getmtime(x) for x in srcs)

def one_place(pid):
    import places as L
    im = L.paint(PLACES, pid); big = cv2.resize(im, (720, 960), interpolation=cv2.INTER_AREA); n = write(f'{OUT}/bg/{pid}.webp', big, 80)
    return pid, n + write(f'{OUT}/bs/{pid}.webp', cv2.resize(im, (180, 240), interpolation=cv2.INTER_AREA), 62)

def sheet():
    ids = [i for i in PEOPLE if os.path.exists(f'{META}/{i}.npy')]; cols = 10; rows = (len(ids) + cols - 1) // cols; S = np.zeros((rows * 150, cols * 150, 4), np.float32); people = {}
    for n, i in enumerate(ids):
        S[n // cols * 150:n // cols * 150 + 150, n % cols * 150:n % cols * 150 + 150] = np.load(f'{META}/{i}.npy'); people[i] = json.load(open(f'{META}/{i}.json')); people[i]['i'] = n
    size = write(f'{OUT}/faces.webp', S, 80); bodies = sorted(f[:-5] for f in os.listdir(OUT + '/b') if f.endswith('.webp') and not f.endswith('m.webp')) if os.path.isdir(OUT + '/b') else []
    json.dump(dict(w=W, h=H, top=250, cols=cols, rows=rows, people=people, bodies=bodies), open(OUT + '/art.json', 'w'), separators=(',', ':')); print('faces', len(ids), size, 'art.json', os.path.getsize(OUT + '/art.json'))

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'; only = sys.argv[2:]
    with ProcessPoolExecutor(int(os.environ.get('JOBS', 3))) as ex:
        if what in ('heads', 'all'):
            ids = [i for i in PEOPLE if (not only or i in only) and all(os.path.exists(f'{SRC}/{i}_{e}.rgba1.exr') for e in EX + ['calm', 'mask'])]; ids = [i for i in ids if only or not os.path.exists(f'{META}/{i}.npy') or newer(f'{OUT}/p/{i}.webp', [f'{SRC}/{i}_{e}.rgba1.exr' for e in EX + ['calm', 'mask']])]; t = [s for _, s in ex.map(one_head, ids)]; print('heads', len(t), sum(t) // 1024, 'KB')
        if what in ('bodies', 'all'):
            ks = sorted(f[:-10] for f in os.listdir(SRC) if f.endswith('.rgba1.exr') and f.count('_') == 3); ks = [k for k in ks if (k in only if only else newer(f'{OUT}/b/{k}m.webp', [f'{SRC}/{k}.rgba1.exr']))]; t = [s for _, s in ex.map(one_body, ks)]; print('bodies', len(t), sum(t) // 1024, 'KB')
        if what in ('places', 'all'):
            ks = sorted(f[:-10] for f in os.listdir(PLACES) if f.endswith('.z0001.exr')); ks = [k for k in ks if (k in only if only else newer(f'{OUT}/bs/{k}.webp', [f'{PLACES}/{k}.z0001.exr']))]; t = [s for _, s in ex.map(one_place, ks)]; print('places', len(t), sum(t) // 1024, 'KB')
    sheet()
