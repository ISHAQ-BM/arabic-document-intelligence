"use strict";
const fs = require("fs");
const fixed = require("./fixed_reports.js");

const path = "reports_pj.json";
const data = JSON.parse(fs.readFileSync(path, "utf8"));
fs.copyFileSync(path, path + ".bak.before_fix");

const ids = Object.keys(fixed);
let changed = 0;
for (const rec of data.records) {
  if (Object.prototype.hasOwnProperty.call(fixed, rec.id)) {
    rec.report = fixed[rec.id];
    changed++;
  }
}
fs.writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");

// checks
const titles = data.records.map(r => r.report.split("\n")[0]);
const missing = ids.filter(id => !data.records.some(r => r.id === id));
const empty = data.records.filter(r => !r.report || !r.report.trim()).length;
const withDigits = titles.filter(t => /[0-9٠-٩]/.test(t)).length;
const badFirst = data.records.filter(r => r.report.split("\n")[0].trim() === "").length;
const counts = {};
for (const t of titles) counts[t] = (counts[t] || 0) + 1;
const dupValues = Object.values(counts).filter(n => n > 1).length;
const dupRows = titles.length - Object.keys(counts).length;

console.log(JSON.stringify({
  records: data.records.length,
  changed,
  missingIds: missing,
  emptyReports: empty,
  emptyTitles: badFirst,
  titlesWithDigits: withDigits,
  uniqueTitles: Object.keys(counts).length,
  dupTitleValues: dupValues,
  dupTitleRows: dupRows
}, null, 2));
