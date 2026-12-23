# ABC TAC Analyses

**[Explore ABC changes between the 2024 and 2026 assessments](https://jimianelli.github.io/ABC_TAC/abc-decomposition.html)**

Choose a stock in the Bering Sea and Aleutian Islands or Gulf of Alaska to see what changed its ABC. Pollock, Pacific cod, Pacific ocean perch, northern rockfish and yellowfin sole have factor or model breakdowns. Other stocks show reported limits. Further views cover eastern Bering Sea pollock by age, regional totals and Tier 3 timing.

- [Projection assumptions and numerical checks](data/abc-decomposition/README.md)
- Run `Rscript tests/check-abc.R` to verify the calculations, or [all tests](#tests). Rebuild the regional input with `Rscript scripts/refresh-abc-stocks.R .` from the repository root.
- Render with `quarto render doc/abc-decomposition.qmd --to html`. The page embeds the ggplot2 SVGs and data. The browser controls work offline.

**[Explore TAC, ABC and OFL time series, 1986–2028](https://jimianelli.github.io/ABC_TAC/time-series.html)**

Choose the region, species, area and years. Select any combination of total allowable catch (TAC), acceptable biological catch (ABC) and overfishing limit (OFL). Use **Download CSV** for the selected records or **Copy link** to share the view.

- Select [ABC alone](https://jimianelli.github.io/ABC_TAC/time-series.html?measures=ABC) or [TAC alone](https://jimianelli.github.io/ABC_TAC/time-series.html?measures=TAC) to see all areas in separate columns. The ABC table and CSV show area distributions in separate `BRD` rows when available. The area control selects the chart.
- [Bering Sea pollock](https://jimianelli.github.io/ABC_TAC/time-series.html?region=BSAI&species=Pollock) · [GOA pollock](https://jimianelli.github.io/ABC_TAC/time-series.html?region=GOA&species=Pollock) · [GOA Pacific cod](https://jimianelli.github.io/ABC_TAC/time-series.html?region=GOA&species=Pacific+cod)
- [Annual series including Council recommendations (CSV)](https://jimianelli.github.io/ABC_TAC/downloads/annual-specifications.csv) · [Council recommendations only (CSV)](https://jimianelli.github.io/ABC_TAC/downloads/council-specifications.csv) · [BSAI two-year projections (CSV)](https://jimianelli.github.io/ABC_TAC/downloads/bsai-projections.csv) · [Definitions and source checks](data/README.md)

Annual specifications cover 1986–2026. **2027 and 2028 are Council recommendations** adopted December 8, 2026 for the [Bering Sea and Aleutian Islands (BSAI)](https://meetings.npfmc.org/CommentReview/DownloadFile?p=6723dc13-ce1b-46f7-9db7-ca8404dbffcb.pdf&fileName=MOTION%20C5%20BSAI%20Groundfish%20Harvest%20Specs.pdf) and [Gulf of Alaska (GOA)](https://meetings.npfmc.org/CommentReview/DownloadFile?p=1deb9baa-d3b7-45f1-9c92-e6d7ef09e3ea.pdf&fileName=MOTION%20C6%20GOA%20Specifications.pdf). Filter the combined CSV on `Series` to separate `Annual` and `Council` records. The projection study retains the original BSAI forecast history through 2026.

**Published site:** https://jimianelli.github.io/ABC_TAC/

## Repository Structure

- `doc/` — Quarto website source (rendered outputs are *generated*, not committed)
  - `abc-decomposition.qmd` — Interactive ABC changes between the 2024 and 2026 assessments, with `abc-decomposition.js` and `.css`
  - `time-series.qmd` — Interactive chart, table and downloads built with `R/harvest_series.R`
  - `index.qmd` — Main BSAI analysis (interannual variability, two-year projections, DSEM)
  - `stoplight_criteria_framework.qmd` — Stoplight test framework for multispecies model ensemble inclusion
  - `rovellini-goa-oy-cap.qmd` — Technical note on rescaling GOA projected catch to meet OY cap
  - `bsai-total-catch.qmd` — Annual BSAI total groundfish catch, including CDQ, 2013–2025; figure and data table
  - `ref.bib`, `references.bib` — Bibliographies
- `R/` — Exploratory R scripts for data analysis and visualization
- `data/` — Source data files:
  - `BSAI_OFL_ABC_TAC.csv` — BSAI harvest specifications (1986–2026)
  - `GOA_OFL_ABC_TAC_specs.csv` — GOA harvest specifications (1986–2026)
  - [council-table1-2027-2028.csv](data/council-table1-2027-2028.csv) — Table 1 of both Council motions, including regional totals
  - `GOA_OFL_ABC_TAC_2yr.csv` — GOA two-year pilot (2018–2026)
  - `GOA_OFL_ABC_TAC_2yr_full.csv` — Exploratory GOA scrape, excluded from the explorer
  - `bsai-historic-akro.csv`, `goa-historic-akro.csv` — Historic AKRO data
  - `summary_goa_species_area_by_year_lag.csv` — Aggregated GOA summary
- `scripts/` — Federal Register and Council table extraction scripts. See [rebuild instructions](data/README.md#reproducibility).

## Publishing

### BSAI total catch

The [BSAI catch page](doc/bsai-total-catch.qmd) uses the published total from each NOAA CAR110 annual report with CDQ, for 2013 through 2025. Species coverage changes across years. See [the data notes](data/README.md#bsai-total-catch-2013-through-2025). Rebuild the data, checks and figures from the saved reports:

```bash
python3 scripts/build_bsai_total_catch.py
Rscript R/plot_bsai_total_catch.R
```

Add `--refresh` to the first command to download the current NOAA reports.

### Website

Each push to `main` renders the site, runs every check in `tests/`, and deploys to GitHub Pages only if they pass. Pull requests run the same render and checks without deploying. To render locally:

```bash
cd doc
quarto render
```

This produces the full website in `doc/_site/`. To render a single page:

```bash
cd doc
quarto render index.qmd
```

## Tests

After rendering, run all checks from the repository root:

```bash
npm install --no-save playwright
npx playwright install chromium
bash tests/run-all.sh
```

`check-abc.R` and `check-rockfish.R` test the calculations. The `check-*.cjs` files open the rendered ABC page in Chromium and test its controls, charts and downloads. Set `CHROMIUM_PATH` to use an installed browser.

## Key Analysis Components (`index.qmd`)

- Interannual variability (CV) of ABC/TAC across species
- Two-year vs final value comparisons (percent and absolute changes)
- Rollover baseline comparison
- Log-linear TAC~ABC regressions with cross-species effects
- Dynamic Structural Equation Model (DSEM) for TAC prediction

## Required R Packages

Core: `tidyverse`, `here`, `scales`, `GGally`
Visualization / graphs: `ggthemes`, `ggdag`
Modeling: `dsem`
Tables: `gt`, `knitr`

## Data Structure

The two historical source files share `AssmentYr`, `ProjYear`, `lag`, `Area`, `Species`, `ABC`, `OFL`, `TAC`, `OY` and `Order`. Use `ProjYear` for the fishing year.

- `lag=1`: Final values used that year
- `lag=2`: Two-year projection made the prior year
- `OY=1`: Records included in Optimum Yield calculations
- Seven main species account for ~90% of total BSAI ABC: Pollock, Yellowfin sole, Pacific cod, Atka mackerel, Northern rock sole, Flathead sole, Pacific ocean perch

## GOA Federal Register Scraper

The GOA two-year files are produced by `scripts/scrape_goa_fedreg.py`.

Key behavior:
- Uses Federal Register API for document metadata; falls back to govinfo daily FR XML and FR PDFs for early years.
- Parses GPOTABLE/TABLE content with OFL/ABC/TAC headers and filters to Gulf of Alaska rows.
- Includes an alternate XML parser for older FR XML that uses TABLE blocks.
- Falls back to PDF table extraction when XML/HTML parsing fails.
- Strips footnote markers and normalizes area labels.
- Adds `SourceURL` and `SourceType` (XML/XML_ALT/HTML/PDF).

Dependencies: `pdfplumber` (required only for PDF fallback parsing)

```bash
python scripts/scrape_goa_fedreg.py
```

## Key Metrics

- Percent differences scaled by two-year ABC: `(value_lag1 - value_lag2) / ABC_lag2`
- Absolute percent error for model vs rollover comparisons
- Coefficient of variation for interannual variability
