# EBS Pacific cod · Models 24.1 and 26.1

Use the November archives for [2024](https://afsc-assessments.github.io/EBS_PCOD/2024_ASSESSMENT/NOVEMBER_MODELS/APPENDICES/APPENDIX_2.3_2024_MODELS.zip) and [2026](https://afsc-assessments.github.io/EBS_PCOD/2026_ASSESSMENT/NOVEMBER_MODELS/APPENDICES/APPENDIX_2.3_2026_MODELS.zip). The selected model in each year matches the ABC rows of the corresponding Appendix 2.4 SUMMARY_TABLE and Council BS values.

For 2024 use Model_24.1 with the bundled ss.par, starter init_values_src set to 1, and the June 2023 SS3 build (ADMB 13.1). Replay with -maxfn 0 -nohess. An independent final-phase run with -phase 10 gave the same rounded ABCs. The July 2026 executable changed the 2024 benchmarks and failed the endpoint check. For 2026 use Model_26.1 with starter.ss_new as starter.ss. Existing SS3 3.30.26.00 outputs were checked against the archived data, control and forecast files and the published ABCs. Run `python3 scripts/extract-goa-cod.py --ebs DIR24 DIR26` from the repository root with the two SS3 output folders and NumPy installed, then `Rscript --vanilla tests/check-abc.R`.

| Diagnostic | 2024 final phase | 2026 saved fit |
|---|---:|---:|
| Estimated parameters |174|178|
| Objective |246.831854|266.520461|
| Maximum absolute gradient |4.485e-6|4.624e-5|
| Minimum eigenvalue of symmetrized ADMB Hessian |25.727|27.277|
| First forecast ABC (t) |153617|123787|
| Second forecast ABC (t) |141520|118299|

SS3 warned about early recruitment bias, forecast bias adjustment and time-varying bounds in 2024 and adjusted early recruitment deviation years in 2026. No new SS3 compilation was required. Alternative fits with nonfinite likelihoods or unmatched ABCs were excluded.

See [GOA cod](goa-cod.md) for the seven input groups and units. EBS uses one fishing fleet and updates weights, fecundity and selectivity each forecast year. The 2026 age 14+ group uses the 2024 within-group proportions in mixed runs and constant 2026 rates for ages 14 through 20+. Plot totals aggregate these ages. Weight, mature weight and selectivity for 2024 at 14+ use projected numbers as weights. The replay residual is under 2 t per endpoint. The BSAI table includes the separate Aleutian Islands change from 13,376 to 12,973 t in year one and 12,973 t in both second years.
