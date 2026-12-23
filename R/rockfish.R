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

northern_experiments <- function(path) {
  x <- read.csv(path)
  stopifnot(nrow(x)==6, all(x$SSB_t>0), all(x$ABC_t>0),
            all(x$catch_t==ifelse(x$year==2027,1326,x$ABC_t)))
  map(set_names(c("first","second")), function(period) {
    d <- filter(x,year==if(period=="first") 2027 else 2028)
    stopifnot(identical(d$case,c("age","uniform","mixed")),
              d$F40[1]==d$F40[3], d$F40[2]<d$F40[1])
    labels <- c("Age-specific","Uniform","Mixed")
    chart <- function(small){
      z <- d |> select(case,F40,SSB_t,ABC_t) |>
        pivot_longer(-case) |> group_by(name) |>
        mutate(pct=100*(value/first(value)-1),
               metric=factor(name,levels=c("F40","SSB_t","ABC_t"),
                             labels=c("F40% per year","Female SSB (t)","ABC (t)")),
               display=ifelse(name=="F40",sprintf("%.5f",value),scales::comma(value,accuracy=0.1)),
               treatment=factor(case,levels=rev(d$case),labels=rev(labels))) |> ungroup()
      p <- ggplot(z,aes(y=treatment,colour=case)) +
        geom_vline(xintercept=0,colour="#9BADB6") +
        geom_segment(aes(x=0,xend=pct,yend=treatment),linewidth=1.2) +
        geom_point(aes(x=pct),size=3) +
        geom_text(aes(x=if(small) 38 else 27,label=display),hjust=1,fontface="bold",size=4) +
        facet_wrap(~metric,ncol=1) + scale_colour_manual(values=c(age=abc_ink,uniform=abc_down,mixed=abc_up)) +
        scale_x_continuous(limits=c(-39,if(small) 40 else 29),breaks=c(-30,-20,-10,0,10),
                           labels=function(v) paste0(v,"%")) +
        labs(x="Change from age-specific selection",y=NULL) + abc_theme() +
        theme(legend.position="none",strip.text=element_text(face="bold",colour=abc_ink))
      abc_svg(p,if(small) 5.2 else 8.6,5.4)
    }
    list(rows=d,full=chart(FALSE),small=chart(TRUE))
  })
}

northern_methods <- function(path) {
  read <- function(file) read.csv(file.path(path,file))
  runs <- read("runs.csv")
  ramp <- read("ramp.csv")
  implied <- read("implied_rates.csv")
  stopifnot(nrow(runs)==12, nrow(implied)==4, all(ramp$year==2027:2039),
            sum(round(ramp$F_before_fishing,4)==ramp$F)==10)
  ramp_plot <- function(small) {
    long <- pivot_longer(ramp, starts_with("F_"),names_to="rule",values_to="rate")
    p <- ggplot(long,aes(year,rate,colour=rule)) +
      geom_line(linewidth=1.15) +
      geom_point(data=ramp,aes(year,F),inherit.aes=FALSE,shape=21,
                 fill="white",colour=abc_ink,size=2.6,stroke=1) +
      scale_color_manual(values=c(F_before_fishing=abc_up,F_using_reported_ssb=abc_down),
                         labels=c("projak timing","ADMB timing")) +
      scale_x_continuous(breaks=seq(2027,2039,if(small) 3 else 2)) +
      scale_y_continuous(labels=scales::label_number(accuracy=.001)) +
      labs(x="Scenario 1 projection year",y="Maximum fishing mortality",colour=NULL) +
      abc_theme() + theme(legend.position="bottom")
    abc_svg(p,if(small) 5.1 else 8.6,4.9)
  }
  make <- function(period,common) {
    yr <- if(period=="first") 2027 else 2028
    x <- runs |> filter(year==yr, engine=="ADMB" | (F40==.0615785)==common) |>
      arrange(engine,selection) |>
      mutate(reported_ABC=if(yr==2027) 4769 else 4716,
             reported_SSB=if(yr==2027) 33762 else 32433, gap=ABC-reported_ABC)
    stopifnot(nrow(x)==4,all(abs(x$SSB[1:2]-x$SSB[3:4])<1))
    if(common) stopifnot(all(abs(x$ABC[1:2]-x$ABC[3:4])<3))
    chart <- function(small) {
      p <- ggplot(x,aes(gap,engine,colour=engine)) +
        geom_vline(xintercept=0,colour="#687e87") +
        geom_segment(aes(x=0,xend=gap,yend=engine),linewidth=1.6) +
        geom_point(size=3) +
        geom_text(aes(x=if(small) 270 else 180,label=scales::comma(ABC,accuracy=1)),
                  fontface="bold",size=4,hjust=1) +
        facet_wrap(~selection,ncol=1) +
        scale_colour_manual(values=c(ADMB=abc_down,projak=abc_up)) +
        scale_x_continuous(limits=c(-700,if(small) 290 else 200),breaks=c(-600,-400,-200,0)) +
        labs(x="ABC minus reported ABC (t)",y=NULL) + abc_theme() +
        theme(legend.position="none",strip.text=element_text(face="bold",colour=abc_ink))
      abc_svg(p,if(small) 5.1 else 8.6,4.9)
    }
    list(rows=x,small=chart(TRUE),full=chart(FALSE))
  }
  periods <- c("first","second")
  list(ramp=list(rows=ramp,full=ramp_plot(FALSE),small=ramp_plot(TRUE)),
       inferred=map(set_names(periods),make,common=FALSE),
       common=map(set_names(periods),make,common=TRUE),implied=implied)
}

rockfish_comparison <- function(path) {
  pop <- read.csv(file.path(path,"pop-results.csv"))
  dusk <- read.csv(file.path(path,"dusky-results.csv"))
  north <- read.csv(file.path(path,"../northern/runs.csv")) |>
    filter(engine=="projak", F40==0.06217)
  years <- 2027:2028
  pair <- function(stock,reported,f40,age,mixed) {
    stopifnot(all(age$year==years),all(mixed$year==years))
    tibble(stock,year=years,reported,F40=f40,age=.env$age$ABC,mixed=.env$mixed$ABC,
           age_ssb=.env$age$SSB,mixed_ssb=.env$mixed$SSB)
  }
  p <- filter(pop,scenario==2,year %in% years)
  d <- filter(dusk,year %in% years)
  abc <- bind_rows(
    pair("POP",c(36317,34693),.0921,filter(p,method=="projak"),filter(p,method=="mixed")),
    pair("Dusky",c(5693,5411),.0902906,filter(d,method=="age"),filter(d,method=="mixed")),
    pair("Northern",c(4769,4716),.06217,filter(north,selection=="Age-specific"),filter(north,selection=="Mixed")))
  stopifnot(all(abs(abc$age[1:4]-abc$reported[1:4])<28),all(d[d$method=="age","below"]==0))
  draw <- function(plot,small) abc_svg(plot+abc_theme()+
      theme(legend.position="bottom",legend.title=element_blank(),
            strip.text=element_text(face="bold")),if(small) 5.3 else 8.6,5.2)
  select <- function(small) {
    x <- pivot_longer(abc,c(age,mixed),names_to="rule",values_to="abc") |>
      mutate(gap=100*(abc/reported-1))
    g <- ggplot(x,aes(gap,factor(year),colour=rule))+
      geom_vline(xintercept=0,colour="#788d96")+
      geom_line(aes(group=year),orientation="y",colour="#abbcc2",linewidth=1.1)+
      geom_point(size=3.3)+facet_wrap(~stock,ncol=1)+
      scale_colour_manual(values=c(age=abc_up,mixed=abc_down),labels=c("Age-specific","Mixed"))+
      labs(x="ABC difference from reported (%)",y=NULL)
    draw(g,small)
  }
  f <- read.table(file.path(path,"popf.txt"))
  a <- filter(pop,scenario==1,year>=2027,method=="projak")
  b <- filter(pop,scenario==1,year>=2027,method=="spawn_timing")
  nr <- read.csv(file.path(path,"../northern/ramp.csv"))
  stopifnot(all(a$year==f$V1[-1]),identical(a$year,b$year),all(a$F[1:2]==b$F[1:2]),
            all(round(tail(a$F,3),4)==tail(f$V2,3)))
  ramp <- bind_rows(
    tibble(stock="POP",year=a$year,reported=f$V2[-1],projak=a$F,through_spawn=b$F,
           abc_projak=a$ABC,abc_spawn=b$ABC,share_projak=a$below,share_spawn=b$below),
    transmute(nr,stock="Northern",year,reported=F,projak=F_before_fishing,through_spawn=F_using_reported_ssb),
    tibble(stock="Dusky",year=years,projak=.0902906,through_spawn=.0902906))
  timing <- function(small) {
    x <- filter(ramp,stock!="Dusky")
    g <- ggplot(x,aes(year))+
      geom_line(aes(y=through_spawn,colour="Through spawn"),linewidth=1.1)+
      geom_line(aes(y=projak,colour="projak"),linewidth=1)+
      geom_point(aes(y=reported,colour="Reported"),shape=1,size=2.6)+
      facet_wrap(~stock,ncol=1,scales="free_y")+
      scale_x_continuous(breaks=seq(2027,2039,3))+
      scale_colour_manual(values=c(projak=abc_up,Reported=abc_ink,"Through spawn"=abc_down))+
      labs(x=NULL,y="Maximum F")
    draw(g,small)
  }
  advice <- read.csv(file.path(path,"../ramp/results.csv"))
  paired <- read.csv(file.path(path,"../northern/timing.csv"))
  expected <- filter(paired,scenario==2)
  maximum <- filter(paired,scenario==1)
  stopifnot(identical(expected$year,years),identical(maximum$year,years),
            all(paired$draws==1000),all(expected$min_spawn_trigger>31404),
            all(expected$delta==0),all(round(maximum$delta)==c(0,91)))
  advice_rates <- ramp |>
    mutate(projak=if_else(stock=="Northern",.06217,projak),
           through_spawn=if_else(stock=="Northern",.06217,through_spawn))
  east <- cod_grid(file.path(path,"../ebs-cod.csv"))[256,]
  stopifnot(max(abs(east[c("first","second")]*1000-c(123787,118299)))<2)
  bs <- read.csv(file.path(path,"../ramp/bsai.csv"))
  stopifnot(nrow(bs)==4,all(bs$SSB_t<bs$B40_t),all(bs$timing_delta_t==0))
  bs$rate <- c(east[c("firstF_ABC","secondF_ABC")],.14,.13)
  gt <- read.csv(file.path(path,"../ramp/gt2026/matched.csv"))
  stopifnot(nrow(gt)==2,all(gt$Year==years),all(gt$draws==1000),
            all(gt$published==bs$model_max_t[3:4]),all(gt$catch==378),
            all(gt$max_abs_change==0),all(gt$through==gt$natural_only),
            all(abs(gt$through-gt$published)<2))
  bs$timing_delta_t[3:4] <- gt$natural_only-gt$through
  seven <- function(updated) {
    rule <- if(updated) "natural_only_updated_history" else "natural_only_fixed_history"
    x <- filter(advice,case %in% c("through_spawn","both"))
    y <- filter(advice,case %in% c(rule,"both"))
    stopifnot(identical(x$stock,y$stock),identical(x$year,y$year),
              all(round(y$change_t)==c(6009,if(updated) 1929 else 3639,0,0)))
    z <- bind_rows(
      tibble(stock=paste("GOA",x$stock),year=x$year,through_spawn=x$F,natural_only=y$F,
             reported_t=x$ABC_t,delta_t=round(y$change_t,3),
             trigger_spawn_t=x$trigger_t,trigger_natural_t=y$trigger_t,B40_t=x$B40_t),
      tibble(stock=rep(c("Northern","POP","Dusky"),each=2),year=rep(years,3),
             reported_t=c(4769,4716,36317,34693,5693,5411),delta_t=c(expected$delta,0,0,0,0),
             trigger_natural_t=c(expected$mean_natural_trigger,rep(NA_real_,4)),
             B40_t=c(31404,31404,rep(NA_real_,4))) |>
        left_join(transmute(advice_rates,stock,year,through_spawn,natural_only=projak),by=c("stock","year")),
      transmute(bs, stock,year,through_spawn=rate,natural_only=rate,
                reported_t=model_max_t,delta_t=timing_delta_t,
                trigger_spawn_t=SSB_t,trigger_natural_t=SSB_t,B40_t,
                bsai_council_t=council_t,timing_basis,
                matched_spawn_t=c(NA,NA,gt$through),matched_natural_t=c(NA,NA,gt$natural_only))
    ) |>
      mutate(change_pct=100*(natural_only/through_spawn-1),
             pollock_history=if(updated) "Updated catch" else "Fixed catch")
    stopifnot(nrow(z)==14,all(is.finite(z$change_pct)),all(z$change_pct>=0))
    chart <- function(small) {
      g <- ggplot(z,aes(change_pct,factor(stock,levels=rev(unique(stock)))))+
        geom_segment(aes(x=0,xend=change_pct,yend=factor(stock,levels=rev(unique(stock)))),
                     colour=abc_up,linewidth=1.6)+
        geom_point(size=3,colour=abc_up)+
        geom_text(aes(label=sprintf("%.2f%%",change_pct)),nudge_x=.19,hjust=0,size=3.4)+
        facet_wrap(~year,ncol=if(small) 1 else 2)+
        scale_x_continuous(limits=c(0,6),breaks=0:5)+
        labs(x="Change in maximum F with natural mortality alone (%)",y=NULL)
      draw(g,small)
    }
    list(rows=z,full=chart(FALSE),small=chart(TRUE))
  }
  list(gt=gt,northernTiming=paired,seven=seven(TRUE),fixed=seven(FALSE),compare=list(rows=abc,full=select(FALSE),small=select(TRUE)),
       timing=list(rows=ramp,full=timing(FALSE),small=timing(TRUE)))
}
