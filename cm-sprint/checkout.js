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
    var bar = document.querySelector("[data-mbar]");
    if (bar) bar.hidden = true;
    finished = true;
  }

  api("/api/upsell?session_id=" + encodeURIComponent(sessionId), { method: "GET" })
    .then(function (result) {
      if (result.ok && result.body && result.body.status === "succeeded") showConfirmed();
    })
    .catch(function () {});

  var modal = document.querySelector("[data-charge-modal]");
  var chargeBtn = document.querySelector("[data-charge-go]");
  var fallbackHref = "";
  var pending = false;
  var finished = false;
  var lastFocus = null;

  function openModal() {
    if (!modal || pending || finished) return;
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    if (chargeBtn) chargeBtn.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden || pending) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  function focusableInModal() {
    return Array.prototype.filter.call(modal.querySelectorAll("button, a[href]"), function (el) {
      return !el.disabled;
    });
  }

  if (modal) {
    modal.addEventListener("click", function (event) {
      if (event.target.closest("[data-charge-cancel]")) closeModal();
    });
    document.addEventListener("keydown", function (event) {
      if (modal.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key !== "Tab") return;
      var items = focusableInModal();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function chargeSavedCard() {
    if (pending || !chargeBtn) return;
    pending = true;
    chargeBtn.disabled = true;
    chargeBtn.setAttribute("aria-busy", "true");
    chargeBtn.textContent = "Charging...";
    api("/api/upsell", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId })
    }).then(function (result) {
      var body = (result && result.body) || {};
      if (result && result.ok && body.status === "succeeded") {
        closeModalAfterCharge();
        showConfirmed();
        return;
      }
      if (body.error === "not_configured" || !body.url) {
        window.top.location.href = fallbackHref;
        return;
      }
      window.top.location.href = body.url;
    }).catch(function () {
      window.top.location.href = fallbackHref;
    });
  }

  function closeModalAfterCharge() {
    pending = false;
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  if (chargeBtn) chargeBtn.addEventListener("click", chargeSavedCard);

  document.querySelectorAll("[data-accept]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      fallbackHref = link.getAttribute("href");
      openModal();
    });
  });
})();
