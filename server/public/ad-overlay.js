// Deliberate client-side exception (see the plan doc): the full-page
// interstitial's timed auto-dismiss and the rewarded ad's scroll/delay
// gating and repeat-after-N-seconds behavior are all driven by runtime
// events (time, scroll position) the server can't predict. Ported from
// web/src/components/ads/OverlayAdManager.vue. The one network call left
// here - refetching a fresh rewarded ad when "repeat" is enabled - is the
// other deliberate exception named in the plan.
(function () {
  var FULL_PAGE_SHOW_DELAY_MS = 1500;
  var FULL_PAGE_AUTO_DISMISS_MS = 8000;
  var REWARDED_CLOSE_DELAY_MS = 5000;

  var config = JSON.parse(document.getElementById("ad-overlay-config").textContent);
  var root = document.getElementById("ad-overlay-root");

  function adHref(adId, locale) {
    return "/go/" + encodeURIComponent(adId) + "?lang=" + encodeURIComponent(locale);
  }

  function preloadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        resolve(true);
      };
      img.onerror = function () {
        resolve(false);
      };
      img.src = src;
    });
  }

  var active = null; // { ad, kind }
  var canClose = true;
  var closeCountdown = 0;
  var countdownInterval = null;
  var activeTimers = [];
  var selectionCleanup = null;
  var repeatTimer = null;
  var rewardedShownOnce = false;
  var rewardedShowCount = 0;

  function render() {
    if (!active) {
      root.innerHTML = "";
      return;
    }
    var href = adHref(active.ad.id, config.locale);
    var closeContent = canClose ? "&times;" : String(closeCountdown);
    var closeClasses = canClose
      ? "bg-white text-slate-800 hover:bg-slate-100"
      : "bg-white/70 text-slate-700 cursor-not-allowed";
    var progressBar =
      active.kind === "rewarded"
        ? '<div class="w-full h-1 bg-white/20 rounded-full overflow-hidden"><div id="ad-overlay-progress" class="h-full bg-white rounded-full transition-[width] duration-1000 ease-linear" style="width:' +
          (canClose ? "100" : Math.round((1 - closeCountdown / Math.ceil(REWARDED_CLOSE_DELAY_MS / 1000)) * 100)) +
          '%"></div></div>'
        : "";
    root.innerHTML =
      '<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4">' +
      '<div class="relative max-w-lg w-full flex flex-col items-center gap-2">' +
      '<span class="self-start text-[10px] font-semibold uppercase tracking-widest text-white/70">' + config.label + "</span>" +
      '<div class="relative max-h-[80vh]">' +
      '<a href="' + href + '" onclick="return handleAdClick(event, this.href)" rel="sponsored noopener noreferrer" target="_blank" class="block max-h-[80vh]">' +
      '<img src="' + active.ad.imageUrl + '" alt="" class="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl" />' +
      "</a>" +
      '<button id="ad-overlay-close" aria-label="' + config.closeLabel + '" ' + (canClose ? "" : "disabled") +
      ' class="absolute top-1.5 right-1.5 flex items-center justify-center w-5 h-5 rounded-full text-[11px] leading-none font-semibold shadow transition-colors ' + closeClasses + '">' +
      closeContent +
      "</button>" +
      "</div>" +
      progressBar +
      "</div>" +
      "</div>";
    document.getElementById("ad-overlay-close").addEventListener("click", handleCloseClick);
  }

  function setupActiveTimers() {
    activeTimers.forEach(clearTimeout);
    activeTimers = [];
    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = null;

    if (!active) return;

    if (active.kind === "rewarded") {
      closeCountdown = Math.ceil(REWARDED_CLOSE_DELAY_MS / 1000);
      countdownInterval = setInterval(function () {
        closeCountdown = Math.max(0, closeCountdown - 1);
        render();
      }, 1000);
      activeTimers.push(
        setTimeout(function () {
          clearInterval(countdownInterval);
        }, REWARDED_CLOSE_DELAY_MS)
      );
      activeTimers.push(
        setTimeout(function () {
          canClose = true;
          render();
        }, REWARDED_CLOSE_DELAY_MS)
      );
      return;
    }

    activeTimers.push(
      setTimeout(function () {
        active = null;
        render();
      }, FULL_PAGE_AUTO_DISMISS_MS)
    );
  }

  function setActive(next) {
    active = next;
    render();
    setupActiveTimers();
  }

  function dismissActive(kind) {
    setActive(null);
    if (kind === "rewarded" && config.rewardedRepeatEnabled) {
      clearTimeout(repeatTimer);
      repeatTimer = setTimeout(function () {
        refetchRewarded();
      }, Math.max(1, config.rewardedRepeatSeconds) * 1000);
    }
  }

  function refetchRewarded() {
    var params = new URLSearchParams({ placement: "rewarded", aspectRatio: "portrait", locale: config.locale });
    fetch("/api/ads?" + params.toString(), { credentials: "include" })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (ad) {
        config.rewardedAd = ad;
        setupSelection();
      })
      .catch(function () {});
  }

  function setupSelection() {
    if (selectionCleanup) selectionCleanup();
    selectionCleanup = null;

    var chosen = null;
    if (config.fullPageAd) chosen = { ad: config.fullPageAd, kind: "full_page" };
    else if (config.rewardedAd) chosen = { ad: config.rewardedAd, kind: "rewarded" };
    if (!chosen) return;

    if (chosen.kind === "full_page") {
      var cancelled = false;
      var delay = new Promise(function (r) {
        setTimeout(r, FULL_PAGE_SHOW_DELAY_MS);
      });
      Promise.all([preloadImage(chosen.ad.imageUrl), delay]).then(function (results) {
        if (cancelled || !results[0]) return;
        canClose = true;
        setActive(chosen);
      });
      selectionCleanup = function () {
        cancelled = true;
      };
      return;
    }

    if (rewardedShownOnce) {
      var cancelled2 = false;
      preloadImage(chosen.ad.imageUrl).then(function (loaded) {
        if (cancelled2 || !loaded) return;
        rewardedShowCount += 1;
        canClose = false;
        setActive(chosen);
      });
      selectionCleanup = function () {
        cancelled2 = true;
      };
      return;
    }

    var minDelayPassed = false;
    var scrolledEnough = false;
    var imageLoaded = false;
    var shown = false;
    var cancelled3 = false;

    function tryShow() {
      if (cancelled3 || shown || !minDelayPassed || !scrolledEnough || !imageLoaded) return;
      shown = true;
      rewardedShownOnce = true;
      rewardedShowCount += 1;
      canClose = false;
      setActive(chosen);
    }

    preloadImage(chosen.ad.imageUrl).then(function (loaded) {
      imageLoaded = loaded;
      tryShow();
    });

    var minDelayTimer = setTimeout(function () {
      minDelayPassed = true;
      tryShow();
    }, config.rewardedDelaySeconds * 1000);

    var scrollThreshold = config.rewardedScrollPercent / 100;
    function onScroll() {
      var scrollable = document.documentElement.scrollHeight - window.innerHeight;
      var progress = scrollable > 0 ? window.scrollY / scrollable : 1;
      if (progress >= scrollThreshold) {
        scrolledEnough = true;
        tryShow();
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    selectionCleanup = function () {
      cancelled3 = true;
      clearTimeout(minDelayTimer);
      window.removeEventListener("scroll", onScroll);
    };
  }

  function handleCloseClick() {
    if (!canClose) return;
    var kind = active && active.kind;
    if (kind === "rewarded" && rewardedShowCount >= 2) {
      var href = adHref(active.ad.id, config.locale);
      dismissActive(kind);
      window.openAdLink(href);
      return;
    }
    dismissActive(kind);
  }

  setupSelection();
})();
