# Numbers in millions, mass in kg, catches in kt. Ages 1 through 10+.
goa_grid <- function(file) {
  data <- split(read.csv(file), read.csv(file)$year)
  stopifnot(identical(names(data),c("2024","2026")), all(data[[1]]$M==data[[2]]$M))
  M <- data[[1]]$M
  run <- function(mask) {
    pick <- function(i) data[[1L + as.integer(bitwAnd(mask,2^(i-1)) != 0)]]
    N <- pick(2)$N
    N <- sum(pick(1)$N[3:10])*N/sum(N[3:10])
    s <- pick(3)$sel
    w <- pick(4)$fish
    mature <- pick(5)$maturity*pick(5)$spawn
    R <- pick(6)$recruitment[1]
    S <- function(n,f) sum(.5*n*mature*exp(-.21*(M+f*s)))
    B <- function(f) {
      z <- M+f*s
      l <- R*c(1,exp(-cumsum(z[1:9])))
      l[10] <- l[10]/(-expm1(-z[10]))
      S(l,f)
    }
    root <- function(g) uniroot(g,c(0,5),tol=1e-12,check.conv=TRUE)$root
    b40 <- .4*B(0)
    f40 <- root(function(f) B(f)-b40)
    C <- function(f) sum(N*w*f*s*(-expm1(-(M+f*s)))/(M+f*s))
    ans <- c(B100=B(0),F40=f40)
    for (target in c(pick(7)$catch1[1],pick(7)$catch2[1])) {
      f <- root(function(f) C(f)-target)
      stopifnot(abs(C(f)-target)<1e-6)
      alive <- N*exp(-(M+f*s))
      N <- c(R,alive[1:9])
      N[10] <- N[10]+alive[10]
      fa <- root(function(x) x-f40*min(1,max(0,(S(N,x)/b40-.05)/.95)))
      stopifnot(S(N,fa)>.5*b40)
      ans <- c(ans,C(fa))
    }
    ans
  }
  grid <- t(vapply(0:127,run,numeric(4)))
  colnames(grid) <- c("B100","F40","first","second")
  stopifnot(all(is.finite(grid)))
  grid
}

goa_views <- function(file) {
  grid <- goa_grid(file)
  ends <- grid[c(1,128),]
  stopifnot(all(round(ends[,1])==c(535,596)), all(round(ends[,2],3)==c(.271,.291)))
  bits <- 2^(0:6)
  labels <- unname(abc_labels)
  labels[5] <- "Spawning wt. + maturity"
  make <- function(key,reported) {
    y <- grid[,key]
    effects <- vapply(bits,function(bit) {
      before <- (0:127)[bitwAnd(0:127,bit)==0]
      size <- vapply(before,function(m) sum(bitwAnd(m,bits)>0),integer(1))
      sum((y[before+bit+1]-y[before+1])/(7*choose(6,size)))
    },numeric(1))
    model <- y[c(1,128)]
    stopifnot(max(abs(model-reported))<.8,abs(sum(effects)-diff(model))<1e-8)
    list(model=model,reported=reported,effects=effects,labels=labels,
         plot=abc_svg(abc_impact(labels,effects)),
         compact=abc_svg(abc_impact(sub("wt. + maturity","wt. +\nmaturity",labels,fixed=TRUE),
                                  effects,compact=TRUE),5.25,4.4))
  }
  list(first=make("first",c(181.022,155.551)),second=make("second",c(133.075,106.221)))
}
