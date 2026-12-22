"""Run with paths to spmR and goa_nork clones. Read immutable Git objects."""
import csv, subprocess, sys, re
from urllib.parse import quote
sources = [
 ('afsc-assessments/spmR','72f18f47b027e85d677a2241cdc39f94671c9725'),
 ('noaa-afsc/goa_nork','633ad569c5ba8066e5511649e7b228b443dde7f0')]
rows=[]
def read(repo,path,fmp,stock,archive):
    name,sha=sources[repo]
    lines=subprocess.check_output(['git','-C',sys.argv[repo+1],'show',sha+':'+path]).decode('latin1').splitlines()
    fields=' '.join(line.split('#')[0] for line in lines).split()
    g,s,n=map(int,[fields[3],fields[4],fields[10]])
    idx=next(i for i,line in enumerate(lines) if i>8 and line.strip().startswith("#") and re.search("sel",line,re.I))

    block=[]
    for line in lines[idx+1:]:
        if line.strip().startswith("#") and block and "sel" not in line.lower() and re.search("[a-zA-Z]",line): break
        block.extend(line.split("#")[0].split())
    assert len(block)==s*g*n, path
    vals=list(map(float,block))
    assert len(vals)==s*g*n and min(vals)>=0, path
    curves=[vals[i:i+n] for i in range(0,len(vals),n)]
    flat=sum(max(v)==min(v) for v in curves)
    rows.append([fmp,stock,archive,fields[0],g,s,n,fields[7],flat,len(curves),min(vals),max(vals)," ".join(block),
        'https://github.com/'+name+'/blob/'+sha+'/'+quote(path)+'#L'+str(idx+1)])
goa={'atf':'Arrowtooth flounder','dover':'Dover sole','dusky':'Dusky rockfish','fhs':'Flathead sole','nork':'Northern rockfish','nrs_c':'Northern rock sole · C','nrs_w':'Northern rock sole · W','pop':'Pacific ocean perch','rebs':'Rougheye / blackspotted','rex_e':'Rex sole · E','rex_wc':'Rex sole · WC','sable':'Sablefish','srs_c':'Southern rock sole · C','srs_w':'Southern rock sole · W','wp':'Pollock'}
bs={'data/bsai_akp':'Alaska plaice','data/bsai_akplcss':'Alaska plaice','data/bsai_atka':'Atka mackerel','data/bsaipop2016_model3_ta11_har':'Pacific ocean perch','data/bsaire2016_ta11_har_2000':'Rougheye','data/aicod':'Pacific cod · AI','data/ebswp':'Pollock · EBS','data/gturb':'Greenland turbot','data/yfs':'Yellowfin sole','BSAI NRS/ForProjections':'Northern rock sole','AI_pollock/AI20_M1_proj':'Pollock · AI','AI_pollock/AI20_M2_proj':'Pollock · AI'}
for key,stock in goa.items():
    read(0,'examples/tier3_2021/data/goa_'+key+'.dat','GOA',stock,'SPM tier3_2021')
for key,stock in bs.items():
    read(0,'examples/'+key+'.dat','BSAI',stock,'SPM '+key.split('/')[-1])
for path in ['2021/proj/data/goa_northern','2022/m22.1/proj/data/goa_northern','2023/update/proj/model/data/nork','2024/base/proj/data/goa_northern']:
    read(1,path+'.dat','GOA','Northern rockfish','NOAA '+path.split('/proj')[0])
with open('data/abc-decomposition/spm-history.csv','w') as out:
    writer=csv.writer(out,lineterminator='\n')
    writer.writerow('fmp stock archive model gears sexes ages ABC_SPR constant curves minimum maximum schedules source'.split())
    writer.writerows(sorted(rows))
