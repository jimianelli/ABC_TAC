# Run from the candidate or integrated repository root.
# Optional first argument is the path to matched-projection-comparison-20261118.
options(warn = 2)
source("R/abc_projection.R")
source("R/abc_plots.R")
x <- abc_projections("data/abc-decomposition")
check <- readr::read_csv("data/abc-decomposition/verification.csv", show_col_types = FALSE)
stopifnot(identical(names(x), check$comparison), nrow(check) == 5L)
ref <- commandArgs(trailingOnly = TRUE)
if (length(ref)) {
  read_ref <- function(file) readr::read_csv(file.path(ref[1], file), show_col_types = FALSE)
  grids <- list(read_ref("all_128_matched_combinations.csv"),
                read_ref("same_calendar_all_128_combinations.csv"))
  effects <- list(read_ref("contributions_order_averaged.csv"),
                  read_ref("same_calendar_contributions.csv"))
}
# Independent sum across permutations checks the subset weights and input order.
permute <- function(v) {
  if (length(v) == 1L) return(matrix(v, nrow = 1L))
  do.call(rbind, lapply(v, function(first) cbind(first, permute(setdiff(v, first)))))
}
orders <- permute(1:7)
path <- cbind(0L, t(apply(2^(orders - 1), 1, cumsum)))
stopifnot(nrow(orders) == factorial(7), all(path[,8] == 127))
for (i in seq_along(x)) {
  obj <- x[[i]]
  v <- obj$grid
  paths <- matrix(v$ABC[path + 1], nrow = nrow(orders))
  changes <- paths[,2:8] - paths[,1:7]
  independent <- vapply(1:7, function(k) mean(changes[orders == k]), numeric(1))
  endpoints <- v$ABC[c(1,128)]
  closure <- abs(diff(endpoints) - sum(obj$effects$effect))
  stopifnot(
    nrow(v) == 128, all(v$mask == 0:127), all(is.finite(as.matrix(v))),
    all(v$ABC >= 0), all(v$ABC <= v$OFL), identical(obj$effects$factor, names(abc_labels)),
    max(abs(endpoints - c(check$abc_old_kt[i], check$abc_new_kt[i]))) < 1e-7,
    max(abs(c(sum(obj$ages$abc_old), sum(obj$ages$abc_new)) - endpoints)) < 1e-7,
    max(abs(independent - obj$effects$effect)) < 1e-7, closure < 1e-7
  )
  if (v$horizon[1] == 1) stopifnot(max(abs(v$ABC[1:64] - v$ABC[65:128])) < 1e-7)
  cat(sprintf("%-10s %9.3f -> %9.3f kt | closure %.3g | order error %.3g\n",
              names(x)[i], endpoints[1], endpoints[2], closure,
              max(abs(independent - obj$effects$effect))))
  if (length(ref) && names(x)[i] != "adjacent") {
    j <- if (i > 3L) 2L else 1L
    archive <- grids[[j]] |> filter(horizon == v$horizon[1]) |> arrange(mask)
    eff <- effects[[j]] |> filter(horizon == v$horizon[1], metric == "ABC")
    stopifnot(nrow(archive) == 128L, all(archive$mask == v$mask), nrow(eff) == 7L,
              max(abs(archive$ABC - v$ABC)) < 1e-7,
              max(abs(eff$effect[match(obj$effects$factor, eff$factor)] - obj$effects$effect)) < 1e-7)
    cat(sprintf("  archived ABC difference, max %.3g kt\n", max(abs(archive$ABC - v$ABC))))
  }
}
stocks <- abc_regions("data/abc-stocks.csv")
for (s in names(stocks)) {
  d <- stocks[[s]]$rows
  stopifnot(sum(d$change_t) == sum(d$new_t) - sum(d$old_t))
  if (d$region[1] == "BSAI") {
    ebs <- filter(d, stock == "EBS pollock")
    values <- x[[if (s == "bsai1") "first" else "second"]]$grid$ABC[c(1,128)]
    stopifnot(nrow(ebs) == 1L, all(round(values) * 1000 == c(ebs$old_t, ebs$new_t)))
  }
  cat(sprintf("%-10s %2d stocks | %d t\n", s, nrow(d), sum(d$change_t)))
}
cat("PASS | 640 input combinations, 5,040 orders per case, 88 stock pairs\n")
cat("Calculation uses saved projection inputs. No model compilation or refit.\n")

source("R/goa_abc.R")
file <- "data/abc-decomposition/goa.csv"
g <- goa_grid(file)
views <- goa_views(file)
for (key in names(views)) {
  m <- matrix(g[path+1,key], nrow=nrow(orders))
  d <- m[,2:8]-m[,1:7]
  independent <- vapply(1:7,function(k) mean(d[orders==k]),numeric(1))
  v <- views[[key]]
  pollock <- filter(stocks[[if(key=="first") "goa1" else "goa2"]]$rows,stock=="Pollock")
  stopifnot(max(abs(independent-v$effects))<1e-8,
            max(abs(v$reported+c(9.749,5.7)-c(pollock$old_t,pollock$new_t)/1000))<1e-8)
  print(c(key, reconstructed=diff(v$model),remainder=diff(v$reported)-diff(v$model)))
}
for (v in views) {
  d <- v$runs
  stopifnot(nrow(d)==128,all(d$ratio>.5),
            max(abs(d$B40-.4*d$R*d$SPR0))<1e-8,
            max(abs(d$F_ABC/d$F40-pmin(1,(d$ratio-.05)/.95)))<1e-8,
            max(abs(d$ABC-d$full-d$ramp))<1e-8,
            max(abs(c(sum(v$ages$abc_old),sum(v$ages$abc_new))-v$model))<1e-8)
}
cat("PASS | 256 GOA projections, B40, fishing rates, age totals and ramp effects\n")

for (obj in x) {
  d <- obj$grid
  e <- d[c(1,128),]
  rec <- .2*diff(e$R)*sum(e$SPR0)
  spr <- .2*diff(e$SPR0)*sum(e$R)
  stopifnot(all(d$ratio>.5),all(e$ratio>1),all(e$ramp==0),
            max(abs(d$B40-.4*d$R*d$SPR0))<1e-8,
            max(abs(d$SSB_ABC/d$B40-d$ratio))<1e-10,
            max(abs(d$ABC-d$full-d$ramp))<1e-8,
            max(abs(d$multiplier-d$F_ABC/d$F40))<1e-10,
            abs(rec+spr-diff(e$B40))<1e-8)
  cat(sprintf("EBS B40 %.3f -> %.3f kt | recruitment %+.3f | SPR %+.3f | SSB/B40 %.4f -> %.4f | %d mixed cases on ramp\n",
              e$B40[1],e$B40[2],rec,spr,e$ratio[1],e$ratio[2],sum(d$ramp<0)))
}
