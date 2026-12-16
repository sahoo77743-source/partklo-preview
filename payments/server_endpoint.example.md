# Server endpoint contract (example, not implemented)

`POST {create_checkout_session_endpoint}` — body = `Partklo.payments.buildPayload(...)`.

The server must:
1. Re-price every item from its own database by `listing_id` (never trust client amounts).
2. Refuse unless `commerce_enabled` and `live_gate_signoff_g0_g6` are true on the server side too.
3. Create a Stripe Checkout Session with the secret key from an environment variable (never in this repo).
4. Route the supplier's share to the supplier's own connected account according to the money-flow design approved after legal review (G3). The exact Stripe Connect charge type and the hold/release mechanics are **not decided** here.
5. Return `{ "url": "<hosted checkout url>" }`.
