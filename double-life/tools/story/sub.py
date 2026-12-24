"""small helper: apply (file, old, new) replacements inside a story folder and complain when a text is not found exactly once"""
import sys
def run(folder, reps):
    import os
    for f, a, b in reps:
        p = os.path.join(folder, f); s = open(p).read(); n = s.count(a)
        if n != 1: print('!!', f, 'found', n, 'times:', repr(a[:80]))
        if n: open(p, 'w').write(s.replace(a, b) if n == 1 else s.replace(a, b, 1))
