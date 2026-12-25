// Builds a 809-record audit table: report <-> source link + rule-based error flags.
// Node only. No Python. Does not touch reports_pj.csv.
const fs = require("fs");

const AR = "[\\u0600-\\u06FF]";
const STOP = new Set(["من","في","على","إلى","عن","مع","داخل","عند","أمام","خلف","بعد","قبل","أثناء","خلال","الذي","التي","الذين","كان","كانت","قد","ثم","أو","و","أن","إن","لم","لا","ما","هو","هي","كما","حيث","بسبب","لدى","ضد","وهو","وهي","التابع","الكائن","البالغ","المقيم","بمهنة","ببلدية","بولاية","قرب","عندما","حين","يوم","سنة","شهر","الضحية","المشتبه","المتهم","الوقائع","واقعة","بتاريخ"]);

function cleanName(s) {
  const toks = s.trim().split(/\s+/);
  while (toks.length > 1 && STOP.has(toks[toks.length - 1])) toks.pop();
  if (STOP.has(toks[0])) return "";
  return toks.join(" ");
}
function namesAfter(text, kw) {
  const out = new Set();
  const re = new RegExp(kw + "\\s*(" + AR + "+(?:\\s+" + AR + "+){0,3})", "g");
  let m;
  while ((m = re.exec(text))) {
    const n = cleanName(m[1]);
    if (n && n.split(" ").length >= 2) out.add(n);
  }
  return out;
}
function reportNames(text, kwRe) {
  const out = new Set();
  let m;
  const re = new RegExp("(?:الضحية|المشتبه فيه|المشتبه فيها|المتهم|المتهمة)\\s+(?:المدعو|المدعوة|المدعى)\\s+(" + AR + "+(?:\\s+" + AR + "+){0,3})", "g");
  while ((m = re.exec(text))) {
    const n = cleanName(m[1]);
    if (n) out.add(n);
  }
  return out;
}

const CRIME = [
  { cn: "盗窃", ar: ["سرق", "سرقة", "استولى"] },
  { cn: "抢劫", ar: ["سلب", "استولى", "سرق"] },
  { cn: "抢夺", ar: ["سلب", "استولى"] },
  { cn: "诈骗", ar: ["نصب", "احتيال", "خدع", "إيهام", "ادعاء", "كاذب", "وهمي", "تزوير", "انتزاع"] },
  { cn: "故意伤害", ar: ["اعتداء", "ضرب", "جرح", "إصابة", "طعن"] },
  { cn: "故意杀人", ar: ["قتل", "قتل عمد", "وفاة", "جثة"] },
  { cn: "强奸", ar: ["اغتصاب", "اعتداء جنسي", "فعل فاحش", "جنسي", "مواقعة"] },
  { cn: "猥亵", ar: ["اعتداء جنسي", "فعل فاحش", "مخلة"] },
  { cn: "毒品", ar: ["مخدر", "ميثامفيتامين", "هيروين", "حشيش", "ترويج"] },
  { cn: "采伐", ar: ["قطع أشجار", "قطع"] },
  { cn: "盗伐", ar: ["قطع أشجار", "قطع"] },
  { cn: "盗掘", ar: ["نبش", "حفر", "تنقيب", "آثار"] },
  { cn: "赌场", ar: ["قمار", "قاعات"] },
  { cn: "赌博", ar: ["قمار", "رهان"] },
  { cn: "敲诈勒索", ar: ["ابتزاز", "تهديد"] },
  { cn: "非法拘禁", ar: ["احتجاز", "حجز الحرية", "حبس"] },
  { cn: "寻衅滋事", ar: ["إخلال", "شغب", "اعتداء"] },
  { cn: "枪支", ar: ["أسلحة", "بندقية", "مسدس", "سلاح ناري"] },
  { cn: "交通肇事", ar: ["حادث مرور", "اصطدام", "دهس", "سياقة"] },
  { cn: "危险驾驶", ar: ["كحول", "سياقة", "سائق"] },
  { cn: "贪污", ar: ["اختلاس", "تحويل"] },
  { cn: "受贿", ar: ["رشوة"] },
  { cn: "行贿", ar: ["رشوة"] },
  { cn: "侵占", ar: ["اختلاس", "استيلاء"] },
  { cn: "商标", ar: ["تقليد", "علامة"] },
  { cn: "卖淫", ar: ["بغاء", "دعارة"] },
  { cn: "拐卖", ar: ["اتجار بالبشر", "اختطاف"] },
  { cn: "放火", ar: ["حريق", "إضرام"] },
  { cn: "爆炸", ar: ["تفجير", "متفجرات"] },
  { cn: "妨害公务", ar: ["مقاومة", "عناصر الشرطة", "أمن"] },
  { cn: "走私", ar: ["تهريب"] },
  { cn: "狩猎", ar: ["صيد"] },
  { cn: "捕捞", ar: ["صيد"] },
  { cn: "污染", ar: ["تلوث", "بيئة"] },
  { cn: "采矿", ar: ["استخراج", "رمال"] },
  { cn: "吸收公众存款", ar: ["أموال", "استثمار"] },
  { cn: "非法经营", ar: ["نشاط غير قانوني", "اتجار"] },
];

function parseSourceAmounts(text) {
  const out = [];
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(万)?\s*元/g;
  let m;
  while ((m = re.exec(text))) {
    let v = parseFloat(m[1].replace(/,/g, ""));
    if (!isFinite(v)) continue;
    if (m[2]) v *= 10000;
    out.push({ raw: m[0], yuan: v, dzd: v * 20.78 });
  }
  return out;
}
function toDate(d) { const [dd, mm, yy] = d.split("/").map(Number); return Date.UTC(yy, mm - 1, dd); }
function nearAnyDate(d, set) { const t = toDate(d); for (const s of set) if (Math.abs(toDate(s) - t) <= 86400000) return true; return false; }
function parseReportAmounts(text) {
  const out = [];
  const re = /(\d[\d.,]*)\s*دينار/g;
  let m;
  while ((m = re.exec(text))) {
    const s = m[1].replace(/[.,]$/, "");
    let v;
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) v = parseFloat(s.replace(/\./g, ""));
    else if (/^\d+,\d+$/.test(s)) v = parseFloat(s.replace(",", "."));
    else if (/^\d{1,3}(,\d{3})+$/.test(s)) v = parseFloat(s.replace(/,/g, ""));
    else v = parseFloat(s.replace(/,/g, ""));
    if (isFinite(v)) out.push({ raw: m[0], v });
  }
  return out;
}
function parseSourceDates(text) {
  const out = new Set();
  let m;
  const reRange = /(\d{4})年(\d{1,2})月(\d{1,2})日至(\d{1,2})日/g;
  while ((m = reRange.exec(text))) out.add(`${String(m[4]).padStart(2, "0")}/${String(m[2]).padStart(2, "0")}/${m[1]}`);
  const re = /(\d{4})年(\d{1,2})月(\d{1,2})日/g;
  while ((m = re.exec(text))) out.add(`${String(m[3]).padStart(2, "0")}/${String(m[2]).padStart(2, "0")}/${m[1]}`);
  const re2 = /(\d{4})-(\d{2})-(\d{2})/g;
  while ((m = re2.exec(text))) out.add(`${m[3]}/${m[2]}/${m[1]}`);
  return out;
}
function parseReportDates(text) {
  const out = new Set();
  let m;
  const re = /(\d{1,2})\/(\d{1,2})\/(\d{4})/g;
  while ((m = re.exec(text))) out.add(`${String(m[1]).padStart(2, "0")}/${String(m[2]).padStart(2, "0")}/${m[3]}`);
  return out;
}

const records = JSON.parse(fs.readFileSync("reports_pj.json", "utf8")).records;
const accMap = JSON.parse(fs.readFileSync("acc_map.json", "utf8").replace(/^\uFEFF/, ""));
const src = new Map();
const srcLine = new Map();
{
  const lines = fs.readFileSync("Arabic_Judicial_Report_Package/generation_input.jsonl", "utf8").split(/\r?\n/);
  for (let n = 0; n < lines.length; n++) {
    if (!lines[n].trim()) continue;
    let o;
    try { o = JSON.parse(lines[n]); } catch (e) { continue; }
    src.set(o.record_id, o);
    srcLine.set(o.record_id, n + 1);
  }
}

const MANUAL = new Set(["SRPJ_000601","SRPJ_000602","SRPJ_000620","SRPJ_000622","SRPJ_000627","SRPJ_000629","SRPJ_000792","SRPJ_000807","SRPJ_000810","SRPJ_000811","SRPJ_000827","SRPJ_001000","SRPJ_001200","SRPJ_001400","SRPJ_001596","SRPJ_001600","SRPJ_000813","SRPJ_000816","SRPJ_000819","SRPJ_000821","SRPJ_000823","SRPJ_000829","SRPJ_000833","SRPJ_000836","SRPJ_000841","SRPJ_000849","SRPJ_000851","SRPJ_000852","SRPJ_000858","SRPJ_000859","SRPJ_000861","SRPJ_000863","SRPJ_000865","SRPJ_000870","SRPJ_000871","SRPJ_000872","SRPJ_000875","SRPJ_000878","SRPJ_000882","SRPJ_000884","SRPJ_000885","SRPJ_000889","SRPJ_000903","SRPJ_000904","SRPJ_000908","SRPJ_000920","SRPJ_000922","SRPJ_000925","SRPJ_000926","SRPJ_000927","SRPJ_000930","SRPJ_000934","SRPJ_000935","SRPJ_000936","SRPJ_000937","SRPJ_000938","SRPJ_000941","SRPJ_000944","SRPJ_000945","SRPJ_000951","SRPJ_000952","SRPJ_000954","SRPJ_000957","SRPJ_000958","SRPJ_000961","SRPJ_000962","SRPJ_000963","SRPJ_000964","SRPJ_000965","SRPJ_000966","SRPJ_000983","SRPJ_000999","SRPJ_001001","SRPJ_001003","SRPJ_001007","SRPJ_001009","SRPJ_001011","SRPJ_001015","SRPJ_001021","SRPJ_001026","SRPJ_001033","SRPJ_001035","SRPJ_001036","SRPJ_001042","SRPJ_001047","SRPJ_001050","SRPJ_001051","SRPJ_001077","SRPJ_001079","SRPJ_001080","SRPJ_001094","SRPJ_001099","SRPJ_001113","SRPJ_001114","SRPJ_001115","SRPJ_001136","SRPJ_001144","SRPJ_001147","SRPJ_001157","SRPJ_001173","SRPJ_001174","SRPJ_001175","SRPJ_001176","SRPJ_001183","SRPJ_001185","SRPJ_001186","SRPJ_001188","SRPJ_001190","SRPJ_001191","SRPJ_001197","SRPJ_001199","SRPJ_001205","SRPJ_001213","SRPJ_001222","SRPJ_001226","SRPJ_001228","SRPJ_001242","SRPJ_001258","SRPJ_001260","SRPJ_001261","SRPJ_001262","SRPJ_001274","SRPJ_001276","SRPJ_001286","SRPJ_001301","SRPJ_001303","SRPJ_001305","SRPJ_001310","SRPJ_001311","SRPJ_001313","SRPJ_001316","SRPJ_001317","SRPJ_001320","SRPJ_001322","SRPJ_001324","SRPJ_001327","SRPJ_001330","SRPJ_001333","SRPJ_001335","SRPJ_001336","SRPJ_001342","SRPJ_001350","SRPJ_001353","SRPJ_001354","SRPJ_001359","SRPJ_001364","SRPJ_001369","SRPJ_001375","SRPJ_001377","SRPJ_001390","SRPJ_001395","SRPJ_001402","SRPJ_001419","SRPJ_001434","SRPJ_001455","SRPJ_001461","SRPJ_001504","SRPJ_001506","SRPJ_001513","SRPJ_001517","SRPJ_001518","SRPJ_001525","SRPJ_001527","SRPJ_001528","SRPJ_001531","SRPJ_001535","SRPJ_001540","SRPJ_001541","SRPJ_001543","SRPJ_001549","SRPJ_001550","SRPJ_001556","SRPJ_001559","SRPJ_001568","SRPJ_001572","SRPJ_001580","SRPJ_001595","SRPJ_000867","SRPJ_000907","SRPJ_000981","SRPJ_001126","SRPJ_001139","SRPJ_001155","SRPJ_001297","SRPJ_001314","SRPJ_001415","SRPJ_001566","SRPJ_001567"]);

// duplicate titles
const titleCount = {};
for (const r of records) {
  const t = r.report.split("\n")[0].trim();
  titleCount[t] = (titleCount[t] || 0) + 1;
}

const rows = [];
for (const rec of records) {
  const s = src.get(rec.id);
  const text = rec.report;
  const title = text.split("\n")[0].trim();
  const flags = [];
  const add = (code, label, detail) => flags.push({ code, label, detail: detail || "" });

  if (!s) {
    add("link", "لا مصدر مطابق", "record_id غير موجود في generation_input.jsonl");
    rows.push({ id: rec.id, cat: "", src_cat: "", src_line: null, title, flags, manual: MANUAL.has(rec.id) });
    continue;
  }
  const named = s.raw_facts_text_named || "";
  const raw = s.raw_facts_text || "";
  const sourceAll = named + "\n" + raw;
  const cats = accMap[rec.id] || [];
  const srcCat = cats.join("/") || s.sub_crime_type || "";

  // 1. wrong crime
  if (cats.length) {
    const terms = new Set();
    for (const c of cats) {
      for (const e of CRIME) if (c.includes(e.cn)) e.ar.forEach((a) => terms.add(a));
    }
    if (terms.size) {
      const hit = [...terms].some((a) => title.includes(a) || text.includes(a));
      if (!hit) add("crime", "تغيير الجريمة", `جريمة المصدر: ${cats.join("، ")} — لا يوجد مقابل عربي لها في التقرير`);
    }
  }

  // 2. roles
  const srcVictims = namesAfter(named, "被害人");
  const srcDefs = namesAfter(named, "被告人");
  const before = (i) => text.slice(Math.max(0, i - 28), i);
  for (const n of srcVictims) {
    let i = -1;
    while ((i = text.indexOf(n, i + 1)) >= 0) {
      if (/(?:المشتبه فيه|المشتبه فيها|المتهم|المتهمة|الجاني)\s*(?:المدعو|المدعوة|المدعى)?\s*$/.test(before(i))) { add("roles", "خلط الأدوار", `«${n}» ضحية في المصدر ووُضع مشتبهًا فيه`); break; }
    }
  }
  for (const n of srcDefs) {
    let i = -1;
    while ((i = text.indexOf(n, i + 1)) >= 0) {
      if (/الضحية\s*(?:المدعو|المدعوة|المدعى)?\s*$/.test(before(i))) { add("roles", "خلط الأدوار", `«${n}» متهم في المصدر ووُضع ضحية`); break; }
    }
  }

  // 3. dates
  // A date counts as usable for the incident only if at least one of its
  // occurrences in the source is outside an interrogation/exclusion context.
  const cnList = (d) => { const [dd, mm, yy] = d.split("/"); return [`${yy}年${Number(mm)}月${Number(dd)}日`]; };
  // One definition for both rules: a date is procedural when every occurrence of
  // it in the source sits in an interrogation or evidence context.
  const PROCEDURAL = /讯问笔录|讯问|笔录|排除/;
  const isProcedural = (d) => {
    let seen = false;
    for (const form of cnList(d)) {
      let i = -1;
      while ((i = named.indexOf(form, i + 1)) >= 0) {
        seen = true;
        const ctx = named.slice(Math.max(0, i - 30), i + 30);
        if (!PROCEDURAL.test(ctx)) return false;
      }
    }
    return seen;
  };
  const srcDates = parseSourceDates(named);
  const usableDates = new Set([...srcDates].filter((d) => !isProcedural(d)));
  const repDates = parseReportDates(text);
  for (const d of repDates) if (!nearAnyDate(d, srcDates)) add("date", "خطأ زمني", `التاريخ ${d} غير موجود في المصدر`);
  if (usableDates.size && repDates.size === 0) add("date", "تاريخ ناقص", `التقرير لا يذكر أي تاريخ (المصدر: ${[...usableDates].slice(0, 4).join("، ")})`);

  // 3b. interrogation date turned into incident
  for (const d of repDates) {
    if (isProcedural(d)) add("courtdate", "تاريخ إجراء قضائي", `التاريخ ${d} ورد في المصدر في سياق استجواب أو إجراء قضائي`);
  }

  // 4. missing incident
  // Numbered items inside the evidence section are evidence, not incidents.
  const evIdx = named.search(/认定上述事实的证据|上述事实，?有以下证据|为支持上述指控|以下证据证实|上述事实有下列证据/);
  const factScope = evIdx > 100 ? named.slice(0, evIdx) : named;
  const sents = factScope.split(/[。；\n]/);
  const EV = /证言|笔录|鉴定|供述|清单|决定书|通知书|照片|光盘|户籍|抓获说明|辨认|证据/;
  const numbered = sents.filter((sn) => /^\s*\d{1,2}[、.]/.test(sn) && !EV.test(sn) && /窜至|盗|抢|劫|贩卖|出售|运输|种植|砍|采伐|猥亵|强奸|殴打|持刀|进入|销售|购买|出租|骗取|勒索/.test(sn)).length;
  const listed = (text.match(/^\s*\d{1,2}\)/gm) || []).length;
  const repIncidents = Math.max(listed, repDates.size, 1);
  if (numbered >= 2 && repIncidents < numbered) add("incident", "حذف واقعة", `المصدر يعدد ${numbered} وقائع والتقرير يذكر ${repIncidents}`);

  // 5. money
  const srcAmts = parseSourceAmounts(named);
  const repVals = parseReportAmounts(text).map((a) => a.v);
  const missingAmts = [];
  for (const a of srcAmts) {
    if (a.yuan < 300) continue;
    const idx = named.indexOf(a.raw);
    const ctx = named.slice(Math.max(0, idx - 14), idx + a.raw.length + 10);
    if (!/抢走|抢夺|抢劫|盗得|盗窃|窃得|勒索|敲诈|骗取|诈骗|赔偿|损失|劫取|索要|收受|获利/.test(ctx)) continue;
    const ok = repVals.some((v) => Math.abs(v - a.dzd) <= Math.max(2, a.dzd * 0.005));
    if (!ok) missingAmts.push(`${Math.round(a.dzd)} دج (${a.raw})`);
  }
  if (missingAmts.length) add("money", "خطأ مالي", `مبالغ المصدر غير مطابقة: ${missingAmts.slice(0, 5).join("، ")}${missingAmts.length > 5 ? "…" : ""}`);

  // 6. invented procedure
  const proc = [
    ["إخطار السيد وكيل الجمهورية", "إخطار وكيل الجمهورية", /通知|告知|检察院|公诉/],
    ["تسخير الطبيب الشرعي", "تسخير الطبيب الشرعي", /鉴定|法医|尸体/],
    ["حجز الأغراض", "حجز الأغراض", /扣押|提取|查获|搜查/],
    ["توقيف المشتبه فيه في عين المكان", "توقيف في عين المكان", /抓获|当场/],
    ["استدعاء المشتبه فيه", "استدعاء المشتبه فيه", /传唤|通知/],
    ["توقيف بقية المتورطين", "توقيف بقية المتورطين", null],
  ];
  for (const [phrase, label, support] of proc) {
    if (!text.includes(phrase)) continue;
    if (!support || !support.test(sourceAll)) add("procedure", "إجراء غير مثبت", label);
  }
  if (/مواصلة التحريات/.test(text)) add("procedure", "إجراء غير مثبت", "مواصلة التحريات لكشف الامتدادات");

  // 7. unsupported demographics
  const demo = [];
  if (/من مواليد/.test(text)) demo.push("مكان الميلاد");
  if (/البالغ من العمر/.test(text)) demo.push("العمر");
  if (/بمهنة/.test(text)) demo.push("المهنة");
  if (demo.length && !/出生|年龄|职业|岁/.test(sourceAll)) add("demo", "بيانات غير مثبتة", `المصدر لا يذكر: ${demo.join("، ")}`);

  // 8. title
  if (/\d/.test(title)) add("title", "مشكلة في العنوان", "العنوان يحتوي أرقامًا");
  if (title.length > 60) add("title", "مشكلة في العنوان", `العنوان طويل (${title.length} حرفًا)`);
  if (titleCount[title] > 1) add("title", "مشكلة في العنوان", `عنوان مكرر ${titleCount[title]} مرات`);
  if (/على الطريق العام/.test(title) && !/公路|马路|街道|路口|路边/.test(sourceAll)) add("title", "مشكلة في العنوان", "العنوان يذكر «على الطريق العام» والمصدر لا يذكر طريقًا");
  if (/\bضبط|ضبط /.test(title) && !/查获|扣押|缴获/.test(sourceAll)) add("title", "مشكلة في العنوان", "العنوان يقول «ضبط» والمصدر لا يذكر ضبطًا");
  if (/بيع|تسليم/.test(title) && !/贩卖|出售|交易|交付|卖给/.test(sourceAll)) add("title", "مشكلة في العنوان", "العنوان يقول بيع/تسليم والمصدر لا يذكر ذلك");

  rows.push({ id: rec.id, cat: s.target_category, src_cat: srcCat, src_line: srcLine.get(rec.id), title, flags, manual: MANUAL.has(rec.id) });
}

// CSV
const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
const header = ["id","category","source_crime","source_jsonl_line","title","error_count","errors","details","manual_rebuilt"];
const lines = [header.join(",")];
for (const r of rows) {
  const labels = [...new Set(r.flags.map((f) => f.label))];
  const details = r.flags.map((f) => (f.detail ? f.label + ": " + f.detail : f.label));
  lines.push([q(r.id), q(r.cat), q(r.src_cat), r.src_line == null ? "" : r.src_line, q(r.title), r.flags.length, q(labels.join("; ")), q(details.join(" | ")), q(r.manual ? "yes" : "no")].join(","));
}
fs.writeFileSync("audit_report_809.csv", "\uFEFF" + lines.join("\r\n") + "\r\n", "utf8");

const byCode = {};
for (const r of rows) {
  const seen = new Set();
  for (const f of r.flags) {
    if (seen.has(f.code)) continue;
    seen.add(f.code);
    byCode[f.code] = (byCode[f.code] || 0) + 1;
  }
}
fs.writeFileSync("audit_report_809.json", JSON.stringify({
  generated_from: ["reports_pj.json", "Arabic_Judicial_Report_Package/generation_input.jsonl"],
  records: rows.length,
  clean: rows.filter((r) => r.flags.length === 0).length,
  flagged: rows.filter((r) => r.flags.length > 0).length,
  by_code: byCode,
  rows,
}, null, 1), "utf8");

console.log("records", rows.length, "clean", rows.filter((r) => r.flags.length === 0).length, "flagged", rows.filter((r) => r.flags.length > 0).length);
console.log("by_code", JSON.stringify(byCode, null, 1));
const titleDup = rows.filter((r) => r.flags.some((f) => f.code === "title" && /مكرر/.test(f.detail))).length;
console.log("dup-title rows", titleDup);
console.log("sample", JSON.stringify(rows[0], null, 1));
