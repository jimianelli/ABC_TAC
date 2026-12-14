# ABC TAC Analyses

**[Explore TAC, ABC and OFL time series, 1986–2026](https://jimianelli.github.io/ABC_TAC/time-series.html)**

Choose the region, species, area and years. Select any combination of total allowable catch (TAC), acceptable biological catch (ABC) and overfishing limit (OFL). Use **Download CSV** for the selected records or **Copy link** to share the view.

- Select [ABC alone](https://jimianelli.github.io/ABC_TAC/time-series.html?measures=ABC) or [TAC alone](https://jimianelli.github.io/ABC_TAC/time-series.html?measures=TAC) to see all areas in separate columns for the selected stock and years. The CSV follows the table. The area control selects the chart.
- [Bering Sea pollock](https://jimianelli.github.io/ABC_TAC/time-series.html?region=BSAI&species=Pollock) · [GOA pollock](https://jimianelli.github.io/ABC_TAC/time-series.html?region=GOA&species=Pollock) · [GOA Pacific cod](https://jimianelli.github.io/ABC_TAC/time-series.html?region=GOA&species=Pacific+cod)
- [All annual specifications (CSV)](https://jimianelli.github.io/ABC_TAC/downloads/annual-specifications.csv) · [BSAI two-year projections (CSV)](https://jimianelli.github.io/ABC_TAC/downloads/bsai-projections.csv) · [Definitions and source checks](data/README.md)

The projection study compares forecasts against annual values and a rollover baseline. The interactive page reads the stock records directly and includes both the Bering Sea and Aleutian Islands (BSAI) and Gulf of Alaska (GOA) through 2026.

**Published site:** https://jimianelli.github.io/ABC_TAC/

## Repository Structure

- `doc/` — Quarto website source (rendered outputs are *generated*, not committed)
  - `time-series.qmd` — Interactive chart, table and downloads built with `R/harvest_series.R`
  - `index.qmd` — Main BSAI analysis (interannual variability, two-year projections, DSEM)
  - `stoplight_criteria_framework.qmd` — Stoplight test framework for multispecies model ensemble inclusion
  - `rovellini-goa-oy-cap.qmd` — Technical note on rescaling GOA projected catch to meet OY cap
  - `ref.bib`, `references.bib` — Bibliographies
- `R/` — Exploratory R scripts for data analysis and visualization
- `data/` — Source data files:
  - `BSAI_OFL_ABC_TAC.csv` — BSAI harvest specifications (1986–2026)
  - `GOA_OFL_ABC_TAC_specs.csv` — GOA harvest specifications (1986–2026)
  - `GOA_OFL_ABC_TAC_2yr.csv` — GOA two-year pilot (2018–2026)
  - `GOA_OFL_ABC_TAC_2yr_full.csv` — Exploratory GOA scrape, excluded from the explorer
  - `bsai-historic-akro.csv`, `goa-historic-akro.csv` — Historic AKRO data
  - `summary_goa_species_area_by_year_lag.csv` — Aggregated GOA summary
- `scripts/` — Python utilities (Federal Register scraper)

## Publishing

The site renders automatically via GitHub Actions on push to `main` and deploys to GitHub Pages. To render locally:

```bash
cd doc
quarto render
```

This produces the full website in `doc/_site/`. To render a single page:

```bash
cd doc
quarto render index.qmd
```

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

The two main source files share `AssmentYr`, `ProjYear`, `lag`, `Area`, `Species`, `ABC`, `OFL`, `TAC`, `OY` and `Order`. Use `ProjYear` for the fishing year.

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
