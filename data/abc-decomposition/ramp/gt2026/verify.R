options(warn=2)
library(data.table)
readrun=function(d){
 log=readLines(file.path(d,"Input_Log.rep"),warn=FALSE)
 stopifnot(log[match("spawnmo(i)",log)+1]=="1",
 any(grepl("Finished simulations",readLines(file.path(d,"run.log"),warn=FALSE))),
 !any(grepl("warning:|error:",readLines(file.path(d,"build.log")),ignore.case=TRUE)))
 fread(file.path(d,"spm_detail.csv"))
}
a=readrun("through")
b=readrun("natural")
stopifnot(nrow(a)==105000,identical(a,b),all(a$B40==22484.6))
a[,natural:=b$ABC]
v=a[Alt==2 & Year %in% 2027:2028,.(draws=.N,SSB=mean(SSB),catch=mean(Catch),through=mean(ABC),natural_only=mean(natural),max_abs_change=max(abs(ABC-natural))),by=Year]
v[,published:=c(1166,952)]
stopifnot(all(v$draws==1000),all(v$catch==378),all(round(v$SSB)==c(18414,17040)),all(abs(v$through-v$published)<2))
print(v)
fwrite(v,"matched.csv")
