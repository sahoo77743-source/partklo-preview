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
| condition | yes | `new` / `used` (or جديد / مستعمل) |
| grade | **used: yes** | A, B or C |
| chassis_no | **used: yes** | 17 characters, letters and digits only, no I, O or Q. For older vehicles set `older_vehicle` = yes: 6–20 letters/digits, hyphen allowed. |
| older_vehicle | optional | yes / no |
| price_aed | yes | Supplier price in AED, positive number |
| stock_qty | yes | Integer ≥ 0. Update at least weekly. |
| photo_urls | **used: ≥ 2** | Separate URLs with `|` |
| notes | **used: yes** | Condition notes (what was checked, visible wear, etc.) |

Rows marked used without a valid chassis number, a grade, 2 photos and condition notes are **rejected** and listed in the error report (never silently dropped).
