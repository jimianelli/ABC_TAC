"""Pass two fitted SS3 directories (2024 then 2026). Run at repo root."""
import csv,sys
feb="--feb" in sys.argv
if feb: sys.argv.remove("--feb")
east="--ebs" in sys.argv
if east: sys.argv.remove("--ebs")
from pathlib import Path
import numpy as np

def extract(path,y):
    p=Path(path)
    n=(21 if y==2024 else 15) if east else 11
    nf=1 if east else 3
    lines=(p/'Report.sso').read_text().splitlines()
    forecasts=(p/'Forecast-report.sso').read_text().splitlines()
    def section(name):
        return next(i for i,s in enumerate(lines) if s.startswith(name+' '))
    def age(name,yr,fleet='NA'):
        row=next(s for s in lines if s.startswith(name+' ') and s.split()[1:3]==[str(fleet),str(yr)])
        return np.array(row.split()[-n:],float)
    def fleets(name,yr):
        return np.stack([age(name,yr,f) for f in range(1,nf+1)])
    def vector(name,yr):
        i=section(name)
        return np.array(next(s for s in lines[i:] if s.startswith('1 1 '+str(yr)+' ')).split()[-n:],float)
    def m(yr):
        return float(next(s for s in lines[section('Natural_Mortality'):] if s.startswith('1 1 1 1 1 1 1 '+str(yr)+' ')).split()[-1])
    def field(name):
        return float(next(s for s in forecasts if s.startswith(name+' ')).split()[1])
    f=next(s.split() for s in forecasts if s.startswith(f'1 {y+1} 1 '))
    if east and y==2024: f.insert(5,'1')
    rel=np.array([f[i] for i in (17,25,33)[:nf]],float)
    rel/=rel.sum()
    base=np.array(forecasts[next(i for i,s in enumerate(forecasts) if s.startswith('Bmark_relF'))+1].split()[:nf],float)
    def wt(yr,weights):
        return (weights*fleets('bodywt',yr)).sum(axis=0)/np.where(weights.sum(axis=0)>0,weights.sum(axis=0),1)
    terminal=fleets('F',y)
    z=m(y)+terminal.sum(axis=0)
    N=vector('NUMBERS_AT_AGE_Annual_2',y)/1000
    w=wt(y,terminal)
    catch=sum(N*terminal.sum(axis=0)*w*(-np.expm1(-z))/z)
    print(y,catch,field('Fmult'),field('SSB_unfished(Bmark)')/5000)
    future=rel[:,None]*fleets('Asel2',y+1)
    extra={}
    if east:
        extra=dict(sel2=age('Asel2',y+2,1),fish2=age('bodywt',y+2,1),spawn2=age('Fecund',y+2)/2)
    if feb:
        # Both forecasts start from January 2026 and remove the specified 2026 ABC.
        if y==2025:
            N=vector('NUMBERS_AT_AGE_Annual_2',2026)/1000
            terminal=future
            w=wt(2026,terminal)
            future=rel[:,None]*fleets('Asel2',2027)
        catch=41.520
    return dict(**extra,year=y,age=np.arange(n),N=N,M=m(y),s0=terminal.sum(axis=0)/max(terminal.sum(axis=0)),
                w0=w,catch=catch,sel=future.sum(axis=0),fish=wt(2027 if feb else y+1,future),spawn=age('Fecund',2027 if feb else y+1)/2,
                recruitment=float(f[10])/1000,refR=field('Recr_unfished(Bmark)')/1000,
                refM=m(1974),refSel=base@fleets('Asel2',1974),refSpawn=age('Fecund',1974)/2)

rows=[]
for year,path in zip([2025 if feb else 2024,2026],sys.argv[1:],strict=True):
    data=extract(path,year)
    rows.extend(dict(zip(data,r)) for r in zip(*np.broadcast_arrays(*data.values())))
with open('data/abc-decomposition/'+('feb/goa' if feb else 'ebs' if east else 'goa')+'-cod.csv' ,'w') as out:
    writer=csv.DictWriter(out,fieldnames=rows[0],lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
