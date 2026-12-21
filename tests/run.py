"""Run from any directory. Python 3.10+ and rustc. No third party packages."""
from pathlib import Path
import json,sys,base64,hashlib,subprocess,argparse,collections
import compat,build_model,tempfile
root=Path(__file__).resolve().parent
def read(name):return [json.loads(l) for l in (root/name).read_text().splitlines()]
def check(expected,actual):
    if not isinstance(actual,dict):return False
    return all(k in actual and type(v)==type(actual[k]) and v==actual[k] for k,v in expected.items())
def validate(rows):
    assert len(set(r['id'] for r in rows))==len(rows)
    assert {r['id'] for r in rows if r['id'].startswith('R')}=={'R%03d'%i for i in range(1,270)}
    for r in rows:
        b=(root/r['file']).read_bytes()
        assert hashlib.sha256(b).hexdigest()==r['sha256'] and b
        assert r['expect']['status'] in ('accepted','rejected')
        assert r['form'] in ('expr','module','scenario')
        assert check(r['expect'],dict(r['expect'],diagnostics=[{'line':999,'code':'NEW'}]))
        assert not check(r['expect'],dict(status='crash'))
        assert not check(r['expect'],dict(status='accepted' if r['expect']['status']=='rejected' else 'rejected'))
        if r['observe']!='check':assert not check(r['expect'],{'status':'accepted'})
    assert read('edits.jsonl')==list(build_model.scenarios())
    assert read('compat.jsonl')==list(compat.cases())
    for c in compat.cases():assert compat.compare(c['old'],c['change'])==c['expected']
    print('manifest',len(rows),'policy',len(list(compat.cases())))
    with tempfile.TemporaryDirectory() as out:
        runner = str(Path(out) / "models")
        subprocess.run(["rustc", "--edition=2021", "--test", "-O", str(root.parent / "src/bootstrap/b0/main.rs"), "-o", runner], check=True)
        result = subprocess.run([runner, "--exact", "compiler_tests::finite_reference"], stdout=subprocess.PIPE, check=True)
        assert b"1 passed" in result.stdout, result.stdout
    print("399 trees, 65536 sums, 10000 ranges, 36 usage matrices")
    build_model.test()
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--verify',action='store_true')
    p.add_argument('--prefix',default='')
    p.add_argument('--portable',action='store_true')
    p.add_argument('--timeout',type=float,default=10)
    p.add_argument('--adapter',nargs=argparse.REMAINDER)
    a=p.parse_args();rows=read('cases.jsonl')
    if not a.verify and not a.adapter:p.error('choose --verify or --adapter COMMAND')
    if a.verify:
        if not __debug__:p.error('verification requires enabled assertions')
        validate(rows)
    if not a.adapter:print('No compiler invoked.');return
    counts=collections.Counter()
    for r in rows:
        if not r['id'].startswith(a.prefix) or (a.portable and r['form']=='scenario'):continue
        src=(root/r['file']).read_bytes()
        if hashlib.sha256(src).hexdigest()!=r['sha256']:raise ValueError(r['id'])
        req={k:r[k] for k in ['id','form','context','observe']}
        req['source_b64']=base64.b64encode(src).decode()
        try:
            pr=subprocess.run(a.adapter,input=json.dumps(req).encode()+b'\n',stdout=subprocess.PIPE,timeout=a.timeout,check=True)
            actual=json.loads(pr.stdout)
            if not isinstance(actual,dict):raise ValueError()
            state='SKIP' if actual.get('status')=='unsupported' else 'PASS' if check(r['expect'],actual) else 'FAIL'
        except (ValueError,subprocess.SubprocessError,OSError) as e:
            state='ERROR';actual={'transport':type(e).__name__}
        if state!='PASS':print(r['id'],state,repr(actual)[:180])
        counts[state]+=1
    print(dict(counts))
    sys.exit(1 if counts['FAIL'] or counts['ERROR'] else 2 if not counts or counts['SKIP'] else 0)
if __name__=='__main__':main()
