options(warn=2)
library(data.table)
source('projak.R')
r=readRDS("m24_2026_m24_2026.rds")$rpt
d=fread('estimated_inputs.csv')[stock=='nork']
stopifnot(nrow(r$Nat)==50,all(d$age==2:51),all(r$ages==2:45))
r$waa=d$grams; r$maa=plogis(-7.16+.69*d$age)
r$Nat[,66]=d$N2026_reconstructed_million
r$M=.059
r$B40=31404
r$B35=27478
r$F40=.06217
r$F35=.074755
r$recruits=r$recruits*16.50135/mean(r$recruits[r$years %in% 1979:2024])
run=function(flat){
 r$slx_fish[,66]=if(flat) 1 else d$assessment_sel
 z=run_projections(r,future_catch=c(835,1326,1244),scenarios=1:7,perc_max=.5,n_years=14,n_sims=1000,seed=123)
 stopifnot(nrow(z)==98000,all(is.finite(z$abc)))
 z[,.(selection=if(flat)"terminal ones" else "age",F=mean(f),catch=mean(catch),ABC=mean(abc),OFL=mean(ofl),SSB=mean(ssb),B=mean(tot_bio)),by=.(scenario,year)]
}
out=rbindlist(list(run(TRUE),run(FALSE)))
fwrite(out,"bridge.csv")
print(out[scenario %in% c(1,2,7)&year %in% 2027:2028])
# Match the F40 calculated by ADMB, with the same recruitment draws.
r$F40=.0615785
common=rbindlist(list(run(TRUE),run(FALSE)))
fwrite(common,"common.csv")
