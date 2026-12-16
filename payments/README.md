# Payments — Stripe integration points (DEVELOPMENT, inactive)

Status: **not live**. `commerce_enabled = false`, `live_gate_signoff_g0_g6 = false` in `config/site_config.json`.
No Stripe keys are stored here, no Stripe library is loaded, and no payment request is made while the flags are false.

## Files and functions
| File | Function | Role |
|---|---|---|
| `payments/stripe-adapter.js` | `Partklo.payments.status()` | Returns `disabled_pre_launch` / `not_configured` / `ready` from the flags + config. |
| `payments/stripe-adapter.js` | `Partklo.payments.buildPayload(lines, customer, cfg)` | Provider-neutral payload: items (listing id, part no., qty, unit amount in fils, condition, grade, Used/New label), customer, success/cancel URLs. |
| `payments/stripe-adapter.js` | `Partklo.payments.createCheckoutSession(lines, customer)` | Pre-launch: resolves `{ok:false,status:"disabled_pre_launch"}` with no network call. When enabled: POSTs the payload to `payments.create_checkout_session_endpoint` and expects `{url}`. |
| `payments/stripe-adapter.js` | `Partklo.payments.redirectToCheckout(result)` | Follows the hosted-Checkout URL returned by your own server. |
| `assets/js/pages.js` | `pages.checkout` | Calls `createCheckoutSession` from the "Place order" button; shows the pre-launch notice. No redesign needed: the dashed "payment slot" box is where Stripe's hosted redirect starts. |
| `config/site_config.json` | `payments.*` | `stripe_publishable_key`, `create_checkout_session_endpoint`, `success_path`, `cancel_path`, `currency`. |
| `payments/server_endpoint.example.md` | — | What the server endpoint must do (secret key stays server-side). |

## Wiring steps (when approved)
1. Add a **test** publishable key (`pk_test_…`) and the server endpoint URL to `config/site_config.json`.
2. Build the server endpoint (outside this static site) that creates the Checkout Session with the secret key from an environment variable.
3. Test end-to-end in Stripe **test mode** only.
4. Switching `commerce_enabled` / `live_gate_signoff_g0_g6` to `true` and any live key is an owner decision after licensing and written legal sign-off (gates G0–G6). Not in scope of the dev build.

## Wording rule for any payment text
The platform does not hold the funds itself; the supplier's share goes to the supplier's own connected account at a regulated payment gateway (Stripe), where the supplier can see the hold status; the amount is released once delivery is confirmed; bank-transfer timing follows the gateway's schedule; payments are not live yet (pre-launch).
