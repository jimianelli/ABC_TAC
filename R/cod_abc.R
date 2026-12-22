# One season, January spawning. EBS uses time-varying forecast biology.
cod_grid <- function(file) {
  d <- read.csv(file) |> split(~year)
  east <- "sel2" %in% names(d[[1]])
  if(east){
    stopifnot(identical(d[[1]]$age,0:20),identical(d[[2]]$age,0:14))
    # Hold 2026 rates constant above 14 and use 2024 within-group proportions.
    old <- d[[1]]$N[15:21]
    d[[2]] <- d[[2]][c(1:14,rep(15,7)),]
    d[[2]]$N[15:21] <- d[[2]]$N[15]*old/sum(old)
    d[[2]]$age <- 0:20
  }
  last <- nrow(d[[1]])
  stopifnot(length(d)==2L,names(d)[1] %in% c("2024","2025"),names(d)[2]=="2026",all(vapply(d,function(x) identical(x$age,0:(last-1)),logical(1))))
  run <- function(mask) {
    pick <- function(i) d[[1L + as.integer(bitwAnd(mask,2^(i-1))!=0)]]
    N <- pick(2)$N
    N <- N*sum(pick(1)$N[4:last])/sum(N[4:last])
    sel <- pick(3)
    wt <- pick(4)
    bio <- pick(5)
    rec <- pick(6)
    mortality <- pick(8)
    M <- mortality$M
    spr <- function(f) {
      z <- mortality$refM+f*sel$refSel
      l <- c(1,exp(-cumsum(z[1:(last-1)])))
      l[last] <- l[last]/(-expm1(-z[last]))
      sum(l*bio$refSpawn)
    }
    root <- function(fn) uniroot(fn,c(0,10),tol=1e-11,check.conv=TRUE)$root
    B <- rec$refR[1]*spr(0)
    f40 <- root(function(f) spr(f)-.4*spr(0))
    ans <- c(B100=B,F40=f40,R=rec$refR[1],B40=.4*B,SPR0=spr(0))
    catch <- function(f,s,w) {
      z <- M+f*s
      N*w*f*s*(-expm1(-z))/z
    }
    f <- root(function(f) sum(catch(f,sel$s0,wt$w0))-pick(7)$catch[1])
    s <- sel$s0
    for (key in c("first","second")) {
      survivors <- N*exp(-M-f*s)
      N <- c(rec$recruitment[1],survivors[1:(last-1)])
      N[last] <- N[last]+survivors[last]
      second <- east && key=="second"
      ssb <- sum(N*(if(second) bio$spawn2 else bio$spawn))
      ratio <- ssb/(.4*B)
      f <- f40*max(0,min(1,(ratio-.05)/.95))
      s <- if(second) sel$sel2 else sel$sel
      w <- if(second) wt$fish2 else wt$fish
      aa <- catch(f,s,w)
      full <- sum(catch(f40,s,w))
      out <- c(ABC=sum(aa),SSB=ssb,ratio=ratio,F_ABC=f,multiplier=f/f40,full=full,ramp=sum(aa)-full,
               setNames(N,paste0("N",0:(last-1))),setNames(aa,paste0("catch",0:(last-1))))
      ans <- c(ans,setNames(out,paste0(key,names(out))))
    }
    ans
  }
  grid <- t(vapply(0:255,run,run(0)))
  colnames(grid) <- sub("^(first|second)ABC$","\\1",colnames(grid))
  grid
}
