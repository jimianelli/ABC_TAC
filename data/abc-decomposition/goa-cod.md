# GOA Pacific cod · Model 24.0

Download the AFSC November [2024 inputs](https://afsc-assessments.github.io/goapcod/2024_Assessment/November_Models/model_files/M24.0_SS3_files.zip) and [2026 inputs](https://afsc-assessments.github.io/goapcod/2026_Assessment/November_Model/model_files/M24.0_SS3_files.zip). Extract separately. In the 2026 working copy change only init_values_src in starter.ss from 1 to 0 because the archive omits the parameter file. Run ss3 with default estimation and Hessian in each folder. From the repository root run `python3 scripts/extract-goa-cod.py DIR24 DIR26` with Python 3.10+ and NumPy, then `Rscript --vanilla tests/check-abc.R`.

| SS3 diagnostic | 2024 | 2026 |
|---|---:|---:|
| Estimated parameters |196|198|
| Objective |2069.524777|2158.925506|
| Maximum absolute gradient |6.455e-6|5.587e-6|
| Minimum eigenvalue of symmetrized ADMB Hessian |0.002118|0.001716|
| First forecast ABC (t) |32141.4|41937.1|
| Second forecast ABC (t) |30192.8|35866.4|

The existing SS3 binary used ADMB 13.2, compiled July 20, 2026. Both runs warned about time blocks ending in the terminal year. The 2024 warnings also cover the default HCR anchor, depletion basis, Lmin lower bound and legacy time-varying biology settings. The test compares projections with the reported ABCs. It does not validate assessment assumptions.

The report uses thousands of fish and tonnes. The CSV converts numbers to millions and catches to kt. Ages span 0 to 10+ with spawning at the start of the year. Female mature weight equals half of single-sex fecundity. The 1974 SS3 report rows are benchmark vectors. The unfished benchmark uses equilibrium recruitment, separate from the historical mean projected recruits. The F40% solve uses benchmark mortality, fleet shares, selectivity and mature weight. The projection uses terminal natural mortality and forecast selectivity. Terminal catch is reconstructed from fleet F at age, then solved as a total under each combination. The age-0 catch weight is zero where fishing mortality is zero. The first ABC determines removals for the second forecast.

The eight groups split terminal numbers into age-3+ scale and age composition, then switch selectivity including fleet mix, fishery weight, mature weight, recruitment, terminal catch, and natural mortality (projection and benchmark rates together). The grouping affects attribution. All combinations recompute reference points. Rounded vectors produce up to 1.1 t of difference from reported ABC.
