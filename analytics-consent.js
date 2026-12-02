(function () {
  var CONSENT_KEY = "miordr_platform_consent_v1";
  var ENDPOINT = window.MIORDR_EVENTS_ENDPOINT || "http://localhost:4000/api/events";

  function getSavedConsent() {
    try {
      var raw = localStorage.getItem(CONSENT_KEY);
      if (raw === "granted") return true;
      if (raw === "denied") return false;
      return null;
    } catch (e) {
      return null;
    }
  }

  function saveConsent(granted) {
    try {
      localStorage.setItem(CONSENT_KEY, granted ? "granted" : "denied");
    } catch (e) {}
  }

  var initialConsent = getSavedConsent();
  var client = window.MiordrEvents
    ? window.MiordrEvents.createMiordrClient({
        endpoint: ENDPOINT,
        contextType: "platform",
        consent: { analytics: initialConsent === true },
      })
    : null;

  window.__miordrPlatformClient = client;

  function trackPlatform(name, props) {
    if (client) client.track(name, props || {});
  }

  if (initialConsent === true) {
    trackPlatform("landing_page_view", { path: window.location.pathname });
  }

  // Track CTA & section interactions
  document.addEventListener("click", function (e) {
    var target = e.target && e.target.closest ? e.target.closest("a, button") : null;
    if (!target) return;
    var href = target.getAttribute("href") || "";
    var text = (target.textContent || "").toLowerCase();

    if (href.indexOf("#pricing") !== -1) {
      trackPlatform("pricing_page_view", { source: "nav_click" });
    } else if (href.indexOf("#themes") !== -1) {
      trackPlatform("template_gallery_view", { source: "nav_click" });
    } else if (text.indexOf("start free store") !== -1) {
      trackPlatform("signup_started", { source: "homepage_cta" });
    }
  });

  if (initialConsent === null) {
    var banner = document.createElement("div");
    banner.id = "miordr-consent-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", "Cookie and Analytics Consent");
    banner.style.cssText =
      "position:fixed;bottom:20px;left:20px;right:20px;max-width:520px;margin:0 auto;background:#111111;color:#ffffff;border:1px solid #2e2e2e;border-radius:12px;padding:16px 20px;box-shadow:0 12px 32px rgba(0,0,0,0.45);z-index:9999;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;font-family:system-ui,-apple-system,sans-serif;font-size:13px;line-height:1.45;";

    banner.innerHTML =
      '<div style="flex:1 1 260px;">' +
      '<strong style="display:block;margin-bottom:4px;font-size:14px;">Analytics &amp; Privacy</strong>' +
      '<span style="color:#b5b5b5;">We use first-party analytics cookies to measure platform growth and improve onboarding.</span>' +
      "</div>" +
      '<div style="display:flex;gap:8px;flex-shrink:0;">' +
      '<button id="miordr-consent-decline" style="padding:8px 14px;border-radius:8px;border:1px solid #3f3f46;background:transparent;color:#e4e4e7;cursor:pointer;font-size:12px;font-weight:600;">Decline</button>' +
      '<button id="miordr-consent-accept" style="padding:8px 14px;border-radius:8px;border:none;background:#DFE104;color:#000000;cursor:pointer;font-size:12px;font-weight:700;">Accept</button>' +
      "</div>";

    document.body.appendChild(banner);

    document.getElementById("miordr-consent-accept").addEventListener("click", function () {
      saveConsent(true);
      if (client) {
        client.setConsent({ analytics: true });
        trackPlatform("landing_page_view", { path: window.location.pathname });
      }
      banner.remove();
    });

    document.getElementById("miordr-consent-decline").addEventListener("click", function () {
      saveConsent(false);
      if (client) client.setConsent({ analytics: false });
      banner.remove();
    });
  }
})();
