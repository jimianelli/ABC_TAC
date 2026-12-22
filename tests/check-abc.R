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

source("R/cod_abc.R")
cod <- cod_grid("data/abc-decomposition/goa-cod.csv")
stopifnot(nrow(cod)==256L,all(is.finite(cod)),
          max(abs(cod[c(1,256),"B40"]-c(65.434,64.3494)))<.001,
          max(abs(cod[c(1,256),"F40"]-c(.649069,.696129)))<2e-6)
for (h in c("first","second")) {
  y <- cod[,h]
  reported <- if(h=="first") c(32.141,41.937) else c(30.193,35.866)
  getcol <- function(key) cod[,paste0(h,key)]
  stopifnot(max(abs(y[c(1,256)]-reported))<.0011,
            max(abs(rowSums(getcol(paste0("catch",0:10)))-y))<1e-9,
            max(abs(y-getcol("full")-getcol("ramp")))<1e-9,
            max(abs(getcol("multiplier")-pmin(1,pmax(0,(getcol("ratio")-.05)/.95))))<1e-9)
  cat("PASS | GOA cod",h,"ABC (kt)",y[c(1,256)],"| 256 runs, age totals and ramp\n")
}

east <- cod_grid("data/abc-decomposition/ebs-cod.csv")
stopifnot(nrow(east)==256L,all(is.finite(east)),
          max(abs(east[c(1,256),"B40"]-c(224.766,218.562)))<.001,
          max(abs(east[c(1,256),"F40"]-c(.362956,.354067)))<.000013)
for (h in c("first","second")) {
  y <- east[,h]
  reported <- if(h=="first") c(153.617,123.787) else c(141.520,118.299)
  ai <- if(h=="first") c(13.376,12.973) else c(12.973,12.973)
  bsai <- filter(stocks[[if(h=="first") "bsai1" else "bsai2"]]$rows, stock=="Pacific cod")
  getcol <- function(key) east[,paste0(h,key)]
  stopifnot(all(round(1000*(reported+ai))==c(bsai$old_t,bsai$new_t)),
            max(abs(y[c(1,256)]-reported))<.002,
            max(abs(rowSums(getcol(paste0("catch",0:20)))-y))<1e-9,
            max(abs(y-getcol("full")-getcol("ramp")))<1e-9,
            max(abs(getcol("multiplier")-pmin(1,pmax(0,(getcol("ratio")-.05)/.95))))<1e-9)
  cat("PASS | EBS cod",h,"ABC (kt)",y[c(1,256)],"| 256 runs, BSAI totals, ages and ramp\n")
}

# Average marginal changes over all subset sizes for the eighth bit.
sizes <- vapply(0:127,function(m) sum(as.integer(intToBits(m))),integer(1))
m_effect <- function(y) mean(tapply(y[129:256]-y[1:128],sizes,mean))
stopifnot(identical(unname(east[1:128,]),unname(east[129:256,])),
          all(cod[1:128,"B40"]>cod[129:256,"B40"]),
          all(cod[1:128,"F40"]<cod[129:256,"F40"]),
          abs(m_effect(cod[,"first"])-8.843832)<1e-6,
          abs(m_effect(cod[,"second"])-.727917)<1e-6)
cat("PASS | M effects (kt)",m_effect(cod[,"first"]),m_effect(cod[,"second"]),"| EBS unchanged\n")

# A common fishing year with a common 2026 catch assumption.
febpath <- "data/abc-decomposition/feb"
same <- cod_grid(file.path(febpath,"goa-cod.csv"))
febabc <- read.csv(file.path(febpath,"february-abc.csv"))
novabc <- read.csv(file.path(febpath,"abc.csv"))
diag_feb <- read.csv(file.path(febpath,"february-fit.csv"))
diag_nov <- read.csv(file.path(febpath,"diagnostics.csv"))
stopifnot(all(round(febabc$ABC_t)==c(41520,32209)),
          all(abs(novabc$ABC_t-c(41937.1,32747,33209.2))<.01),
          all(abs(same[c(1,256),"first"]*1000-c(febabc$ABC_t[2],novabc$ABC_t[1]))<1.2),
          max(abs(same[1:64,"first"]-same[65:128,"first"]))<1e-9,
          max(abs(same[129:192,"first"]-same[193:256,"first"]))<1e-9,
          max(abs(rowSums(same[,paste0("firstcatch",0:10)])-same[,"first"]))<1e-9,
          all(diag_nov$M[2:3]==diag_feb$M),diag_nov$M_2014_16[3]==diag_feb$M_2014_16,
          all(c(diag_nov$min_eigen,diag_feb$min_eigen)>0),
          all(c(diag_nov$gradient,diag_feb$gradient)<1e-4))
cat("PASS | February vs November | 256 combinations | M contribution",m_effect(same[,"first"]),"kt\n")
