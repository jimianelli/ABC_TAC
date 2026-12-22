"""Run from the project root with the directory of the three ADMB probes."""
import csv
import math
import sys
from pathlib import Path

rows = []
for case in ("age", "uniform", "mixed"):
    folder = Path(sys.argv[1]) / case
    log = (folder / "two.log").read_text().splitlines()
    assert log[-1].startswith("Finished simulations")
    rate = float(next(line for line in log if line.startswith("F40 ")).split()[1])
    expected = list(map(float, (folder / "nork.dat").read_text().splitlines()[33].split()))
    read = list(map(float, next(line for line in log if line.startswith("READ ")).split()[1:]))
    assert len(read) == len(expected) == 50
    assert all(math.isclose(a,b,rel_tol=6e-6) for a,b in zip(expected,read))
    runs = [line.split() for line in (folder / "bigfile.out").read_text().splitlines()
            if line.startswith("1 nork ")]
    for year in (2027,2028):
        group = [r for r in runs if int(r[2]) == year]
        assert len(group) == 5 and all(r == group[0] for r in group)
        r = group[0]
        assert float(r[5]) == (1326 if year == 2027 else float(r[3]))
        rows.append([case,year,rate,r[6],r[3],r[5],r[7]])
with open("data/abc-decomposition/northern-experiments.csv","w") as out:
    writer = csv.writer(out,lineterminator="\n")
    writer.writerow(["case","year","F40","SSB_t","ABC_t","catch_t","applied_F"])
    writer.writerows(rows)
