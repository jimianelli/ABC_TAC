# GOA Northern rockfish method comparison

These runs test two ways of using selectivity. The final production workflow remains unknown. See the [assessment](https://meetings.npfmc.org/CommentReview/DownloadFile?p=88966d12-44c3-46b0-84ab-36f507adb88e.pdf), executive summary and Tables 10.13–15. Values use tonnes, numbers in millions, and weights in grams.

Run the following commands in a scratch copy of this directory with R and data.table installed. Supply the path to the instrumented legacy binary built by scripts/replay_spm.py. The executable is compiled from NOAA source and is separate from the archived Windows executable.

```sh
curl -fLsS https://raw.githubusercontent.com/noaa-afsc/goa_nork/67830a0e61c9fda2ebe3014e2795f8001103ae59/2026/m24_2026/m24_2026.rds -o m24_2026_m24_2026.rds
curl -fLsS https://raw.githubusercontent.com/BenWilliams-NOAA/projak/67d973bcc3331f85c13631f916b65a40c99b4c68/R/functions.R -o projak.R
Rscript --vanilla diagnostic.R
Rscript --vanilla bridge.R
Rscript --vanilla compare.R PATH_TO_LEGACY
```

The input reconstruction follows the stock alignment in ../rockfish.md. Both engines use the same reconstructed age schedules, maturity from the published logistic coefficients, and 1979–2024 recruitment rescaled to mean 16.50135 million. The engines draw separate recruitment sequences. Both impose catches of 835, 1,326 and 1,244 t. Compare ADMB Alternative 1 with these catches imposed against projak Scenario 2 ABC limits. The 1,000 simulations per scenario are forward projections without parameter fitting.

The ADMB mixed case replaces both selectivity arrays after reference point calculation. In projak the mixed case changes only the terminal fishery selection column. The first comparison uses an inferred F40% of 0.06217 for projak. The common-rate comparison changes only its F40% to ADMB's calculated 0.0615785. F35% remains 0.074755 for projak. The OFL fields are retained for reference. No inference about the production engine follows from ABC agreement alone.

The ramp comparison uses Scenario 1, a different catch path. The two timing calculations apply the same 5% cutoff, F40% and B40% to annual summary data. They approximate both methods and exclude simulation-level variability. The implied rate intervals allow half a tonne of rounding in biomass and catch and 0.0005 in M.
