/* Partklo payments adapter — Stripe integration point. DEVELOPMENT ONLY.
 *
 * NO real keys, NO live calls. While config.commerce_enabled === false OR config.live_gate_signoff_g0_g6 === false
 * every function returns a "disabled" result and performs no network request.
 *
 * Wiring tomorrow (see payments/README.md):
 *   1. config/site_config.json -> payments.stripe_publishable_key  (pk_test_... first; pk_live_ only after G0-G6 sign-off)
 *   2. config/site_config.json -> payments.create_checkout_session_endpoint  (YOUR server endpoint; secret key lives ONLY there)
 *   3. The server endpoint creates the Stripe Checkout Session and returns { url } (hosted Checkout redirect).
 *   4. Flags flip only after licensing + written legal sign-off (owner decision), never in this file.
 */
(function () {
  "use strict";
  var P = (window.Partklo = window.Partklo || {});

  function gate(cfg) {
    if (!cfg) return { ok: false, status: "no_config" };
    if (cfg.commerce_enabled !== true || cfg.live_gate_signoff_g0_g6 !== true) return { ok: false, status: "disabled_pre_launch" };
    var p = cfg.payments || {};
    if (!p.stripe_publishable_key || !p.create_checkout_session_endpoint) return { ok: false, status: "not_configured" };
    return { ok: true, status: "ready" };
  }

  /** Build the provider-neutral payload the server endpoint expects. Amounts in fils (AED x 100), integers. */
  function buildPayload(lines, customer, cfg) {
    return {
      currency: (cfg.payments && cfg.payments.currency) || "aed",
      items: lines.map(function (l) {
        return {
          listing_id: l.item.id, part_number: l.item.part_number, quantity: l.qty,
          unit_amount_fils: Math.round(Number(l.item.price_aed) * 100),
          condition: l.item.condition, grade: l.item.grade || null,
          label: l.item.condition === "used" ? "Used / مستعمل" : "New / جديد"
        };
      }),
      customer: customer || {},
      success_url: location.origin + ((cfg.payments && cfg.payments.success_path) || "/checkout.html?status=success"),
      cancel_url: location.origin + ((cfg.payments && cfg.payments.cancel_path) || "/checkout.html?status=cancelled")
    };
  }

  /**
   * createCheckoutSession(lines, customer) -> Promise<{ok, status, url?, payload?}>
   * Pre-launch: resolves { ok:false, status:"disabled_pre_launch" } without any network call.
   */
  function createCheckoutSession(lines, customer) {
    return P.config().then(function (cfg) {
      var g = gate(cfg);
      if (!g.ok) return { ok: false, status: g.status, payload: buildPayload(lines || [], customer, cfg) };
      // ---- INTEGRATION POINT (inactive until flags + keys are set) ----
      return fetch(cfg.payments.create_checkout_session_endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
        body: JSON.stringify(buildPayload(lines, customer, cfg))
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.url) return { ok: true, status: "redirect", url: d.url };
        return { ok: false, status: "server_error", detail: d };
      });
    });
  }

  /** redirectToCheckout(result): only follows a URL returned by your own server. */
  function redirectToCheckout(res) { if (res && res.ok && res.url) location.assign(res.url); }

  P.payments = { status: function () { return P.config().then(gate); }, createCheckoutSession: createCheckoutSession, redirectToCheckout: redirectToCheckout, buildPayload: buildPayload };
})();
