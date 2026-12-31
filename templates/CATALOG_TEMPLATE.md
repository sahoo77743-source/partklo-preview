# Partklo supplier catalog template (DEVELOPMENT)

One file per supplier = the supplier's **entire** catalog. Accepted: CSV (UTF-8), XLSX (first sheet), or a JSON feed (a list, or `{"items": [...]}`) using the same keys.
Files and feeds must be **provided by the supplier** with their written consent on file. We do not scrape supplier websites.

| Column | Required | Rules |
|---|---|---|
| part_number | yes | Supplier part / OEM number. Re-import key = supplier_id + part_number (spaces removed, upper-case). |
| name_en / name_ar | at least one | Part name in English / Arabic. |
| make, model | recommended | e.g. Toyota, Land Cruiser |
| year_from, year_to | optional | 1950–2030, year_to ≥ year_from |
| category | optional | engine, brakes, suspension, electrical, body, lighting, cooling, transmission, filters, interior, other |
| condition | yes | `new` / `used` (or جديد / مستعمل). Must agree with part_type: A/B = new, C = used. |
| grade | **used: yes** | A, B or C |
| chassis_no | **used: yes** | 17 characters, letters and digits only, no I, O or Q. For older vehicles set `older_vehicle` = yes: 6–20 letters/digits, hyphen allowed. |
| older_vehicle | optional | yes / no |
| price_aed | yes | Supplier price in AED, positive number |
| stock_qty | yes | Integer ≥ 0. Update at least weekly. |
| part_type | **yes** | `A` (Genuine/OEM), `B` (Commercial Aftermarket under own real brand), or `C` (Used) |
| serial_or_stamped_code | optional | Serial number or code stamped/engraved on the part itself, if the part carries one. Shown to the buyer beside the part photo in the pre-payment confirmation. Letters, digits, spaces, `.` `_` `-` `/` (max 64). |
| brand | **A & B: yes** (C: optional) | Real manufacturer / brand name (counterfeit/fake logos strictly prohibited) |
| country_of_origin | **A & B: yes** (C: optional) | Country of manufacture (e.g. Japan, Thailand, Germany) |
| photo_urls | **new: ≥ 1, used: ≥ 2** | Separate URLs with `|` |
| notes | **used: yes** | Condition notes (what was checked, visible wear, etc.) |

Rows marked used without a valid chassis number, a grade, 2 photos and condition notes are **rejected** and listed in the error report (never silently dropped).

**Strict A / B / C rule (no guessing, no automatic conversion):** `part_type` must be exactly `A`, `B` or `C`. `A` (Genuine/OEM) and `B` (Commercial Aftermarket) are accepted only with `condition` = new; `C` (Used) only with `condition` = used. A row with `A`/`B` + used, `C` + new, or a missing, empty or ambiguous `part_type` (e.g. `AB`, `OEM`, `used`, `D`) or a missing/unknown `condition` is **rejected** with a clear English + Arabic reason.
| trade_channels | **yes** | Trade channel(s) the listing is offered in: `local_uae` (Local UAE Delivery), `export` (Export outside the UAE), `import` (Import). Separate several with `\|` in CSV/XLSX (e.g. `local_uae\|export`), or a JSON list in a feed. Must agree with `supplier_zone_type`. |
| supplier_zone_type | **yes** | Exactly `uae_mainland`, `uae_free_zone_export_only` or `international_import`. Eligibility classification only; the supplier name is never shown to buyers. |

**Strict trade-channel rule (decisions_log item 18; no guessing, no silent mixing):** `trade_channels` and `supplier_zone_type` are mandatory. `uae_free_zone_export_only` listings must be `export` only (never Local UAE Delivery or Import). `international_import` listings must be `import` only (never Local UAE Delivery or Export). `uae_mainland` listings may be `local_uae`, `export`, or both, never `import`. A row with missing, empty, unknown, duplicate or conflicting values is **rejected** with a clear English + Arabic reason.

## Catalogue structure for parts and tyre catalogues (PW-18, 30 Dec 2026)

The Suppliers team files in `docs/suppliers/` (30 Dec 2026) list suppliers, brands, sales type and onboarding answers; they do not define catalogue columns. The columns below extend this template and stay backward compatible: older files without them still import.

| Column | Required | Rules |
|---|---|---|
| brand | A & B: yes (C: optional) | Brand of the part or tyre. Shown to buyers; the supplier name stays admin-only. |
| part_type + condition | yes | Condition: A = Genuine / OEM (new), B = legal commercial aftermarket (new), C = used. For used parts (C), `grade` A/B/C = condition in words Excellent / Fair / Poor. |
| price_aed / retail_price_aed | price_aed yes | Retail price per piece in AED. If both are given they must be equal, otherwise the row is rejected. |
| wholesale_tiers | optional | Wholesale price per piece by minimum quantity, e.g. `4:230\|10:210` (or a JSON list `[{"min_qty": 4, "price_aed": 230}]`). Minimum quantity is a whole number of 2 or more; prices must be positive, lower than the retail price, and must not rise as quantity rises; at most 6 tiers. **Internal only:** wholesale tiers are stored in `data_internal/` and shown only to signed-in workshop accounts (decisions_log item 57). They are never written to public data. |
| stock_qty | yes | Stock quantity, whole number 0 or more. Shown on listings. |
| tire_size | tyre rows | Tyre size, e.g. `205/55 R16`. Required when `category` = `tires` or when any tyre spec is given. |
| load_speed_index | tyre rows | e.g. `91V` or `109/107R`. |
| dot_week / dot_year | tyre rows | DOT manufacturing week (1–53) and year (2000 to the current year). |

Tyre rows in this template are for supplier files that mix parts and tyres. The dedicated Tires section keeps its own strict rules (new tyres only, item 17). Used tyres (C) with tyre specs are rejected.

Sample rows in this public template leave `wholesale_tiers` empty. All sample data is labelled «بيانات تجريبية للتوضيح فقط» / "Sample data — pre-launch".
