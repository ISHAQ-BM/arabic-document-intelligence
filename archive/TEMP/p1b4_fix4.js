// Fix pass 4: dates taken from the audit flag details.
const fs = require('fs');
const f = 'reports_pj.json';
const audit = JSON.parse(fs.readFileSync('audit_report_809.json', 'utf8'));
const d = JSON.parse(fs.readFileSync(f, 'utf8'));
const by = new Map(d.records.map((r) => [r.id, r]));
const ids = JSON.parse(fs.readFileSync('TEMP/p1b4/ids.json', 'utf8'));
const MONTHS = ['يناير', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const monthOf = (iso) => { const [, mm, yy] = iso.split('/'); return `شهر ${MONTHS[Number(mm) - 1]} ${yy}`; };

let touched = 0;
for (const id of ids) {
  const row = audit.rows.find((x) => x.id === id);
  if (!row || !row.flags.length) continue;
  const rec = by.get(id);
  let text = rec.report;
  const before = text;

  for (const fl of row.flags) {
    if (fl.code === 'courtdate') {
      const m = fl.detail.match(/(\d{2}\/\d{2}\/\d{4})/);
      if (!m) continue;
      const iso = m[1];
      if (text.includes(`بتاريخ ${iso}`)) {
        text = text.replace(` وقد بلغت هذه الوقائع مصالح الدرك الوطني بتاريخ ${iso}.`, '');
      }
      text = text.split(iso).join(monthOf(iso));
    }
    if (fl.code === 'date' && /لا يذكر أي تاريخ/.test(fl.detail)) {
      const dates = fl.detail.match(/\d{2}\/\d{2}\/\d{4}/g) || [];
      const iso = dates[dates.length - 1];
      if (!iso) continue;
      const lines = text.split('\n');
      lines[1] = `${lines[1]} وقد بلغت هذه الوقائع مصالح الدرك الوطني بتاريخ ${iso}.`;
      text = lines.join('\n');
    }
  }

  if (text !== before) { rec.report = text; touched += 1; }
}
fs.writeFileSync(f, JSON.stringify(d, null, 2) + '\n', 'utf8');
console.log('fix4 touched', touched);
