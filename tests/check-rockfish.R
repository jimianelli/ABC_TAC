source("R/abc_plots.R")
source("R/rockfish.R")
# Independent path enumeration with no Shapley weights.
paths <- function(bits) {
  if(length(bits)==1) return(matrix(bits,1))
  do.call(rbind,lapply(bits,function(b) cbind(b,paths(setdiff(bits,b)))))
}
orders <- paths(2^(0:7))
stopifnot(nrow(orders)==40320)
for(key in c("pop","nork","norkUniform","yfs")){
  for(d in stock_factors(key,"data/abc-decomposition")){
    if(key=="yfs"){
      stopifnot(sum(d$values)==diff(d$model))
      next
    }
    g <- d$runs
    expected <- switch(key,pop=c(38961.73,37507.92,36298.16,34672.48),
                       nork=c(5071.09,4889.90,4235.29,4106.27),
                       norkUniform=c(5071.09,4889.90,4772.86,4720.25))
    stopifnot(max(abs(c(g$ABC1[1],g$ABC2[1],g$ABC1[256],g$ABC2[256])-expected))<.02)
    ABC <- if(abs(g$ABC1[1]-d$model[1])<.01) g$ABC1 else g$ABC2
    change <- matrix(0,nrow(orders),8)
    before <- rep(0,nrow(orders))
    for(j in 1:8){
      after <- before+orders[,j]
      change[cbind(seq_len(nrow(orders)),log2(orders[,j])+1)] <- ABC[1+after]-ABC[1+before]
      before <- after
    }
    stopifnot(all(before==255),max(abs(colMeans(change)-d$values[1:8]))<1e-6,
              all(abs(rowSums(change)-diff(d$model))<1e-6))
    print(c(key,round(d$model,1),round(d$values[9],1)))
  }
}
