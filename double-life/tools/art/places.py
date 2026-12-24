"""Turns the renders of sets.py into painted places: python3 places.py <render folder> <out folder> [ids...] (env W = width)"""
import os, sys; os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import kuwahara, smooth
def read(folder, name, k):
    i = cv2.imread(f'{folder}/{name}.{k}0001.exr', cv2.IMREAD_UNCHANGED); return np.nan_to_num((i[..., None] if i.ndim == 2 else i[..., [2, 1, 0]]), posinf=200).astype(np.float32)
def lum(x): return x @ np.array([.2126, .7152, .0722], np.float32)
def paint(folder, name):
    c, n, z = read(folder, name, 'rgb')[..., :3], read(folder, name, 'nor')[..., :3], read(folder, name, 'z')[..., 0]; h, w = z.shape; k = h / 960
    # tone curve: the exposure follows the picture, shadows stay deep, lamps keep their colour
    L = lum(c); key = np.exp(np.mean(np.log(np.clip(L, 1e-3, 3)))); c = c * np.clip(.115 / key, .35, 3.2); L = lum(c)[..., None]; t = L * (1 + L / 9) / (1 + L); c = np.where(L > 1e-5, c / np.maximum(L, 1e-5) * t, c); c = np.clip(c, 0, 4)
    over = np.clip(c - 1, 0, 3).sum(2, keepdims=True); c = np.clip(c + over * .22, 0, 1) ** (1 / 2.2)
    c = cv2.fastNlMeansDenoisingColored((c * 255).astype(np.uint8)[..., ::-1], None, 5, 9, 5, 13)[..., ::-1].astype(np.float32) / 255
    c = kuwahara(c, max(2, int(round(3.4 * k)))); fine = kuwahara(c, max(1, int(round(1.6 * k))))
    # flat ink steps in the darks, like the figures have
    v = c.max(2, keepdims=True); st = np.floor(v * 9 + .5) / 9; s2 = v + (st - v) * .55 * (1 - smooth(v, .55, .85)); c = fine * .35 + c * .65; c = c * np.where(v > 1e-3, s2 / np.maximum(v, 1e-3), 1)
    # ink lines where the shape turns or the depth jumps
    zz = np.log(np.clip(z, .3, 200)); e = np.abs(cv2.Laplacian(cv2.GaussianBlur(zz, (0, 0), .8 * k + .3), cv2.CV_32F, ksize=3)); nn = cv2.GaussianBlur(n, (0, 0), .7 * k + .3); g = np.sqrt(sum(cv2.Sobel(nn[..., i], cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(nn[..., i], cv2.CV_32F, 0, 1) ** 2 for i in range(3)))
    fade = np.exp(-np.clip(z, 0, 90) / 26); line = np.clip(smooth(e, .05, .30) + smooth(g, 1.3, 3.6) * .8, 0, 1) * (.25 + .75 * fade); c = c * (1 - .62 * cv2.GaussianBlur(line, (0, 0), .45 * k + .2)[..., None])
    # split tone: violet shadows, warm lights; glow around the lamps
    l = lum(c)[..., None]; c = c + (np.array([.055, .020, .085], np.float32) * (1 - smooth(l, 0, .30))) * .75 + np.array([.030, .012, -.022], np.float32) * smooth(l, .35, .9); sat = 1.16; l = lum(c)[..., None]; c = l + (c - l) * sat
    hot = np.clip(c - .74, 0, 1) * 2.2; bloom = sum(cv2.GaussianBlur(hot, (0, 0), s * k) * q for s, q in ((5, .30), (18, .26), (60, .30))); c = 1 - (1 - np.clip(c, 0, 1)) * (1 - np.clip(bloom, 0, .85))
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); d = np.hypot((x / w - .5) * 1.1, (y / h - .42)); c = c * (1 - .50 * smooth(d, .30, .80))[..., None]
    r = np.random.default_rng(5); grain = cv2.GaussianBlur(r.normal(0, 1, (h, w)).astype(np.float32), (0, 0), .9); c = c * (1 + .030 * grain[..., None]); return np.clip(c, 0, 1)
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor as P
    src, out = sys.argv[1:3]; ids = sys.argv[3:] or sorted({f.split('.')[0] for f in os.listdir(src) if '.rgb' in f}); W = int(os.environ.get('W', 0)); os.makedirs(out, exist_ok=True); cv2.setNumThreads(1)
    def one(i):
        p = (paint(src, i) * 255 + .5).astype(np.uint8)[..., ::-1]; cv2.imwrite(f'{out}/{i}.png', p if not W else cv2.resize(p, (W, W * 4 // 3), interpolation=cv2.INTER_AREA)); return i
    with P(int(os.environ.get('JOBS', 2))) as ex: print(len(list(ex.map(one, ids))), 'painted')
