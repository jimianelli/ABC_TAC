# GOA Pacific cod M sensitivity

Reproduce the original fit as in [GOA cod](../goa-cod.md). Copy the four 2026 inputs to two new working directories. Keep control-file initialization and the unmodified forecast and data files. In Model24_0.ctl set the following natural mortality initial values (column 3) and phases (column 7).

| Parameter | Base fixed | Both fixed |
|---|---|---|
| NatM_p_1_Fem_GP_1 | 0.493858209497, phase −1 | 0.493858209497, phase −1 |
| NatM_p_1_Fem_GP_1_BLK4repl_2014 | Estimate as in original | 0.819832325779, phase −1 |

The constraints come from MGparm 1 and 15 in the 2024 ss3.par. Run ss3 with Hessian in both directories. From the repository root run `Rscript --vanilla scripts/extract-cod-refits.R ORIGINAL BASE_FIXED BOTH_FIXED` with the three output folders. All three runs warned about a time block ending in 2026. The extraction checks actual M for every year 1977–2028, gradients, Hessians, the control rule and fleet catch totals.

The projection-only difference in swap.csv is the 2024 M replay minus the 2026 M replay with all seven other inputs at 2026 settings (masks 127 and 255). Apply this difference to the original SS3 forecast to avoid counting replay rounding as a mortality effect. The remaining reduction includes all refitting responses and differences in benchmark calculations. The order-averaged decomposition is a separate comparison.
