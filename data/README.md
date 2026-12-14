# Alaska groundfish harvest specifications

[Select and download a time series](https://jimianelli.github.io/ABC_TAC/time-series.html) or download the [annual values](https://jimianelli.github.io/ABC_TAC/downloads/annual-specifications.csv) and [BSAI projections](https://jimianelli.github.io/ABC_TAC/downloads/bsai-projections.csv) in CSV format.

## Reading the records

- `Year` is the fishing year (`ProjYear`). `Series` distinguishes annual specifications (`lag = 1`) from earlier two-year projections for that year (`lag = 2`).
- `TAC` is total allowable catch, `ABC` is acceptable biological catch and `OFL` is the overfishing limit. Values are metric tons. Annual specifications exclude later in-season reallocations.
- `Region`, `Species` and `Area` identify a stock or geographic entry. Totals and subareas overlap. **Do not sum across areas.** The Bering Sea pollock view follows BS through 2004 and EBS from 2005. The table and download keep the original area labels.
- `SourceRow` counts records from 1 after the header in [BSAI](BSAI_OFL_ABC_TAC.csv) or [GOA](GOA_OFL_ABC_TAC_specs.csv). All area records with at least one reported measure qualify, regardless of the source's optimum yield (`OY`) flag. The explorer excludes regional grand totals. GOA `AssmentYr` repeats the fishing year as a placeholder.
- Blank measures stay missing and reported zeros remain zero. `Repeated` flags multiple records for one series, stock, area and year. The data table and CSV retain them separately and the plot leaves a gap. This affects BSAI Other Red rockfish and GOA Other Rockfish. `Note` also flags two historical GOA entries where ABC exceeds OFL.
- Selecting only ABC or only TAC places all areas for the selected stock and years in separate table and CSV columns. BS and EBS retain separate columns. A repeated area value appears on an extra row for that year with the source row in the note. Blank cells on the extra row prevent double counting.
- The AKRO archive and exploratory scrapes in this directory represent separate compilations. The explorer reads only the two linked source files.

## Annual updates through 2026

The BSAI compilation already includes the [2026 final specifications](https://www.govinfo.gov/content/pkg/FR-2026-03-10/html/2026-04684.htm). Its 37 comparable stock and area entries agree with the [NOAA summary](https://www.fisheries.noaa.gov/s3/2025-06/bsai-historic-akro.csv). The other two entries are combined BSAI Pacific cod and Alaska-wide sablefish. The stock labeled Northern rock sole includes both species of rock sole in the 2026 rule.

The GOA spreadsheet ends in 2024. The next two years come from Table 1 of the [2025](https://www.govinfo.gov/content/pkg/FR-2025-03-18/html/2025-04371.htm) and [2026](https://www.govinfo.gov/content/pkg/FR-2026-03-11/html/2026-04753.htm) final rules. The latter supersedes the earlier 2026 Pacific cod and octopus values in the archive.

- The 2026 pollock total adds the Western/Central/West Yakutat subtotal and Southeast Outside. The subtotal ABC already accounts for the state guideline harvest level.
- In 2025 and 2026 demersal shelf rockfish totals combine W/C/WYK and SEO. W/C/WYK demersal shelf rockfish previously fell under Other Rockfish. The GOA sablefish total uses the Alaska-wide OFL and ABC and the GOA TAC, consistent with 2024.
- In 2025 the 22 stock totals match all three printed totals. In 2026 the OFL and ABC match. The stock TACs sum to **472,531 t**, consistent with [NOAA catch accounting](https://www.fisheries.noaa.gov/sites/default/files/akro/car110_goa2026.html). The printed total of **470,482 t** is retained as the separate `Species = Total` row in the source CSV. The difference is 2,049 t.

## Reproducibility

From the repository root, rebuild the two-year extract independently with Python 3.10 or later. The script verifies the source hashes and checks area sums, stock totals and the known discrepancy. Supply `--cache DIRECTORY` for saved GovInfo files named `2025.html` and `2026.html`.

```sh
python3 scripts/goa_table1_2025_2026.py data --output /tmp/goa-table1.csv
quarto render doc/time-series.qmd --to html
```

To select data in R, use the same function as the explorer.

```r
source("R/harvest_series.R")
specs <- read_harvest_series()
check_harvest_series(specs)
specs |>
  dplyr::filter(Series == "Annual", Region == "GOA",
                Species == "Pacific cod", Area == "Total", Year >= 2020)
```
