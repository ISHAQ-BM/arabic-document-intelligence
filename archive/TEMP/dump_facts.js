const fs = require("fs");
const ids = ["SRPJ_000601","SRPJ_000602","SRPJ_000620","SRPJ_000622","SRPJ_000792","SRPJ_000807","SRPJ_001000","SRPJ_001200","SRPJ_001400","SRPJ_001596","SRPJ_001600"];
const path = "Arabic_Judicial_Report_Package/generation_input.jsonl";
const lines = fs.readFileSync(path, "utf8").split(/\r?\n/);
const out = [];
for (const line of lines) {
  if (!line.trim()) continue;
  let o;
  try { o = JSON.parse(line); } catch (e) { continue; }
  if (!ids.includes(o.record_id)) continue;
  out.push("===== " + o.record_id + " =====");
  out.push("NAMED: " + (o.raw_facts_text_named || ""));
  out.push("RAW: " + (o.raw_facts_text || ""));
  out.push("");
}
fs.writeFileSync("TEMP/facts.txt", out.join("\n"), "utf8");
console.log("written", out.length);
