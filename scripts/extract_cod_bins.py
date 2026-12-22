"""Run from repository root with the cod-study directory as argument."""
import csv
import sys
from pathlib import Path

root = Path(sys.argv[1])
with (root/'drivers/diagnostics.csv').open() as f:
    fits = {r['case']: r for r in csv.DictReader(f)}

def series(report, section, prefix):
    lines = report.split('\n' + section + ' report:', 1)[1].splitlines()
    row = next(line.split() for line in lines if line.split()[:len(prefix.split())] == prefix.split())
    assert len(row) == len(prefix.split()) + 11
    return list(map(float, row[-11:]))

with open('data/abc-decomposition/feb/bins.csv','w') as out:
    writer = csv.writer(out, lineterminator='\n')
    keys = ['K','M','heatwave','ABC2027','gradient','min_eigen']
    writer.writerow(['inputs','bins','age','length_cm','weight_kg','N_million',*keys])
    for i,(case,path) in enumerate([('February','feb'),('binsUpdated','drivers/binsUpdated'),
                                   ('novOldBins','drivers/novOldBins'),('November','2026')]):
        report = (root/path/'Report.sso').read_text()
        length = series(report,'MEAN_SIZE_TIMESERIES','1 2027 1 1')
        weight = series(report,'MEAN_BODY_WT(Begin)','1 2027 1')
        numbers = series(report,'NUMBERS_AT_AGE','1 1 1 1 1 1 1 2027 1 2027 B FORE')
        for a in range(11):
            writer.writerow([['February','November'][j] for j in (i//2,i%2)] +
                            [a,length[a],weight[a],numbers[a]/1000] + [fits[case][k] for k in keys])
