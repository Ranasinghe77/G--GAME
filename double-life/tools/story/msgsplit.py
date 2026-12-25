"""Splits top-level chat messages of more than 44 words into two messages at a sentence end.
usage: python3 tools/story/msgsplit.py <story folder>"""
import re, sys, glob
n = 0
for path in sorted(glob.glob(sys.argv[1].rstrip('/') + '/*.txt')):
    lines = open(path, encoding='utf-8').read().split('\n')
    out, who = [], None
    for line in lines:
        m = re.match(r'^~ (\w+)', line)
        if m: who = m.group(0)
        if line.startswith('< ') and who and len(line.split()) > 44:
            body, best = line[2:], None
            for e in re.finditer(r'(?<=[.!?)*])\s+(?=[A-Z(\'"a-z])', body):
                left, right = body[:e.start()], body[e.end():]
                if left.count('(') != left.count(')') or left.count('*') % 2 or left.count('{') != left.count('}'):
                    continue
                if not re.search(r'[.!?][)*]*$', left): continue
                gap = abs(len(left.split()) - len(right.split()))
                if best is None or gap < best[0]: best = (gap, left, right)
            if best and best[0] < 40:
                out += ['< ' + best[1], who, '< ' + best[2]]
                n += 1
                continue
        out.append(line)
    open(path, 'w', encoding='utf-8').write('\n'.join(out))
print('messages split:', n)
