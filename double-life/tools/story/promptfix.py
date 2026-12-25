"""prompt lines ("? ...") that begin in the middle of somebody's speech: gives them back their beginning.
usage: promptfix.py <story folder>"""
import sys,re,glob
def ok(s): return s.count('"')%2==0 and s.count('*')%2==0
def chunks(t):
    """split into sentences, but never inside quotes or italics, and never before a lower-case word"""
    out=[];cur=''
    for w in re.split(r'(?<=[.!?"*)]) ',t):
        cur=(cur+' '+w) if cur else w
        if ok(cur) and re.search(r'[.!?]["*)]*$',cur): out.append(cur);cur=''
    if cur: out.append(cur)
    res=[]
    for c in out:
        if res and re.match(r'[a-z(]',c): res[-1]+=' '+c
        else: res.append(c)
    return res
n=0
for f in sorted(glob.glob(sys.argv[1].rstrip('/')+'/*.txt')):
    L=open(f).read().split('\n')
    for i,l in enumerate(L):
        m=re.match(r'(\?\d* )(.*)$',l)
        if not m or f.endswith('story.txt'): continue
        p=m.group(2)
        if ok(p) and not re.match(r'[a-z]',p) and (len(p.split())<=30 or '--all' in sys.argv): continue
        j=i-1; join=j>=0 and L[j] and not re.match(r'[!~<>:=*?{ ]',L[j])
        t=(L[j]+' '+p) if join else p
        c=chunks(t)
        if len(c)<2: print('!! by hand',f,i+1,p[:70]); continue
        k=len(c)-1
        while k>1 and len(' '.join(c[k-1:]).split())<=14: k-=1
        new=[' '.join(c[:k]),m.group(1)+' '.join(c[k:])]
        if len(' '.join(c[k:]).split())>30: print('!! long',f,i+1)
        if join: L[j]=new[0]; L[i]=new[1]
        else: L[i]='\n'.join(new)
        n+=1
    open(f,'w').write('\n'.join(L))
print('prompts repaired:',n)
