# Annual specifications, Council recommendations and projections in metric tons.
# Keep each area and source record separate to avoid counting subtotals twice.
read_harvest_series <- function(data_dir = "data") {
  read_region <- function(region, filename) {
    spec <- readr::read_csv(
      file.path(data_dir, filename),
      col_types = readr::cols_only(
        ProjYear = "i", lag = "i", Species = "c", Area = "c",
        TAC = "d", ABC = "d", OFL = "d"
      ),
      na = c("", "NA")
    )
    readr::stop_for_problems(spec)
    spec |>
      dplyr::transmute(
        Region = region, Species, Area, Year = ProjYear,
        Series = dplyr::if_else(lag == 1L, "Annual", "Projection"),
        TAC, ABC, OFL, SourceRow = dplyr::row_number(), lag
      )
  }

  x <- dplyr::bind_rows(
    read_region("BSAI", "BSAI_OFL_ABC_TAC.csv"),
    read_region("GOA", "GOA_OFL_ABC_TAC_specs.csv")
  )
  stopifnot(all(x$lag %in% 1:2), all(x$lag[x$Region == "GOA"] == 1L))
  historical <- x |>
    dplyr::filter(Species != "Total", dplyr::if_any(TAC:OFL, ~ !is.na(.x))) |>
    dplyr::group_by(Region, Species, Area, Year, Series) |>
    dplyr::mutate(
      Repeated = dplyr::n() > 1L,
      Note = dplyr::case_when(
        Repeated ~ "Multiple source rows. Values shown separately and omitted from plot.",
        ABC > OFL ~ "ABC exceeds OFL in the source. Check the original record.",
        Region == "GOA" & Species == "Pollock" & Area == "Total" & Year == 2026L ~
          "Sum of W/C/WYK subtotal and SEO (650).",
        Region == "GOA" & Species == "Sablefish" & Area == "Total" & Year >= 2024L ~
          "Alaska-wide ABC and OFL with GOA TAC.",
        Region == "GOA" & Species == "Demersal Shelf Rockfish" & Area == "Total" & Year >= 2025L ~
          "Sum of W/C/WYK and SEO. Coverage expanded in 2025.",
        Region == "GOA" & Species == "Other Rockfish" & Year >= 2025L ~
          "W/C/WYK demersal shelf rockfish moved to a separate category in 2025.",
        Region == "BSAI" & Species == "Northern rock sole" & Year == 2026L & lag == 1L ~
          "NOAA reports rock sole including both northern and southern rock sole.",
        TRUE ~ ""
      )
    ) |>
    dplyr::ungroup() |>
    dplyr::select(-lag) |>
    dplyr::arrange(Series, Region, Species, Area, Year, SourceRow) |>
    dplyr::mutate(SourceRow = as.character(SourceRow))
  dplyr::bind_rows(historical, read_council_series(data_dir)) |>
    dplyr::relocate(BRD, .after = OFL) |>
    dplyr::arrange(Region, Species, Area, Year)
}

# Keep the two Council years separate from the annual records used by the study.
read_council_series <- function(data_dir) {
  raw <- readr::read_csv(
    file.path(data_dir, "council-table1-2027-2028.csv"),
    col_types = readr::cols(Region = "c", Year = "i", Species = "c", Area = "c",
                            OFL = "d", ABC = "d", BRD = "d", TAC = "d",
                            StateGHL = "d", TableRow = "i")
  )
  readr::stop_for_problems(raw)
  printed <- raw |>
    dplyr::filter(Species == "Total") |>
    dplyr::arrange(Region, Year)
  stopifnot(
    nrow(raw) == 250L, !anyDuplicated(raw[c("Region", "Year", "TableRow")]),
    identical(printed$OFL, c(3539518, 3614330, 676429, 608880)),
    identical(printed$ABC, c(2921218, 2978036, 567813, 509010)),
    identical(printed$TAC, c(2000000, 2000000, 509663, 449713)),
    identical(raw$StateGHL[raw$Area == "State GHL"], c(3889, 2656))
  )
  rows <- raw |>
    dplyr::mutate(SourceRow = as.character(dplyr::row_number())) |>
    dplyr::filter(Species != "Total", dplyr::if_any(OFL:TAC, ~ !is.na(.x))) |>
    dplyr::select(-StateGHL, -TableRow)

  # Match the historical stock definitions. For GOA sablefish one row
  # supplies the Alaska-wide OFL/ABC and the other supplies the regional TAC.
  parts <- rows |>
    dplyr::filter(
      (Region == "BSAI" & Species == "Pacific cod" & Area %in% c("BS", "AI")) |
      (Region == "GOA" & (
        (Species == "Pollock" & Area %in% c("W/C/WYK (subtotal)", "SEO (650)")) |
        (Species == "Demersal Shelf Rockfish" & Area %in% c("W/C/WYK", "SEO")) |
        (Species == "Sablefish" & Area %in% c("GOA Total", "AK Total"))
      ))
    )
  totals <- parts |>
    dplyr::group_by(Region, Year, Species) |>
    dplyr::summarise(
      dplyr::across(c(OFL, ABC, TAC), function(v) {
        stopifnot(length(v) == 2L, sum(is.na(v)) == as.integer(Species[1] == "Sablefish"))
        sum(v, na.rm = TRUE)
      }),
      SourceRow = paste(SourceRow, collapse = "+"), .groups = "drop"
    ) |>
    dplyr::mutate(
      Area = dplyr::if_else(Region == "GOA", "Total", "BSAI"),
      Note = dplyr::case_when(
        Species == "Sablefish" ~ "Alaska-wide ABC and OFL with GOA TAC.",
        Species == "Pacific cod" ~ "Sum of BS and AI.",
        Species == "Pollock" ~ "Sum of W/C/WYK subtotal and SEO (650).",
        Species == "Demersal Shelf Rockfish" ~ "Sum of W/C/WYK and SEO."
      )
    )
  stopifnot(nrow(totals) == 8L)
  rows |>
    dplyr::filter(!Area %in% c("GOA Total", "AK Total")) |>
    dplyr::mutate(Note = dplyr::case_when(
      Area == "W/C/WYK (subtotal)" & Year == 2027L ~ "TAC accounts for a state GHL of 3,889 t.",
      Area == "W/C/WYK (subtotal)" & Year == 2028L ~ "TAC plus state GHL (2,656 t) exceeds ABC by 1 t.",
      Species == "Northern Rockfish" & Area == "Total" ~ "Area BRDs sum to 1 t below ABC.",
      TRUE ~ ""
    )) |>
    dplyr::bind_rows(totals) |>
    dplyr::mutate(Series = "Council", Repeated = FALSE)
}

# Verify against the final rules and Council motions during rendering.
check_harvest_series <- function(x) {
  annual <- dplyr::filter(x, Series == "Annual")
  bsai <- dplyr::filter(annual, Region == "BSAI", Year == 2026L)
  pollock <- dplyr::filter(bsai, Species == "Pollock", Area == "EBS")
  # Reconstruct Table 1 once per stock, retaining the separate pollock areas,
  # Alaska-wide sablefish limits and both sablefish TAC allocations.
  bsai_stocks <- dplyr::filter(bsai, Area == "BSAI" | Species %in% c("Pollock", "Sablefish"))
  stock_totals <- annual |>
    dplyr::filter(Region == "GOA", Area == "Total", Year %in% 2025:2026) |>
    dplyr::group_by(Year) |>
    dplyr::summarise(stocks = dplyr::n_distinct(Species), dplyr::across(TAC:OFL, sum))
  stopifnot(
    !anyNA(x[c("Region", "Species", "Area", "Year", "Series")]),
    !anyDuplicated(x[c("Region", "Series", "SourceRow")]),
    all(unlist(x[c("TAC", "ABC", "OFL", "BRD")]) >= 0, na.rm = TRUE),
    nrow(bsai) == 39L, nrow(pollock) == 1L,
    pollock$TAC == 1375000, pollock$ABC == 2036000, pollock$OFL == 2496000,
    sum(bsai_stocks$TAC, na.rm = TRUE) == 2000000,
    sum(bsai_stocks$OFL, na.rm = TRUE) == 3849059,
    sum(bsai_stocks$ABC[bsai_stocks$Species != "Sablefish" |
                          bsai_stocks$Area == "BSAI/GOA"]) == 3188585,
    identical(sort(unique(annual$Year[annual$Region == "GOA"])), 1986:2026),
    identical(sort(unique(annual$Year[annual$Region == "BSAI"])), 1986:2026),
    identical(sort(unique(x$Year[x$Series == "Projection"])), 2006:2026),
    all(stock_totals$stocks == 22L),
    identical(stock_totals$TAC, c(514619, 472531)), # 2026 printed total is 470482
    identical(stock_totals$ABC, c(590762, 550626)),
    identical(stock_totals$OFL, c(709422, 662391))
  )
  council <- dplyr::filter(x, Series == "Council")
  # Count each stock once, retaining BS and AI sablefish TACs alongside
  # Alaska-wide sablefish OFL/ABC. Never add OFL/ABC across the two regions.
  sums <- council |>
    dplyr::filter((Region == "GOA" & Area == "Total") |
                    (Region == "BSAI" & (Area == "BSAI" | Species %in% c("Pollock", "Sablefish")))) |>
    dplyr::group_by(Region, Year) |>
    dplyr::summarise(dplyr::across(TAC:OFL, ~ sum(.x, na.rm = TRUE)), .groups = "drop")
  stopifnot(
    nrow(council) == 246L, !anyDuplicated(council[c("Region", "Year", "Species", "Area")]),
    identical(sums$Year, rep(2027:2028, 2)),
    identical(sums$OFL, c(3539518, 3614330, 676429, 608880)),
    identical(sums$ABC, c(2921218, 2978036, 567813, 509010)),
    identical(sums$TAC, c(2000000, 1999999, 509663, 449713)), # C5 prints 2,000,000 for 2028
    sum(!is.na(council$BRD)) == 146L, all(is.na(council$ABC[!is.na(council$BRD)])),
    all(is.na(x$BRD[x$Series != "Council"]))
  )
  invisible(x)
}
