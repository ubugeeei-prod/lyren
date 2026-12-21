"""Independent finite reference. Does not execute .lr or validate proof terms."""
from itertools import product
import struct
def infer(e):
    k,*args=e
    if k=='n':return 'u' if 0<=args[0]<256 else None
    if k=='b':return 'b'
    ts=list(map(infer,args))
    if k=='+':return 'u' if ts==['u','u'] else None
    return ts[1] if ts[0]=='b' and ts[1]==ts[2] else None
def run(e):
    if e[0] in ('n','b'):return e[1]
    if e[0]=='+':return (run(e[1])+run(e[2]))%256
    return run(e[2] if run(e[1]) else e[3])
def check(e):
    t=infer(e)
    if t:
        v=run(e)
        assert (type(v)==bool if t=='b' else type(v)==int and 0<=v<256)
    return int(bool(t))
def test():
    leaves=[('n',n) for n in [0,1,127,255,256]]+[('b',False),('b',True)]
    terms=leaves+[('+',x,y) for x,y in product(leaves,repeat=2)]+[('?',c,x,y) for c,x,y in product(leaves,repeat=3)]
    assert sum(map(check,terms))==62
    for a,b in product(range(256),repeat=2):
        assert run(('+',('n',a),('n',b)))==((a+b)&255)
    for a,n,b,m in product(range(10),repeat=4):
        assert (not n or not m or a+n<=b or b+m<=a)==set(range(a,a+n)).isdisjoint(range(b,b+m))
    for c,d,l,r in product(range(2),range(2),range(3),range(3)):
        allowed=lambda x:bool((d,1,c)[x])
        for used in [l+r]:
            assert allowed(min(2,used))==bool((used==0 and d) or used==1 or (used>1 and c))
        assert (allowed(l) and allowed(r))==all((v!=0 or d) and (v!=2 or c) for v in [l,r])
    print('399 trees, 65536 sums, 10000 ranges, 36 usage matrices')
if __name__=='__main__':test()
