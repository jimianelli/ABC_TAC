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

## Paired ABC timing comparison

Run `Rscript --vanilla timing.R` after the two downloads above. The [chapter source](https://github.com/noaa-afsc/goa_nork/blob/67830a0e61c9fda2ebe3014e2795f8001103ae59/2026/safe/safe.Rmd#L61-L80) references m24-2026/proj/model/data/nork_spcat.dat and m24-2026/processed/exec_summ.csv. Neither appears in the public main or dev tree. NOAA's posted m24_2026 object has different benchmarks. Its F40% is 0.06024747 and B40% is 29,767 t. The reconstruction uses the chapter B40% of 31,404 t, inferred F40% of 0.06217, M of 0.059, mixed selectivity and matched recruitment draws. The script iterates the fishing rate through spawning for the alternative trigger and checks convergence. All runs are forward simulations.

The 2026 catch is 835 t. Scenario 2 uses 1,326 and 1,244 t as expected removals. ABC limits remain separate from these removals. The lowest spawning biomass evaluated at full F40% in 2028 is 31,847 t. Both rules give identical limits in every paired draw. Reconstructed limits of 4,770.9 and 4,718.3 t differ from reported ABC by 1.9 and 2.3 t. The five-stock view applies the paired difference to reported limits.

Scenario 1 takes maximum ABC and leads to lower spawning biomass in 2028. Natural-only timing gives 4,463.3 t and through-spawn timing gives 4,372.7 t. The reported scenario 1 catch is 4,474 t. The long-term F chart separately uses the published scenario means. Repeating the simulations at ADMB F40% of 0.0615785 gives 0 t under expected catches and +89.2 t under maximum catch in 2028.
