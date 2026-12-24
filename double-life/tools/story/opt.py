"""add(folder, file, label, text): puts one more reply (with its indented body) after the last reply of a scene."""
import re
def add(folder, file, label, text):
    p = folder.rstrip('/') + '/' + file
    L = open(p).read().split('\n')
    i = next(k for k, l in enumerate(L) if re.match(r'^:: ' + re.escape(label) + r'(\s|$)', l))
    end = next((k for k in range(i + 1, len(L)) if L[k].startswith(':: ') or L[k].startswith('== ')), len(L))
    n = sum(1 for k in range(i, end) if L[k].startswith('* '))
    assert n == 3, (label, n)
    k = max(k for k in range(i, end) if L[k].startswith('* ')) + 1
    while k < end and L[k].startswith('    '): k += 1
    L[k:k] = text.strip('\n').split('\n')
    open(p, 'w').write('\n'.join(L))
