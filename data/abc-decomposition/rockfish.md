# Rockfish projection checks

The app shows reported values in tonnes. The eight-input calculation is an exploratory deterministic sensitivity. A separate gap closes the modeled change to the specifications. In particular, the POP reconstruction increases ABC while the specifications decrease it. The signs of individual sensitivities describe the reconstruction only.

## Rebuild the inputs

From the repo root, run `python3 scripts/extract_rockfish.py INPUT_DIR` with NumPy. Place these files in INPUT_DIR.

* [pop.dat](https://raw.githubusercontent.com/noaa-afsc/goa_pop/e87bbfc60ab8bfc87d05e02ed1b4b39b76059d7e/2024/update/proj/model/data/pop.dat) contains the 2023 population. Advance once with 29,761 t of catch to match the [2024 update](https://files.npfmc.org/SAFE/2024/GOApop.pdf).
* [n2026.dat](https://raw.githubusercontent.com/noaa-afsc/goa_nork/67830a0e61c9fda2ebe3014e2795f8001103ae59/2026/base/proj.dat) is the base run. Its numbers and weights match [2024 Table 10-16](https://files.npfmc.org/SAFE/2024/GOAnork.pdf). Recruitment ends in 2022.
* Convert the December 2026 [POP](https://meetings.npfmc.org/CommentReview/DownloadFile?p=acc75070-1ac5-44a8-add6-aa6f25ec4a2f.pdf) and [northern](https://meetings.npfmc.org/CommentReview/DownloadFile?p=88966d12-44c3-46b0-84ab-36f507adb88e.pdf) chapters via `pdftotext -layout` to files named pop26 and nork26. The parser uses Tables 9.14 and 10.10, including the printed precision. Catch assumptions, B100 and M come from the executive summaries.

R/rockfish.R uses age 2 to 29+ or 51+, female fraction 0.5 and spawning at one third of the year. Annual recruitment uses the archive mean or, for 2026, B100 divided by unfished spawning biomass per recruit. The calculation solves the Baranov catch equation before advancing each year. Age composition and total numbers vary separately. Catch weight and mature weight use the same underlying weight schedule at each endpoint. Mixed runs may use different vintages. The projections use estimated catches for the intervening fishing year.

Run `Rscript tests/check-rockfish.R` to check every update order. Yellowfin sole uses the ordered model comparisons documented in the app. It has no mixed-input runs.
