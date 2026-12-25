#!/usr/bin/env node
"use strict";
const fs = require("fs");

const text = fs.readFileSync("reports_pj.csv", "utf8").replace(/\r?\n/g, "\n").replace(/\r/g, "\n");
// strip BOM if present
const clean = text.startsWith("\ufeff") ? text.slice(1) : text;

const parseCsvLine = (line) => {
  const out = [];
  let field = "";
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuote = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuote = true;
      } else if (ch === ',') {
        out.push(field);
        field = "";
      } else {
        field += ch;
      }
    }
  }
  out.push(field);
  return out;
};

const records = [];
let pendingField = "";
let inRecord = false;

for (const rawLine of clean.split("\n")) {
  if (!rawLine) continue;
  if (/^id,sr,pj,report\b/.test(rawLine)) continue;

  if (/^SRPJ_\d+,0,1,/.test(rawLine)) {
    if (inRecord) {
      const parsed = parseCsvLine(pendingField);
      records.push({
        id: parsed[0],
        sr: parsed[1],
        pj: parsed[2],
        report: parsed[3]
      });
    }
    pendingField = rawLine;
    inRecord = true;
    continue;
  }

  if (inRecord) {
    pendingField += "\n" + rawLine;
  }
}
if (inRecord) {
  const parsed = parseCsvLine(pendingField);
  records.push({
    id: parsed[0],
    sr: parsed[1],
    pj: parsed[2],
    report: parsed[3]
  });
}

const out = {
  source: "reports_pj.csv",
  count: records.length,
  records: records
};

fs.writeFileSync("reports_pj.json", JSON.stringify(out, null, 2), "utf8");
console.log(JSON.stringify({ count: records.length }));
