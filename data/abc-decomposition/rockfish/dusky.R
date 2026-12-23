options(warn=2)
library(data.table)
source('projak.R')
txt=readLines("dusk/data/dusk.dat",warn=FALSE)
v=function(i)scan(text=txt[i],quiet=TRUE)
r=list(ages=4:33,years=1981:2024,waa=v(30),maa=v(28),M=.07,spawn_fract=2/12,Nat=matrix(v(36),30,44),slx_fish=matrix(v(34),30,44),recruits=c(v(40),rep(NA,4)),F40=.0902906,F35=.110826,B40=23788,B35=20814,B0=59469,Ft=rep(.035832,44),log_mean_R=log(mean(v(40))),sigmaR=1)
stopifnot(length(v(40))==40,all(v(30)==v(32)))
run=function(flat){
 x=r
 if(flat)x$slx_fish[,44]=1
 z=run_projections(x,future_catch=c(2204,2284,3187,2127,2021),scenarios=2,n_years=14,n_sims=1000,seed=123,perc_max=.5)
 stopifnot(nrow(z)==14000,all(is.finite(z$abc)))
 z[,.(method=if(flat)"mixed" else "age",F=mean(f),SSB=mean(ssb),ABC=mean(abc),B=mean(tot_bio),OFL=mean(ofl),below=mean(ssb<23788)),by=year]
}
out=rbind(run(FALSE),run(TRUE))
print(out[year %in% 2027:2028])
fwrite(out,"dusky-results.csv")
