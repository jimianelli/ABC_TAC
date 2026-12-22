cod_bins <- function(path) {
  x <- read.csv(path)
  stopifnot(nrow(x)==66, all(x$gradient < 1e-4), all(x$min_eigen > 0),
            all(abs(x$ABC2027[x$age==0]-c(32209.3,32508.3,33626.5,38566.4,39337.4,41937.1))<0.01))
  history <- read.csv(file.path(dirname(path),"bins_history.csv"))
  imap(split(x,x$inputs), function(allrows,base) {
    h <- filter(history,inputs==base)
    map(list(both=c("February","November"),shift=c("February","Shift"),width=c("Shift","November")),function(pair){
    d <- filter(allrows,bins %in% pair)
    d$bins <- factor(d$bins,levels=pair)
    years <- filter(h,bins==pair[1]) |> select(year,before_t=SSB_t) |>
      inner_join(filter(h,bins==pair[2]) |> select(year,after_t=SSB_t),by="year") |>
      mutate(change_pct=100*(after_t/before_t-1))
    stopifnot(identical(d$age,rep(0:10,2)),nrow(years)==if(base=="November") 50 else 49)
    delta <- mutate(d[12:22,], change=100*(N_million/d$N_million[1:11]-1))
    charts <- map(c("length_cm","weight_kg","N_million","change"),function(key) {
      if(key=="change") {
        p <- ggplot(delta,aes(age,change)) +
          geom_col(fill=ifelse(delta$change>0,abc_up,abc_down),width=.68) +
          geom_hline(yintercept=0,colour=abc_ink)
      } else {
        p <- ggplot(d,aes(age,.data[[key]],colour=bins,shape=bins)) +
          geom_line(linewidth=1) + geom_point(size=2.8) +
          scale_colour_manual(values=c("#336699",abc_up)) +
          expand_limits(y=0)
      }
      p <- p + scale_x_continuous(breaks=0:10,labels=c(0:9,"10+")) +
        labs(x="Age in January 2027",y=NULL) + ggthemes::theme_few(base_size=13) +
        theme(legend.position="none",panel.grid.major.y=element_line(colour="#DFE8EC"))
      list(full=abc_svg(p,7.6,3.6),small=abc_svg(p,4.3,3.4))
    })
    p <- ggplot(years,aes(year,change_pct)) +
      geom_hline(yintercept=0,colour=abc_ink) +
      geom_col(fill=ifelse(years$change_pct>0,abc_up,abc_down)) +
      labs(x="Assessment year",y="Female SSB change (%)") + ggthemes::theme_few()
    charts[[5]] <- list(full=abc_svg(p,7.6,3.6),small=abc_svg(p,4.3,3.4))
    list(rows=d,charts=charts,years=years,mean=mean(years$change_pct),absolute=mean(abs(years$change_pct)))
    })
  })
}
