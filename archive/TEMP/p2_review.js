// Review file for the priority-2 records.
const fs = require('fs');
const audit = JSON.parse(fs.readFileSync('audit_report_809.json','utf8'));
const d = JSON.parse(fs.readFileSync('reports_pj.json', 'utf8'));
const by = new Map(d.records.map((r) => [r.id, r]));
const src = new Map();
for (const l of fs.readFileSync('Arabic_Judicial_Report_Package/generation_input.jsonl', 'utf8').split('\n')) {
  if (!l.trim()) continue;
  const s = JSON.parse(l);
  src.set(s.record_id, s);
}
const ids = audit.rows.filter((r) => r.flags.some((f) => f.code === 'date' || f.code === 'courtdate')).map((r) => r.id);
let out = '';
for (const id of ids) {
  const named = src.get(id).raw_facts_text_named || '';
  const cut = named.search(/认定上述事实的证据|上述事实，?有以下证据|为支持上述指控|以下证据证实|上述事实有下列证据|为证明上述指控/);
  const facts = cut > 200 ? named.slice(0, cut) : named;
  const dates = new Map();
  const re = /(\d{4})年(\d{1,2})月(\d{1,2})日/g;
  let g;
  while ((g = re.exec(named))) {
    const key = `${g[1]}-${g[2]}-${g[3]}`;
    if (dates.has(key)) continue;
    dates.set(key, named.slice(Math.max(0, g.index - 120), g.index + 120).replace(/\n/g, ' '));
  }
  const row = audit.rows.find((r) => r.id === id);
  out += `\n########## ${id}\nFLAGS: ${row.flags.map((f) => f.code + ' :: ' + f.detail).join(' ~ ')}\n`;
  out += `FACTS:\n${facts.trim()}\n`;
  out += `DATES:\n${[...dates].slice(0, 6).map(([k, v]) => `${k} :: ${v}`).join('\n')}\n`;
  out += `REPORT:\n${by.get(id).report}\n`;
}
fs.writeFileSync('TEMP/p2_review.txt', out);
console.log(ids.length, out.length);
