options(warn=2)
source("../../../R/cod_abc.R")
cod=cod_grid("../goa-cod.csv")[256,]
stopifnot(max(abs(1000*cod[c("first","second")]-c(41937,35866)))<1.1,
 max(abs(cod[c("firstmultiplier","secondmultiplier")]-c(.788574,.70364)))<.0001)
# Single season, SS3 spawn month 1. Both mortality exponents are zero.
d=subset(read.csv("../goa.csv"),year==2026)
with(d,{
 root=function(fn)uniroot(fn,c(0,4),tol=1e-12,check.conv=TRUE)$root
 advance=function(n,f){
  a=n*exp(-M-f*sel)
  c(6153,a[1:8],sum(a[9:10]))
 }
 S=function(n,f)sum(.5*n*maturity*spawn*exp(-.21*(M+f*sel)))
 C=function(n,f)sum(n*fish*f*sel*(-expm1(-M-f*sel))/(M+f*sel))
 eq=function(f){
  z=M+f*sel
  l=6153*c(1,exp(-cumsum(z[1:9])))
  l[10]=l[10]/(-expm1(-z[10]))
  S(l,f)
 }
 B=.4*eq(0)
 f40=root(function(f)eq(f)-B)
 ramp=function(s)f40*min(1,max(0,(s/B-.05)/.95))
 n=advance(N,root(function(f)C(N,f)-129.749))
 out=list()
 for(i in 1:2){
  abc=c(155.551,106.221)[i]
  ssb=c(228.801,189.463)[i]
  # Match the published SSB and ABC at the reference rate by scaling
  # the two projection outputs. Keep benchmarks fixed across treatments.
  ref=ramp(ssb)
  k=ssb/S(n,ref)
  w=abc/C(n,ref)
  if(i==1) changed=raw_changed=raw_ref=n
  for(case in c("through_spawn","natural_only_fixed_history","natural_only_updated_history")){
   x=if(case=="natural_only_updated_history") changed else n
   f=if(case=="through_spawn")root(function(f)f-ramp(k*S(x,f))) else ramp(k*S(x,0))
   y=switch(case,through_spawn=raw_ref,natural_only_fixed_history=raw_ref,natural_only_updated_history=raw_changed)
   raw=if(case=="through_spawn")root(function(f)f-ramp(S(y,f))) else ramp(S(y,0))
   if(case=="through_spawn") raw_base=raw
   out[[length(out)+1]]=data.frame(stock="Pollock",year=2026+i,case,F40=f40,B40_t=B*1000,F=f,SSB_t=k*S(x,f)*1000,ABC_t=w*C(x,f)*1000,change_t=(w*C(x,f)-abc)*1000,ssb_scale=k,catch_scale=w,trigger_t=k*S(x,if(case=="through_spawn")f else 0)*1000,unscaled_ABC_t=C(y,raw)*1000)
  }
  raw_changed=advance(raw_changed,raw)
  raw_ref=advance(raw_ref,raw_base)
  changed=advance(changed,f)
  n=advance(n,ref)
 }
 tab=do.call(rbind,out)
 stopifnot(max(abs(tab$F[c(1,4)]-c(.279,.228)))<.0006,abs(tab$F[2]-f40)<1e-8)
 for(i in 1:2){
  key=c("first","second")[i]
  getv=function(v)unname(cod[paste0(key,v)])
  abc=c(41937,35866)[i]
  tab=rbind(tab,data.frame(stock="Pacific cod",year=2026+i,case="both",F40=cod[["F40"]],B40_t=cod[["B40"]]*1000,F=getv("F_ABC"),SSB_t=getv("SSB")*1000,ABC_t=abc,change_t=0,ssb_scale=NA,catch_scale=NA,trigger_t=getv("SSB")*1000,unscaled_ABC_t=getv("")*1000))
 }
 stopifnot(abs(tab$trigger_t[2]-239313)<200,all(tab$change_t[c(2,5,6)]>0))
 print(tab,digits=7)
 write.csv(tab,"results.csv",row.names=FALSE)
})
