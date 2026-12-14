# Quarto discovers resources before the first render creates the CSV files.
# Publish the checked files after rendering, including on a clean checkout.
site <- Sys.getenv("QUARTO_PROJECT_OUTPUT_DIR", "_site")
if (file.exists(file.path(site, "time-series.html"))) {
  files <- file.path("downloads", c("annual-specifications.csv", "council-specifications.csv",
                                    "bsai-projections.csv"))
  dest <- file.path(site, "downloads")
  dir.create(dest, recursive = TRUE, showWarnings = FALSE)
  stopifnot(all(file.size(files) > 0), all(file.copy(files, dest, overwrite = TRUE)))
  stopifnot(all(tools::md5sum(files) == tools::md5sum(file.path(site, files))))
}
