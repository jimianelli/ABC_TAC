# GOA Pacific cod • 2027 ABC in February and November 2026

The [February assessment](https://meetings.npfmc.org/CommentReview/DownloadFile?fileName=C1+GOA+Pcod+Assessment.pdf&p=f00593eb-12f5-458c-842e-a5cdd45306bb.pdf) uses AFSC's [January Model 24.0 files](https://afsc-assessments.github.io/goapcod/2025_Assessment/January_Model/model_files/M24.0_SS3_files.zip) under the 2025 assessment directory. Input archive SHA-256 is `f3bd30bfbf5dfa1f1d7637e9e5a4878b78aeeb126e300d09fbeb8d047fc09f89`. The 2025 terminal year identifies the February vintage in goa-cod.csv. See [GOA cod](../goa-cod.md) for November files, units, and SS3 build.

Run ss3 on the unmodified January archive. Forecast loop 3 yields 41,520.4 and 32,209.3 t for 2026 and 2027. The November run yields 41,937.1 t for 2027. February sets the 2026 ABC, while the 2027 comparison uses February's second forecast and November's first. Both replays start at January 2026 and use 41,520 t of removals. The February row uses projected 2026 numbers and forecast fleet proportions. November uses fitted starting numbers and terminal fleet proportions. The comparison uses each vintage's own forecast weights, selectivity and reference points. The 2026 catch switch therefore has zero effect. January 2027 age profiles reflect the resulting survivors. Rounded age inputs give reconstructed endpoints within 1.2 t of SS3 output.

Copy November inputs into two new folders as described in the [refit protocol](../refit/README.md). Replace the initial values with the unrounded February estimates below. Set phase −1 only for the fixed values and keep all other November settings.

| Parameter | Base fixed | Both fixed |
|---|---:|---:|
| Baseline M | 0.495437730202 | 0.495437730202 |
| 2014–2016 M | estimate | 0.838600197257 |

After running ss3 with Hessians, regenerate these tables from the repository root.

```sh
python3 scripts/extract-goa-cod.py --feb FEB NOV
Rscript --vanilla scripts/extract-cod-refits.R NOV NOV_BASE_FIXED NOV_BOTH_FIXED FEB
Rscript --vanilla tests/check-abc.R
```

February warnings covered the default HCR anchor, depletion basis, terminal block, lower size bound and legacy time-varying biology and recruitment settings. November and both refits flagged the terminal time block. All maximum gradients were below 0.00001 and all symmetrized Hessians were positive definite. See february-fit.csv and diagnostics.csv. These are conditional sensitivities. The projection-only swap uses February projection and benchmark M in the November calculation. The full refit recalculates the benchmarks and estimates the other parameters again. The eight-factor attribution instead averages all input orders and overlaps these sensitivities.
