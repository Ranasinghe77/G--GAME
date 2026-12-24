import sys,re,glob
def ok(p): 
    return p.count('{')==p.count('}') and p.count('"')%2==0 and p.count('*')%2==0 and p.count('(')==p.count(')')
for D in sys.argv[1:]:
    n=0
    for f in glob.glob(D+'/[0-9]*.txt'):
        out=[]
        for l in open(f).read().split('\n'):
            stack=[l]; done=[]
            while stack:
                x=stack.pop(0); b=x.strip()
                if len(b.split())<=88 or re.match(r'(\w+:|\?|\*|<|>|~|!|=|::)',b): done.append(x); continue
                ind=x[:len(x)-len(x.lstrip())]
                c=[m.end() for m in re.finditer(r'[.!?]["*)]* (?=[A-Z"*])',x) if ok(x[:m.end()])]
                # never start a continuation with a conditional/number marker
                c=[i for i in c if not re.match(r'[*?<>~!]|\w+:',x[i:]) and len(x[:i].split())>20 and len(x[i:].split())>20]
                if not c: done.append(x); continue
                i=min(c,key=lambda i:abs(i-len(x)//2)); n+=1
                stack=[x[:i].rstrip(),ind+x[i:]]+stack
            out+=done
        open(f,'w').write('\n'.join(out))
    print(D.split('/')[-1],n)
