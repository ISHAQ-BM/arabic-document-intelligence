// Applies four source-fidelity fixes to reports_pj.json (CSV stays untouched).
const fs = require('fs');
const FILE = 'reports_pj.json';

const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const byId = new Map(data.records.map((r) => [r.id, r]));

const edits = {
  SRPJ_000601: [
    [
      'وقد استُرجعت المبالغ المالية لاحقًا وأُعيدت إلى الضحية.',
      'وقد استُرجعت لاحقًا المبالغ النقدية المسلوبة وأُعيدت إلى الضحية، أما المشروبات والسجائر التي أُجبرت على استهلاكها فلم تُستَرد.',
    ],
  ],
  SRPJ_000602: [
    [
      'اعترض المشتبه فيه والمدعو مراد لعروسي الضحية المدعوة ليلى بوخاري وزوجها، فدفعوهما إلى الأرض، وهدّدوها بالسلاح الأبيض، وقصّوا جزءًا من القلادة الذهبية التي كانت في عنقها',
      'اعترض المشتبه فيه والمدعو مراد لعروسي الضحية المدعو سفيان منصوري الذي كان برفقة زوجته، فدفعوهما إلى الأرض، وهدّدوه بالسلاح الأبيض، وقصّوا جزءًا من القلادة الذهبية التي كانت في عنقه',
    ],
    ['صور لإصابة الضحية ليلى بوخاري', 'صور لإصابة الضحية سفيان منصوري'],
  ],
  SRPJ_000627: [
    [
      '\nوخلال المحاكمة، أعاد المشتبه فيه وشركاؤه عن طريق عائلاتهم مبلغ 24.936 دينار جزائري إلى الضحية، الذي تنازل عن شكواه وطلب التخفيف.\n',
      '\n',
    ],
    ['\nـ مبلغ مالي قدره 24.936 دينار جزائري أُعيد إلى الضحية عن طريق عائلات المتهمين.', ''],
  ],
  SRPJ_000629: [
    [
      '\nوأنكر المشتبه فيه الاعتداء الجنسي، واعترف فقط بأنه ضرب الضحية مرة واحدة بسبب خلاف حول ثمن النقل.',
      '',
    ],
  ],
};

for (const [id, list] of Object.entries(edits)) {
  const rec = byId.get(id);
  if (!rec) throw new Error('missing record ' + id);
  for (const [from, to] of list) {
    const n = rec.report.split(from).length - 1;
    if (n !== 1) throw new Error(`${id}: expected 1 match, found ${n} for: ${from.slice(0, 60)}`);
    rec.report = rec.report.split(from).join(to);
  }
  if (rec.report.includes('\n\n\n')) throw new Error(id + ': triple newline');
}

fs.copyFileSync(FILE, FILE + '.bak.before_fix3');
fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n', 'utf8');

for (const id of Object.keys(edits)) {
  console.log('=====', id, '=====');
  console.log(byId.get(id).report);
}
