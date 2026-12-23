# Each chart is rendered once by ggplot2. The browser switches between SVGs.
suppressPackageStartupMessages({
  library(ggplot2)
  library(dplyr)
  library(tidyr)
  library(purrr)
})

abc_ink <- "#173B51"
abc_up <- "#00847D"
abc_down <- "#C45630"
abc_grey <- "#526D7B"
abc_rule <- "#DDE6E9"
abc_old <- "#537499"
abc_new <- "#007B75"
abc_labels <- c(
  abundance = "Age-3+ numbers", composition = "Age composition",
  selectivity = "Selectivity", fishery_weight = "Fishery weight",
  spawning_weight = "Spawning weight", recruitment = "Mean recruitment",
  assumed_catch = "Assumed catch"
)
abc_cases <- tibble::tribble(
  ~id, ~label, ~old, ~new, ~start_old, ~start_new,
  "first", "First projection year", 2025, 2027, 2025, 2027,
  "second", "Second projection year", 2026, 2028, 2025, 2027,
  "adjacent", "Adjacent fishing years", 2026, 2027, 2026, 2027,
  "y2027", "Same year, 2024 inputs extended", 2027, 2027, 2027, 2027,
  "y2028", "Same year, 2024 inputs extended", 2028, 2028, 2027, 2027
)

abc_number <- function(x, digits = 1) {
  formatC(x, format = "f", big.mark = ",", digits = digits)
}

abc_sign <- function(x, digits = 1) {
  sign <- ifelse(abs(x) < 1e-8, "", ifelse(x < 0, "−", "+"))
  paste0(sign, ifelse(abs(x) < 1e-8, "0",
    ifelse(abs(x) < .5 * 10^-digits, formatC(abs(x), format = "fg", digits = 2, flag = "#", width = 1),
           abc_number(abs(x), digits))))
}

abc_theme <- function() {
  ggthemes::theme_few(base_size = 12, base_family = "sans") +
    theme(
      panel.border = element_blank(), axis.ticks = element_blank(),
      axis.title = element_blank(), axis.line = element_blank(),
      panel.grid = element_blank(), legend.position = "none",
      axis.text = element_text(colour = abc_grey, size = 11.5),
      axis.text.x = element_text(margin = margin(t = 7)),
      axis.text.y = element_text(margin = margin(r = 8)),
      plot.margin = margin(10, 9, 6, 6), plot.background = element_rect(fill = "white", colour = NA)
    )
}

abc_svg <- function(plot, width = 10.35, height = 4.2) {
  svg <- svglite::svgstring(width = width, height = height, standalone = TRUE)
  tryCatch(print(plot), finally = grDevices::dev.off())
  figure <- as.character(svg())
  stopifnot(grepl("<svg", figure, fixed = TRUE), !grepl("NaN|>NA<", figure))
  figure
}

abc_directions <- function(x) ifelse(abs(x) < 1e-8, abc_grey, ifelse(x > 0, abc_up, abc_down))

abc_waterfall <- function(case, spec, continuation = NULL, compact = FALSE) {
  x <- case$grid$ABC[c(1, nrow(case$grid))]
  change <- case$effects$effect
  start <- c(x[1], x[1] + cumsum(change))
  values <- c(x[1], change, x[2])
  d <- tibble(
    i = seq_along(values), begin = c(0, head(start, -1), 0), end = c(start, x[2]),
    label = c(abc_number(x[1]), abc_sign(change), abc_number(x[2])),
    colour = c(abc_ink, abc_directions(change), abc_ink),
    below = values < 0
  )
  short <- c("Age-3+\nnumbers", "Age\nmix", "Selectivity", "Fishery\nweight", "Spawning\nweight",
             "Mean\nrecruitment", "Assumed\ncatch")
  if (isTRUE(case$goa)) short[5] <- "Mature\nweight"
  if (isTRUE(case$cod)) short[3:8] <- c("Selection\n+ fleets","Fishery\nweight","Mature\nweight","Recruit-\nment","Terminal\ncatch","Natural\nmortality")
  ends <- if (spec$old == spec$new) c("2024\nextended", "2026\ninputs") else
    c(paste0(spec$old, "\nABC"), paste0(spec$new, "\nABC"))
  if(isTRUE(case$feb)){
    ends <- c("Feb 2026\nABC","Nov 2026\nABC")
    short[7] <- "2026\ncatch"
  }
  labels <- c(ends[1], short, ends[2])
  if (!is.null(continuation)) {
    # First follow the old assumptions into the target year. The middle
    # column is the 2024-input continuation, a real modeled endpoint.
    time <- continuation - x[1]
    update <- x[2] - continuation
    d <- tibble(
      i = 1:5, begin = c(0, x[1], 0, continuation, 0),
      end = c(x[1], continuation, continuation, x[2], x[2]),
      label = c(abc_number(x[1]), abc_sign(time), abc_number(continuation),
                abc_sign(update), abc_number(x[2])),
      colour = c(abc_ink, abc_directions(time), abc_old, abc_directions(update), abc_ink),
      below = c(FALSE, time < 0, FALSE, update < 0, FALSE)
    )
    labels <- c(paste0(spec$old, " ABC\n2024 inputs"), "Passage of time\n2024 inputs",
                paste0(spec$new, " ABC\n2024 extended"), "Updated inputs\nsame year",
                paste0(spec$new, " ABC\n2026 inputs"))
  }
  if (compact) {
    d <- mutate(d, i = rev(i))
    span <- max(d$end)
    ticks <- pretty(c(0, span), n = 3)
    if (is.null(continuation)) labels <- c(ends[1], unname(abc_labels), ends[2])
    if (isTRUE(case$goa)) labels[6] <- "Mature weight"
    if (isTRUE(case$cod)) labels <- c(ends[1],"Age-3+ numbers","Age composition","Selection + fleets","Fishery weight","Mature weight","Recruitment","Terminal catch","Natural mortality",ends[2])
    if(isTRUE(case$feb)) labels[8] <- "2026 catch"
    return(ggplot(d) + abc_theme() +
      theme(panel.grid.major.x = element_line(colour = abc_rule, linewidth = .35),
            axis.text.y = element_text(size = 11.5, colour = abc_ink, lineheight = .96)) +
      geom_segment(data = head(d, -1), aes(x = end, xend = end, y = i - .28, yend = i - .72),
                   linewidth = .45, colour = "#7893A1", linetype = "22") +
      geom_rect(aes(ymin = i - .28, ymax = i + .28, xmin = pmin(begin, end), xmax = pmax(begin, end),
                    fill = colour)) +
      geom_segment(data = filter(d, abs(end - begin) < span * .004),
                   aes(y = i - .28, yend = i + .28, x = end, xend = end, colour = colour), linewidth = .65) +
      geom_text(aes(y = i, x = 1.4 * span, label = label, colour = colour),
                size = 4.15, fontface = "bold", hjust = 1) +
      scale_colour_identity() + scale_fill_identity() +
      scale_y_continuous(breaks = d$i, labels = labels, expand = expansion(add = .6)) +
      scale_x_continuous(breaks = ticks[ticks <= span * 1.04], labels = scales::label_comma(),
                         limits = c(0, 1.4 * span), expand = c(0, 0)))
  }
  abc_vertical_steps(d, labels)
}

abc_vertical_steps <- function(d, labels) {
  pad <- max(d$end) * .057
  ticks <- pretty(c(0, max(d$end)), n = 5)
  ggplot(d) + abc_theme() +
    theme(panel.grid.major.y = element_line(colour = abc_rule, linewidth = .32),
          axis.text.x = element_text(colour = abc_ink, lineheight = .99, size = 11)) +
    geom_segment(data = head(d, -1), aes(x = i + .31, xend = i + .69, y = end, yend = end),
                 linewidth = .5, colour = "#7893A1", linetype = "22") +
    geom_rect(aes(xmin = i - .31, xmax = i + .31, ymin = pmin(begin, end), ymax = pmax(begin, end),
                  fill = colour)) +
    geom_segment(data = filter(d, abs(end - begin) < max(d$end) * .004),
                 aes(x = i - .31, xend = i + .31, y = end, yend = end, colour = colour),
                 linewidth = .65) +
    geom_text(aes(x = i, y = end + ifelse(below, -pad, pad), label = label, colour = colour),
              size = 4.1, fontface = "bold") +
    scale_colour_identity() + scale_fill_identity() +
    scale_x_continuous(breaks = d$i, labels = labels, limits = c(.46, nrow(d) + .54), expand = c(0, 0)) +
    scale_y_continuous(breaks = ticks, labels = scales::label_comma(accuracy = 1),
                       limits = c(min(0, d$end[d$below] - 2 * pad), max(d$end) + 2.1 * pad), expand = c(0, 0))
}

# Signed effects with a common zero line, plus a separate aligned value column.
abc_impact <- function(labels, values, digits = 1, region = FALSE, compact = FALSE) {
  d <- tibble(i = rev(seq_along(labels)), value = values, label = labels,
              colour = abc_directions(values), total = abc_sign(values, digits))
  bounds <- range(c(values, 0))
  extent <- diff(bounds)
  left <- min(bounds[1] - .02 * extent, -.05 * extent)
  right <- max(bounds[2] + .02 * extent, .05 * extent)
  end <- right + (if (compact) .45 else .18) * extent
  ticks <- pretty(bounds, n = if (compact) 3 else 5)
  ticks <- ticks[ticks >= left & ticks <= right]
  if (compact && length(ticks) > 3) ticks <- ticks[c(1, which(ticks == 0), length(ticks))] |> unique()
  ggplot(d) + abc_theme() +
    theme(axis.text.y = element_text(colour = abc_ink, size = 12),
          panel.grid.major.x = element_line(colour = abc_rule, linewidth = .32)) +
    geom_segment(aes(x = left, xend = end, y = i - .5, yend = i - .5),
                 colour = "#ECF0F2", linewidth = .35) +
    geom_vline(xintercept = 0, linewidth = .5, colour = "#6D8694") +
    geom_col(aes(x = value, y = i, fill = colour), width = .51, orientation = "y") +
    geom_point(data = filter(d, abs(value) < .003 * extent),
               aes(x = value, y = i, colour = colour), size = 1.6) +
    geom_text(aes(x = end, y = i, label = total, colour = colour), hjust = 1,
              size = if (region) 4.15 else 4.55, fontface = "bold") +
    scale_colour_identity() + scale_fill_identity() +
    scale_y_continuous(breaks = d$i, labels = d$label, expand = expansion(add = .52)) +
    scale_x_continuous(breaks = ticks, labels = scales::label_comma(accuracy = 1),
                       limits = c(left, end), expand = c(0, 0))
}

abc_at_age <- function(ages, what) {
  last <- nrow(ages)
  data <- ages |>
    select(age, starts_with(paste0(what, "_"))) |>
    pivot_longer(-age, names_to = c("metric", "vintage"), names_sep = "_", values_to = "value") |>
    mutate(vintage = factor(vintage, c("old", "new")))
  if (what == "N") data$value <- data$value / 1000
  is_bar <- what %in% c("N", "abc")
  fig <- ggplot(data, aes(age, value, group = vintage, fill = vintage, colour = vintage)) +
    abc_theme() +
    theme(panel.grid.major.y = element_line(colour = abc_rule, linewidth = .35)) +
    scale_fill_manual(values = c(abc_old, abc_new)) +
    scale_colour_manual(values = c(abc_old, abc_new)) +
    scale_x_continuous(breaks = ages$age, labels = c(head(ages$age,-1),paste0(max(ages$age),"+")), limits = range(ages$age)+c(-.6,.6), expand = c(0, 0)) +
    scale_y_continuous(expand = expansion(mult = c(0, .09)), limits = c(0, NA)) +
    labs(x = "Age (years)") + theme(axis.title.x = element_text(size = 11, margin = margin(t = 7), colour = abc_grey))
  if (is_bar) {
    fig + geom_col(position = position_dodge(.8), width = .70, linewidth = 0)
  } else {
    fig + geom_line(aes(linetype = vintage), linewidth = 1.05) +
      scale_linetype_manual(values = c("32", "solid")) +
      geom_point(aes(shape = vintage), size = 2.9) +
      scale_shape_manual(values = c(15, 16))
  }
}

abc_case_data <- function(case, id, all_cases) {
  spec <- filter(abc_cases, .data$id == .env$id)
  stopifnot(nrow(spec) == 1, all(case$grid$mask == 0:127),
            identical(as.character(case$effects$factor), names(abc_labels)),
            abs(sum(case$effects$effect) - diff(case$grid$ABC[c(1, 128)])) < 1e-7)
  ages <- case$ages
  labels <- unname(abc_labels)
  effects <- case$effects |> mutate(name = labels)
  plots <- list(
    waterfall = abc_svg(abc_waterfall(case, spec)),
    impact = abc_svg(abc_impact(labels, effects$effect)),
    age_delta = abc_svg(abc_impact(c(paste("Age", 1:14), "Age 15+"), ages$abc_new - ages$abc_old), height = 6.25)
  )
  age_vars <- c("abc", "N", "sel", "fish", "spawn")
  plots[age_vars] <- map(age_vars, ~abc_svg(abc_at_age(ages, .x)))
  compact <- list(
    waterfall = abc_svg(abc_waterfall(case, spec, compact = TRUE), 5.25, 4.6),
    impact = abc_svg(abc_impact(labels, effects$effect, compact = TRUE), 5.25, 3.95),
    age_delta = abc_svg(abc_impact(c(paste("Age", 1:14), "Age 15+"), ages$abc_new - ages$abc_old,
                                 compact = TRUE), 5.25, 6.2)
  )
  if (spec$old != spec$new) {
    baseline <- all_cases[[paste0("y", spec$new)]]$grid$ABC[1]
    plots$time <- abc_svg(abc_waterfall(case, spec, baseline))
    compact$time <- abc_svg(abc_waterfall(case, spec, baseline, compact = TRUE), 5.25, 3.6)
  }
  compact[age_vars] <- map(age_vars, ~abc_svg(abc_at_age(ages, .x), 5.25, 3.75))
  list(compact = compact, meta = as.list(spec), grid = case$grid |> select(mask, ABC, OFL, SSB, F40, F_ABC, B3_population, SSB_ABC, B40, SPR0, R, ratio, multiplier, full, ramp),
       effects = effects, ages = ages, plots = plots)
}

abc_regions <- function(path) {
  stocks <- readr::read_csv(path, show_col_types = FALSE)
  totals <- stocks |> group_by(id) |> summarise(n = n(), across(c(old_t, new_t), sum)) |> arrange(id)
  stopifnot(identical(totals$id, c("bsai1", "bsai2", "goa1", "goa2")),
            all(totals$n == 22), !anyNA(stocks), !anyDuplicated(stocks[c("id", "stock")]),
            all(totals$old_t == c(3588065, 3188585, 590762, 539295)),
            all(totals$new_t == c(2921218, 2978036, 567813, 509010)))
  split(stocks, stocks$id) |> map(function(s) {
    d <- s |> mutate(change_t = new_t - old_t) |> arrange(desc(abs(change_t)), stock)
    short <- stringr::str_wrap(d$stock, width = 19)
    short <- sub("Blackspotted/rougheye", "Blackspotted/\nrougheye", short)
    list(rows = d, compact = abc_svg(abc_impact(short, d$change_t, 0, TRUE, TRUE), 5.45, 12.5),
         plot = abc_svg(abc_impact(d$stock, d$change_t, 0, TRUE), height = 8.65))
  })
}

# Preserve each specifications cycle's two forecast years as a pair.
abc_stock_views <- function(regions) {
  map(c("goa", "bsai"), function(area) {
    pair <- inner_join(regions[[paste0(area, 1)]]$rows, regions[[paste0(area, 2)]]$rows,
                       by = "stock", suffix = c("1","2"), relationship = "one-to-one") |>
      arrange(stock)
    stopifnot(nrow(pair) == 22)
    map(seq_len(nrow(pair)), function(i) {
      r <- pair[i, ]
      y <- c(r$old_t1,r$old_t2,r$new_t1,r$new_t2)
      d <- tibble(year = 2025:2028, value = y, cycle = rep(c("2024","2026"), each = 2))
      p <- ggplot(d, aes(year, value, fill = cycle)) + abc_theme() +
        theme(panel.grid.major.y = element_line(colour = abc_rule, linewidth = .35)) +
        geom_col(width = .63) +
        geom_text(aes(label = abc_number(value, 0)), vjust = -0.55, colour = abc_ink,
                  size = 4.4, fontface = "bold") +
        scale_fill_manual(values = c(abc_old, abc_new)) +
        scale_x_continuous(breaks = d$year, labels = as.character(d$year)) +
        scale_y_continuous(labels = scales::label_comma(), expand = expansion(mult = c(0,.16)))
      ofl <- c(r$old_ofl_t1,r$old_ofl_t2,r$new_ofl_t1,r$new_ofl_t2)
      stopifnot(all(ofl >= y))
      bridges <- map(list(first=c(1,3), second=c(2,4), adjacent=c(2,3)), function(idx) {
        x <- y[idx]
        effects <- c(diff(ofl[idx]), -diff(ofl[idx] - x))
        stopifnot(sum(effects) == diff(x))
        mid <- x[1] + effects[1]
        steps <- tibble(i=1:4, begin=c(0,x[1],mid,0), end=c(x[1],mid,x[2],x[2]),
                        label=c(abc_number(x[1],0),abc_sign(effects,0),abc_number(x[2],0)),
                        colour=c(abc_ink,abc_directions(effects),abc_ink), below=end < begin)
        labs <- c(paste(2024+idx[1],"ABC"),"OFL change","Gap effect",paste(2024+idx[2],"ABC"))
        abc_svg(abc_vertical_steps(steps,labs),7.3,3.55)
      })
      list(stock = r$stock, values = y, ofl = ofl, bridges = bridges, plot = abc_svg(p,7.3,3.55))
    })
  }) |> setNames(c("goa","bsai"))
}

# Plot the same control-rule segment on identical scales in each panel.
abc_ramp_views <- function(cases, goa) {
  imap(cases, function(obj, id) {
    points <- function(grid, stock) {
      grid[c(1,128),] |>
        transmute(stock = stock, ratio, multiplier, vintage = c("2024","2026"),
                  label_y = multiplier + c(.066,-.066))
    }
    d <- points(obj$grid, "Eastern Bering Sea")
    if (id %in% names(goa))
      d <- bind_rows(d, points(goa[[id]]$runs, "GOA · W/C/WYK"))
    stopifnot(all(between(d$ratio,.71,1.42)),all(between(d$multiplier,.69,1)))
    draw <- function(small) {
      p <- ggplot(d,aes(ratio,multiplier)) + abc_theme() +
        annotate("rect",xmin=.65,xmax=1,ymin=.61,ymax=1.13,fill="#E7F4F1") +
        annotate("line",x=c(.65,1,1.5),y=c(.60/.95,1,1),colour=abc_ink,linewidth=1) +
        geom_vline(xintercept=1,linetype=2,colour=abc_grey) +
        geom_point(aes(colour=vintage),size=3.7) +
        geom_text(aes(y=label_y,colour=vintage,label=vintage),fontface="bold",size=4) +
        scale_colour_manual(values=c(abc_old,abc_new)) +
        scale_x_continuous("Spawning biomass at ABC / B40%",limits=c(.65,1.5),
                           breaks=c(.7,.85,1,1.15,1.30,1.45),labels=scales::percent) +
        scale_y_continuous("Fishing rate / F40%",limits=c(.61,1.13),labels=scales::percent) +
        facet_wrap(~stock,ncol=if (small) 1 else 2) +
        theme(axis.title=element_text(size=12,colour=abc_ink),
              strip.text=element_text(size=13,face="bold",colour=abc_ink),
              strip.background=element_blank(), panel.grid.major=element_line(colour=abc_rule,linewidth=.3))
      if(small) abc_svg(p,5.25,if(nrow(d)>2) 7 else 3.9) else abc_svg(p)
    }
    list(plot=draw(FALSE),compact=draw(TRUE))
  })
}

turbot_limits <- function(path, regions) {
  d <- read.csv(path) |>
    mutate(gap_t=maximum_t-abc_t,ssb_ratio=ssb_t/b40_t,
           ramp=pmin(1,pmax(0,(ssb_ratio-.05)/.95)))
  stopifnot(all(d$year==2025:2028),all(d$gap_t>=0))
  map(list(first=c(1,3),second=c(2,4),adjacent=c(2,3)),function(idx){
    x <- d[idx,]
    y <- c(x$abc_t[1],x$maximum_t,x$abc_t[2])
    expected <- map_dbl(idx,function(i) {
      reg <- regions[[paste0("bsai",1+(i-1)%%2)]]$rows
      reg[reg$stock=="Greenland turbot",if(i<3)"old_t" else "new_t",drop=TRUE][[1]]
    })
    stopifnot(all(x$abc_t==expected),diff(x$abc_t)==diff(x$maximum_t)-diff(x$gap_t))
    steps <- tibble(i=1:5,begin=c(0,y[1:3],0),end=c(y,y[4]),
                    label=c(abc_number(y[1],0),abc_sign(diff(y),0),abc_number(y[4],0)),
                    colour=c(abc_ink,abc_directions(diff(y)),abc_ink),below=end<begin)
    labs <- c(paste0(x$year[1],"\nABC"),"Restore\nold gap","Maximum\nABC change","Subtract\nnew gap",paste0(x$year[2],"\nABC"))
    g <- abc_vertical_steps(steps,labs)
    list(rows=x,full=abc_svg(g,7.5,4),small=abc_svg(g+theme(axis.text.x=element_text(size=9)),5.3,4.2))
  })
}
