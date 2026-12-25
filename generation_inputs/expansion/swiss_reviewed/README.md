# Swiss incident review

For enriched drafting, use the [derived inputs](../swiss_enriched/README.md). The files here remain the reviewed comparison baseline.

Use [PJ](input_pj.json), [SR](input_sr.json) and [BOTH](input_both.json) here for the next drafting pass. The files one level up under swiss are the original candidate selections. Joining those selections to the new files as additional incidents would create duplicates.

See [audit.json](audit.json) for current totals and the source decision for every reviewed candidate. The audit keeps one entry per source. Passage and category changes count active inputs. The [hold queue](held.json) and [individual review queue](remaining.json) are empty. Individual review means an AI comparison against the full text field in the supplied JSONL, including later sections when present. It does not certify human approval, completeness of the underlying judgment, or readiness for training.

## Completed review

All 950 sources have a decision. The 949 active inputs contain 3,189 participant or group roles. Compared with the original candidates, 574 outputs have changed passages and 89 have changed categories.

### Final review of 24 holds

| Decision | Sources | New inputs |
|---|---:|---:|
| One scoped input each | 14 | 14 |
| Two separate inputs each | 4 | 8 |
| Companion evidence only | 3 | 0 |
| Companion evidence plus a separate driving incident | 1 | 1 |
| Outside project scope | 2 | 0 |
| Total | 24 | 23 |

The previous 926 inputs plus 23 additions give 949. The [two exclusions](excluded.json) cover a sports circuit practice session and a fairground ride. Their evidence offsets remain available. Four secondary sources supplement existing cases. For index 771 only the drug evidence goes to 728. Driving without valid registration and insurance and reported plate misuse have a separate BOTH input. The plate reference alone does not establish how the plates were misused.

Indexes 309 and 381 each contain two different crashes. Index 734 separates the July assaults from the later identity checks. Index 825 separates the depot theft from the later crash and alleged test evasion. Each split keeps the same candidate_id and distinct record_id values. Keep all parts together when partitioning. In the audit, use outputs when present, including an empty list for companion-only or excluded sources. Otherwise use the top-level record_id. The previous_note field preserves the original concern.

### Input distribution

| Input | Train source | Validation source | Test source | Total |
|---|---:|---:|---:|---:|
| PJ | 272 | 44 | 114 | 430 |
| SR | 283 | 31 | 56 | 370 |
| BOTH | 97 | 22 | 30 | 149 |
| Total | 652 | 97 | 200 | 949 |

These columns retain the original source splits. They do not confer training approval. The 149 BOTH inputs include 98 crashes and 51 other traffic contexts. Of 370 SR inputs, 357 are crashes and 13 are other traffic events. Heading detection identified a section C in 894 texts. Seven active inputs retain passages marked C. Others use later context to qualify testimony or exclude unrelated material.

### Effective split for the linked crash

Apply split_policy before using source_metadata.split. Keep BOTH_CH_be07af4a7b8a03aa in validation. BOTH_CH_00ac03b4516edaae describes the same crash from a different driver's case and is reference_only. Its source remains train for traceability. In the report, provenance.splits is empty and both exclusion flags are true. Count the crash once. This leaves 651 train candidates, 97 validation, 200 test and one reference-only record by primary source after this exclusion. Existing restrictions on companion sources still apply. See [event evidence](../../../audits/swiss_full_text_review.json).

## Evidence and scope

- Match the source by candidate_id and the draft by record_id. The output record_id changes when the class or normalized excerpt changes. Use source_metadata.file and row_zero_based (nonblank lines) to retrieve the original text. Check full_text_sha256. The source_id alone can repeat.
- The offsets are zero-based JavaScript UTF-16 positions with an exclusive end. Join source slices with a single newline in the recorded order. The audit section_C offsets are a navigation aid based on heading detection. Missing or repeated headings can make them incomplete. Review the entire source regardless of those boundaries.
- Read raw_facts_text with context_note. A, B and C can contain events, testimony, subsequent medical evidence, conflicting accounts or litigation. Keep the incident and connected actions in order. Preserve allegations as allegations, distinguish observations from later findings and leave judicial outcomes, sentences, benefits, liability and compensation out of the Arabic report. Unrelated events in one judgment do not belong in the same incident. Only use the case-specific incident scope. Consult the full source if attribution or timing is uncertain.
- When companion_source exists, use its aliases and supplemental evidence once. Keep the source pair together. Exclude any pair involving validation or test from training. The checked links do not exclude other paraphrased duplicates. Further deduplication and independent review are needed before dataset splitting.

- The linked May and June inputs with keep_with_candidate describe distinct incidents involving some of the same people. Keep them together for dataset splitting. The June record includes related_source for additional evidence from the other judgment. Use the same_codes mapping only for this link. The other keep_with_candidate pair links 728 and 771 through A.X._. The May input excludes the June attack to prevent duplication.

## Drafting

Read evidence_limits and context_note together. A closed review can still have unknown facts. Five collisions have injury evidence without a reliable count or identity. Describe injury qualitatively and omit numerical tolls. Keep brief_only inputs short. Never infer a mechanism from disability figures. For index 18 omit the timing of licence seizure. For 165 omit the missing crash date. For 499 keep the disputed age and identity private. For 616 the [full decision, section 4.3](https://www.servat.unibe.ch/tools/DfrInfo?Command=BGerGet&FileName=130422_6B_257-2012.html&Format=Cache) confirms survival following emergency treatment. The 3 cm wound depth and 15 cm blade length are distinct. For 767 omit the two inconsistent package weights. For 770 use a non-graphic description of the media allegations. For 861 distinguish the reported rate and total without recalculating either.

Use the class-specific generation object and the [generation guide](../GENERATION.md). For these reviewed inputs, people replaces the candidate name options. Code is local to the case. Named adult profiles are fictional. Unknown, collective or protected participants can remain role-only. Do not infer headcounts from the number of role entries. A person can have multiple roles. Use source ages where available. A birth year can give two possible ages at the relevant event. Do not turn a range into a precise age. Synthetic ages are augmentation only. Protect children and omit their birth dates. Check relationships and elapsed years if a case covers more than one date.

The setting is fictional. Preserve the logic of the route, border, location and transport mode. Do not force a setting that would contradict the event. Preserve currencies, precision, ranges, units and test methods. Keep source text, audit notes and personal identifiers out of report prose.

SR covers road accidents and ordinary traffic violations. BOTH requires a connected judicial issue such as a road control involving drugs, a deliberate dangerous manoeuvre or an assault arising from a traffic dispute. PJ covers other incidents. A car used for transport or as the scene of a theft alone does not establish BOTH.

Use SR_LED for crashes, PJ_LED for other criminal incidents and SR_TRAFFIC for a traffic violation without a crash. Omit empty sections, zero casualties and unsupported procedures. A later medical finding needs its own time reference. Do not write a judicial finding as a preliminary observation.

## Rebuild and verify

Run from the project root using Node.js. Keep a backup of any hand edits made directly to generated JSON. The builder replaces the output files from decisions and the original inputs.

```sh
node generation_inputs/expansion/tools/review_swiss.cjs
node generation_inputs/expansion/tools/check_swiss_review.cjs
```

Files under decisions are keyed by zero-based position in the original BOTH, SR and PJ arrays concatenated in that order. The builder checks the candidate ID at each position. Each decision stores selected spans, roles, a note and any explicit overrides. The [resolution file](resolutions.json) overrides the 24 initial holds and updates the linked primary at 728 and the split policies at 380 and 439. Edit the applicable override or underlying decision and rebuild. Do not infer coverage from a batch filename. The checker rereads the source files and verifies joins, text integrity, identifiers, routing, profile constraints and companion links. It cannot determine whether a narrative is semantically complete.
