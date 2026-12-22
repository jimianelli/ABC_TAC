# Run at the repository root with original, base-fixed and both-fixed SS3 output folders.
dirs <- commandArgs(trailingOnly=TRUE)
stopifnot(length(dirs)==3L)
out <- "data/abc-decomposition/refit"
library(tidyverse)
extract <- function(dir,scenario) {
  path <- function(f) file.path(dir,f)
  read <- function(f) readLines(path(f),warn=FALSE)
  header <- read("ss3.par")[1]
  vals <- as.numeric(str_extract_all(header,"[0-9]+(?:\\.[0-9]+)?(?:e[+-]?[0-9]+)?")[[1]])
  con <- file(path("admodel.hes"),"rb")
  n <- readBin(con,"integer",1)
  stopifnot(n==vals[1])
  H <- matrix(readBin(con,"double",n*n),n,n)
  close(con)
  ev <- min(eigen((H+t(H))/2,symmetric=TRUE,only.values=TRUE)$values)
  r <- read("Report.sso")
  f <- read("Forecast-report.sso")
  pick <- function(x,key) str_split(trimws(grep(key,x,value=TRUE)[1])," +")[[1]]
  scalar <- function(key) as.numeric(pick(f,key)[2])
  m <- as.numeric(pick(r,"^1 NatM_uniform_")[3])
  block <- as.numeric(pick(r,"^15 NatM_uniform_")[3])
  b40 <- scalar("^SSB_unfished")*.2
  f40 <- scalar("^Fmult ")
  diag <- tibble(scenario,n,M=m,M_2014_16=block,objective=vals[2],gradient=vals[3],min_eigen=ev,B40_t=b40,F40=f40)
  print(as.data.frame(diag))
  stopifnot(is.finite(ev),ev>0,vals[3]<1e-4,all(is.finite(unlist(diag[-1]))))
  idx <- grep("^NUMBERS_AT_AGE_Annual_2 ",r)
  ages <- map_dfr(1977:2028,function(y){
    v <- as.numeric(pick(r[idx+2:60],paste0("^1 1 ",y," "))[4:14])
    tibble(scenario,year=y,age=0:10,millions=v/1000)
  })
  abc <- map_dfr(2027:2028,function(y){
    v <- pick(f,paste0("^1 ",y," 3 "))
    ssb <- as.numeric(v[9])/2
    rate <- sum(as.numeric(v[c(18,26,34)]))
    catch <- as.numeric(v[37])
    stopifnot(abs(catch-sum(as.numeric(v[c(12,20,28)])))<1,
              abs(rate/f40-as.numeric(v[5]))<1e-4,
              abs(min(1,(ssb/b40-.05)/.95)-rate/f40)<.0002)
    tibble(scenario,year=y,ABC_t=catch,SSB_t=ssb,B40_t=b40,SSB_B40=ssb/b40,F40=f40,F_ABC=rate)
  })
  stopifnot(all(is.finite(ages$millions)),all(ages$millions>0))
  list(diag=diag,ages=ages,abc=abc)
}
fits <- map2(dirs,c("Estimated","Base fixed","Both fixed"),extract)
diag <- map_dfr(fits,"diag")
stopifnot(all(diag$n==198:196),all(abs(diag$M-c(.530895,.493858,.493858))<1e-6),abs(diag$M_2014_16[3]-.819832)<1e-6)
ages <- map_dfr(fits,"ages") |> group_by(year,age) |> mutate(change_million=millions-first(millions),pct_change=100*change_million/first(millions)) |> ungroup()
abc <- map_dfr(fits,"abc") |> group_by(year) |> mutate(change_t=ABC_t-first(ABC_t),pct_change=100*change_t/first(ABC_t)) |> ungroup()
stopifnot(all(round(abc$ABC_t[1:2])==c(41937,35866)))
print(as.data.frame(abc))
print(ages |> filter(year>=2026,age>=3) |> summarise(age3=sum(millions),.by=c(year,scenario)))
for(i in 1:3){
 r <- readLines(file.path(dirs[i],"Report.sso"),warn=FALSE)
 start <- grep("^Natural_Mortality ",r)
 for(y in 1977:2028){
  line <- grep(paste0("^1 1 1 1 1 1 1 ",y," "),r[start+1:80],value=TRUE)[1]
  rates <- as.numeric(tail(str_split(trimws(line)," +")[[1]],11))
  stopifnot(all(rates==if(y %in% 2014:2016) diag$M_2014_16[i] else diag$M[i]))
 }
}
cat("Verified M schedules, ages 0–10+, 1977–2028\n")
write_csv(diag,file.path(out,"diagnostics.csv"))
write_csv(ages,file.path(out,"numbers.csv"))
write_csv(abc,file.path(out,"abc.csv"))
source("R/cod_abc.R")
g <- cod_grid("data/abc-decomposition/goa-cod.csv")
write_csv(tibble(year=2027:2028,swap_t=1000*(g[128,c("first","second")]-g[256,c("first","second")])),file.path(out,"swap.csv"))
