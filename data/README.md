# Alaska groundfish harvest specifications

[Select and download a time series](https://jimianelli.github.io/ABC_TAC/time-series.html) or download the [combined annual series](https://jimianelli.github.io/ABC_TAC/downloads/annual-specifications.csv), [Council recommendations](https://jimianelli.github.io/ABC_TAC/downloads/council-specifications.csv) or [BSAI projections](https://jimianelli.github.io/ABC_TAC/downloads/bsai-projections.csv) as CSV.

## Reading the records

- `Year` is the fishing year. The combined file contains `Series = Annual` (1986–2026, historical `lag = 1`) and `Series = Council` (2027–2028). The Council download contains only the latter. The separate BSAI file keeps `Series = Projection` (2006–2026, historical `lag = 2`).
- `TAC` is total allowable catch, `ABC` is acceptable biological catch and `OFL` is the overfishing limit. Values are metric tons. Annual specifications exclude later in-season reallocations.
- `Region`, `Species` and `Area` identify a stock or geographic entry. Totals and subareas overlap. **Do not sum across areas.** The Bering Sea pollock view follows BS through 2004 and EBS from 2005. The table and download keep the original area labels.
- `SourceRow` counts from 1 after the header in the [BSAI](BSAI_OFL_ABC_TAC.csv), [GOA](GOA_OFL_ABC_TAC_specs.csv) or [Council](council-table1-2027-2028.csv) source CSV. A `+` joins two source row numbers for a derived stock total. The Council CSV also gives the row within each motion's Table 1 as `TableRow`.
- The explorer excludes regional grand totals and retains historical area records with a reported measure regardless of the optimum yield (`OY`) flag. GOA `AssmentYr` repeats the fishing year as a placeholder. The AKRO archive and exploratory scrapes are separate compilations.
- Blank measures stay missing and reported zeros remain zero. `Repeated` flags multiple records for one series, stock, area and year. The data table and CSV retain them separately and the plot leaves a gap. This affects BSAI Other Red rockfish and GOA Other Rockfish. `Note` also flags two historical GOA entries where ABC exceeds OFL.
- Selecting only ABC or only TAC places all areas in separate table and CSV columns, including separate BS and EBS columns. A repeated area value appears on an extra row with the source row in the note. The ABC view adds rows labeled `Measure = BRD` where available.

## Council recommendations for 2027 and 2028

The Council adopted the [C5 BSAI motion](https://meetings.npfmc.org/CommentReview/DownloadFile?p=6723dc13-ce1b-46f7-9db7-ca8404dbffcb.pdf&fileName=MOTION%20C5%20BSAI%20Groundfish%20Harvest%20Specs.pdf) and [C6 GOA motion](https://meetings.npfmc.org/CommentReview/DownloadFile?p=1deb9baa-d3b7-45f1-9c92-e6d7ef09e3ea.pdf&fileName=MOTION%20C6%20GOA%20Specifications.pdf) on December 8, 2026. These records represent the Council stage of the federal specifications process. Each motion's Table 1 reports the following totals in metric tons.

| Region | Year | TAC | ABC | OFL |
|---|---:|---:|---:|---:|
| BSAI | 2027 | 2,000,000 | 2,921,218 | 3,539,518 |
| BSAI | 2028 | 2,000,000 | 2,978,036 | 3,614,330 |
| GOA | 2027 | 509,663 | 567,813 | 676,429 |
| GOA | 2028 | 449,713 | 509,010 | 608,880 |

- **Sablefish** has one Alaska-wide OFL and ABC. Both regional totals include those limits. Adding the regions would count them twice. TACs are regional. The GOA `Total` row pairs the Alaska-wide OFL and ABC with the GOA TAC.
- **Biologically informed recommended distributions (BRDs)** guide the geographic allocation of TAC. ABC applies to the stock or stock complex. Some 2027 GOA area TACs exceed their BRDs, including sablefish. Combined sablefish TAC is 36,481 t against an Alaska-wide ABC of 37,436 t.
- **State guideline harvest levels (GHLs)** reduce federal GOA TACs for pollock, Pacific cod and octopus. The source CSV puts pollock's GHL in `StateGHL`, following Table 1, footnote 1. Tables 2 and 3 give Pacific cod GHLs totaling 11,524 t in 2027 and 9,856 t in 2028.
- **One-tonne differences** remain as printed. BSAI stock TACs sum to 1,999,999 t in 2028. GOA W/C/WYK pollock TAC plus GHL totals 106,222 t against a 106,221 t ABC in 2028. GOA northern rockfish area BRDs sum to 1 t below ABC in each year.

## Annual updates through 2026

The BSAI compilation already includes the [2026 final specifications](https://www.govinfo.gov/content/pkg/FR-2026-03-10/html/2026-04684.htm). Its 37 comparable stock and area entries agree with the [NOAA summary](https://www.fisheries.noaa.gov/s3/2025-06/bsai-historic-akro.csv). The other two entries are combined BSAI Pacific cod and Alaska-wide sablefish. The stock labeled Northern rock sole includes both species of rock sole in the 2026 rule.

The GOA spreadsheet ends in 2024. The next two years come from Table 1 of the [2025](https://www.govinfo.gov/content/pkg/FR-2025-03-18/html/2025-04371.htm) and [2026](https://www.govinfo.gov/content/pkg/FR-2026-03-11/html/2026-04753.htm) final rules. The latter supersedes the earlier 2026 Pacific cod and octopus values in the archive.

- The 2026 pollock total adds the Western/Central/West Yakutat subtotal and Southeast Outside. The subtotal ABC already accounts for the state guideline harvest level.
- In 2025 and 2026 demersal shelf rockfish totals combine W/C/WYK and SEO. W/C/WYK demersal shelf rockfish previously fell under Other Rockfish. The GOA sablefish total uses the Alaska-wide OFL and ABC and the GOA TAC, consistent with 2024.
- In 2025 the 22 stock totals match all three printed totals. In 2026 the OFL and ABC match. The stock TACs sum to **472,531 t**, consistent with [NOAA catch accounting](https://www.fisheries.noaa.gov/sites/default/files/akro/car110_goa2026.html). The printed total of **470,482 t** is retained as the separate `Species = Total` row in the source CSV. The difference is 2,049 t.

## Reproducibility

Run these commands from the repository root with Python 3.10 or later. The [Council script](../scripts/council_table1_2027_2028.py) uses `pdfplumber` to read page 2 of each motion, verifies the PDF hashes and area order, and writes [the Table 1 extract](council-table1-2027-2028.csv). It downloads both PDFs by default. Add `--pdf-dir DIRECTORY` to use saved files named `BSAI.pdf` and `GOA.pdf`.

The GOA 2025–2026 script verifies the source hashes, area sums, stock totals and known discrepancy. Supply `--cache DIRECTORY` for saved GovInfo files named `2025.html` and `2026.html`.

```sh
python3 scripts/council_table1_2027_2028.py
python3 scripts/goa_table1_2025_2026.py data --output /tmp/goa-table1.csv
quarto render doc/time-series.qmd --to html
```

In R, `read_harvest_series()` returns all three series. This example follows GOA Pacific cod through the Council recommendations.

```r
source("R/harvest_series.R")
specs <- read_harvest_series()
check_harvest_series(specs)
specs |>
  dplyr::filter(Series %in% c("Annual", "Council"), Region == "GOA",
                Species == "Pacific cod", Area == "Total", Year >= 2020) |>
  dplyr::arrange(Year)
```

## BSAI total catch, 2013 through 2025

`BSAI_total_catch_by_year.csv` contains the published Total Catch value from the Total row in NOAA Alaska Region CAR110 BSAI Annual Catch Report with CDQ files, in metric tons. Each report covers the year through December 31. The file includes year, catch, cutoff date, CDQ coverage, report date, source link, download time, and a file checksum (a SHA-256 value used to detect changes to the source file).

- Source index: <https://www.fisheries.noaa.gov/alaska/commercial-fishing/fisheries-catch-and-landings-reports-alaska>
- Source URL pattern: `https://www.fisheries.noaa.gov/sites/default/files/akro/car110_bsai_with_cdq{year}.html`
- Saved NOAA web reports (stored as `.html.txt`) and their source details: `source/bsai-annual-catch/`
- Script for reading the reports: `../scripts/build_bsai_total_catch.py`; add `--refresh` to download current copies.
- Data checks: `BSAI_total_catch_validation.json`. The annual series uses the published total once. The script checks it against the sum of catches listed by area and fishing category. Sums of the rounded rows differ from the published totals by at most 4 metric tons.
- Figure script: `../R/plot_bsai_total_catch.R` (base R only).

The totals cover the groundfish categories in each annual report: squid is present through 2018 and sculpin through 2020. The species included therefore change across years. NOAA reports catches of ecosystem components separately; crab, salmon, and halibut fisheries also require separate records. NOAA can revise its catch reports after the calendar year ends. The series covers complete years through 2025; fishing continues in 2026. `Catch1991-2025.csv` contains the separate EBS pollock series.
