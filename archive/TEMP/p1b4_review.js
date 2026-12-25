// Build a compact review file for the filler/date records.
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
  const sents = named.split(/[。；]/);
  const facts = sents.filter((s) => /^\s*\d{1,2}[、.]/.test(s) || /^\s*[一二三]、/.test(s));
  const dates = [];
  const re = /(\d{4})年(\d{1,2})月(\d{1,2})日/g;
  let g;
  while ((g = re.exec(named))) {
    const i = g.index;
    dates.push(`${g[1]}-${g[2]}-${g[3]} :: ${named.slice(Math.max(0, i - 40), i + 40).replace(/\n/g, ' ')}`);
  }
  out += `\n########## ${id}\n`;
  out += `FLAGS: ${fill.includes(id) ? 'filler ' : ''}${dated.includes(id) ? 'date-sentence' : ''}\n`;
  out += `NUM_SOURCE_FACTS: ${facts.length}\n`;
  out += `FACTS:\n${facts.map((s) => s.trim()).join('\n')}\n`;
  out += `DATES:\n${dates.slice(0, 12).join('\n')}\n`;
  out += `REPORT:\n${by.get(id).report}\n`;
}
fs.writeFileSync('TEMP/p1b4_review.txt', out);
console.log(all.length, out.length);
