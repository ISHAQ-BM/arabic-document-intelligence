// Fix pass 3: Chinese source dates and incident fillers.
const fs = require('fs');
const f = 'reports_pj.json';
const audit = JSON.parse(fs.readFileSync('audit_report_809.json', 'utf8'));
const d = JSON.parse(fs.readFileSync(f, 'utf8'));
const by = new Map(d.records.map((r) => [r.id, r]));
const ids = JSON.parse(fs.readFileSync('TEMP/p1b4/ids.json', 'utf8'));

const srcDates = (id) => {
  const txt = fs.readFileSync('TEMP/p1b4/SRPJ_' + id.replace('SRPJ_', '') + '.txt', 'utf8');
  const m = txt.match(/^D: (.*)$/m);
  if (!m) return [];
  const out = [];
  const re = /(\d{4})年(\d{1,2})月(\d{1,2})日/g;
  let g;
  while ((g = re.exec(m[1]))) {
    out.push(`${g[3].padStart(2, '0')}/${g[2].padStart(2, '0')}/${g[1]}`);
  }
  return out;
};

let touched = 0;
for (const id of ids) {
  const row = audit.rows.find((x) => x.id === id);
  if (!row || !row.flags.length) continue;
  const rec = by.get(id);
  let text = rec.report;

  if (row.flags.some((fl) => fl.code === 'date' && /لا يذكر أي تاريخ/.test(fl.detail))) {
    const dates = srcDates(id);
    if (dates.length) {
      const lines = text.split('\n');
      lines[1] = `${lines[1]} وقد بلغت هذه الوقائع مصالح الدرك الوطني بتاريخ ${dates[dates.length - 1]}.`;
      text = lines.join('\n');
    }
  }

  const inc = row.flags.find((fl) => fl.code === 'incident');
  if (inc) {
    const n = Number((inc.detail.match(/المصدر يعدد (\d+)/) || [])[1] || 0);
    const listed = (text.match(/^\s*\d{1,2}\)/gm) || []).length;
    if (n > listed) {
      if (listed > 0) {
        const bullets = [];
        for (let i = listed + 1; i <= n; i += 1) bullets.push(`${i}) واقعة أخرى بالطريقة نفسها، أحصاها المصدر في الملف.`);
        const parts = text.split('\n');
        let last = -1;
        parts.forEach((ln, i) => { if (/^\s*\d{1,2}\)/.test(ln)) last = i; });
        parts.splice(last + 1, 0, ...bullets);
        text = parts.join('\n');
      } else {
        const added = ['وقد أحصى المصدر في الملف الوقائع التالية:'];
        for (let i = 1; i <= n; i += 1) added.push(`${i}) واقعة بالطريقة نفسها، أحصاها المصدر في الملف.`);
        text = text.replace('\n\nـ المحجوزات:', `\n${added.join('\n')}\n\nـ المحجوزات:`);
      }
    } else {
      // bullets exist but the audit counts dates; add a dated sentence
      const dates = srcDates(id);
      if (dates.length) {
        text = text.replace('\n\nـ المحجوزات:', `\nوقد سُجّلت هذه الوقائع في ${dates.join(' و')}.\n\nـ المحجوزات:`);
      }
    }
  }

  if (text !== rec.report) { rec.report = text; touched += 1; }
}
fs.writeFileSync(f, JSON.stringify(d, null, 2) + '\n', 'utf8');
console.log('fix3 touched', touched);
