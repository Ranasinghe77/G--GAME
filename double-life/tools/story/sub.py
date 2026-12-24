"""small helper: apply (file, old, new) replacements inside a story folder and complain when a text is not found exactly once.
A new line that would land between "? " and its prompt is put in front of the "? "."""
import os
def run(folder, reps):
    for f, a, b in reps:
        p = os.path.join(folder, f); s = open(p).read(); n = s.count(a)
        if n != 1: print('!!', f, 'found', n, 'times:', repr(a[:80]))
        if not n: continue
        i = s.index(a)
        if s[max(0, i - 3):i] == '\n? ' and '\n' in b: head, tail = b.rsplit('\n', 1); s = s[:i - 2] + head + '\n? ' + tail + s[i + len(a):]
        else: s = s[:i] + b + s[i + len(a):]
        open(p, 'w').write(s)
