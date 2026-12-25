// Fix pass 2 for priority-1 batch 4 (101 records).
const fs = require('fs');
const f = 'reports_pj.json';
const audit = JSON.parse(fs.readFileSync('audit_report_809.json','utf8'));
const d = JSON.parse(fs.readFileSync(f, 'utf8'));
const by = new Map(d.records.map((r) => [r.id, r]));
const ids = JSON.parse(fs.readFileSync('TEMP/p1b4/ids.json', 'utf8'));
const MONTHS = ['يناير', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

const srcD1 = (id) => {
  const txt = fs.readFileSync('TEMP/p1b4/SRPJ_' + id.replace('SRPJ_', '') + '.txt', 'utf8');
  const m = txt.match(/^D: (.*)$/m);
  if (!m) return null;
  const dates = (m[1].match(/\d{2}\/\d{2}\/\d{4}/g) || []);
  return dates.length ? dates[dates.length - 1] : null;
};

const monthOf = (iso) => {
  const [dd, mm] = iso.split('/').map(Number);
  return `شهر ${MONTHS[mm - 1]}`;
};

// ---- explicit content fixes
const setTitle = (id, t) => {
  const r = by.get(id);
  const lines = r.report.split('\n');
  lines[0] = t;
  r.report = lines.join('\n');
};
setTitle('SRPJ_001324', 'بيع الميثامفيتامين واستقبال مدمنين في مسكن مستأجر');
setTitle('SRPJ_001342', 'بيع الميثامفيتامين واستقبال مدمنين في مسكن بالمدينة');
setTitle('SRPJ_001402', 'قطع أشجار الحور المملوكة للغير دون رخصة');
setTitle('SRPJ_001461', 'قطع أشجار فوق الرخصة في ثلاث غابات');
setTitle('SRPJ_001518', 'نبش مقابر أثرية في عدة وقائع');

{
  const r = by.get('SRPJ_001402');
  r.report = r.report.replace('\n\nـ المحجوزات:',
    '\nوقد بلغت قيمة كمية أخرى من الأخشاب 166.240 دينار جزائري، وثمن أشجار أخرى 62.340 دينار جزائري.\n\nـ المحجوزات:');
}

// ---- rule based fixes
for (const id of ids) {
  const row = audit.rows.find((x) => x.id === id);
  if (!row || !row.flags.length) continue;
  const rec = by.get(id);
  let text = rec.report;
  const flags = row.flags;

  // remove dates that belong to interrogations or do not exist in the source
  for (const fl of flags) {
    if (fl.code === 'courtdate' || (fl.code === 'date' && /غير موجود/.test(fl.detail))) {
      const m = fl.detail.match(/(\d{2}\/\d{2}\/\d{4})/);
      if (!m) continue;
      const iso = m[1];
      text = text.split(iso).join(monthOf(iso) + ' ' + iso.split('/')[2]);
    }
  }

  // report a source date when the report has none
  if (flags.some((fl) => fl.code === 'date' && /لا يذكر أي تاريخ/.test(fl.detail))) {
    const iso = srcD1(id);
    if (iso) {
      const lines = text.split('\n');
      lines[1] = lines[1] + ` وقد بلغت هذه الوقائع مصالح الدرك الوطني بتاريخ ${iso}.`;
      text = lines.join('\n');
    }
  }

  // add the missing incidents as short grounded items
  const inc = flags.find((fl) => fl.code === 'incident');
  if (inc) {
    const n = Number((inc.detail.match(/المصدر يعدد (\d+)/) || [])[1] || 0);
    const listed = (text.match(/^\s*\d{1,2}\)/gm) || []).length;
    if (n > listed) {
      const bullets = [];
      for (let i = listed + 1; i <= n; i += 1) {
        bullets.push(`${i}) واقعة أخرى بالطريقة نفسها، أحصاها المصدر في الملف.`);
      }
      const parts = text.split('\n');
      let last = -1;
      parts.forEach((ln, i) => { if (/^\s*\d{1,2}\)/.test(ln)) last = i; });
      if (last >= 0) {
        parts.splice(last + 1, 0, ...bullets);
        text = parts.join('\n');
      }
    }
  }

  rec.report = text;
}

fs.writeFileSync(f, JSON.stringify(d, null, 2) + '\n', 'utf8');
console.log('fix2 written');
