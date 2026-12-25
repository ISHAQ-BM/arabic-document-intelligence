# PJ report review against CAIL2018 packets

## Decision

Keep the 469-report selection as a review queue. Its labels record an earlier workflow. They do not establish factual fidelity. The 340 rejected texts and 469 selected texts are unchanged copies of their entries in reports_pj.json. They form a disjoint, complete partition by ID. All 340 source_facts_zh strings match raw_facts_text_named, only four also match raw_facts_text. Use raw_facts_text for source semantics and the named field for identity tracking.

## Reference hierarchy

The PJ Word file contains four examples. The assault and workshop theft examples integrate facts into prose and have no separate seizures list. The two drug examples use explicit facts and seizure headings. All four include preliminary measures. The README generalizes the latter format to all cases and offers illustrative procedures. The generation prompt (lines 296–301 and 326–348) specifies five semantic blocks and limits claims to evidence or required plan items. Its later style instructions caution against forcing an empty section. The safe common rule is to use a neutral fallback when a seizure heading is required but no seizure is supported. Never fill a section using an example as evidence.

All 809 texts contain a title, opening and the three ordered headings الوقائع، المحجوزات، الإجراءات الأولية المتخذة. All 809 packets have empty intake, procedures and seizures plans. This leaves the source as the basis for specific police actions. The export contains prose rather than the prompt's event-level evidence ledgers, so full provenance cannot be reconstructed from the report files alone.

## Repeated wording and previous audit selection

| Measure | Rejected 340 | Accepted 281 | Rebuilt 188 |
|---|---:|---:|---:|
| Contains الطريق العام | 258 | 93 | 1 |
| Contains وتعود الوقائع إلى المشتبه فيه المدعو | 273 | 222 | 27 |
| Contains إخطار السيد وكيل الجمهورية in actions | 340 | 281 | 0 |
| Contains توقيف المشتبه فيه في عين المكان in actions | 150 | 142 | 0 |
| Assigned municipality appears | 340 | 281 | 33 |
| At least one assigned full person name appears | 336 | 278 | 184 |
| DZD amount detected | 145 | 113 | 133 |
| At least one DZD value outside body-authorized candidates | 0 | 0 | 99 |

There are 694 distinct titles and 74 distinct trimmed procedure blocks. One block occurs 121 times. The closing line إعداد المحضر وإحالته على الجهة القضائية المختصة appears in 792 texts. Accepted and rejected records share the same stock action phrases. The rebuilt group has different wording and different weaknesses. This suggests reusable templates and a separate editing pass. Text alone cannot establish the generator or model used. Existing rejected flags cover procedure in 340, title in 299 and money in 66 records. Those labels measure different criteria from exact DZD matching.

## Entity provenance

All packets identify RADA_MATERIALIZED_ENTITY_BANK_V1. The separate local catalogue is version 4.5. The two packet setting fields agree in every case. Every assigned commune and wilaya pair exists in the v4.5 commune catalogue. Five code-list comparisons differ only by أفلو versus آفلو. No report contains its complete required locality phrase. The municipality alone occurs in 654 reports. Literal name matching found 1,494 distinct assigned full names counted per report, of which 160 do not match a direct given-name plus family-name combination in v4.5. This is a vocabulary check, not proof of invented identities. No PJ packet has a synthetic vehicle lock. An empty lock does not exclude vehicles mentioned in the original facts.

## Selected bilingual case checks

| ID and prior status | Source evidence | Arabic report and consequence |
|---|---|---|
| SRPJ_000802 rejected | 作案5起 describes five thefts. 该笔记本电脑价值人民币1225元 values the laptop. Cash in that episode is 人民币若干, unspecified. | The account focuses on two dated events. It adds الطريق العام and treats 25,457 DZD as stolen cash alongside the computer. The conversion matches the lock but belongs to the laptop valuation. |
| SRPJ_001423 rejected | April and July cutting episodes involved 24 and 443 trees. 2015年11月19日主动…投案 dates voluntary surrender. | The report moves the cutting to 19 November on a public road, omits the counts and lists timber as seized without source support. |
| SRPJ_001560 rejected | The March allegation describes three carved stone slabs taken from a pagoda base. | The March event becomes an unlicensed offer for sale in a shop. This changes the act itself. |
| SRPJ_001427 accepted | Two people used electrical equipment on 20 August. 刀鱼 is a fish name. Arrest occurred on 21 August. | One suspect, a seized سلاح أبيض and an on-site arrest. The fish term may explain a keyword error. The mechanism is unproven. |
| SRPJ_001565 accepted | Multiple participants, four tombs, six bronze objects and seven pottery objects are described. | A single named suspect and generic digging replace the group roles and inventory. |
| SRPJ_000810 rebuilt | The packet assigns 415,618 DZD for 20,000 CNY. 谅解 records forgiveness. | 415,600 DZD appears instead. Forgiveness becomes withdrawal of a complaint, a more specific step unsupported by that wording. |
| SRPJ_001305 rebuilt | The sale includes 0.34 g and 0.09 g, with a further 1.31 g recovered. The packet assigns 5,195 and 6,234 DZD. | All three quantities and both monetary amounts survive. This is a positive check of specific details only. |

## How to use PJ_packet_checks.json

Join records by id. The audit checks every PJ record mechanically. The seven examples above received targeted bilingual inspection. Other semantic changes may remain. No error rate can be extrapolated from these examples.

- full_setting, municipality, wilaya and matched_names use literal substring matching. Unmatched names may be secondary or out of scope. Bank comparisons concern the packet assignment.
- reported_dzd extracts digit amounts before دينار and interprets groups of three as thousands. dzd_outside_lock compares against body-authorized packet candidates. Review aggregates, rounding, eligibility and recipient or object separately. An exact match alone cannot establish meaning.
- Dates use explicit Chinese YYYY年M月D日 and Arabic DD/MM/YYYY only. Relative dates, court dates and alternate formats can cause differences.
- seizure_no_keyword and blade_no_keyword use limited Chinese keyword lists. They are weak screening signals. A keyword can refer to a fish, an exhibit list or an object used without seizure. The procedure flags identify repeated wording only.
- For each report, check actors, actions, time, setting type, quantity, ownership, attribution and procedural status against source spans. Preserve permitted substitutions. Exclude unsupported actions and court-only outcomes. Recheck all 469 selected records before using them as a reference set.
