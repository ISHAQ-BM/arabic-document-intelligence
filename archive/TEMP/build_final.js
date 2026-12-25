// Builds the cleanup plan outputs from reports_pj.json + audit_report_809.json:
//   reports_pj_final.json  - accepted records (no record-level flag, or manually rebuilt)
//   audit_pj_final.csv     - the audit table with status, priority and next action
//   rejected_pj.json       - records that still need a rebuild, with the Chinese source
const fs = require('fs');

const reports = JSON.parse(fs.readFileSync('reports_pj.json', 'utf8'));
const audit = JSON.parse(fs.readFileSync('audit_report_809.json', 'utf8'));
const byId = new Map(reports.records.map((r) => [r.id, r]));
const rows = audit.rows;

const SEV = {
  crime: 1,
  roles: 1,
  incident: 1,
  date: 2,
  courtdate: 2,
  money: 3,
  title: 4,
};
const PRIORITY_LABEL = {
  0: 'لا إجراء',
  1: 'جريمة أو أدوار أو واقعة',
  2: 'تاريخ أو تاريخ إجراء قضائي',
  3: 'مبالغ مالية',
  4: 'عنوان',
};
const ACTION = {
  0: 'لا شيء',
  1: 'أعد بناء التقرير من المصدر: الجريمة والأدوار والوقائع',
  2: 'صحح التواريخ مقابل المصدر',
  3: 'راجع المبالغ ومصدرها واحذف تعويضات المحاكمة',
  4: 'صحح العنوان ليطابق الفعل الإجرامي في المصدر',
};
const TEMPLATE = new Set(['procedure', 'demo']);

// Source facts for the rejected queue.
const want = new Set();
for (const r of rows) {
  const codes = r.flags.map((f) => f.code);
  const level = codes.reduce((m, c) => (SEV[c] ? Math.min(m, SEV[c]) : m), 9);
  if (!r.manual && level < 9) want.add(r.id);
}
const src = {};
const file = 'Arabic_Judicial_Report_Package/generation_input.jsonl';
const buf = fs.readFileSync(file, 'utf8');
for (const line of buf.split('\n')) {
  if (line.length < 40) continue;
  const m = line.match(/"record_id"\s*:\s*"(SRPJ_\d{6})"/);
  if (!m || !want.has(m[1])) continue;
  const o = JSON.parse(line);
  src[o.record_id] = o.raw_facts_text_named;
}

const out = rows.map((r) => {
  const report = byId.get(r.id);
  if (!report) throw new Error('no report for ' + r.id);
  const codes = r.flags.map((f) => f.code);
  const level = codes.reduce((m, c) => (SEV[c] ? Math.min(m, SEV[c]) : m), 9);
  const priority = r.manual ? 0 : level === 9 ? 0 : level;
  const status = r.manual ? 'verified_rebuilt' : priority === 0 ? 'accepted' : 'needs_rebuild';
  const templateOnly = codes.filter((c) => TEMPLATE.has(c));
  return {
    id: r.id,
    status,
    priority,
    priority_label: r.manual ? 'مراجعة نهائية' : PRIORITY_LABEL[priority],
    next_action: r.manual ? 'روجع نهائيًا من المصدر' : ACTION[priority],
    error_count: r.flags.length,
    error_codes: codes.join(';'),
    errors: r.flags.map((f) => f.label).join(' | '),
    details: r.flags.map((f) => f.detail).join(' | '),
    template_flags: templateOnly.join(';'),
    source_jsonl_line: r.src_line,
    source_crime: r.src_cat,
    title: r.title,
    manual_rebuilt: r.manual ? 'yes' : 'no',
  };
});

// ---- rejected_pj.json ------------------------------------------------------------------
const rejected = out
  .filter((r) => r.status === 'needs_rebuild')
  .sort((a, b) => a.priority - b.priority || a.source_jsonl_line - b.source_jsonl_line)
  .map((r) => {
    const rep = byId.get(r.id);
    return {
      id: r.id,
      priority: r.priority,
      priority_label: r.priority_label,
      next_action: r.next_action,
      source_jsonl_line: r.source_jsonl_line,
      source_crime: r.source_crime,
      title: r.title,
      errors: r.error_codes.split(';'),
      error_details: r.details,
      source_facts_zh: src[r.id] || null,
      report: rep.report,
    };
  });
fs.writeFileSync(
  'rejected_pj.json',
  JSON.stringify(
    {
      generated_from: ['reports_pj.json', 'audit_report_809.json', 'generation_input.jsonl'],
      count: rejected.length,
      by_priority: rejected.reduce((a, r) => ((a[r.priority] = (a[r.priority] || 0) + 1), a), {}),
      records: rejected,
    },
    null,
    2
  ) + '\n'
);

// ---- reports_pj_final.json -------------------------------------------------------------
const accepted = out.filter((r) => r.status !== 'needs_rebuild');
fs.writeFileSync(
  'reports_pj_final.json',
  JSON.stringify(
    {
      source: 'reports_pj.json',
      count: accepted.length,
      verified_rebuilt: out.filter((r) => r.status === 'verified_rebuilt').length,
      accepted_unflagged: out.filter((r) => r.status === 'accepted').length,
      records: accepted.map((r) => ({
        id: r.id,
        status: r.status,
        title: r.title,
        source_jsonl_line: r.source_jsonl_line,
        report: byId.get(r.id).report,
      })),
    },
    null,
    2
  ) + '\n'
);

// ---- audit_pj_final.csv ----------------------------------------------------------------
const COLS = [
  'id',
  'status',
  'priority',
  'priority_label',
  'next_action',
  'error_count',
  'error_codes',
  'errors',
  'details',
  'template_flags',
  'source_jsonl_line',
  'source_crime',
  'title',
  'manual_rebuilt',
];
const esc = (v) => {
  const s = String(v == null ? '' : v);
  return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const lines = [COLS.join(',')];
for (const r of out) lines.push(COLS.map((c) => esc(r[c])).join(','));
fs.writeFileSync('audit_pj_final.csv', '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');

const byStatus = out.reduce((a, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {});
console.log('rows', out.length);
console.log('status', byStatus);
console.log('priority', rejected.reduce((a, r) => ((a[r.priority] = (a[r.priority] || 0) + 1), a), {}));
console.log('rejected missing source facts', rejected.filter((r) => !r.source_facts_zh).length);
console.log('template-only accepted', out.filter((r) => r.status === 'accepted' && r.template_flags).length);
