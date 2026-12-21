"""Fail on missing, extra or inconsistent corpus entries. No compiler required."""
from pathlib import Path
import json,sys
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base/'tests'))
from run import check
def audit(rows,laws):
    def require(ok,what):
        if not ok:raise ValueError(what)
    codes=[x['id'] for x in laws]
    require(len(set(codes))==len(codes)==269,'rule count')
    require(all(x['title'] and x['group'] and x['law'] for x in laws),'empty law')
    ids={x['id']:x for x in rows}
    require(len(ids)==len(rows)==1386,'case count')
    require(set(codes)=={k for k in ids if k.startswith('R')},'missing witness')
    require({x.name for x in (base/'tests/cases').iterdir()}=={k+'.lr' for k in ids},'file set')
    for k,row in ids.items():
        require(row['file']=='cases/'+k+'.lr',k)
        require((row['form']=='scenario')==bool(row['context']),k)
        keys={'status'} if row['observe']=='check' else {'status',row['observe']}
        require(set(row['expect'])==keys,k)
        for field in keys:
            bad=dict(row['expect']);bad[field]=None
            require(not check(row['expect'],bad),k)
    for i in range(20):
        require([ids['P%02d'%i+j]['expect']['status'] for j in 'ab']==['accepted','rejected'],i)
rows=[json.loads(l) for l in (base/'tests/cases.jsonl').read_text().splitlines()]
laws=json.loads((base/'spec/index.json').read_text())
audit(rows,laws)
for r,l in [(rows[:-1],laws),(rows,laws[:-1]),(rows,[*laws[:-1],laws[0]]),(rows,[dict(laws[0],law=''),*laws[1:]])]:
    try:audit(r,l)
    except ValueError:continue
    raise AssertionError('invalid fixture survived')
print('rules 269/269 linked, 20 pairs, 4 rejected corruptions; compiler coverage unmeasured')
