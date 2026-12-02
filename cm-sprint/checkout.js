/* One-click checkout. Inactive until <meta name="cm-api-base"> is set.
   Empty meta keeps the existing Stripe Payment Links, so this file cannot break checkout. */
(function () {
  var meta = document.querySelector('meta[name="cm-api-base"]');
  var base = meta && meta.getAttribute("content") ? meta.getAttribute("content").replace(/\/$/, "") : "";
  if (!base) return;

  function api(path, options) {
    return fetch(base + path, options).then(function (response) {
      return response.json().then(function (body) {
        return { ok: response.ok, status: response.status, body: body };
      });
    });
  }

  document.querySelectorAll("[data-cta]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      var fallback = link.getAttribute("href");
      event.preventDefault();
      api("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
        .then(function (result) {
          var body = result && result.body;
          if (result && result.ok && body && body.url && body.error !== "not_configured") {
            window.top.location.href = body.url;
            return;
          }
          window.top.location.href = fallback;
        })
        .catch(function () {
          window.top.location.href = fallback;
        });
    });
  });

  var params = new URLSearchParams(window.location.search);
  var sessionId = params.get("session_id");
  if (!sessionId || !document.querySelector("[data-accept]")) return;

  function showConfirmed() {
    var box = document.querySelector("[data-confirm]");
    var list = document.querySelector(".stack-list");
    var deal = document.querySelector(".deal");
    if (list) list.hidden = true;
    if (deal) deal.hidden = true;
    if (box) box.hidden = false;
  }

  api("/api/upsell?session_id=" + encodeURIComponent(sessionId), { method: "GET" })
    .then(function (result) {
      if (result.ok && result.body && result.body.status === "succeeded") showConfirmed();
    })
    .catch(function () {});

  document.querySelectorAll("[data-accept]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      var fallback = link.getAttribute("href");
      event.preventDefault();
      link.setAttribute("aria-busy", "true");
      api("/api/upsell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId })
      }).then(function (result) {
        var body = (result && result.body) || {};
        if (result && result.ok && body.status === "succeeded") {
          showConfirmed();
          return;
        }
        if (body.error === "not_configured" || !body.url) {
          window.top.location.href = fallback;
          return;
        }
        window.top.location.href = body.url;
      }).catch(function () {
        window.top.location.href = fallback;
      });
    });
  });
})();
