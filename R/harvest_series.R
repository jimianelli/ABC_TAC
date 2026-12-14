# Annual specifications and prior projections, in metric tons. Keep each area
# and source record separate. Summing these rows would count subtotals twice.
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
  x |>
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
    dplyr::arrange(Series, Region, Species, Area, Year, SourceRow)
}

# Verify against final Table 1 for each year. Tests also run during rendering.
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
    !anyDuplicated(x[c("Region", "SourceRow")]),
    all(unlist(x[c("TAC", "ABC", "OFL")]) >= 0, na.rm = TRUE),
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
  invisible(x)
}
