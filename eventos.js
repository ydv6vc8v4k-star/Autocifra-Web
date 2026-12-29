(() => {
  const measurementId = "G-11EDW5K7R2";
  const allowed = new Set(["calculate_trip", "calculate_vehicle_cost", "search_obd", "sign_up_submitted"]);
  let initialized = false;

  function analyticsAllowed() {
    try {
      const value = JSON.parse(localStorage.getItem("autocifra_cookie_preferences_v1"));
      const time = Date.parse(value?.updatedAt);
      return value?.version === 1 && value.analytics === true &&
        Number.isFinite(time) && time <= Date.now() && Date.now() - time < 180 * 86400000;
    } catch {
      return false;
    }
  }

  window.autocifraEvent = name => {
    if (!allowed.has(name) || !analyticsAllowed()) return;
    if (!initialized) {
      initialized = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("consent", "default", {
        analytics_storage: "granted", ad_storage: "denied",
        ad_user_data: "denied", ad_personalization: "denied"
      });
      window.gtag("js", new Date());
      window.gtag("config", measurementId, {
        send_page_view: false, page_location: location.origin + location.pathname,
        page_referrer: "", allow_google_signals: false,
        allow_ad_personalization_signals: false, cookie_path: "/",
        cookie_expires: 15552000, cookie_update: false
      });
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
      document.head.appendChild(script);
    }
    window.gtag("event", name);
  };
})();
