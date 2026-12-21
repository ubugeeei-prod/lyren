"""Executable invalidation-policy model, not a source compiler. Python 3.10+."""
import hashlib, json, pathlib, sys
from collections import OrderedDict,Counter
def key(*parts):
    return hashlib.sha256(json.dumps(parts,sort_keys=True,separators=(',',':')).encode()).hexdigest()
DEFAULT=dict(edition='e1',dep_edition='e1',source='a',proof='by refl',theorem='x=x',api='u8',borrow='read',effect='pure',layout=1,
    grammar='G',tokens='expr',doc='old',body='add 0',target='rv64',cpu='base',abi='v1',backend=1,
    inline=False,profile='dev',dead='v1',const='1',rule='r1',instances='eq',dep='locked',
    config='a',unread='a',root='/one',kernel=1,compiler=1,debug=False)
# edits, must run, must not run
EDITS=[
('new_reader',{'edition':'e2'},'parse','client link'),
('mixed_dependency',{'dep_edition':'e2'},'dep_parse','parse import client link'),
('no_op',{},'', 'parse check proof import emit client link'),
('comment',{'doc':'edited'},'doc','check proof import emit client link'),
('trivia',{'source':'other'},'parse','check proof import emit client link'),
('opaque_proof',{'proof':'by lemma'},'proof','import emit client link'),
('broken_proof',{'proof':'invalid'},'proof','publish'),
('theorem',{'theorem':'p'},'proof import','emit client link'),
('private_body',{'body':'add 1'},'check emit link','import client'),
('dead_code',{'dead':'v2'},'dead','emit client link'),
('public_type',{'api':'u32'},'check import client emit link','parse'),
('effect',{'effect':'io'},'import check','parse'),
('borrow',{'borrow':'write'},'import check','parse'),
('layout',{'layout':8},'client emit link','parse'),
('transparent',{'rule':'r2'},'import','parse'),
('dictionary',{'instances':'eq,ord'},'import','parse'),
('grammar',{'grammar':'G2'},'parse expand','doc'),
('expansion',{'tokens':'new'},'parse expand check','doc'),
('read_config',{'config':'b'},'expand check','parse'),
('unread_config',{'unread':'b'},'','parse check expand emit link'),
('compile_time',{'const':'2'},'check emit client','parse'),
('cpu',{'cpu':'v'},'emit client link','check proof parse'),
('target',{'target':'arm64'},'layout emit client link','parse proof'),
('abi',{'abi':'v2'},'layout emit client link','parse proof'),
('backend_update',{'backend':2},'emit client link','parse check proof'),
('kernel_update',{'kernel':2},'proof','parse client link'),
('compiler_update',{'compiler':2},'parse check proof emit client',''),
('dependency',{'dep':'v2'},'resolve import','parse'),
('relocate',{'root':'/two'},'','emit client link'),
('debug_sidecar',{'debug':True},'debug','emit client link'),
('thin_import',{'profile':'thin','inline':True},'plan client','parse'),
('thin_body',{'body':'add 1'},'emit plan client','import'),
('thin_not_imported',{'body':'add 1'},'emit plan link','client import'),
('full',{'profile':'full'},'plan emit client link','proof parse'),
('size',{'profile':'size'},'emit client link','parse proof'),
('target_constant',{'target':'wasm32','const':'4'},'layout check emit client','parse'),
('identical_ir',{'body':'identity'},'check','emit client link import'),
]
class Cache:
    def __init__(self,limit=1<<20):
        self.limit=limit; self.items=OrderedDict(); self.used=0
    def build(self,changes):
        o=DEFAULT|changes; ran=[]
        def q(name,*args,out=None):
            k=key(o['compiler'],name,*args)
            if k in self.items:
                self.items.move_to_end(k);return self.items[k]
            ran.append(name)
            v=key(name,*args) if out is None else key(name,out)
            # Model two binary SHA256 digests per entry. No resident-size claim.
            if self.limit>=64:
                while self.used+64>self.limit:
                    self.items.popitem(last=False);self.used-=64
                self.items[k]=v;self.used+=64
            return v
        dep=q('resolve',o['dep'])
        q('doc',o['doc'])
        q('dep_parse',o['dep_edition'],out='identical-interface')
        ast=q('parse',o['edition'],o['source'],o['grammar'],o['tokens'],out=(o['grammar'],o['tokens']))
        x=q('expand',ast,o['config'])
        q('dead',o['dead'])
        q('proof',o['proof'],o['theorem'],o['kernel'])
        if o['proof']=='invalid':return ran,None
        sig=q('api',o['api'],o['borrow'],o['effect'])
        body=q('check',x,sig,o['body'],o['const'],out=(x,sig,o['const'],'identity' if o['body']=='add 0' else o['body']))
        q('import',sig,dep,o['instances'],o['rule'],o['theorem'])
        layout=q('layout',o['target'],o['abi'],o['layout'],o['api'])
        mode=o['profile']
        env=(layout,o['backend'],o['cpu'],mode)
        selected=None
        if mode!='dev':
            q('plan',mode,body,o['inline'],layout)
            if o['inline'] or mode=='full':selected=body
        obj=q('emit',env,body)
        caller=q('client',env,sig,o['const'],selected)
        image=q('link',env,obj,caller)
        q('debug',o['debug'],o['source'],image)
        return ran,image
def scenarios():
    for i,(name,edit,must,skip) in enumerate(EDITS):
        base=dict(profile='thin',inline=name=='thin_body') if name in ('thin_body','thin_not_imported') else {}
        yield dict(id='B%03d'%(i+1),name=name,base=base,edit=edit,must=must.split(),skip=skip.split(),publish=name!='broken_proof')
def test():
    for s in scenarios():
        c=Cache();c.build(s['base']); args=s['base']|s['edit'];ran,v=c.build(args)
        assert set(s['must'])<=set(ran) and not set(s['skip'])&set(ran),(s,ran)
        assert (v is not None)==s['publish'] and v==Cache().build(args)[1],s
        for n in [0,64,256,1024]:
            small=Cache(n);small.build(s['base'])
            assert small.build(args)[1]==v and small.used<=n
        print(s['id'],s['name'],','.join(ran) or '-')
if __name__=='__main__':test()
