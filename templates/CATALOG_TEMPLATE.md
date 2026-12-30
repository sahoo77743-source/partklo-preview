# Partklo supplier catalog template (preview)

One file per supplier. Accepted later: CSV (UTF-8), XLSX, or a JSON feed using the same keys. Files must be provided by the supplier. This preview does not upload files.

| Column | Required | Rules |
|---|---|---|
| part_number | yes | Supplier part / OEM number. |
| name_en / name_ar | at least one | Part name in English / Arabic. |
| make, model | recommended | e.g. Toyota, Land Cruiser |
| year_from, year_to | optional | Model years |
| category | optional | engine, brakes, suspension, electrical, body, lighting, cooling, transmission, filters, interior, other |
| part_type | yes | A = Genuine / OEM, new. B = legal commercial aftermarket, new. C = used. |
| brand | A and B: yes | Brand name of the part. |
| country_of_origin | A and B: yes | Country of origin. |
| condition | yes | new / used. A and B must be new. C must be used. |
| used_condition | used: yes | excellent / fair / poor (ممتازة / متوسطة / ضعيفة). |
| chassis_no | used: yes | Source-vehicle chassis number. Shown publicly only as the first 11 characters followed by ••••••. |
| older_vehicle | optional | yes / no |
| price_aed | yes | Price in AED for one piece, positive number. |
| retail_price_aed | optional | Per-piece retail price in AED, if different from price_aed. |
| wholesale_min_qty_1, wholesale_price_aed_1 | optional | First wholesale tier: minimum quantity and unit price. Wholesale prices are available to registered workshops only and are not shown publicly. |
| wholesale_min_qty_2, wholesale_price_aed_2 | optional | Second wholesale tier. Quantities must increase. |
| stock_qty | yes | Integer ≥ 0. |
| photo_urls | used: ≥ 2 | Separate URLs with \| |
| notes | used: yes | Condition notes. |

Used rows without a valid chassis number, a word-based condition, 2 photos and condition notes are rejected.
