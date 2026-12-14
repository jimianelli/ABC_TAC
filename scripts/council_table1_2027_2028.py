"""Extract Table 1 of the two December 8, 2026 NPFMC motions.

Run from the repository root. Supply --pdf-dir for local BSAI.pdf and GOA.pdf.
The SHA-256 checks bind the column coordinates and stock order to these PDFs.
"""
import argparse
import csv
import hashlib
import io
from pathlib import Path
from urllib.request import urlopen

import pdfplumber

SOURCES = {
    "BSAI": ("https://meetings.npfmc.org/CommentReview/DownloadFile?p=6723dc13-ce1b-46f7-9db7-ca8404dbffcb.pdf&fileName=MOTION%20C5%20BSAI%20Groundfish%20Harvest%20Specs.pdf",
             "ceff4ad67af49ad775fa002034c03b4022ac01810b3d349b34ea5acf783268ff"),
    "GOA": ("https://meetings.npfmc.org/CommentReview/DownloadFile?p=1deb9baa-d3b7-45f1-9c92-e6d7ef09e3ea.pdf&fileName=MOTION%20C6%20GOA%20Specifications.pdf",
            "7774f66cb510b5c22319890437d2a131671a6390cb2121e1a8c96b0180fe3abf"),
}
# Area, 2026 reference block (skipped), then OFL, ABC, BRD, TAC twice.
# Coordinates in points from the left and top of page 2.
LAYOUT = {
    "BSAI": (82, 441, [124, 165, 350, 396, 445, 481, 520, 560, 599, 636, 679]),
    "GOA": (71, 648, [71, 103, 232, 264, 296, 328, 360, 392, 424, 456, 490]),
}
# The source has vertically merged stock cells. Map blocks to the spelling
# used in the historical compilation, checking each printed area in order.
FLAT = "W C WYAK SEO Total"
THREE = "W C E Total"
BLOCKS = {
    "BSAI": [
        ("Pollock", "EBS AI Bogoslof"), ("Pacific cod", "BS AI"),
        ("Sablefish", "BSAI/GOA BS AI"), ("Yellowfin sole", "BSAI"),
        ("Greenland turbot", "BSAI BS AI"), ("Arrowtooth flounder", "BSAI"),
        ("Kamchatka flounder", "BSAI"), ("Northern rock sole", "BSAI"),
        ("Flathead sole", "BSAI"), ("Alaska plaice", "BSAI"),
        ("Other flatfish", "BSAI"), ("Pacific ocean perch", "BSAI BS EAI CAI WAI"),
        ("Northern rockfish", "BSAI"), ("Blackspotted/Rougheye rockfish", "BSAI EBS/EAI CAI/WAI"),
        ("Shortraker rockfish", "BSAI"), ("Other rockfish", "BSAI BS AI"),
        ("Atka mackerel", "BSAI EAI/BS CAI WAI"), ("Skates", "BSAI"),
        ("Sharks", "BSAI"), ("Octopuses", "BSAI"), ("Total", "BSAI"),
    ],
    "GOA": [
        ("Pollock", "StateGHL[1] W(610) C(620) C(630) WYAK W/C/WYAK SEO"),
        ("Pacific cod", THREE), ("Sablefish", "W C WYAK SEO GOATotal AKTotal"),
        ("Shallow-water Flatfish", FLAT), ("Deep-water Flatfish", FLAT),
        ("Rex Sole", FLAT), ("Arrowtooth Flounder", FLAT), ("Flathead Sole", FLAT),
        ("Pacific Ocean Perch", FLAT), ("Northern Rockfish", THREE),
        ("Shortraker Rockfish", THREE), ("Dusky Rockfish (pelagic shelf rockfish)", FLAT),
        ("Rougheye and Blackspotted Rockfish", THREE),
        ("Demersal Shelf Rockfish", "W/C/WYAK SEO"), ("Thornyhead Rockfish", THREE),
        ("Other Rockfish", "W/C/WYAK SEO Total"), ("Atka Mackerel", "Total"),
        ("Big Skates", THREE), ("Longnose Skates", THREE), ("Other Skates", "GOA-wide"),
        ("Sharks", "GOA-wide"), ("Octopus", "GOA-wide"), ("Total", "GOA"),
    ],
}


def area_name(species, label):
    if species == "Pollock":
        return {"StateGHL[1]": "State GHL", "W(610)": "Shumagin (610)",
                "C(620)": "Chirikof (620)", "C(630)": "Kodiak (630)",
                "WYAK": "WYK (640)", "W/C/WYAK": "W/C/WYK (subtotal)",
                "SEO": "SEO (650)"}.get(label, label)
    if species == "Other Rockfish" and label == "W/C/WYAK":
        return "W/C/WYK combined"
    return {"GOATotal": "GOA Total", "AKTotal": "AK Total", "GOA-wide": "Total",
            "WYAK": "WYK", "W/C/WYAK": "W/C/WYK"}.get(label, label)


def extract(region, content):
    if hashlib.sha256(content).hexdigest() != SOURCES[region][1]:
        raise ValueError(f"Review changed {region} source before using this layout")
    top, bottom, edges = LAYOUT[region]
    with pdfplumber.open(io.BytesIO(content)) as pdf:
        chars = [c for c in pdf.pages[1].chars if top < c["top"] < bottom
                 and c["x0"] >= edges[0] and c["text"].strip()]
    lines = []
    for c in sorted(chars, key=lambda c: c["top"]):
        if not lines or c["top"] - lines[-1][0]["top"] > 2:
            lines.append([])
        lines[-1].append(c)
    labels = [(s, a) for s, areas in BLOCKS[region] for a in areas.split()]
    for index, ((stock, expected), line) in enumerate(zip(labels, lines, strict=True), 1):
        chars = sorted(line, key=lambda c: c["x0"])
        cells = ["".join(c["text"] for c in chars if l <= (c["x0"] + c["x1"]) / 2 < h)
                 for l, h in zip(edges, edges[1:])]
        if (cells[0] or "GOA") != expected:
            raise ValueError(f"{region} row {index}: expected {expected}, found {cells[0]}")
        area = area_name(stock, expected)
        for year, start in [(2027, 2), (2028, 6)]:
            ofl, abc, brd, tac = [int(v.replace(",", "")) if v not in ("", "-", "NA") else None
                                  for v in cells[start:start + 4]]
            ghl = None
            if area == "State GHL":  # GOA Table 1, footnote 1
                ghl, brd = brd, None
            yield [region, year, stock, area, ofl, abc, brd, tac, ghl, index]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf-dir", type=Path)
    parser.add_argument("--output", type=Path, default=Path("data/council-table1-2027-2028.csv"))
    args = parser.parse_args()
    rows = []
    for region, (url, _) in SOURCES.items():
        content = ((args.pdf_dir / f"{region}.pdf").read_bytes() if args.pdf_dir
                   else urlopen(url, timeout=60).read())
        rows.extend(extract(region, content))
    with args.output.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow("Region Year Species Area OFL ABC BRD TAC StateGHL TableRow".split())
        writer.writerows(rows)
    print(f"Wrote {len(rows)} records to {args.output}")


if __name__ == "__main__":
    main()
