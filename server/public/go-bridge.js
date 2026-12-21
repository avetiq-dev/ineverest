// Deliberate client-side exception (see views/goBridge.js and the plan doc):
// cross-origin reachability can only be tested from the visitor's own
// network, so this - and the alternates fallback it triggers - is the one
// genuine XHR that survives on the /go/:adId bridge page.
(function () {
  var REDIRECT_DELAY_MS = 2000;
  var REACHABILITY_TIMEOUT_MS = 3000;

  var config = JSON.parse(document.getElementById("go-bridge-config").textContent);

  function isSafeUrl(value) {
    try {
      var url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch (e) {
      return false;
    }
  }

  function isReachable(url) {
    return fetch(url, { mode: "no-cors", signal: AbortSignal.timeout(REACHABILITY_TIMEOUT_MS) })
      .then(function () {
        return true;
      })
      .catch(function () {
        return false;
      });
  }

  function getAlternates() {
    return fetch("/api/ads/" + encodeURIComponent(config.adId) + "/alternates?locale=" + encodeURIComponent(config.locale), {
      credentials: "include",
    })
      .then(function (res) {
        return res.ok ? res.json() : [];
      })
      .catch(function () {
        return [];
      });
  }

  // Mirrors GoBridgePage.vue's resolveWorkingUrl(): try the ad's own partner
  // link, then its per-ad backup, then other active ads in the same
  // placement/slot (usually the same campaign targeted at other languages),
  // falling back to the original partner URL if nothing else works.
  function resolveWorkingUrl() {
    return isReachable(config.partnerUrl).then(function (ok) {
      if (ok) return config.partnerUrl;
      if (config.backupUrl && isSafeUrl(config.backupUrl)) return config.backupUrl;
      return getAlternates().then(function (alternates) {
        return alternates
          .reduce(function (chain, alt) {
            return chain.then(function (found) {
              if (found) return found;
              if (!isSafeUrl(alt.partnerUrl)) return null;
              return isReachable(alt.partnerUrl).then(function (reachable) {
                return reachable ? alt.partnerUrl : null;
              });
            });
          }, Promise.resolve(null))
          .then(function (found) {
            return found || config.partnerUrl;
          });
      });
    });
  }

  setTimeout(function () {
    resolveWorkingUrl().then(function (target) {
      window.location.replace(target);
    });
  }, REDIRECT_DELAY_MS);
})();
