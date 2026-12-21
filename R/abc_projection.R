# Reproduce the EBS pollock Scenario 2 projection comparisons from saved inputs.
# Numbers are millions of fish, weights are kg, catches and biomass are kt.
# See data/abc-decomposition/README.md for the source records and assumptions.
abc_projections <- function(data_dir) {
  read_input <- function(name) {
    readr::read_csv(file.path(data_dir, name), col_types = readr::cols(
      .default = readr::col_double()
    ))
  }
  age <- read_input("age_schedules.csv")
  scenarios <- read_input("scenarios.csv")
  stopifnot(
    all(c("age", "M", "maturity", "N_old", "N_new", "sel_old", "sel_new",
          "fish_old", "fish_new", "spawn_old", "spawn_new", "population_weight")
        %in% names(age)),
    all(c("assessment_year", "initial_year", "recruitment_million",
          "assumed_catch_kt") %in% names(scenarios)),
    nrow(age) == 15L, all(age$age == 1:15),
    nrow(scenarios) == 2L, all(scenarios$assessment_year == c(2024, 2026)),
    all(scenarios$initial_year == c(2025, 2027)),
    all(is.finite(as.matrix(age))), all(is.finite(as.matrix(scenarios))),
    all(age >= 0), all(age$M > 0), all(age$maturity <= 1),
    max(age$sel_old) == 1, max(age$sel_new) == 1,
    all(scenarios$recruitment_million > 0), all(scenarios$assumed_catch_kt > 0)
  )
  age3plus <- age$age >= 3

  # Composition includes ages 1 and 2 relative to the age-3+ count.
  # The list order defines the mask bits 1, 2, 4, 8, 16, 32 and 64.
  inputs <- function(N, vintage, row) {
    abundance <- sum(N[age3plus])
    stopifnot(abundance > 0)
    list(
      abundance = abundance, composition = N / abundance,
      selectivity = age[[paste0("sel_", vintage)]],
      fishery_weight = age[[paste0("fish_", vintage)]],
      spawning_weight = age[[paste0("spawn_", vintage)]],
      recruitment = scenarios$recruitment_million[row],
      assumed_catch = scenarios$assumed_catch_kt[row]
    )
  }
  current <- inputs(age$N_new, "new", 2L)
  k <- length(current)
  bits <- bitwShiftL(1L, seq_len(k) - 1L)
  masks <- 0:(2^k - 1L)

  project <- function(x, years) {
    # Female spawning biomass per recruit at April 1, including age 15+.
    spr <- function(f) {
      z <- age$M + f * x$selectivity
      survivors <- c(1, exp(-cumsum(z[1:14])))
      survivors[15] <- survivors[15] / (-expm1(-z[15]))
      0.5 * sum(survivors * exp(-0.25 * z) * age$maturity * x$spawning_weight)
    }
    unfished <- spr(0)
    reference_f <- function(target) {
      stats::uniroot(function(f) spr(f) / unfished - target, c(0, 5),
                     tol = 1e-13, check.conv = TRUE)$root
    }
    f40 <- reference_f(0.40)
    f35 <- reference_f(0.35)
    b100 <- x$recruitment * unfished

    n <- x$abundance * x$composition
    ssb <- function(f) {
      z <- age$M + f * x$selectivity
      0.5 * sum(n * exp(-0.25 * z) * age$maturity * x$spawning_weight)
    }
    catch_at_age <- function(f) {
      fishing <- f * x$selectivity
      z <- age$M + fishing
      n * (-expm1(-z)) * (fishing / z) * x$fishery_weight
    }

    # Apply the study's three Tier 3 updates even when a hybrid input set
    # moves spawning biomass below the biomass threshold.
    policy <- function(target, abc) {
      b <- ssb(f40)
      for (i in 1:3) {
        f <- target
        if (b < 0.4 * b100) {
          f <- max(0, target * (b / (0.4 * b100) - 0.05) / 0.95)
        }
        if (abc && b < 0.2 * b100) f <- 0
        b <- ssb(f)
      }
      f
    }

    result <- vector("list", years)
    for (h in seq_len(years)) {
      # The expected catch determines survival and the reported SSB.
      # ABC and OFL instead use their respective control-rule fishing rates.
      actual_f <- stats::uniroot(
        function(f) sum(catch_at_age(f)) - x$assumed_catch,
        c(0, 5), tol = 1e-12, check.conv = TRUE
      )$root
      fa <- policy(f40, TRUE)
      fo <- policy(f35, FALSE)
      abc_age <- catch_at_age(fa)
      totals <- c(
        ABC = sum(abc_age), OFL = sum(catch_at_age(fo)),
        F40 = f40, F35 = f35, F_ABC = fa, F_OFL = fo,
        SSB = ssb(actual_f), B100 = b100,
        SSB_ABC = ssb(fa), B40 = .4*b100, SPR0 = unfished, R = x$recruitment,
        ratio = ssb(fa)/(.4*b100), multiplier = fa/f40,
        full = sum(catch_at_age(f40)), ramp = sum(abc_age)-sum(catch_at_age(f40)),
        B3_population = sum(n[age3plus] * age$population_weight[age3plus]),
        B3_fishery = sum(n[age3plus] * x$fishery_weight[age3plus]),
        F_actual = actual_f, Catch = sum(catch_at_age(actual_f)), sumN = sum(n)
      )
      alive <- n * exp(-(age$M + actual_f * x$selectivity))
      next_n <- c(x$recruitment, alive[1:14])
      next_n[15] <- next_n[15] + alive[15]
      stopifnot(
        all(is.finite(totals)), abs(totals["Catch"] - x$assumed_catch) < 1e-7,
        abs(sum(next_n) - x$recruitment - sum(alive)) < 1e-7
      )
      result[[h]] <- list(totals = totals, N = n, abc = abc_age, next_n = next_n)
      n <- next_n
    }
    result
  }

  # For each input, average its marginal change across all 7! orders.
  # A particular set of s preceding inputs occurs in s! (k - s - 1)! orders.
  effects <- function(abc) {
    sizes <- vapply(masks, function(m) sum(bitwAnd(m, bits) != 0L), integer(1))
    value <- vapply(bits, function(bit) {
      before <- masks[bitwAnd(masks, bit) == 0L]
      s <- sizes[before + 1L]
      weights <- factorial(s) * factorial(k - s - 1L) / factorial(k)
      sum(weights * (abc[before + bit + 1L] - abc[before + 1L]))
    }, numeric(1))
    stopifnot(abs(sum(value) - (abc[length(abc)] - abc[1])) < 1e-7)
    tibble::tibble(factor = names(current), effect = value)
  }

  run_grid <- function(old_n, years) {
    old <- inputs(old_n, "old", 1L)
    lapply(masks, function(mask) {
      use_current <- bitwAnd(mask, bits) != 0L
      x <- old
      x[use_current] <- current[use_current]
      project(x, years)
    })
  }
  by_age <- function(runs, h) {
    old <- runs[[1L]][[h]]
    new <- runs[[length(runs)]][[h]]
    dplyr::transmute(
      age, age, N_old = old$N, N_new = new$N, sel_old, sel_new, fish_old,
      fish_new, spawn_old, spawn_new, abc_old = old$abc, abc_new = new$abc
    )
  }
  comparison <- function(runs, h) {
    values <- do.call(rbind, lapply(runs, function(run) run[[h]]$totals))
    grid <- dplyr::bind_cols(tibble::tibble(mask = masks, horizon = h),
                             tibble::as_tibble(values))
    list(grid = grid, effects = effects(grid$ABC), ages = by_age(runs, h),
         initial = by_age(runs, 1L))
  }

  # Advance only the old endpoint before constructing the adjacent-year
  # and same-calendar hybrids. Each hybrid then follows its own catch path.
  matched <- run_grid(age$N_old, 2L)
  adjacent <- run_grid(matched[[1L]][[1L]]$next_n, 1L)
  calendar <- run_grid(matched[[1L]][[2L]]$next_n, 2L)
  list(
    first = comparison(matched, 1L), second = comparison(matched, 2L),
    adjacent = comparison(adjacent, 1L),
    y2027 = comparison(calendar, 1L), y2028 = comparison(calendar, 2L)
  )
}
