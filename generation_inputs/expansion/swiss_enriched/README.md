# Swiss synthetic drafting inputs

Use [PJ](input_pj.json), [SR](input_sr.json) and [BOTH](input_both.json) for enriched synthetic drafts. They contain the same 949 records as [swiss_reviewed](../swiss_reviewed/README.md). Join by record_id. Do not append these rows to the reviewed originals. No reports are generated here.

Respect [the split policy](../swiss_reviewed/README.md#effective-split-for-the-linked-crash) before using a source split. Reference-only records stay outside training and evaluation. Preserve split_policy and supplemental_evidence in report provenance. Where present, supplemental_evidence documents a verified clarification from the full judgment beyond the supplied text.

## Using the plan

Follow [the generation guide](../GENERATION.md) and the reviewed scope, split restrictions and evidence limits. The class generation object has a synthetic_enrichment field. Only in enriched draft mode may its explicit fictional procedures supplement documented actions. All original instructions apply to the evidence layer.

- Match profiles to people by person_id and code within one input. The additions are fictional attributes. Keep a natural selection when introducing the person. Keep ages, age ranges, occupations and family relations in people intact. Never infer a full date from a year. Keep anonymous roles anonymous. Check the full passage for work, family and residence conflicts before rendering. Omit a conflicting addition.
- Apply actions once in the appropriate section. The plan supplements the source. It is not an inventory of every documented action. Include relevant source actions from the original even where not repeated in the plan. The five source_fact entries explicitly included for the preview have source_anchor offsets into raw_facts_text in UTF-16. The synthetic_procedure entries are fictional administrative actions identified by bank module. They do not establish a real investigation or legal requirement. Never let additions override a source fact or explicit denial. Resolve duplicate actions in favor of the original.
- Keep a machine-readable record of each rendered addition and its provenance alongside the draft. For a source-only version ignore synthetic_enrichment entirely. For preview in chat mark added actions separately. Do not include audit markers in the training body.
- Use a short title. Include confirmed nonzero tolls on crash titles. Separate deaths and injured people when present. Keep the type and site of injuries and any relevant transfer concise. Leave clinical follow-up, surgical details and discharge dates in evidence. Keep weights and purity in the inventory. Do not turn a description of treatment or a measurement into a police procedure. Require direct support for any arrest, seizure, search, custody, examination, test or result. A documented discovery alone does not justify a seizure heading.
- The geographic names are fictional assignments drawn from the entity bank catalogue. No new vehicle registrations or specific hospital or court names were supplied. Preserve dates, prices, currencies, routes, directions and cross-border logic.

## Audit and rebuild

[Audit](audit.json) counts profile entries and exact ordered action lists. Distinct lists may share wording. Six example plans were individually tailored. The other plans use rules, contextual groups, reviewed roles and reproducible selections. They need contextual review before training. Sixteen records have no demographic additions, including fifteen with only role-based identities and one with an unverified age. They still receive action plans.

Run from the project root. The builder checks the order of the reviewed identifiers before applying contextual groups. Revisit group assignments if the inputs change. The build command replaces the derived files. The last command is read-only.

```sh
node generation_inputs/expansion/tools/check_swiss_review.cjs
node generation_inputs/expansion/tools/enrich_swiss.cjs
node generation_inputs/expansion/tools/enrich_swiss.cjs --check
```
