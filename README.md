# CAIL2018 Arabic report project

The current synthetic Arabic drafts are in [dataset](dataset/). The source is CAIL2018. Names, places, vehicles and some demographics are fictional localizations. These reports are not certified training data.

| Category | Reports | Input | Count |
|---|---|---|---:|
| PJ | [reports_pj](dataset/reports_pj.json) | [input_pj](generation_inputs/input_pj.json) | 810 |
| SR | [reports_sr](dataset/reports_sr.json) | [input_sr](generation_inputs/input_sr.json) | 553 |
| BOTH | [reports_both](dataset/reports_both.json) | [input_both](generation_inputs/input_both.json) | 1022 |

Join reports.id to inputs.record_id inside the records arrays. Use packet mappings and source_fact_sha256 for provenance. The numeric suffix can change. PJ_000715 uses pj_generation. BOTH includes accident and non-accident layouts.

[Screening](audits/context_screening.json) covers SR, BOTH and the new PJ record. Individual corrections and rule checks have different review fields. Flags are leads only. Most BOTH drafts reuse older narrative text and still need source-level review. [Pending inputs](audits/pending_inputs.json) contains 13 former SR transfers and two scope holds outside the 2385 reports.

Original Chinese packets, parquet files and entity bank are under sources. Examples and prompt are under references. Historical documentation, earlier reports, crosswalks and audits are in [archive](archive/prior_workspace/README.md). Historical paths and totals predate reorganization.

## Additional generation inputs

[Source expansion](generation_inputs/expansion/README.md) contains 5,152 additional CAIL2018 candidates and 950 Swiss candidates in separate PJ, SR and BOTH files. The CAIL2018 expansion still needs incident and profile review. Use the [949 reviewed Swiss inputs](generation_inputs/expansion/swiss_reviewed/README.md) for Swiss drafting. They are separate from the 2,385 reports above.
