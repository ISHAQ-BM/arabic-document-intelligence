// Removes the synthetic demographic clause from every report (785 records).
// The clause is not in the Chinese source: age, birth place, residence and job are fictional.
const fs = require('fs');
const FILE = 'reports_pj.json';
const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));

const STRICT = /\s*،\s*البالغ(?:ة)? من العمر\s*\d+\s*سنة،\s*من مواليد\s*[^،.]+،\s*المقيم(?:ة)? ببلدية\s*[^،.]+،\s*بمهنة\s*[^.]+\./g;

let changed = 0;
for (const r of j.records) {
  const before = r.report;
  r.report = r.report.replace(STRICT, '.');
  r.report = r.report.replace(/\.\./g, '.');
  if (r.report !== before) changed++;
  if (/من مواليد|بمهنة|البالغ من العمر/.test(r.report)) throw new Error('residual in ' + r.id);
}

fs.copyFileSync(FILE, FILE + '.bak.before_demo');
fs.writeFileSync(FILE, JSON.stringify(j, null, 2) + '\n', 'utf8');
console.log('changed records', changed);
const s = j.records.find((r) => r.id === 'SRPJ_000631').report.split('\n').slice(0, 6).join('\n');
console.log(s);
