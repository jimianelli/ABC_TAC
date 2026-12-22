# Width represents the reduction in ABC, not the size of the fish population.
refit_flow <- function(loss, swap) {
  stopifnot(loss>swap,swap>0)
  share <- swap/loss
  ribbon <- function(bottom,top,to,group) {
    t <- seq(0,1,length.out=101)
    y <- bottom+(to-bottom)*t*t*(3-2*t)
    tibble(x=t,y=y,upper=y+top-bottom,group=group)
  }
  flows <- bind_rows(ribbon(1-share,1,1.2-share,"swap"),ribbon(0,1-share,-.2,"fit"))
  labels <- tibble(x=c(-.06,1.06,1.06),y=c(.5,1.2-share/2,.3-share/2),
                   label=c("Full reduction","Projection only","Additional refit"),
                   value=paste0(abc_number(c(loss,swap,loss-swap),0)," t"),
                   align=c(1,0,0))
  p <- ggplot(flows,aes(x,y)) + theme_void() +
    geom_ribbon(aes(ymin=y,ymax=upper,fill=group),alpha=.78,show.legend=FALSE) +
    scale_fill_manual(values=c(swap=abc_old,fit=abc_down)) +
    annotate("segment",x=c(0,1,1),xend=c(0,1,1),y=c(0,1.2-share,-.2),
             yend=c(1,1.2,.8-share),colour=c(abc_ink,abc_old,abc_down),linewidth=2) +
    geom_text(data=labels,aes(label=label,hjust=align),nudge_y=.08,size=4,colour=abc_grey) +
    geom_text(data=labels,aes(label=value,hjust=align),nudge_y=-.08,size=5,fontface="bold",colour=abc_ink) +
    coord_cartesian(xlim=c(-.72,1.75),ylim=c(-.38,1.38),expand=FALSE)
  abc_svg(p,7.6,3.2)
}

cod_refits <- function(path,cases) {
  read <- function(x) readr::read_csv(file.path(path,paste0(x,".csv")),show_col_types=FALSE)
  fits <- read("diagnostics")
  stopifnot(all(fits$gradient<1e-4),all(fits$min_eigen>0))
  ages <- read("numbers") |> filter(year>=2026) |>
    select(year,age,scenario,millions) |> pivot_wider(names_from=scenario,values_from=millions) |>
    rename(original=Estimated,base=`Base fixed`,both=`Both fixed`)
  advice <- read("abc") |> left_join(select(fits,scenario,M,M_2014_16),by="scenario")
  imap(cases,function(g,key){
    yr <- if(key=="first") 2027 else 2028
    d <- filter(advice,year==yr) |> arrange(match(scenario,fits$scenario))
    swap <- -filter(read("swap"),year==yr)$swap_t
    stopifnot(nrow(d)==3,abs(d$ABC_t[1]-g$reported[2]*1000)<1,
              abs(swap-1000*(g$runs$ABC[256]-g$runs$ABC[128]))<1e-5,
              all(abs(d$change_t-(d$ABC_t-d$ABC_t[1]))<1e-6))
    list(rows=d,swap=swap,base=refit_flow(-d$change_t[2],swap),both=refit_flow(-d$change_t[3],swap),
         ages=filter(ages,year %in% c(2026,yr)))
  })
}
