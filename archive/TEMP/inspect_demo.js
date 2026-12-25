// Inspects the synthetic demographic clause in reports_pj.json.
const fs = require('fs');
const j = JSON.parse(fs.readFileSync('reports_pj.json', 'utf8'));

const STRICT = /\s*،\s*البالغ(?:ة)? من العمر\s*\d+\s*سنة،\s*من مواليد\s*[^،.]+،\s*المقيم(?:ة)? ببلدية\s*[^،.]+،\s*بمهنة\s*[^.]+\./g;
let matched = 0;
const unmatched = [];
for (const r of j.records) {
  const n = (r.report.match(STRICT) || []).length;
  matched += n;
  const hasWords = /من مواليد/.test(r.report);
  if (hasWords && n === 0) unmatched.push(r.id);
  if (n > 1) unmatched.push('MULTI:' + r.id + ':' + n);
}
console.log('clauses matched', matched);
console.log('records with من مواليد but no strict match', unmatched.length);
console.log(unmatched.slice(0, 10));

// show sample unmatched lines
for (const id of unmatched.slice(0, 4)) {
  if (id.startsWith('MULTI:')) continue;
  const r = j.records.find((x) => x.id === id);
  console.log('=====', id);
  console.log(r.report.split('\n').filter((l) => /مواليد|سنة|مهنة/.test(l)).join('\n'));
}

// residual mentions of age / birthplace after removal
let residual = 0;
for (const r of j.records) {
  const after = r.report.replace(STRICT, '');
  if (/من مواليد|بمهنة|البالغ من العمر/.test(after)) residual++;
}
console.log('records with residual demographic text after removal', residual);
