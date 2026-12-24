"""Heads of the cast: blender -b --factory-startup -P heads.py -- jobs.json   (jobs = [{id, expr:[...], out}])"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render import *
import looks as K, stage as G

def eyeballs(v, look):
    """two spheres in place of the helper eyes. look = target point in world space"""
    out = []
    nu, nv = 48, 40
    a = np.concatenate([np.linspace(0, .75, 26), np.linspace(.8, np.pi, nv - 26)])
    b = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    A, B = np.meshgrid(a, b, indexing='ij')
    f = [(i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j) for i in range(nv - 1) for j in range(nu)]
    for s in ('l', 'r'):
        e = v[H.group_verts(f'helper-{s}-eye')]; c = e.mean(0); r = np.linalg.norm(e - c, axis=1).max() * .985
        z = look - c; z = z / np.linalg.norm(z); x = np.cross((0, 1, 0), z); x /= np.linalg.norm(x); y = np.cross(z, x)
        bulge = 1 + .035 * np.clip(1 - (A / .52) ** 2, 0, 1)
        p = c + r * bulge[..., None] * (np.sin(A)[..., None] * (np.cos(B)[..., None] * x + np.sin(B)[..., None] * y) + np.cos(A)[..., None] * z)
        out.append(p.reshape(-1, 3))
    n = nu * nv; f = np.array(f)
    return np.concatenate(out), np.concatenate([f, f + n]), np.concatenate([A.ravel()] * 2), np.concatenate([B.ravel()] * 2)

def main():
    jobs = json.load(open(sys.argv[sys.argv.index('--') + 1]))
    for job in jobs:
        p = C.PEOPLE[job['id']]; sex = p['sex']
        s = setup(100, 100, job.get('samples', 48)); G.camera(s, job.get('h', 1200)); G.lights()
        fo = outputs(s, job['out'])
        K.build(s, p, job, fo, eyeballs)
main()
