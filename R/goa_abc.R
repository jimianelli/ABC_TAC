# Numbers in millions, mass in kg, catches in kt. Ages 1 through 10+.
goa_grid <- function(file) {
  data <- read.csv(file) |> split(~year)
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
    ans <- c(B100=B(0),F40=f40, R=R, B40=b40, SPR0=B(0)/R)
    h <- 0
    for (target in c(pick(7)$catch1[1],pick(7)$catch2[1])) {
      f <- root(function(f) C(f)-target)
      stopifnot(abs(C(f)-target)<1e-6)
      alive <- N*exp(-(M+f*s))
      N <- c(R,alive[1:9])
      N[10] <- N[10]+alive[10]
      fa <- root(function(x) x-f40*min(1,max(0,(S(N,x)/b40-.05)/.95)))
      stopifnot(S(N,fa)>.5*b40)
      h <- h+1
      aa <- N*w*fa*s*(-expm1(-(M+fa*s)))/(M+fa*s)
      out <- c(ABC=C(fa), SSB=S(N,fa), ratio=S(N,fa)/b40, F_ABC=fa,
               multiplier=fa/f40, full=C(f40), ramp=C(fa)-C(f40),
               setNames(N,paste0("N",1:10)),setNames(aa,paste0("catch",1:10)))
      stopifnot(abs(sum(aa)-C(fa))<1e-8, abs(fa/f40-min(1,(S(N,fa)/b40-.05)/.95))<1e-8)
      ans <- c(ans,setNames(out,paste0(c("first","second")[h],names(out))))
    }
    ans
  }
  grid <- t(vapply(0:127,run,run(0)))
  colnames(grid) <- sub("^(first|second)ABC$", "\\1", colnames(grid))
  stopifnot(all(is.finite(grid)))
  grid
}

goa_views <- function(file, cod=FALSE) {
  grid <- if(cod) cod_grid(file) else goa_grid(file)
  feb <- cod && min(read.csv(file)$year)==2025
  east <- cod && "sel2" %in% names(read.csv(file,nrows=1))
  age <- if(east) 0:14 else if(cod) 0:10 else 1:10
  nr <- nrow(grid)
  masks <- seq_len(nr)-1L
  ends <- grid[c(1,nr),]
  if(!cod) stopifnot(all(round(ends[,1])==c(535,596)), all(round(ends[,2],3)==c(.271,.291)))
  k <- if(cod) 8L else 7L
  bits <- 2^(seq_len(k)-1)
  labels <- unname(abc_labels)
  labels[5] <- "Spawning wt. + maturity"
  if(cod) labels[3:8] <- c("Selectivity + fleet mix","Fishery weight","Mature weight","Recruitment","Terminal catch","Natural mortality")
  if(feb) labels[7] <- "2026 catch"
  make <- function(key,reported) {
    y <- grid[,key]
    attribute_change <- function(y) vapply(bits,function(bit) {
      before <- (masks)[bitwAnd(masks,bit)==0]
      size <- vapply(before,function(m) sum(bitwAnd(m,bits)>0),integer(1))
      sum((y[before+bit+1]-y[before+1])/(k*choose(k-1,size)))
    },numeric(1))
    effects <- attribute_change(y)
    model <- y[c(1,nr)]
    stopifnot(max(abs(model-reported)) < (if(cod) .002 else .8),abs(sum(effects)-diff(model))<1e-8)
    inputs <- split(read.csv(file),read.csv(file)$year)
    detail <- as.data.frame(grid[,startsWith(colnames(grid),key)])
    names(detail) <- sub(key,"",names(detail),fixed=TRUE)
    names(detail)[1] <- "ABC"
    runs <- data.frame(mask=masks,grid[,1:5],detail[,1:7])
    if(cod){
      runs$M_projection <- vapply(masks,function(m) inputs[[1+(bitwAnd(m,128)>0)]]$M[1],numeric(1))
      runs$M_benchmark <- vapply(masks,function(m) inputs[[1+(bitwAnd(m,128)>0)]]$refM[1],numeric(1))
    }
    if(cod) runs$forecast_R <- vapply(masks,function(m) inputs[[1+(bitwAnd(m,32)>0)]]$recruitment[1],numeric(1))
    profile <- function(i,j) {
      getAge <- function(prefix) {
        values <- as.numeric(detail[j,paste0(prefix,if(east) 0:20 else age)])
        if(east) c(values[1:14],sum(values[15:21])) else values
      }
      d <- inputs[[i]]
      if(east && key=="second") d[c("sel","fish","spawn")] <- d[c("sel2","fish2","spawn2")]
      if(east && i==1) {
        # Summarize the older model's tail using projected numbers as weights.
        tailN <- as.numeric(detail[j,paste0("N",14:20)])
        for(x in c("sel","fish","spawn")) d[[x]][15] <- weighted.mean(d[[x]][15:21],tailN)
        d <- head(d,15)
      }
      data.frame(N=getAge("N"),abc=getAge("catch"),
                 sel=d$sel,fish=d$fish,spawn=d$spawn,biology=if(cod) d$M else d$maturity)
    }
    ages <- merge(cbind(age=age,profile(1,1)),cbind(age=age,profile(2,nr)),
                  by="age", suffixes=c("_old","_new"))
    names(ages) <- sub("^biology",if(cod) "M" else "maturity",names(ages))
    case <- list(grid=runs,effects=tibble(effect=effects),goa=TRUE,cod=cod,feb=feb)
    spec <- abc_cases[abc_cases$id==key,]
    vars <- c("abc","N","sel","fish","spawn",if(cod) "M" else "maturity")
    plots <- function(small) {
      draw <- function(p) if(small) abc_svg(p,5.25,4.5) else abc_svg(p)
      figs <- map(setNames(vars,vars),function(x) draw(abc_at_age(ages,x)))
      figs$age_delta <- draw(abc_impact(c(paste("Age",head(age,-1)),paste0("Age ",max(age),"+")),ages$abc_new-ages$abc_old,compact=small))
      figs$waterfall <- draw(abc_waterfall(case,spec,compact=small))
      figs$ramp <- draw(goa_ramp(runs[c(1,nr),],feb))
      figs
    }
    list(mRamp=if(cod) attribute_change(runs$ramp)[8] else NULL,runs=runs,ages=ages,charts=plots(FALSE),mobile=plots(TRUE),model=model,reported=reported,effects=effects,labels=labels,
         plot=abc_svg(abc_impact(labels,effects)),
         compact=abc_svg(abc_impact(sub("wt. + maturity","wt. +\nmaturity",labels,fixed=TRUE),
                                  effects,compact=TRUE),5.25,4.4))
  }
  if(feb) return(list(first=make("first",c(32.209,41.937))))
  if(east) return(list(first=make("first",c(153.617,123.787)),second=make("second",c(141.520,118.299))))
  if(cod) return(list(first=make("first",c(32.141,41.937)),second=make("second",c(30.193,35.866))))
  list(first=make("first",c(181.022,155.551)),second=make("second",c(133.075,106.221)))
}

goa_ramp <- function(d,feb=FALSE) {
  d$vintage <- if(feb) c("Feb","Nov") else c("2024","2026")
  ggplot(d,aes(ratio,multiplier)) + abc_theme() +
    annotate("rect",xmin=.50,xmax=1,ymin=.45,ymax=1.08,fill="#EDF6F5") +
    annotate("line",x=c(.50,1,1.25),y=c(.45/.95,1,1),linewidth=1,colour=abc_ink) +
    geom_vline(xintercept=1,linetype=2,colour=abc_grey) +
    geom_point(aes(colour=vintage),size=4) +
    geom_text(aes(label=vintage,colour=vintage),nudge_y=-.056,fontface="bold") +
    scale_colour_manual(values=c(abc_old,abc_new)) +
    scale_x_continuous("Spawning biomass / B40%",limits=c(.48,1.26),labels=scales::percent) +
    scale_y_continuous("Fishing rate / F40%",limits=c(.44,1.09),labels=scales::percent) +
    theme(axis.title=element_text(size=12,colour=abc_ink),
          panel.grid.major=element_line(colour=abc_rule,linewidth=.3))
}
