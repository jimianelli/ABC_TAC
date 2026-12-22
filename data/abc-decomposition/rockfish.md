# Rockfish projection checks

The app shows reported values in tonnes. The eight-input calculation is an exploratory deterministic sensitivity. A separate gap closes the modeled change to the specifications. The signs of individual sensitivities describe the reconstruction only. The 2026 rows in the source CSVs contain age counts for 2024 from the newer assessment. R/rockfish.R advances them before any input swaps.

## Rebuild the inputs

From the repo root, run `python3 scripts/extract_rockfish.py INPUT_DIR` with NumPy. Place these files in INPUT_DIR.

* [pop.dat](https://raw.githubusercontent.com/noaa-afsc/goa_pop/e87bbfc60ab8bfc87d05e02ed1b4b39b76059d7e/2024/update/proj/model/data/pop.dat) contains the 2023 population. Advance once with 29,761 t of catch to match the [2024 update](https://files.npfmc.org/SAFE/2024/GOApop.pdf).
* [n2026.dat](https://raw.githubusercontent.com/noaa-afsc/goa_nork/67830a0e61c9fda2ebe3014e2795f8001103ae59/2026/base/proj.dat) is the base run. Its numbers and weights match [2024 Table 10-16](https://files.npfmc.org/SAFE/2024/GOAnork.pdf). Recruitment ends in 2022.
* Convert the December 2026 [POP](https://meetings.npfmc.org/CommentReview/DownloadFile?p=acc75070-1ac5-44a8-add6-aa6f25ec4a2f.pdf) and [northern](https://meetings.npfmc.org/CommentReview/DownloadFile?p=88966d12-44c3-46b0-84ab-36f507adb88e.pdf) chapters via `pdftotext -layout` to files named pop26 and nork26. The parser uses Tables 9.14 and 10.10, including the printed precision. Catch assumptions, B100 and M come from the executive summaries.

R/rockfish.R uses age 2 to 29+ or 51+, female fraction 0.5 and spawning at one third of the year. Annual recruitment uses the archive mean or, for 2026, B100 divided by unfished spawning biomass per recruit. The calculation solves the Baranov catch equation before advancing each year. Age composition and total numbers vary separately. Catch weight and mature weight use the same underlying weight schedule at each endpoint. Mixed runs may use different vintages. The projections use estimated catches for the intervening fishing year.

## Aligning the reconstructed populations

The November age tables match 2024 age-6+ biomass within 2 t. To advance to 2026, use 2024 and 2025 catches of 25,406 and 28,257 t for POP and 1,133 and 1,684 t for northern. Round age-2 entries to 80 and 92 million for POP and 10 million each year for northern (Tables 9.15 and 10.11). The reconstructed age-6+ biomasses for all three years must be within 25 t of those tables.

For POP use the gamma curve from Table 9.16 and [model code](https://github.com/noaa-afsc/goa_pop/blob/main/2026/R/models.R), with log M of −2.629. Northern uses the Table 10.9 logistic curve. The earlier northern projection uses the reported maturity coefficients (−7.16, 0.69) in place of the archived older ogive and the executive summary catch assumption of 1,827 t for 2025. The scenario table gives 1,968 t.

The 2026 selectivity switch carries the published F adjustment (reported rate less SPR-derived rate for the complete updated schedule). This preserves SPR responses for mixed inputs. The uniform scenario uses the same reference calculation and changes catch and survival selectivity to one only when the new selection input is active. It leaves the historical alignment and the older projection unchanged. It tests a possible explanation for the published catches. The authors’ final decks remain unavailable. Recalculating SPR with uniform selection would answer a different question.

Run `Rscript tests/check-rockfish.R` to check every update order. Yellowfin sole uses the ordered model comparisons documented in the app. It has no mixed-input runs.

## Three Northern rockfish projection experiments

The comparison uses independent ADMB runs with reconstructed 2026 inputs and unrounded calculated rates. The eight-factor view above retains the published rate adjustment. Its uniform switch corresponds to the mixed experiment here.

Use the [afscassess projection source](https://github.com/BenWilliams-NOAA/afscassess/tree/5e55788deb48cd7570418cf40c7ad8c2ef6bdef6). The local build traced selectivity, replaced value(square(rnorms(i,j))) with direct multiplication for compatibility and returned zero on successful completion. Run the age-specific deck, then replace both selectivity vectors with ones for the uniform run. For mixed, use the age-specific deck and assign sel_F(1,1) and sel_M(1,1) to one immediately after compute_spr_rates(). Hold catch at 1,326 t in 2027 and take ABC in 2028. The mixed case tests a possible explanation for the published ABC. The production decks remain unavailable.

Run `python3 scripts/extract_northern.py PATH_TO_RUNS` with two.log, nork.dat and bigfile.out in each of age/, uniform/ and mixed/. The CSV preserves female spawning biomass and distinguishes applied F and catch from F40% and ABC.

## Replaying historical projection outputs

Run `python3 scripts/replay_spm.py PATH_TO_spmR PATH_TO_goa_nork EMPTY_SCRATCH_DIRECTORY` from the repository root with ADMB on PATH. The script reads pinned Git objects from [spmR](https://github.com/afsc-assessments/spmR/tree/72f18f47b027e85d677a2241cdc39f94671c9725/examples) and [goa_nork](https://github.com/noaa-afsc/goa_nork/tree/633ad569c5ba8066e5511649e7b228b443dde7f0). Keep the scratch directory outside the repository. It holds builds, logs and simulation replicates.

The output audit covers selected Alternative 1 examples with matching inputs, identifiable outputs and equilibrium SPR of 40%. The stock names and archive paths in the script define the sample. The separate input inventory also contains stocks with no paired run here. Archived run names and year labels can differ from assessment vintages. Never pool biomass or catch across these files without checking units.

* Replay the combined SPM decks with the EBS pollock example template and the older split files with the NOAA 2021 template. The older build uses direct multiplication to square the random variate. Both builds return zero at normal simulation completion. They exit before optimization. Gradients and Hessians do not apply.
* Use the original selectivity arrays, set both sexes and every gear to one before calculating SPR, or set them to one immediately after computing reference rates. Retain the archived simulation count and the same seed for every treatment within a run.
* Read equilibrium F from the Fishing Mortality section of means.out and verify the corresponding implied SPR. Use mean Sp_Biomass and ABCs (MaxABCs for AI rougheye). Where the older output suppresses ABC in fixed-catch years, average the ABC column in bigfile.out for all years over 1,000 replicates. The Dusky author run supplies bigsum.csv instead.
* The NOAA Northern 2021 start year comes from the output and matching catch sidecar. The 2023 and 2024 base folders contain copies of 2022 results. In gm1, gm2 and t1, catch follows ABC from the second year, so retain only one year of imposed catch. The t1 setup follows Misc/example.R with the Atka TAC parameter file. The gm1 numeric inputs match the central GOA northern rock sole example. The gm2 western attribution is tentative.
* The strict relative tolerance is 0.001% per metric. The optional 1% screen checks sensitivity to small differences. These are descriptive comparisons. Shared stocks, overlapping years and repeated equilibrium rates preclude treating rows as independent observations. The CSV includes every treatment and links to the saved output directory.
