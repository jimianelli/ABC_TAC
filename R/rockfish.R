# Numbers in millions and mass in grams yield metric tons. Age 2 to plus group.
rock_grid <- function(path, uniform=FALSE) {
  pop <- basename(path)=="pop.csv"
  stopifnot(!pop || !uniform)
  inputs <- split(read.csv(path), ~year)
  root <- function(f) uniroot(f,c(0,4),tol=1e-11,check.conv=TRUE)$root
  spr <- function(z,mw) {
    l <- exp(-c(0,head(cumsum(z),-1)))
    l[length(l)] <- tail(l,1)/(-expm1(-tail(z,1)))
    sum(l*mw*exp(-z/3))
  }
  # The new chapter's age table matches the 2024 age-6+ biomass.
  # Rebuild the beginning of 2026 before doing any input swaps.
  if(!pop) inputs[[1]]$maturity <- plogis(-7.16+.69*inputs[[1]]$age)
  d <- inputs[[2]]
  d$R_million <- d$B100_t[1]/spr(d$M,d$grams*d$maturity/2)
  if(pop){
    b <- exp(2.746)
    h <- (sqrt(b^2+4*9.394^2)-b)/2
    s <- ((d$age-1)/b)^(b/h)*exp((b-d$age+1)/h)
    s <- s/max(s)
    d$M <- exp(-2.629)
  } else s <- plogis(log(19)*(d$age-8.079)/1.838)
  stopifnot(max(abs(s-d$sel))<.006)
  d$sel <- s
  catches <- if(pop) c(25406,28257) else c(1133,1684)
  rec <- if(pop) c(80,92) else c(10,10)
  observed <- if(pop) c(669079,639009,624202) else c(84596,81658,78767)
  for(i in 1:3){
    stopifnot(abs(sum((d$N_million*d$grams)[d$age>=6])-observed[i])<25)
    if(i==3) break
    f <- root(function(f){
      z <- d$M+f*s
      sum(d$N_million*d$grams*f*s*(-expm1(-z))/z)-catches[i]
    })
    v <- d$N_million*exp(-d$M-f*s)
    d$N_million <- c(rec[i],head(v,-1))
    d$N_million[nrow(d)] <- tail(d$N_million,1)+tail(v,1)
  }
  inputs[[2]] <- d
  # Preserve SPR responses to hybrids. Carry the difference between the
  # published rate and the rounded-schedule rate with the new selectivity.
  ref_rate <- function(m,s,mw) root(function(f) spr(m+f*s,mw)-.4*spr(m,mw))
  offset <- (if(pop) .0921 else .0622)-ref_rate(d$M,s,d$grams*d$maturity/2)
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
    updated <- bitwAnd(mask,4L)!=0L
    f40 <- ref_rate(M,s,mw)+if(updated) offset else 0
    if(uniform && updated) s <- rep(1,n)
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
  uniform <- key=="norkUniform"
  if(uniform) key <- "nork"
  yfs <- key=="yfs"
  if(!yfs) grid <- rock_grid(file.path(path,paste0(key,".csv")),uniform)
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
      labels <- c("Age-2+ abundance","Age composition","Selection + F offset","Catch weight","Mature weight",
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
