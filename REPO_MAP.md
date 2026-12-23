# Repository map

`ABC_TAC` holds the source for the [ABC TAC Analyses site](https://jimianelli.github.io/ABC_TAC/). See [README.md](README.md) for commands and data notes.

## Pages

| Page source (`doc/`) | Main code | Main data (`data/`) |
|---|---|---|
| `index.qmd` | in the page | `BSAI_OFL_ABC_TAC.csv`, `GOA_OFL_ABC_TAC_specs.csv`, `Catch1991-2025.csv`, `EBS_pollock_biomass.csv` |
| `time-series.qmd` | `R/harvest_series.R`, `doc/time-series.js` | the two specification files and `council-table1-2027-2028.csv` |
| `abc-decomposition.qmd` | `R/abc_*.R`, `R/goa_abc.R`, `R/cod_*.R`, `R/rockfish.R`, `doc/abc-decomposition.js` | `abc-stocks.csv`, `abc-decomposition/` |
| `bsai-total-catch.qmd` | `scripts/build_bsai_total_catch.py`, `R/plot_bsai_total_catch.R` | `BSAI_total_catch_by_year.csv`, `source/bsai-annual-catch/` |
| `stoplight_criteria_framework.qmd`, `rovellini-goa-oy-cap.qmd` | in the page | none |

## Other folders

- `scripts/` — scripts that extract or rebuild source data. The site render does not run them.
- `tests/` — R calculation checks and browser tests. `tests/run-all.sh` runs them all.
- `.github/workflows/publish.yml` — renders the site and runs the tests on pull requests and pushes to `main`. Pushes to `main` then deploy.

Rendered HTML and PDF files are not committed.
