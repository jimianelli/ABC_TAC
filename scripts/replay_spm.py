"""python3 scripts/replay_spm.py spmR_clone goa_nork_clone scratch_directory"""
from pathlib import Path
import subprocess, os, sys, csv, re, math
from urllib.parse import quote
sp,nr,tmp=map(lambda a:Path(a).resolve(),sys.argv[1:])
tmp.mkdir(exist_ok=True)
roots={sp:('afsc-assessments/spmR','72f18f47b027e85d677a2241cdc39f94671c9725'),nr:('noaa-afsc/goa_nork','633ad569c5ba8066e5511649e7b228b443dde7f0')}
def get(folder,name):
    p=folder/name
    root=next(r for r in roots if r in p.parents)
    return subprocess.check_output(['git','-C',root,'show',roots[root][1]+':'+str(p.relative_to(root))]).decode('latin1')
ex=sp/'examples'
for model,folder,name in [('spm',ex/'ebspollock','spm.tpl'),('legacy',nr/'2021/proj','main.tpl')]:
    t=get(folder,name)
    t=t.replace('PRELIMINARY_CALCS_SECTION','''PRELIMINARY_CALCS_SECTION
  int treatment=atoi(getenv("TREATMENT"));
  if(treatment==1) {sel_F=1.;sel_M=1.;}
''').replace('  compute_spr_rates();','''  compute_spr_rates();
  cout<<"Reference "<<F40<<endl;
  if(treatment==2) {sel_F=1.;sel_M=1.;}
  cout<<"Projection "<<sel_F(1,1)<<endl;''').replace('stochastic approach"<<endl;exit(1)','stochastic approach"<<endl;exit(0)')
    t=t.replace('value(square( rnorms(i,j) ))','rnorms(i,j)*rnorms(i,j)')
    path=tmp/(model+'.tpl')
    if not (tmp/model).exists() or path.read_text()!=t:
        path.write_text(t)
        with open(tmp/(model+'.build'),'w') as log:
            subprocess.run(['admb',path.name],cwd=tmp,stdout=log,stderr=subprocess.STDOUT,check=True)
cases=[]
for fmp,items in [('BSAI',{'AI_pollock':'Pollock · AI','AKplaice':'Alaska plaice','BSAI NRS':'Northern rock sole','BSRE_AI':'Rougheye · AI','atka':'Atka mackerel','ebspollock':'Pollock · EBS','yfs':'Yellowfin sole'}),('GOA',{'goa_atf':'Arrowtooth flounder','goa_flathead':'Flathead sole','goa_pop':'Pacific ocean perch','goa_pollock':'Pollock','goa_rebs':'Rougheye / blackspotted','sablefish':'Sablefish'})]:
    for key,label in items.items():
        cases.append((fmp,label,key,ex/key,ex/key,'spm'))
for key,folder in [('2021','2021/proj'),('2022','2022/m22.1/proj'),('2023 update','2023/update/proj'),('dusky','goa_dusky')]:
    root=(ex if key=='dusky' else nr)/folder
    split=key in ('2023 update','dusky')
    for suffix in ('author_f','max_f' if split else 'maxout'):
        cases.append(('GOA','Dusky rockfish' if key=='dusky' else 'Northern rockfish',
                      key+' '+suffix,root/('model' if split else ''),root/suffix,'legacy'))
for key,label in [('gm1','Northern rock sole · C'),('gm2','Northern rock sole · W (inferred)'),('t1','Atka mackerel')]:
    cases.append(('BSAI' if key=='t1' else 'GOA',label,key,ex/key,ex/key,'spm'))

def tokens(text):
    return ' '.join(line.split('#')[0] for line in text.splitlines()).split()
for fmp,label,key,folder,output,model in cases:
    files=['spm.dat'] if model=='spm' else ['setup.dat','spp_catch.dat']
    if key in ('gm1','gm2'):
        deck={'spm.dat':get(folder,'setup.dat')+'\n'+get(folder,'spp_catch.dat'),'tacpar.dat':get(folder,'tacpar.dat')}
    elif key=='t1':
        deck={'spm.dat':'Std 3 7 1 2 3 4 5 6 7 1 1 1 0 0 1 14 100 2019\n'+get(ex,'data/t1_spcat.dat'),'tacpar.dat':get(ex/'atka','tacpar.dat')}
        folder=ex
    else:
        deck={name:get(folder,name) for name in files+['tacpar.dat']}
    if model=='legacy':
        species='dusky' if key.startswith('dusky') else 'northern' if key.startswith('2023') else 'goa_northern'
        catchfile='data/'+species+('_max' if output.name.startswith('max') else '')+'_spcat.dat'
        deck['spp_catch.dat']=get(folder,catchfile)
        if key.startswith('2021'):
            deck['setup.dat']='\n'.join(tokens(deck['setup.dat'])[:-1]+['2020'])+'\n'
    if key in ('gm1','gm2','t1'):
        # Archived Alt 1 catch follows ABC from projection year two.
        data=tokens(deck['spm.dat'])
        data[19]='1'
        deck['spm.dat']='\n'.join(data[:31])+'\n'
    name=tokens(deck[files[-1]])[23 if model=='spm' else 2]
    deck[name]=get(folder,name)
    for i,mode in enumerate(('age','uniform','mixed')):
        work=tmp/key/mode
        work.mkdir(parents=True,exist_ok=True)
        for file,data in deck.items():
            p=work/file
            p.parent.mkdir(exist_ok=True)
            p.write_text(data)
        with open(work/'run.log','w') as log:
            result=subprocess.run([tmp/model],cwd=work,env=dict(os.environ,TREATMENT=str(i)),stdout=log,stderr=subprocess.STDOUT,timeout=40)
        assert result.returncode==0, (key,mode,result.returncode)
        lines=(work/'run.log').read_text(errors='replace').splitlines()
        print(key,mode,result.returncode,next((l for l in lines if l.startswith('Reference ')),'?'),lines[-1][:65] if lines else 'empty',flush=True)

def extract(folder,model,saved):
    def load(name):
        return get(folder,name) if saved else (folder/name).read_text()
    text=load('means.out').split('Alternative 2 ')[0]
    ref=[float(line.split()[1]) for line in text.splitlines() if line.startswith('Equil_Fabc')]
    assert ref[3]==0.4, folder
    def series(section):
        block=text.split('Alternative 1 '+section)[1].split('Alternative')[0]
        return {int(y):float(v) for y,v in re.findall(r'(?m)^(\d{4})\s+([.0-9eE+-]+)',block)}
    ssb=series('Sp_Biomass')
    abc=series('MaxABCs' if 'MaxABCs' in text else 'ABCs')
    if saved and folder==ex/'goa_dusky/author_f':
        abc={int(r['Year']):float(r['ABC']) for r in csv.DictReader(load('bigsum.csv').splitlines()) if r['Alt']=='1'}
    elif model=='legacy':
        byyear={y:[] for y in ssb}
        for line in load('bigfile.out').splitlines():
            parts=line.split()
            if parts and parts[0]=='1':
                byyear[int(parts[2])].append(float(parts[3]))
        for y,values in byyear.items():
            assert len(values)==1000,(folder,y,len(values))
            abc[y]=float(format(math.fsum(values)/len(values),'.6g'))
    assert ssb.keys()==abc.keys() and len(ssb) in [14,15],folder
    return {y:[ref[2],v,abc[y]] for y,v in ssb.items()}

rows=[]
modes=['age','uniform','mixed']
for fmp,label,key,folder,output,model in cases:
    saved=extract(output,model,True)
    root=sp if output.is_relative_to(sp) else nr
    source='https://github.com/'+roots[root][0]+'/tree/'+roots[root][1]+'/'+quote(str(output.relative_to(root)))
    replay=[]
    for i,mode in enumerate(modes):
        work=tmp/key/mode
        log=(work/'run.log').read_text()
        assert 'Finished simulations using standard' in log
        curve=list(map(float,re.search('(?m)^Projection (.+)',log)[1].split()))
        assert (min(curve)==max(curve)==1)==(i!=0)
        values=extract(work,model,False)
        rate=float(re.search('(?m)^Reference (.+)',log)[1])
        assert rate==next(iter(values.values()))[0] and saved.keys()==values.keys(),key
        replay.append(values)
    for y,target in saved.items():
        results=[v[y] for v in replay]
        matches=[[abs(a-b)<=1e-5*a for a,b in zip(target,res)] for res in results]
        def matching(indices):
            return ' + '.join(mode for mode,ok in zip(modes,matches) if all(ok[j] for j in indices)) or 'none'
        joint=matching(range(3))
        if joint!='age': print('Check',key,y,target,results[0],joint)
        rows.append([fmp,label,key,y,*target,*sum(results,[]),*[matching([j]) for j in range(3)],joint,source])
with open('data/abc-decomposition/spm-replay.csv','w') as stream:
    writer=csv.writer(stream,lineterminator='\n')
    writer.writerow(['fmp','stock','run','year']+[m+'_'+k for m in ['saved']+modes+['match'] for k in ['F40','SSB','ABC']]+['joint','source'])
    writer.writerows(sorted(rows))
