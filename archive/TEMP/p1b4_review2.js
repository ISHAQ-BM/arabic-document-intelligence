// Build a review file with wider date context.
const fs = require('fs');
const d = JSON.parse(fs.readFileSync('reports_pj.json', 'utf8'));
const ids = JSON.parse(fs.readFileSync('TEMP/p1b4/ids.json', 'utf8'));
const by = new Map(d.records.map((r) => [r.id, r]));
const src = new Map();
for (const l of fs.readFileSync('Arabic_Judicial_Report_Package/generation_input.jsonl', 'utf8').split('\n')) {
  if (!l.trim()) continue;
  const s = JSON.parse(l);
  src.set(s.record_id, s);
}
const fill = ids.filter((i) => /وتكررت الوقائع بالطريقة نفسها|واقعة أخرى بالطريقة نفسها/.test(by.get(i).report));
const dated = ids.filter((i) => /وقد بلغت هذه الوقائع مصالح الدرك الوطني بتاريخ/.test(by.get(i).report));
const all = [...new Set([...fill, ...dated])];

let out = '';
for (const id of all) {
  const named = src.get(id).raw_facts_text_named || '';
  const cut = named.search(/为支持上述指控|上述事实，?有以下证据|认定上述事实的证据|上述事实有下列证据|以下证据证实/);
  const factsPart = cut > 200 ? named.slice(0, cut) : named;
  const dates = new Map();
  const re = /(\d{4})年(\d{1,2})月(\d{1,2})日/g;
  let g;
  while ((g = re.exec(named))) {
    const key = `${g[1]}-${g[2]}-${g[3]}`;
    if (dates.has(key)) continue;
    const i = g.index;
    dates.set(key, named.slice(Math.max(0, i - 120), i + 120).replace(/\n/g, ' '));
  }
  out += `\n########## ${id}  (${fill.includes(id) ? 'FILLER ' : ''}${dated.includes(id) ? 'DATESENT' : ''})\n`;
  out += `FACTS:\n${factsPart.trim()}\n`;
  out += `DATES:\n${[...dates].slice(0, 5).map(([k, v]) => `${k} :: ${v}`).join('\n')}\n`;
  out += `REPORT:\n${by.get(id).report}\n`;
}
fs.writeFileSync('TEMP/p1b4_review2.txt', out);
console.log(all.length, out.length);
