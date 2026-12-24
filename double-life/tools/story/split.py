# splits long choice prompts: everything except the last sentence moves into the paragraph before.  python3 split.py <folder>
import re, sys, glob
for f in sorted(glob.glob(sys.argv[1].rstrip('/')+'/*.txt')):
    if f.endswith('story.txt'): continue
    out=[]; n=0
    for line in open(f).read().split('\n'):
        m=re.match(r'^(\?\d*) (.+)$', line)
        if m and len(re.sub(r'\{[^}]*\}','x',m[2]).split())>=30 and '{' not in m[2]:
            parts=re.findall(r'.+?(?:[.!?][*"\')]*(?=\s|$)|$)\s*', m[2]); parts=[p for p in parts if p.strip()]
            k=len(parts)-1
            while k>0 and len(' '.join(parts[k:]).split())<7: k-=1
            if k>0 and len(' '.join(parts[k:]).split())<30:
                out.append(''.join(parts[:k]).strip()); out.append(f'{m[1]} '+''.join(parts[k:]).strip()); n+=1; continue
        out.append(line)
    if n: open(f,'w').write('\n'.join(out)); print(f.split('/')[-1], n)
