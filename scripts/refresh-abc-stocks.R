# From the app root, run Rscript scripts/refresh-abc-stocks.R path/to/ABC_TAC
# Tested with jimianelli/ABC_TAC c6aaeec. Years below are fishing years.
# Compare like horizons from the 2024 and 2026 cycles, two years apart.
# Each comparison covers different fishing years.
suppressPackageStartupMessages({
  library(dplyr)
  library(readr)
})
args <- commandArgs(trailingOnly = TRUE)
if (length(args) != 1L) stop("Supply the path to the ABC_TAC checkout.")
source(file.path(args[1], "R", "harvest_series.R"))
data_dir <- file.path(args[1], "data")
specs <- read_harvest_series(data_dir)
check_harvest_series(specs)

# 2024 cycle, Tables 1 and 2 of the March 2025 final rules
# https://www.govinfo.gov/content/pkg/FR-2025-03-18/pdf/2025-04406.pdf
# https://www.govinfo.gov/content/pkg/FR-2025-03-18/pdf/2025-04371.pdf
# 2026 cycle, December 8 Council motions C5 and C6, Table 1 (see ABC_TAC/data/README.md).
# Use one row per management category. The source helper combines BS and AI
# cod, and supplies GOA totals for pollock and demersal shelf rockfish.
# Each region includes all Alaska sablefish, so never sum across regions.
stocks <- specs |>
  filter((Series == "Annual" & Year == 2025L) |
           (Series == "Projection" & Year == 2026L & Region == "BSAI") |
           (Series == "Council" & Year %in% 2027:2028),
         (Region == "GOA" & Area == "Total") |
           (Region == "BSAI" & (Area %in% c("BSAI", "BSAI/GOA") | Species == "Pollock"))) |>
  transmute(region = Region, year = Year, ABC, OFL, stock = case_when(
    Region == "BSAI" & Species == "Pollock" ~ paste(Area, "pollock"),
    Species == "Sablefish" ~ "Sablefish (Alaska-wide)",
    Species == "Northern rock sole" ~ "Rock sole", # includes southern rock sole
    startsWith(Species, "Dusky Rockfish") ~ "Dusky rockfish",
    TRUE ~ stringr::str_to_sentence(Species)
  ))

# The GOA annual file repeats fishing year in AssmentYr. For the 2024
# cycle's second year, use only the pilot extract of Table 2 (pp. 12474–76).
# Its AssmentYr identifies the rule year. The later annual 2026 rule revised
# Pacific cod from 30,193 to 41,520 t and would change the comparison.
pilot <- read_csv(file.path(data_dir, "GOA_OFL_ABC_TAC_2yr.csv"),
                  col_types = cols_only(AssmentYr = "i", ProjYear = "i", lag = "i",
                                        Species = "c", Area = "c", OFL = "c", ABC = "c"))
stop_for_problems(pilot)
goa2 <- pilot |>
  filter(AssmentYr == 2025L, ProjYear == 2026L, lag == 2L,
         Area %in% c("Total", "GW") |
           (Species == "Demersal shelf rockfish" & Area %in% c("W/C/WYK", "SEO"))) |>
  mutate(stock = case_when(
    Species == "Sablefish" ~ "Sablefish (Alaska-wide)",
    Species %in% c("Big skate", "Longnose skate") ~ paste0(Species, "s"),
    TRUE ~ stringr::str_to_sentence(Species)
  ), OFL = parse_double(gsub(",", "", OFL, fixed = TRUE)), ABC = parse_double(gsub(",", "", ABC, fixed = TRUE)))
stopifnot(nrow(goa2) == 23L, !anyDuplicated(goa2[c("stock", "Area")]),
          setequal(goa2$ABC[goa2$stock == "Demersal shelf rockfish"], c(271, 394)),
          identical(goa2$ABC[goa2$stock == "Pacific cod"], 30193))
all_stocks <- goa2 |>
  summarise(region = "GOA", year = 2026L, ABC = sum(ABC), OFL = sum(OFL), .by = stock) |>
  bind_rows(stocks)

comparisons <- all_stocks |>
  filter(year < 2027L) |>
  transmute(region, stock, old_year = year, new_year = year + 2L, old_t = ABC, old_ofl_t = OFL) |>
  full_join(all_stocks |> filter(year >= 2027L) |>
              transmute(region, stock, new_year = year, new_t = ABC, new_ofl_t = OFL),
            by = c("region", "stock", "new_year"), relationship = "one-to-one") |>
  mutate(id = paste0(tolower(region), old_year - 2024L), .before = 1) |>
  arrange(id, desc(abs(new_t - old_t)), stock)

# Compare every sum to its printed regional total before replacing the CSV.
totals <- comparisons |>
  summarise(stocks = n(), old_t = sum(old_t), new_t = sum(new_t), .by = id) |>
  arrange(id)
stopifnot(all(comparisons$old_ofl_t >= comparisons$old_t), all(comparisons$new_ofl_t >= comparisons$new_t))
stopifnot(!anyNA(comparisons), !anyDuplicated(comparisons[c("id", "stock")]),
          identical(totals$id, c("bsai1", "bsai2", "goa1", "goa2")),
          all(totals$stocks == 22L),
          identical(totals$old_t, c(3588065, 3188585, 590762, 539295)),
          identical(totals$new_t, c(2921218, 2978036, 567813, 509010)))
dir.create("data", showWarnings = FALSE)
write_csv(comparisons, "data/abc-stocks.csv")
print(mutate(totals, change_t = new_t - old_t))
