"""Edition / public-contract policy oracle, not a compiler."""
import json
BASE=dict(edition='e1',name='parse',nominal='package:json/id',syntax='e1',target='rv64',abi='native1',stable=False,
  params=['str'],labels=['strict'],default=True,result='json',effect=['read'],needs=['eq'],borrow=['data'],
  returned=['data'],guarantees=['send','total'],proof='law1',body='v1',rule='r1',budget=128,
  constructors=['v','w'],open_sum=False,layout='old',symbol='parse1',release='1.0.0',precedence='sum',pin=False,
  copy=True,instance='eq1',overload=False,unicode='u1',diagnostic='en',sound=True,edition_supported=True)
def compare(old,new):
    a=BASE|old;b=a|new
    if not b['sound'] or not b['edition_supported']:return 'block'
    if b['stable'] and any(a[k]!=b[k] for k in ['layout','symbol','abi','target']):return 'abi_break'
    if any(a[k]!=b[k] for k in ['params','labels','default','result','nominal','name','proof','rule','instance','precedence','copy','open_sum','stable']):return 'major'
    if any(set(b[k])-set(a[k]) for k in ['effect','needs','borrow','returned']):return 'major'
    if set(a['guarantees'])-set(b['guarantees']) or b['budget']>a['budget'] or (b['pin'] and not a['pin']):return 'major'
    if a['constructors']!=b['constructors']:
        if not a['open_sum'] or not set(a['constructors'])<=set(b['constructors']):return 'major'
    if a['overload']!=b['overload'] or a['unicode']!=b['unicode']:return 'review'
    if any(a[k]!=b[k] for k in ['abi','target','layout','symbol']):return 'rebuild'
    return 'compatible'
def cases():
    for i,(k,v,want) in enumerate([
      ('edition','e2','compatible'),('body','v2','compatible'),('diagnostic','ja','compatible'),
      ('effect',[],'compatible'),('effect',['read','io'],'major'),('borrow',['data','logs'],'major'),
      ('returned',['logs'],'major'),('params',['bytes'],'major'),('result','option json','major'),
      ('labels',['mode'],'major'),('default',False,'major'),('name','parse2','major'),
      ('nominal','package:json/new','major'),('proof','law2','major'),('rule','r2','major'),
      ('budget',64,'compatible'),('budget',129,'major'),('instance','eq2','major'),
      ('constructors',['v','w','x'],'major'),('open_sum',True,'major'),('guarantees',['send'],'major'),
      ('guarantees',['send','total','sync'],'compatible'),('needs',[],'compatible'),
      ('needs',['eq','ord'],'major'),('copy',False,'major'),('pin',True,'major'),
      ('precedence','product','major'),('overload',True,'review'),('unicode','u2','review'),
      ('sound',False,'block'),('edition_supported',False,'block'),('abi','native2','rebuild'),
      ('layout','new','rebuild'),('target','arm64','rebuild'),('symbol','parse2','rebuild'),
      ('layout','new','abi_break'),('symbol','parse2','abi_break'),('abi','c2','abi_break'),
      ('constructors',['v','w','x'],'compatible'),('constructors',['v'],'major')],1):
        old={'stable':True,'abi':'c1'} if 36<=i<=38 else {'open_sum':True} if i>=39 else {}
        yield dict(id='E%03d'%i,old=old,change={k:v},expected=want)
if __name__=='__main__':
    for c in cases():assert compare(c['old'],c['change'])==c['expected'],c
    print('policy',len(list(cases())))
