# EBS pollock projection data

`abc_projections()` reads only `age_schedules.csv` and `scenarios.csv`. Both use
the Scenario 2 expected-catch assumptions. The calculated quantity is maximum
acceptable biological catch (ABC). Assumed catches govern survival and spawning
biomass. The Council’s TAC is a separate management decision.

## Inputs

The November 18, 2026 study `matched-projection-comparison-20261118` supplied
`input_age_schedules.csv` and the projection equations in `analyze.R`. The
study’s input CSV has SHA-256
`070d12e131073d7180c9f07f058b075228d49a4d761a70ba71585d4803b33670`.
The bundled schedules were checked against the following assessment records.

- **2024** — The reconciled Model 23.0 archive
  `baseline2024-resolution-20261023/projection` supplied `pm.prj` for the
  beginning-2025 population and biological schedules. The mean recruitment uses
  the first 46 entries declared in the file (1978–2023). The handoff also
  emitted a 47th value outside the declared window. The two expected catches
  in `spm.dat` are each 1,350 kt.
- **2026** — The adopted projection set
  `omit_bts2026_adopted_projections_20261109/deterministic` supplied
  `initial_states.csv` (N2027), `age_schedules.csv`,
  `reference_points_all_models.csv` (mean recruitment) and `short_term.csv`
  (Scenario 2 catches of 1,375 kt). The selections are model key `26_0` and
  case `primary` where present. Fishery and spawning weights for ages 3+
  use the 2027 forecast in both projection years.

In the bundled age file, `old` denotes the 2024 assessment and `new` the 2026
assessment. Age 15 includes all older fish. Numbers (`N`) and annual recruitment
are in millions of fish. Fishery, spawning and population weights are in kg.
Mortality (`M`) is an annual rate. Maturity is a proportion. The two
assessments share M and maturity. Selectivity (`sel`) is scaled to a maximum of
one in each assessment, using the study’s `sel_old_max1` for 2024. Population
weights use the common 2026 schedule for the age-3+ biomass diagnostic.

## Comparisons

| Case | 2024-input year | 2026-input year | Starting populations for the seven swaps |
|---|---:|---:|---|
| first | 2025 | 2027 | Beginning 2025 and beginning 2027 |
| second | 2026 | 2028 | Beginning 2025 and beginning 2027, then project each combination one year |
| adjacent | 2026 | 2027 | Advance the old population one year before swapping inputs |
| y2027 | 2027 | 2027 | Advance the old population two years before swapping inputs |
| y2028 | 2028 | 2028 | Same start as y2027, then project each combination one year |

The 2027 and 2028 values under 2024 inputs are hypothetical continuations at
1,350 kt of annual catch and fixed mean recruitment. Comparing different years
includes the passage of time. The effects divide interactions evenly across
all input orders for a specified comparison. They describe projection changes
and cannot isolate the effects of individual surveys or fitting methods.

## Numerical checks

`verification.csv` records the maximum absolute differences in a clean R 4.6.2
session. All 512 saved rows from `all_128_matched_combinations.csv` and
`same_calendar_all_128_combinations.csv` were checked by mask and projection
year, along with the ABC effects in `contributions_order_averaged.csv` and
`same_calendar_contributions.csv`. The adjacent comparison is new. Its two
endpoints use the archived second-year old and first-year new results, so the
archive effect comparison is blank.

An independent calculation used bisection for fishing rates and enumerated
all 5,040 orders for each comparison. Across the 640 combinations the largest
ABC difference was 2.34 × 10⁻¹⁰ kt. The largest absolute differences for ABC by
age and driver effects were below 4.0 × 10⁻¹¹ kt and 7.4 × 10⁻¹¹ kt respectively.
The checks cover arithmetic with fixed mean recruitment. They exclude
uncertainty in the stock estimates, recruitment and biological schedules.

This replay uses saved inputs and requires no model compilation or refit.
The 2026 baseline diagnostic recorded optimizer exit 0, maximum gradient
1.069 × 10⁻⁶ and a positive-definite Hessian. The archived finite 2024 fit
recorded a maximum gradient of 5.451 × 10⁻⁴, above the 10⁻⁴ criterion.
A separate corrected reconstruction reached 8.502 × 10⁻⁷ with a
positive-definite Hessian. The original historical executable remains
unverified. The replay follows the traced historical input file.

## Gulf of Alaska pollock

The separate GOA replay uses rounded W/C/WYK tables from the December 2024
SAFE chapter (1.22 and 1.26) and November 2026 Plan Team draft (1.23 and
1.27), plus the SPR rate tables and status summaries. The original full
precision SPM handoffs and simulation draws were unavailable.

In goa.csv each year has ten ages, ending at 10+. N and recruitment are in
millions, weights in kg and catch and ABC in kt. Catch1 is terminal catch.
Catch2 is assumed first-year catch. The population split occurs before
terminal catch. Maturity travels with spawning weight. Mean recruitment
is fixed. The Tier 3 calculation solves for the rate consistent with
spawning biomass at 0.21 of the year. The replay uses no model fit.
Tests check reference points, all 5,040 orders and reported totals.
Southeast Outside contributes separately under Tier 5.
