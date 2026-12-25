"""Takes the needless italics out of a story. Single stressed words are kept only when they stand
alone; when several stand close together, or in a reply button, they go back to plain text.
Whole phrases in italics (thoughts, signs, quotations) are never touched. No word changes."""
import re,sys,glob
WORD=re.compile(r"^[\w'’-]+[,.!?;:]?$")
def calm(line,state):
    head=''
    body=line
    m=re.match(r'^(\s*\* )(.*)$',line)
    reply=bool(m)
    if m: head,body=m.group(1),m.group(2)
    if body.count('*')%2 or '**' in body: return line
    seg=body.split('*')
    if len(seg)<3: 
        state['gap']+=len(body.split()); return line
    pos=[];n=0
    for i,s in enumerate(seg):
        pos.append(n); n+=len(s.split())
    single=[i for i in range(1,len(seg),2) if WORD.match(seg[i])]
    drop=set()
    last=-state['gap'] if state['gap']<1000 else -1000
    for k,i in enumerate(single):
        sound=seg[i][-1] in '.!?' and (seg[i-1].strip()=='' or seg[i-1].rstrip()[-1:] in '.!?"“')
        near=any(j!=i and abs(pos[j]-pos[i])<=8 for j in single)
        if reply: drop.add(i); continue
        if sound and not any(j!=i and abs(pos[j]-pos[i])<=3 for j in single): continue
        if near or pos[i]-last<40: drop.add(i); continue
        last=pos[i]
    state['gap']=n-last
    out=seg[0]
    for i in range(1,len(seg)):
        mark='' if (i in drop or i-1 in drop) else '*'
        out+=mark+seg[i]
    # a stripped line must not turn into a command, a reply or a question
    if not reply and re.match(r'^\s*[?!~*<:=]',out) and not re.match(r'^\s*[?!~*<:=]',line): return line
    return head+out
if __name__=='__main__':
    total=0
    for folder in sys.argv[1:]:
        c=0
        for f in sorted(glob.glob(folder.rstrip('/')+'/*.txt')):
            if f.endswith('story.txt'): continue
            state={'gap':1000}; out=[]
            old=open(f).read()
            for line in old.split('\n'):
                new=calm(line,state); c+=(line.count('*')-new.count('*'))//2; out.append(new)
            new='\n'.join(out)
            assert new.replace('*','')==old.replace('*','')
            if new!=old: open(f,'w').write(new)
        total+=c
    print('italics taken out:',total)
