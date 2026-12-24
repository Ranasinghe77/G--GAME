"""Splits the whole picture library into job files: python3 jobs.py <out folder> <workers>. Finished pictures are skipped."""
import json, os, sys
out, n = sys.argv[1], int(sys.argv[2]); os.makedirs(out, exist_ok=True); done = set(f.split('.')[0] for f in os.listdir(out) if '.rgba1.exr' in f)
people = json.load(open('/opt/figures/cache/people.json')); EX = ['calm', 'smile', 'smirk', 'cold', 'angry', 'worried', 'shocked', 'soft', 'sad', 'intense']
B = {'m': ['slim', 'athletic', 'broad'], 'w': ['slim', 'athletic', 'curvy']}; O = ['evening', 'cocktail', 'suit', 'open', 'leather', 'coat', 'knit', 'uniform', 'stage', 'street']; P = ['stand', 'cross', 'hand']
heads = [dict(id=p['id'], expr=[e for e in EX + ['mask'] if f"{p['id']}_{e}" not in done], out=out, h=1200, samples=22) for p in people]; heads = [h for h in heads if h['expr']]
bodies = [dict(sex=s, build=b, outfit=o, pose=q, out=out, h=1000, samples=16) for o in O for q in P for s in 'mw' for b in B[s] if f'{s}_{b}_{o}_{q}' not in done]
for k in range(n): json.dump(heads[k::n], open(f'{out}/heads{k}.json', 'w')); json.dump(bodies[k::n], open(f'{out}/bodies{k}.json', 'w'))
print(sum(len(h['expr']) for h in heads), 'heads', len(bodies), 'bodies')
