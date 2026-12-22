# Numbers in millions and mass in grams yield metric tons. Age 2 to plus group.
rock_grid <- function(path) {
  inputs <- split(read.csv(path), ~year)
  root <- function(f) uniroot(f,c(0,4),tol=1e-11,check.conv=TRUE)$root
  spr <- function(z,mw) {
    l <- exp(-c(0,head(cumsum(z),-1)))
    l[length(l)] <- tail(l,1)/(-expm1(-tail(z,1)))
    sum(l*mw*exp(-z/3))
  }
  inputs <- lapply(inputs,function(d){
    if(is.na(d$R_million[1])) d$R_million <- d$B100_t[1]/spr(d$M,d$grams*d$maturity/2)
    d
  })
  run <- function(mask) {
    pick <- function(i) inputs[[1L+as.integer(bitwAnd(mask,2^(i-1))!=0)]]
    N <- sum(pick(1)$N_million)*pick(2)$N_million/sum(pick(2)$N_million)
    s <- pick(3)$sel
    w <- pick(4)$grams
    mw <- pick(5)$grams*pick(5)$maturity/2
    R <- pick(6)$R_million[1]
    M <- pick(8)$M
    n <- length(N)
    b40 <- .4*R*spr(M,mw)
    f40 <- root(function(f) R*spr(M+f*s,mw)-b40)
    S <- function(f) sum(N*mw*exp(-(M+f*s)/3))
    C <- function(f) sum(N*w*s*f*(-expm1(-M-f*s))/(M+f*s))
    ans <- c(F40=f40,B40=b40,R=R)
    for(target in c(pick(7)$catch1[1],pick(7)$catch2[1])){
      f <- root(function(f) C(f)-target)
      stopifnot(abs(C(f)-target)<1e-4)
      alive <- N*exp(-M-f*s)
      N <- c(R,alive[-n])
      N[n] <- N[n]+alive[n]
      fa <- root(function(f) f-f40*min(1,max(0,(S(f)/b40-.05)/.95)))
      stopifnot(S(fa)>.5*b40)
      ans <- c(ans,C(fa),S(fa),fa)
    }
    ans
  }
  grid <- as.data.frame(t(vapply(0:255,run,run(0))))
  names(grid) <- c("F40","B40","R","ABC1","SSB1","F1","ABC2","SSB2","F2")
  grid
}

stock_factors <- function(key,path) {
  yfs <- key=="yfs"
  if(!yfs) grid <- rock_grid(file.path(path,paste0(key,".csv")))
  map(set_names(c("first","second")),function(period){
    j <- if(period=="first") 1 else 2
    if(yfs){
      # 2024 ABC_OFL.rep and 2026 SAFE tables 4.1, 4.2 and executive summary
      steps <- list(c(262557,174329,208046,199803,175231),
                    c(267639,174452,201597,194370,172592))[[j]]
      labels <- c("Tier 1 to Tier 3","Model + data update","Survey age weights","Temperature in q")
      values <- diff(steps)
      endpoints <- steps[c(1,5)]
    } else {
      labels <- c("Age-2+ abundance","Age composition","Selectivity","Catch weight","Mature weight",
                  "Recruitment","Assumed catches","Natural mortality")
      y <- grid[[paste0("ABC",j)]]
      masks <- 0:255
      bits <- 2^(0:7)
      values <- map_dbl(bits,function(bit){
        before <- masks[bitwAnd(masks,bit)==0]
        size <- map_int(before,function(m) sum(bitwAnd(m,bits)>0))
        sum((y[before+bit+1]-y[before+1])/(8*choose(7,size)))
      })
      endpoints <- y[c(1,256)]
      stopifnot(abs(sum(values)-diff(endpoints))<1e-6)
    }
    reported <- switch(key,pop=list(c(38962,36317),c(37509,34693)),
                       nork=list(c(5076,4769),c(4895,4716)),yfs=list(c(262557,175231),c(267639,172592)))[[j]]
    if(!yfs){
      labels <- c(labels,"Unexplained gap")
      values <- c(values,diff(reported)-diff(endpoints))
    }
    stopifnot(abs(sum(values)-diff(reported))<1e-6)
    draw <- function(small) abc_svg(abc_impact(labels,values,digits=0,compact=small),
                                    if(small) 5.4 else 8.6,if(yfs) 3.4 else 5)
    list(labels=labels,values=values,model=endpoints,full=draw(FALSE),small=draw(TRUE),
         runs=if(!yfs) bind_cols(tibble(mask=0:255),as.data.frame(setNames(map(2^(0:7),function(b)
           ifelse(bitwAnd(0:255,b)>0,2026,2024)),labels[1:8])),grid))
  })
}
