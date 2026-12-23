options(warn=2)
library(data.table)
source("projak.R")
dat=fread("estimated_inputs.csv")[stock=="pop"]
mat=fread("pop.csv")[year==2024]$maturity
rec=read.table("recruitment.txt")
stopifnot(all(rec[,1]==1977:2026),nrow(rec)==50,length(mat)==28)
print(mean(rec[3:48,2]))
r=list(ages=2:29,years=1977:2026,waa=dat$grams,maa=mat,M=exp(-2.629),spawn_fract=1/3,
 Nat=matrix(dat$N2026_reconstructed_million,28,50),slx_fish=matrix(dat$assessment_sel,28,50),
 recruits=rec[,2],B40=152795,F40=.0921,F35=.1102,B35=133696,B0=381988,
 Ft=rep(.0626,50),log_mean_R=4.518,sigmaR=.745)
run=function(fun,flat=FALSE){
 x=r
 if(flat)x$slx_fish[,50]=1
 out=fun(x,future_catch=c(30352,26211,24547),n_sims=1000,n_years=14,scenarios=1:2,seed=123,perc_max=.5)
 stopifnot(nrow(out)==28000,all(is.finite(out$abc)))
 out[,.(F=mean(f),SSB=mean(ssb),ABC=mean(abc),catch=mean(catch),B=mean(tot_bio),OFL=mean(ofl),below=if(scenario[1]==1)mean(f<.0921-1e-10) else NA_real_),by=.(scenario,year)]
}
src=readLines("projak.R",warn=FALSE)
i=grep("ssb_curr = sum",src,fixed=TRUE)
stopifnot(length(i)==1)
alt=new.env()
eval(parse(text=append(src,c('for (iter in 1:3) {',' f_iter=get_tier_f(ssb_curr, report$F40, report$B40)',' ssb_curr=sum(n_curr*mat_wt_spawn_vec*exp(-f_iter*sel_vec*spawn_frac))','}'),after=i)),alt)
res=rbindlist(list(projak=run(run_projections),spawn_timing=run(alt$run_projections),mixed=run(run_projections,TRUE)),idcol="method")
fwrite(res,"pop-results.csv")
print(res[scenario==2 & year %in% 2027:2028 | scenario==1 & year>=2037])
