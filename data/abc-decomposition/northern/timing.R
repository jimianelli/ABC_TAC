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
# Matched recruitment draws and identical mixed selectivity. Solve F at spawning.
r$slx_fish[,66]=1
src=readLines("projak.R",warn=FALSE)
i=grep("ssb_curr = sum",src,fixed=TRUE)
stopifnot(length(i)==1)
alt=new.env()
eval(parse(text=append(src,c(
 'for(iter in 1:10){',
 ' f_iter=get_tier_f(ssb_curr,report$F40,report$B40)',
 ' ssb_curr=sum(n_curr*mat_wt_spawn_vec*exp(-spawn_frac*f_iter*sel_vec))*unit_conversion',
 '}',
 'stopifnot(abs(f_iter-get_tier_f(ssb_curr,report$F40,report$B40))<1e-10)'
),after=i)),alt)
run=function(fun){
 z=fun(r,future_catch=c(835,1326,1244),scenarios=1:2,perc_max=.5,n_years=14,n_sims=1000,seed=123)
 stopifnot(nrow(z)==28000,all(is.finite(z$abc)))
 z[year %in% 2027:2028]
}
a=run(run_projections)
b=run(alt$run_projections)
stopifnot(identical(a$tot_bio,b$tot_bio),all(a[scenario==2,abs(catch-ifelse(year==2027,1326,1244))]<.001))
a[,abc_spawn:=b$abc]
a[,trigger:=ssb*exp(f*r$spawn_fract)]
a[,trigger_spawn:=trigger*exp(-r$F40*r$spawn_fract)]
res=a[,.(draws=.N,natural_abc=mean(abc),spawn_abc=mean(abc_spawn),delta=mean(abc-abc_spawn),
 min_spawn_trigger=min(trigger_spawn),mean_natural_trigger=mean(trigger),
 affected=sum(abs(abc-abc_spawn)>.0001)),by=.(scenario,year)]
stopifnot(all(res$draws==1000),all(abs(res[scenario==2,natural_abc]-c(4770.886,4718.338))<.001))
print(res)
fwrite(res,"timing.csv")
