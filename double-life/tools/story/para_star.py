"""Splits long indented paragraphs that begin with *emphasis*, which para.py leaves alone.
The new line never starts with a sign that the parser reads as a command or a reply."""
import re,sys,glob
for folder in sys.argv[1:]:
    n=0
    for f in sorted(glob.glob(folder.rstrip('/')+'/*.txt')):
        out=[]
        for line in open(f).read().split('\n'):
            m=re.match(r'^(    )(\*\S.*)$',line)
            while m and len(line.split())>88 and '{' not in line:
                half=len(line)//2; best=None
                for k in re.finditer(r'(?<=[.!?"]) (?=["A-Z])',line):
                    before=line[:k.start()]
                    if before.count('"')%2: continue
                    if before.count('(')!=before.count(')'): continue
                    if before.count('*')%2: continue
                    if best is None or abs(k.start()-half)<abs(best-half): best=k.start()
                if best is None or best<80: break
                out.append(line[:best]); line='    '+line[best+1:]; n+=1
                break
            out.append(line)
        open(f,'w').write('\n'.join(out))
    print(folder,n)
