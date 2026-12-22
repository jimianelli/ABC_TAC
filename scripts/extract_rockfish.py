from pathlib import Path
import numpy as np,csv
import sys
src=Path(sys.argv[1])
dest=Path('data/abc-decomposition')
for key in ('pop','nork'):
 with open(dest/(key+'.csv'),'w') as f:
  w=csv.writer(f,lineterminator='\n');w.writerow(['year','age','N_million','maturity','grams','sel','M','B100_t','catch1','catch2','R_million'])
  for year in [2024,2026]:
   pop=key=='pop'
   if year==2024:
    s=(src/('pop.dat' if pop else 'n2026.dat')).read_text().splitlines()
    M,mat,wt,sel,N,R=[np.fromstring(s[j-1],sep=' ') for j in [26,28,30,34,36,40]]
    if pop:
     def calc(f):
      z=M+sel*f
      return sum(N*wt*f*sel*(-np.expm1(-z))/z)
     lo,hi=0,1
     for _ in range(60):
      mid=(lo+hi)/2
      if calc(mid)<29761:lo=mid
      else:hi=mid
     surv=N*np.exp(-M-sel*mid);N=np.r_[R.mean(),surv[:-1]];N[-1]+=surv[-1]
    rows=zip(range(2,len(N)+2),N,mat,wt,sel)
    extra=[M[0],343618,23831,31058,R.mean()] if pop else [M[0],84695,1170,1827,R.mean()]
   else:
    s=(src/(key+'26')).read_text().split('Model estimated numbers (thousands)')[1].splitlines()[5:]
    rows=[]
    for l in s[:28 if pop else 50]:
     a,num,mat,wt,sel,_=map(float,l.replace(',','').split())
     rows.append([int(a),num/1000,mat/100,wt,sel])
    extra=[.072,381988,30352,26211,'NA'] if pop else [.059,78509,835,1326,'NA']
   for r in rows:w.writerow([year,*r,*extra])
