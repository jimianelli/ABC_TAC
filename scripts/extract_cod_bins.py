"""Run with cod-study as argument. Each group uses a common executable."""
import csv
import sys
from pathlib import Path
import numpy as np

root = Path(sys.argv[1])
dest = Path("data/abc-decomposition/feb")

def series(report, section, prefix):
    lines = report.split('\n' + section + ' report:', 1)[1].splitlines()
    row = next(line.split() for line in lines if line.split()[:len(prefix.split())] == prefix.split())
    assert len(row) == len(prefix.split()) + 11
    return list(map(float, row[-11:]))

groups = {'February':['feb','drivers/febShift','drivers/binsUpdated'],
          'November':['drivers/release_novOldBins','drivers/release_lowerOnly','drivers/release_2026']}
with (dest/'bins.csv').open('w') as out, (dest/'bins_history.csv').open('w') as hist:
    writer = csv.writer(out, lineterminator='\n')
    history = csv.writer(hist, lineterminator='\n')
    writer.writerow(['inputs','bins','age','length_cm','weight_kg','N_million','K','M','heatwave','ABC2027','SSB2027','gradient','min_eigen'])
    history.writerow(['inputs','bins','year','SSB_t'])
    for base,paths in groups.items():
        for bins,path in zip(['February','Shift','November'],paths):
            p = root/path
            report = (p/'Report.sso').read_text()
            length = series(report,'MEAN_SIZE_TIMESERIES','1 2027 1 1')
            weight = series(report,'MEAN_BODY_WT(Begin)','1 2027 1')
            numbers = series(report,'NUMBERS_AT_AGE','1 1 1 1 1 1 1 2027 1 2027 B FORE')
            lines = (p/'ss3.par').read_text().splitlines()
            gradient = float(lines[0].split()[-1])
            with (p/'admodel.hes').open('rb') as f:
                n = int(np.fromfile(f,'i',1)[0])
                h = np.fromfile(f,'d',n*n).reshape((n,n))
            eig = np.linalg.eigvalsh((h+h.T)/2)[0]
            assert eig>0 and gradient<1e-4 and n==int(lines[0].split()[5])
            abc = next(s.split() for s in (p/'Forecast-report.sso').read_text().splitlines() if s.startswith('1 2027 3 '))
            assert abs(sum(float(abc[j]) for j in [11,19,27])-float(abc[36]))<1
            params = [float(lines[lines.index('# MGparm[%d]:'%j)+1]) for j in (4,1,15)]
            for a in range(11):
                writer.writerow([base,bins,a,length[a],weight[a],round(numbers[a]/1000,9),*params,abc[36],float(abc[8])/2,gradient,eig])
            for line in report.split('\nTIME_SERIES report:')[1].splitlines()[2:60]:
                r = line.split()
                if len(r)>6 and r[2]=='TIME':
                    history.writerow([base,bins,r[1],float(r[6])/2])
