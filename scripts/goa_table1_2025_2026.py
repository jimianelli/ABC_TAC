"""Rebuild the 2025 and 2026 Gulf of Alaska annual specifications from NOAA Table 1.

Run with Python 3.10+ and the path to the repository's data directory.
The CSV output is a standalone two-year extract. Existing inputs are read-only.
"""
import argparse
import csv
from hashlib import sha256
from pathlib import Path
import urllib.request

SOURCES = {
    2025: ("https://www.govinfo.gov/content/pkg/FR-2025-03-18/html/2025-04371.htm",
           "d5bcf6004aa6c06e4a456707cf39b6aee932335e9afadc0a5e075525e8ee173d"),
    2026: ("https://www.govinfo.gov/content/pkg/FR-2026-03-11/html/2026-04753.htm",
           "78a4e233b2e092ee3b5016e78fe21a78978c2f6b6acf63d99568cbb27ace8a9f")
}
# Columns in GovInfo's fixed-width text version of Table 1.
WIDTHS = {2025: (44, 73), 2026: (40, 64)}
TOTALS = {2025: (709422, 590762, 514619), 2026: (662391, 550626, 470482)}
FIELDS = "AssmentYr ProjYear lag Area Species ABC OFL TAC OY Order".split()
NAMES = {
    "dusky rockfish": "Dusky Rockfish (pelagic shelf rockfish)",
    "rougheye/blackspotted rockfish": "Rougheye and Blackspotted Rockfish",
    "big skate": "Big Skates", "longnose skate": "Longnose Skates",
    "octopuses": "Octopus"
}

def check(ok, description):
    if not ok:
        raise ValueError(description)

def parse_amount(value):
    if value in ("n/a", "NA") or set(value) == {"."}:
        return None
    return int(value.replace(",", ""))

def table(year, cache):
    url, digest = SOURCES[year]
    local = cache / f"{year}.html"
    body = local.read_bytes() if local.exists() else urllib.request.urlopen(url, timeout=45).read()
    check(sha256(body).hexdigest() == digest, f"{year}: source changed. Review Table 1.")
    text = body.decode().split(f"Table 1--Final {year} OFLs")[1].split("\n\\1\\")[0]
    area, ofl = WIDTHS[year]
    rows = {}
    for line in text.splitlines()[7:]:
        if not line.strip() or line.startswith("[[Page") or set(line.strip()) == {"-"}:
            continue
        check(len(line) == 112, f"Unexpected row: {line}")
        stock = line[:area].strip(" .").split("\\")[0].strip()
        if stock:
            species = stock
        place = line[area:ofl].strip(" .").split("\\")[0].strip()
        values = tuple(map(parse_amount, line[ofl:].split()))
        key = species, place
        check(key not in rows and len(values) == 3, f"Review {key}: {line}")
        rows[key] = values
    return rows

def plus(left, right):
    return tuple(a + b for a, b in zip(left, right))

def normalize(year, raw, names):
    rows = {}
    for (stock, area), values in raw.items():
        species = names[NAMES.get(stock.lower(), stock).lower()][0]
        if species == "Total":
            area = ""
        elif area == "GW":
            area = "Total"
        elif species == "Other Rockfish" and area == "W/C/WYK":
            area = "W/C/WYK combined"
        key = species, area
        check(key not in rows, f"Duplicate {key}")
        rows[key] = values
    # As in 2024, Table 1 footnote 4 gives Alaska-wide OFL/ABC and GOA TAC.
    ofl, abc, tac = rows["Sablefish", "Total"]
    subtotal = rows.pop(("Sablefish", "Subtotal TAC"))
    check(tac is None and subtotal[:2] == (None, None), "Review sablefish scope")
    check(subtotal[2] == sum(rows["Sablefish", a][2] for a in ("W", "C", "WYK", "SEO")), "Sablefish TAC")
    rows["Sablefish", "Total"] = ofl, abc, subtotal[2]
    pollock = plus(rows["Pollock", "W/C/WYK (subtotal)"], rows["Pollock", "SEO (650)"])
    if year == 2026:
        check(("Pollock", "Total") not in rows, "Review 2026 pollock total")
        rows["Pollock", "Total"] = pollock
    check(pollock == rows["Pollock", "Total"], "Pollock sum mismatch")
    # The state guideline harvest level already appears in the W/C/WYK ABC.
    check(pollock[1] - pollock[2] == {2025: 4526, 2026: 3326}[year], "Pollock GHL")
    dsr = "Demersal Shelf Rockfish"
    check((dsr, "Total") not in rows, "Review DSR total")
    rows[dsr, "Total"] = plus(rows[dsr, "W/C/WYK"], rows[dsr, "SEO"])
    check(rows["Total", ""] == TOTALS[year], "Published totals changed")
    # Independently verify each species' printed amount against its disjoint
    # area entries, where available. For pollock, the W/C/WYK subtotal
    # already contains the four statistical areas. Sablefish OFL/ABC are
    # Alaska-wide and cannot be checked against the GOA allocations alone.
    for (species, area), stock_values in rows.items():
        if area != "Total":
            continue
        parts = [v for (s, a), v in rows.items()
                 if s == species and a != "Total"
                 and (s != "Pollock" or a in {"W/C/WYK (subtotal)", "SEO (650)"})]
        for column, amount in enumerate(stock_values):
            if species == "Sablefish" and column != 2:
                continue
            reported = [p[column] for p in parts if p[column] is not None]
            if reported:
                check(sum(reported) == amount, f"{year} {species} area sum mismatch")
    totals = [v for (s, a), v in rows.items() if a == "Total"]
    summed = tuple(map(sum, zip(*totals)))
    print(f"{year}: {len(raw)} Table 1 rows, {len(rows)} normalized, {len(totals)} stocks. OFL, ABC, TAC sums {summed}, published {TOTALS[year]}.")
    # The 22 published stock TACs exceed Table 1's printed 2026 total by 2,049 t.
    # Retain the source rows and grand total as printed. Never adjust individual stocks.
    delta = tuple(a - b for a, b in zip(summed, TOTALS[year]))
    check(len(totals) == 22 and delta == (0, 0, 2049 if year == 2026 else 0), "Review total")
    for (s, a), (o, b, t) in rows.items():
        check(o is None or b is None or o >= b, f"ABC exceeds OFL: {s} {a}")
        check(b is None or t is None or b >= t, f"TAC exceeds ABC: {s} {a}")
    return rows

def compare_akro(year, rows, archive, names):
    mismatches = []
    for row in archive:
        if int(row["YEAR"]) != year or row["AREA_LABEL"] == "State GHL":
            continue
        species = row["SPECIES_GROUP_LABEL"]
        species = names[NAMES.get(species.lower(), species).lower()][0]
        area = row["AREA_LABEL"]
        if area == "GOA":
            area = "Total"
        if species == "Other Rockfish" and area == "W/C/WYK":
            area = "W/C/WYK combined"
        values = tuple(parse_amount(row[col]) for col in ["OVERFISHING_LEVEL", "ACCEPTABLE_BIOLOGICAL_CATCH", "TOTAL_ALLOWABLE_CATCH"])
        if rows[species, area] != values:
            mismatches.append((species, area, values, rows[species, area]))
    print(f"{year} AKRO differences in OFL, ABC, TAC (archive then Table 1):")
    for diff in mismatches:
        print(" ", *diff)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data", type=Path)
    parser.add_argument("--cache", type=Path, default=Path("."))
    parser.add_argument("--output", type=Path, default=Path("GOA_OFL_ABC_TAC_2025_2026.csv"))
    args = parser.parse_args()
    with (args.data / "GOA_OFL_ABC_TAC_specs.csv").open(encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)
        check(reader.fieldnames == FIELDS, "Historical schema changed")
        names = {r["Species"].lower(): (r["Species"], int(r["Order"])) for r in reader if r["ProjYear"] == "2024"}
    with (args.data / "goa-historic-akro.csv").open(encoding="utf-8-sig") as file:
        archive = list(csv.DictReader(file))
    output = []
    for year in SOURCES:
        rows = normalize(year, table(year, args.cache), names)
        compare_akro(year, rows, archive, names)
        for (species, area), (ofl, abc, tac) in rows.items():
            output.append([year, year, 1, area, species, abc, ofl, tac, 1, names[species.lower()][1]])
    output.sort(key=lambda r: (r[1], r[-1], r[3]))
    with args.output.open("w", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(FIELDS)
        writer.writerows(output)
    print(f"Wrote {len(output)} rows to {args.output}")

if __name__ == "__main__":
    main()
