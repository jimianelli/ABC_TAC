# GOA rockfish forecast comparison

See chapters.csv for the 2026 Council chapters and the text screen. The software used in production remains unconfirmed. Chapter 9 Tables 9.14–20 supply POP forecast targets, recruitment and scenario 1 F (popf.txt, second column). POP uses reconstructed initial numbers and selectivity, 2024 maturity and reported F40%. Chapter 12 updates catches for the [archived dusky model](https://github.com/afsc-assessments/goa_dusky/tree/4e2a911461beea7c65b708cd8c0c109e5a945143/2024/m22.5a/proj/model). See ../northern for the separate Northern reconstruction.

Run from this directory with R and data.table.

```sh
curl -fsSL https://raw.githubusercontent.com/BenWilliams-NOAA/projak/67d973bcc3331f85c13631f916b65a40c99b4c68/R/functions.R -o projak.R
Rscript --vanilla pop.R
Rscript --vanilla dusky.R
```

Scenario 2 supplies advice-year ABC at specified catches. Scenario 1 provides POP maximum F with matched draws and three iterations for fishing through spawning. POP below is the share of scenario 1 draws below maximum F. Dusky below uses realized SSB below B40%. For dusky the table gives the full F40% ceiling implied by above-trigger SSB under both rules. Realized catch F is lower. Blank fields denote unavailable comparisons. Northern uses mean SSB and inferred F40%. These are forward projections without fitted parameters.
