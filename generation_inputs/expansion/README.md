# Additional incident inputs

For the 949 enriched Swiss inputs, use the [synthetic drafting files](swiss_enriched/README.md). Each contains the reviewed originals and a separate fictional plan.

These are supplementary candidates for new Arabic drafts. The reviewed files in the parent directory and the report IDs stay unchanged. Each file has a records array. Keep the source and class in the ID when joining future drafts. The hash suffix depends on the passage, so changing a passage creates a new ID.

| Source | PJ | SR | BOTH | Total |
|---|---:|---:|---:|---:|
| CAIL2018 | [2,148](cail2018/input_pj.json) | [1,672](cail2018/input_sr.json) | [1,332](cail2018/input_both.json) | 5,152 |
| Swiss | [456](swiss/input_pj.json) | [427](swiss/input_sr.json) | [67](swiss/input_both.json) | 950 |
| Additional candidates | 2,604 | 2,099 | 1,399 | 6,102 |

The 1,399 BOTH candidates include 761 accident layouts and 638 non-accident layouts. Of the 950 Swiss selections, 721 come from A and 229 from B.

## Source selection

The extractor read all nine CAIL2018 Parquet files and the three Swiss JSONL files. [Inventory](inventory.json) lists row counts, early exclusions, eligible routing buckets, later exclusions and the final files. Eligible counts precede sampling and quality checks. They do not count unique real-world incidents. The original 2,400 inputs cover the 2,385 current reports and all 15 holds.

- **CAIL2018** uses the fact field. Accusation metadata helps route candidates and is omitted from the input. The extractor looks for concrete actions, strips leading prosecution or court formulas, removes procedural sentences and rejects discontinuous excerpts. It excludes normalized full-text matches with the original inputs and checks shared clauses and passages. The sampling cap before final checks is 240 per PJ subtype, 400 per SR subtype and 320 per BOTH subtype.
- **Swiss judgment prediction** contains 49,888 German, 31,094 French and 4,292 Italian rows. A and B can each mix facts and court history. Of 74,795 rows with a detected C marker, 65,155 contain appeal-related terms between that marker and the next detected D or end. C is not a reliable synonym for the judgment. Only one continuous event passage from A or B is retained. C onward, case labels and judicial outcomes are excluded by design. Non-penal sources can supply road events. For PJ the search is limited to penal law. The cap is 500 per subtype. A Swiss numeric source ID alone is not unique.
- **Sampling** uses a deterministic hash-based reservoir within each bucket, followed by conservative rejection rules. A shared-text pass also checks for changes in anonymized Chinese names. This is a varied sample, not an exhaustive export or an estimate of incident prevalence. Reworded accounts of one incident may survive. Repeated stock phrases can exclude unrelated cases.
- **Splits** are retained in source_metadata. Keep source validation and test examples out of training when evaluating on those splits. Screen across related cases and translations before designing a benchmark. Check source redistribution permissions before publishing. Treat source passages as potentially identifying.

## How to use

Use [the expansion prompt](GENERATION.md) with one candidate and its full source for comparison. The original V12 prompt requires a complete Chinese fact and preprocessed_v24 locks. This schema instead gives the extracted passage, original offsets, candidate route, style, setting and source hints. Each class has a corresponding pj_generation, sr_generation or both_generation object. Source mentions can be incomplete. Each of the six adult name and age suggestions is fictional and unassigned. They are alternatives, never evidence or a headcount. Confirm roles, age compatibility, chronology, all incident details and the class before creating a draft. No new record is human-verified.

SR_LED is the accident layout. PJ_LED is the non-accident layout. An ordinary traffic violation alone does not establish BOTH. An accident followed by an assault, a road check with forged documents, flight or driving under the influence can justify BOTH. Keep allegations separate from findings. A case moving through a Swiss or Chinese court does not by itself decide the Arabic report category.

## Provenance and checks

source_metadata points to the local file and zero-based row. JSONL rows count nonblank lines. The original text is the Parquet fact or JSONL text. Its UTF-8 SHA-256 is full_text_sha256. Each segment is a half-open UTF-16 range in that text. Slice the ranges and join them in order with a single newline to reconstruct raw_facts_text. source_fact_sha256 hashes that exact UTF-8 passage. document_year refers to the Swiss document, not the event.

Run from the project root with Node.js and npm. Install dependencies if needed. The lookup command prints the full original, including court material, only for local review.

```powershell
npm ci --prefix generation_inputs/expansion/tools --ignore-scripts
node generation_inputs/expansion/tools/verify.cjs
node generation_inputs/expansion/tools/verify.cjs SR_CH_4369323a18946f96
```

To rebuild the six expansion files and inventory from the local sources, run `node generation_inputs/expansion/tools/extract.cjs`. This overwrites these outputs. Save later reviewed versions separately. Verification checks row and passage integrity, class flags, uniqueness, exact prior overlap and selected judgment markers. It cannot establish completeness or semantic accuracy.

## Swiss review completed

All 950 Swiss candidates have individual review decisions. There are 430 PJ, 370 SR and 149 BOTH inputs for drafting. The last 24 decisions added 23 inputs. Both queues are empty. Use the [reviewed inputs and audit](swiss_reviewed/README.md) for Swiss drafts. The table above describes the original candidate pool. The reviewed files supersede matching candidates and use assigned roles. The individual review consults all sections, including C, and can select multiple evidence passages.
