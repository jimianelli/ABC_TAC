# Run after bridge.R, with the instrumented legacy binary from scripts/replay_spm.py
library(data.table)
options(warn=2)
exe=normalizePath(commandArgs(TRUE)[1],mustWork=TRUE)
d=fread("estimated_inputs.csv")[stock=="nork"]
r=readRDS("m24_2026_m24_2026.rds")$rpt
ix=r$years %in% 1979:2024
rec=r$recruits[ix]*16.50135/mean(r$recruits[ix])
run=function(flat){
  wd=tempfile()
  dir.create(wd)
  old=setwd(wd)
  on.exit(setwd(old))
  writeLines(c("Std",7,1:7,1,1,1,0,0,1,14,1000,2026),"setup.dat")
  writeLines(c("3","1","nork.dat",rep("1",4),"2026 835","2027 1326","2028 1244"),"spp_catch.dat")
  file.copy(file.path(old,"tacpar.dat"),".")
  writeLines(c("nork",0,0,1,1,0.0179298721,1,.4,.35,5,50,1,rep(.059,50),
               plogis(-7.16+.69*d$age),d$grams,d$grams,d$assessment_sel,
               d$N2026_reconstructed_million,length(rec),rec,r$spawn_bio[ix]),"nork.dat")
  code=system2(exe,env=paste0("TREATMENT=",if(flat) 2 else 0),stdout="run.log",stderr="run.log")
  log=readLines("run.log")
  stopifnot(code==0,any(grepl("Finished simulations",log)))
  f=as.numeric(sub("^Reference +","",grep("^Reference ",log,value=TRUE)))
  v=scan(text=sub("^Projection +","",grep("^Projection ",log,value=TRUE)),quiet=TRUE)
  stopifnot(length(v)==50,all(abs(v-if(flat) 1 else d$assessment_sel)<1e-6))
  z=fread("bigfile.out")[Alternative==1 & Yr %in% 2027:2028]
  stopifnot(all(z[, .N,by=Yr]$N==1000),all(z$Catch==ifelse(z$Yr==2027,1326,1244)))
  z[,.(engine="ADMB",selection=if(flat) "Mixed" else "Age-specific",F40=f,SSB=mean(SSB),ABC=mean(ABC),OFL=mean(OFL)),by=.(year=Yr)]
}
p=fread("bridge.csv")[scenario==2 & year %in% 2027:2028,.(year,engine="projak",
  selection=ifelse(selection=="age","Age-specific","Mixed"),F40=.06217,SSB,ABC,OFL)]
all_runs=rbind(run(FALSE),run(TRUE),p)
print(all_runs)
matched=fread("common.csv")[scenario==2 & year %in% 2027:2028,.(year,engine="projak",selection=ifelse(selection=="age","Age-specific","Mixed"),F40=.0615785,SSB,ABC,OFL)]
stopifnot(unique(all_runs[engine=="ADMB",F40])==.0615785)
fwrite(rbind(all_runs,matched),"runs.csv")
