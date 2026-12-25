'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.resolve(__dirname,'../../..'));
const base='generation_inputs/expansion/',out=base+'swiss_enriched/',cats=['both','sr','pj'];
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const source=cats.flatMap(k=>read(base+'swiss_reviewed/input_'+k+'.json').records);
const bank=read('sources/algerian_entity_bank_v4_5_controlled_enrichment.json');
const geo=bank.administrative_geography.commune_catalogue.data;
const modules=bank.synthetic_report_enrichment.procedure_policy;
const allowed=new Set([...modules.sr_modules,...modules.pj_modules].map(m=>m.id));
const hash=v=>require('crypto').createHash('sha256').update(v).digest('hex');
const num=(s,n)=>parseInt(hash(s).slice(0,8),16)%n, pick=(s,a)=>a[num(s,a.length)];
const gen=r=>r[r.target_category.toLowerCase()+'_generation'];
// The reviewed sequence is pinned so contextual choices cannot slide onto a different input.
assert.equal(hash(source.map(r=>r.record_id).join('\n')),'43f2a04e59cb2fa7d3ec7a864f28cf623368d3d74e8d9810fe7464a7337e052f');
const custom={
  '783.X._':{profession:'تاجر',residence_commune:'فسديس'},
  '783.B._':{residence_commune:'عيون العصافير'},
  '783.A._':{marital_status_ar:'متزوج',children_count:3},
  '573.A._':{birth_commune:'بوعلام',marital_status_ar:'متزوج',children_count:2},
  '573.X._':{profession:'ميكانيكي'},
  '440.X._':{profession:'كهربائي',residence_commune:'حجاج'},
  '374.X._':{birth_commune:'سعيدة',residence_commune:'سيدي عمر'},
  '374.A._':{profession:'تاجر',marital_status_ar:'متزوج',children_count:1},
  '59.C._':{profession:'موظفة',residence_commune:'بوقطب'},
  '59.D._':{marital_status_ar:'متزوج',children_count:2,residence_commune:'الخيثر'},
  '59.X._':{profession:'ميكانيكي',birth_commune:'البيض'},
  '23.A._':{profession:'خياطة',marital_status_ar:'متزوجة',children_count:2,residence_commune:'الرمشي'}
};
const places=w=>geo.find(z=>z.arabic===w).dairas.flatMap(d=>d.communes.map(c=>c.arabic)).filter(x=>!/[()ـ]/.test(x));
const jobs={male:['موظف','تاجر','فلاح','ميكانيكي','عامل ورشة','عامل بناء','كهربائي','عامل يومي','عامل نقل','حرفي','نجار','عامل بمخبزة','عون إداري','تقني صيانة'],female:['موظفة','خياطة','تاجرة','عاملة بورشة','عون إداري','حرفية','بائعة','عاملة بمخبزة','موظفة بمؤسسة خاصة']};
const linked=new Set(source.filter(r=>r.incident_number||gen(r).keep_with_candidate).map(r=>r.candidate_id));
function profiles(r,i){
 const g=gen(r),w=g.geography.wilaya,loc=places(w),roles=g.people.map(p=>p.role).join(' ');
 const hints=[r.raw_facts_text,g.context_note,roles,g.companion_source?.raw_facts_text,g.related_source?.raw_facts_text].join(' ').toLowerCase();
 const family=/son amie|son ami |époux|mariage|veuf|veuve|conjugal|schwanger|verlob|wife|spouse|husband|partner|parent|family|mother|father|daughter|son_|children|child|couple|domestic|girlfriend|boyfriend|marri|divorc|sibling|marital|separat|famill|conjoint|concubin|marié|épou|enfants?|compagn[eo]|amant|maîtresse|fianc|frère|soeur|sépar|ehe|familie|freundin|lebens|kinder|sohn|mutter|vater|tochter|bruder|schwester|verheiratet|ledig|geschieden|moglie|marito|coniug|figli|conviv|sposat|widow|célibataire|veuv/.test(hints)||g.people.some(p=>p.relation||p.marital_status_ar||p.children_count!=null||p.children_minimum!=null);
 const mobile=/résid|italie|turquie|türkei|nigéria|albanie|niederland|france|kosovo|espagne|remote|courier|étrang|réside|wohn|adresse|international|fronti|hollande|ressortissant|travel|hors du pays|étrangère|ausland|wohnhaft|wohnsitz|wohnen|wohnte|domicil|résid|habita|étranger|abroad|residen|asyl|migrant|frontalier|estero|incarcer|détenu|sans abri|sans domicile|border|foreign|international|overseas|courier|lieferant|transporteur|remote_contact|immigration|prison|expuls|obdach|festen wohn/.test(hints);
 const work=/médecin-assistante|chauffeur|gérant|contrat de travail|enseignant|artisan|collaborateur|vendeuse|mécanicien|angestell|betrieb|arbeit|beruf|lehrling|ausbildung|arbeitslos|tätig|étudia|emploi|employ|ouvrier|activité|travail|chômage|rentier|apprenti|entreprise|lavor|disoccup|pension|unemployed|apprentice|occupation|student|jobless|employer|retired|profession|workplace|student|schüler|schülerin|étude|schulzeit|employé|scolari/.test(hints);
 return g.people.map(p=>{
  const age=p.age??p.possible_ages?.[0], key=i+'.'+p.code,s=r.candidate_id+'/'+p.code;
  const result={person_id:p.person_id,code:p.code,additions:{},basis:'synthetic_entity'};
  if(!p.name||p.minor_protected||p.minor||!(age>=18)||p.age_description||/unverified|disputed|approximate|undated/.test(p.age_basis)){
   return {...result,basis:'unchanged',render:'Keep reviewed role and age safeguards. Add no identifying detail.'};
  }
  const a=result.additions,f=p.gender==='female';
  if(custom[key])Object.assign(a,custom[key]);
  else if(linked.has(r.candidate_id)){
   // Fixed birthplace across related cases, even if the scene, age or occupation changes.
   const first=source.find(x=>(x.candidate_id===r.candidate_id||x.candidate_id===g.keep_with_candidate)&&gen(x).people.some(y=>y.code===p.code&&y.name===p.name));
   a.birth_commune=pick(p.name+p.code,places(gen(first).geography.wilaya));
   a.birth_wilaya=gen(first).geography.wilaya;
  }else{
   const occupational=/examiner|physician|ticket_seller|installer|purported_deputy|performer|patient|rheumatologist|surgeon|doctor|therapist|psych|clinic|medical|lawyer|nurse|surgeon|guard|police|officer|inspector|worker|sales|teacher|cashier|bank|professional|truck|mechanic|employee|proprietor|farmer|dealer|manager|director|employer|trainee|taxi|staff|agent|shop|official|owner|builder|coach_driver|bus_driver|bouncer|prison|inmate|incarcerat|delivery|trainer|security|controller|driver_courier|firefighter|chemist|minister|pastor|entrepreneur|soldier|paramedic|pharmacist|operator|waiter|cook|student|pupil|apprentice|retired|unemployed/.test(p.role);
   const support=/physician|rheumatologist|patient|doctor|lawyer|surgeon|therapist|officer|inspector|psycholog|physician|representative|expert/.test(p.role);
   if(!support&&!mobile&&num(s+'r',100)<57)a.residence_commune=pick(s+'res',loc);
   if(!support&&!work&&!occupational&&!p.profession&&!p.previous_profession&&!p.qualification&&!p.training_ar&&!p.education_ar&&age>=23&&age<=58&&num(s+'j',100)<56)a.profession=pick(s+'job',jobs[p.gender]);
   if(!support&&!family&&!p.later_family_status&&age>=24&&num(s+'m',100)<39){
    let married=age>=32||num(s+'f',3)===0;
    a.marital_status_ar=married?(f?'متزوجة':'متزوج'):(f?'عزباء':'أعزب');
    if(married&&num(s+'ch',4)!==0)a.children_count=1+num(s+'count',age>=36?3:2);
   }
   if(!Object.keys(a).length||num(s+'b',100)<30)a.birth_commune=pick(s+'birth',loc);
   if(support)result.render='Keep professional capacity in the foreground. Omit personal detail unless relevant.';
  }
  if(a.birth_commune)a.birth_wilaya??=w;
  if(a.residence_commune)a.residence_wilaya=w;
  result.render??=pick(s+'style',['Age in parentheses, then one relevant detail.','Introduce the role first. Use the name once with age or birth year.','Weave one or two attributes into the first mention.','Use a short apposition with age and occupation or residence.']);
  return result;
 });
}
// Context groups refer to the pinned reviewed sequence. These are investigative questions,
// never inferences of guilt, medical outcomes, recovered items, or completed tests.
function topic(i,r){
 const g=gen(r),t=r.sub_crime_type,roles=g.people.map(p=>p.role).join(' ');
 const at=(...ids)=>ids.includes(i),either=(...a)=>pick(r.record_id+'topic',a);
 if(g.accident){
  if(at(121))return 'التحقق من وضعية رخصة السياقة وظروف مغادرة مكان الحادث';
  if(at(24))return 'فصل معاينات حادث المرور عن ظروف الوفاة اللاحقة أثناء الاحتجاز';
  if(at(4,12))return 'التحقق من هوية من كان يقود المركبة وقت الحادث ومقارنة الروايات بشأنها';
  if(at(15,18,21,33,37,54,66,74,76,79,84,86,99,104,141))return 'ضبط تسلسل الوقائع بين الحادث والتبليغ عنه وظروف إجراء الفحوص أو تعذرها';
  if(at(103,143))return 'مقارنة ظروف الاصطدام المصرح بها بالمعطيات المادية للتحقق من شبهة التحايل';
  if(at(80,105,117))return 'التحقق من ظروف الحادث ومن الأفعال المنسوبة إلى كل طرف على حدة';
  if(at(69,78,81,115))return 'إعادة ترتيب المناورات السابقة للاصطدام والتحقق من ظروفها دون افتراض القصد';
  if(at(3,16,25,26,32,51,67,77,94,96,100,107,108,112,113))return 'تحديد اتجاه سير كل طرف ومراحل المناورة ومدى الرؤية عند وقوع الحادث';
  if(at(68))return 'التحقق من وضعية المركبة ووثائقها والتأمين عليها وقت الحادث';
  if(at(70,97))return 'التحقق من مدى أهلية السائق للقيادة وقت الحادث بالرجوع إلى المعطيات الطبية المتاحة';
  if(at(56,11,14,46,49))return 'ضبط ظروف الحادث بمعزل عن وقائع السياقة الأخرى الواردة في الملف';
  if(at(44,52,53,58,60,61,91,116))return 'تحديد مسار كل طرف والتحقق من حالة السائق المعني وقت الاصطدام';
  if(/flight|departure|nonreport|failure_to_identify/.test(t))return 'تحديد تسلسل الوقائع عقب الحادث وظروف مغادرة المكان وكيفية التبليغ عنه';
  if(/drug|alcohol|intoxicat/.test(t))return either('التحقق من حالة السائق وقت الحادث ومدى ارتباطها بوقوع الحادث','ضبط توقيت السياقة ومقارنته بالمعطيات المتوفرة عن حالة السائق');
  if(at(156,160,166,180,181,190,192,202,211,222,264,276,280,290,301,317,347,357,366,367,368,369,373,381,403,407,416,430,441,468,474,488,495,507,510,513))return either('ضبط تاريخ الحادث وظروفه وجمع الوثائق الطبية ذات الصلة به','مقارنة التصريحات حول ظروف الحادث بما توفر من وثائق تخص الإصابة');
  if(at(275,287,332,384,434,509))return 'التحقق من مدى انتباه السائق والعوامل التي يحتمل أن تكون قد أثرت عليه';
  if(at(157,258,303,340,469,514))return 'التحقق من حالة التجهيزات المعنية وتسلسل الوقائع التي سبقت الحادث';
  if(at(150,175,186,201,213,244,245,250,278,304,305,320,331,362,375,421,443,460))return either('معاينة حالة سطح الطريق ومدى الرؤية على المقطع المعني','التحقق من حالة الطريق والظروف التي كانت تسود المقطع وقت الحادث');
  if(at(171,182,216,247,286,307,319,327,336,352,353,363,375,382,425,491,512))return 'تحديد مسار المركبة المعنية وترتيب مراحل الحادث';
  if(at(158,212,271,317,328,345,359,387,435,463,480,508,518))return 'التحقق من وضعية الإشارات الضوئية بالنسبة لكل اتجاه وقت الحادث';
  if(at(189,191,196,217,230,283,395,501))return 'تحديد حركة كل طرف وظروف المناورة ومدى حصول تماس بين الأطراف';
  if(at(293,299,330,334,401,417,429,477,494))return 'مقارنة الروايات بشأن مسار كل طرف بما توفر من معطيات مادية';
  if(/pedestrian/.test(roles)&&!at(372))return either('تحديد موضع الراجل بالنسبة لمسار المركبة ومدى إمكانية رؤيته','معاينة مجال الرؤية وتحديد اتجاه حركة الراجل والمركبة قبل الحادث');
  if(/cyclist|scooter|moped|bike|two_wheel/.test(roles))return either('تحديد مسار الدراجة بالنسبة لباقي مستعملي الطريق قبل الحادث','التحقق من وضعية الدراجة واتجاه سيرها قبيل وقوع الحادث');
  if(/overtak/.test(roles+t))return 'معاينة الرؤية والإشارات الأفقية وتحديد مسار كل طرف أثناء التجاوز';
  if(/turning|reversing|entering|exiting|lane_chang/.test(roles))return 'تحديد مسار كل طرف قبل الشروع في المناورة وأثناءها';
  if(/rear_driver|following_driver|stopped_driver|middle_driver|lead_driver/.test(roles))return 'تحديد ترتيب المركبات والمسافات الفاصلة بينها قبل الاصطدام';
  return either('معاينة المقطع المعني وتحديد اتجاه السير قبل الحادث','ضبط تسلسل الوقائع وتحديد مسار المركبة قبل الحادث','التحقق من ظروف السير ومدى الرؤية بمكان الحادث','تحديد موقع الحادث بالنسبة إلى حافة الطريق واتجاه السير','الوقوف على وضعية الطريق والإشارات الموجودة بعين المكان');
 }
 if(r.target_category==='SR'){
  if(at(351))return 'تحديد ظروف توقف الدراجة وكيفية إبعادها عن مسار حركة المرور';
  if(at(326))return 'تحديد مسار الراجلة وموقع المركبة عند الاقتراب من ممر الراجلين';
  if(at(389))return 'التحقق من وضعية الإشارة الضوئية عند اجتياز التقاطع';
  if(at(511))return 'مطابقة بيانات قياس السرعة مع الحد المسموح به بالمقطع المعني';
  if(at(233,498))return 'التحقق من ظروف المناورة ومدى تأثيرها على حركة السير';
  return 'تحديد ترتيب المركبات والأروقة التي استعملت أثناء المناورة';
 }
 if(r.target_category==='BOTH'){
  if(at(22))return 'التحقق من وضعية رخصة السياقة وحالة السائق عند المراقبة';
  if(at(119))return 'فصل التحريات المتعلقة بمصدر المخدرات عن التحقق من ظروف السياقة';
  if(at(7,20,34,45))return 'تدوين الفحوص المنجزة بدقة وبيان ما تعذر إجراؤه وظروف ذلك';
  if(at(40,27,82,102,109,123,128,132,135,139,140,146,147))return 'التحقق من تسلسل الوقائع المرورية وتحديد دور كل طرف في الأفعال المبلغ عنها';
  if(at(50))return 'مقارنة تصريحات المعنيين بشأن هوية من كان يقود المركبة';
  if(at(118,124,125))return 'التحقق من صلة المركبة والأشخاص المعنيين بالواقعة المبلغ عنها';
  if(at(85,87,92,120,129))return 'التحقق من ظروف السياقة ومدى تعرض مستعملي الطريق للخطر';
  if(at(136,137,138,144))return 'مطابقة بيانات الهوية ووثائق السير مع المعلومات المتعلقة بالمركبة ومستعملها';
  if(at(122,127,130,131,133,134,142,145,148))return 'تتبع مسار التنقل والتحقق من صلة كل طرف بعملية النقل محل التحريات';
  return either('ضبط توقيت السياقة ومقارنته بتوقيت الفحوص الواردة في الملف','التحقق من حالة المعني أثناء السياقة في ضوء نتائج الفحوص المتوفرة');
 }
 if(at(825))return 'تلقي أقوال كل مريضة على حدة والتحقق من ظروف كل استشارة مع مراعاة السرية';
 if(at(777))return 'مراجعة حساب الإقامة بالفندق وتحديد المبلغ المتبقي دون تسديد';
 if(at(727,760))return 'التحقق من مصدر المواد المعنية وتتبع انتقالها بين الأطراف';
 if(at(860,924,948))return 'التحقق من طبيعة المواد المعنية والتمييز بين عمليات النقل المبلغ عنها والمشاريع غير المنجزة';
 if(at(547,689))return 'مقارنة نتائج رفع الآثار بمواقع العثور عليها والتحقق من صلتها بالواقعة';
 if(at(921))return 'معاينة منفذ الدخول إلى محل الحلويات وحصر المسروقات';
 if(at(595,673,746,750,850,895,902))return 'فحص كل واقعة على حدة وتحديد صلة الأشخاص المعنيين بها';
 if(at(642,720,889))return 'مقارنة أقوال الأطراف بشأن بداية النزاع وتسلسل الأفعال المنسوبة إلى كل منهم';
 if(at(681,749,795))return 'تحديد دور كل شخص والتحقق من ظروف الاستيلاء على الممتلكات أو محاولة الاستيلاء عليها';
 if(at(519,522))return 'معاينة موقع الحادث والتحقق من ظروف استغلال مسار التزلج وتدابير السلامة المتخذة';
 if(at(520,544,675,905))return 'معاينة موقع العمل والتحقق من ظروف تنفيذ الأشغال وتدابير الوقاية';
 if(at(552))return 'ضم المراسلة موضوع الشكوى إلى الملف والتحقق بصورة منفصلة من طبيعة المواد المضبوطة';
 if(at(745))return 'مراجعة ظروف تنفيذ المهمة وتتبع مصير المبلغ المالي موضوع التحريات';
 if(at(594,669,693,737,779))return 'التحقق من مضمون المادة محل البلاغ وظروف نسبتها إلى المعني';
 if(at(534,625,648,658,665,847))return 'التحقق من ظروف زراعة النباتات المعنية والأماكن المستعملة لهذا الغرض';
 if(at(539,576,867))return 'تتبع مسار الطرود والتحقق من بيانات الإرسال والاستلام';
 if(at(573,570,633,670,690,762,776,826,866,900,916,926))return 'التحقق من مسار التنقل والاتصالات المتعلقة بالعملية ودور كل شخص فيها';
 if(at(654,731,765,773,774,782,798,837,844,911))return 'مراجعة المستندات والتصريحات ذات الصلة بالوقائع والتحقق من تسلسلها';
 if(at(718,726,802,818))return 'معاينة موقع الحريق والبحث عن مصدر اندلاعه وظروفه';
 if(at(637,657,674,717,857))return 'التحقق من ظروف التدخل والأفعال المنسوبة إلى كل شخص على حدة';
 if(at(550,587,651,652,676,781,801,808,817,934,942))return 'ترتيب الوقائع حسب تواريخها وأماكنها وضبط قائمة المسروقات الخاصة بكل واقعة';
 if(at(563,719,884))return 'التحقق من ظروف الإكراه والتهديد وتسلسل الأفعال المبلغ عنها';
 if(at(571,605,607,616,699,901))return 'تحديد تسلسل التنقلات وظروف تقييد حرية الضحية ودور كل طرف';
 if(at(554,585,628,669,741,775,794,838,852,873,913,925,933)||t==='threats')return 'تحديد مضمون الأقوال المنسوبة إلى المعني وظروف صدورها ومن تلقاها';
 if(/sexual|child_abuse|domestic|partner/.test(t)||at(548,582,590,591,601,604,610,660,671,688,692,701,704,710,712,721,743,758,759,811,839,869,880,890,919))return either('ضبط توقيت الأفعال المبلغ عنها وظروفها مع مراعاة خصوصية الضحايا','جمع المعلومات المتعلقة بظروف الاعتداء المبلغ عنه مع مراعاة سرية أقوال المعنيين');
 if(/shoot|firearm|pistol|gun/.test(t)||at(560,579,583,688,763,827,830,898,940))return 'التحقق من ظروف استعمال السلاح وموقع كل طرف وقت الحادثة';
 if(/drug|heroin|cocaine/.test(t))return either('التحقق من مصدر المواد محل القضية والوجهة المخصصة لها','تحديد صلة المعنيين بالمواد المذكورة وظروف الحصول عليها','مراجعة الكميات الواردة في الملف ومسار تداولها','التحري عن مصدر المواد وتحديد دور كل شخص في الوقائع');
 if(/property|theft|burglary|robbery/.test(t))return either('حصر الممتلكات محل البلاغ والتحقق من ظروف الواقعة','مراجعة أوصاف الأغراض المعنية والتحقق من ملكيتها','تحديد كيفية وقوع الأفعال المبلغ عنها وحصر الأضرار المحتملة');
 if(/knife|stab/.test(t)||at(635,697,735,742,764,772,787,863,907,923,931))return 'تحديد ظروف استعمال السلاح الأبيض ودور كل طرف في الاعتداء';
 if(/deceased/.test(roles)||/fatal|homicide/.test(t))return 'ضبط تسلسل الوقائع السابقة للوفاة والتحقق من ظروفها';
 if(/injur|wound/.test(roles))return either('مقارنة أوصاف الإصابات بالتصريحات المتعلقة بكيفية وقوع الاعتداء','التحقق من ظروف تعرض الضحية للإصابة وتحديد دور كل طرف','جمع المعطيات المتعلقة بالإصابات وظروف حدوثها');
 return either('التحقق من الأفعال المنسوبة إلى كل طرف وظروف وقوعها','تحديد تسلسل الوقائع ودور كل شخص فيها','التحري عن ملابسات الواقعة ومقارنة المعلومات المتوفرة بشأنها','جمع المعلومات المتعلقة بمكان الوقائع وتوقيتها وأطرافها');
}
const demo={
 783:[
 ['PJ_INITIAL_INFORMATION','وصول عناصر الشرطة إلى مكان الاعتداء.','arrivée de la police'],
 ['PJ_HEARINGS','سماع عوني الأمن المصابين كل على حدة، وتلقي تصريحات زميلهما الذي تدخل لصد الاعتداء.'],
 ['PJ_PROSECUTOR_NOTIFICATION','إخطار السيد وكيل الجمهورية المختص إقليميًا بظروف الاعتداء.'],
 ['PJ_OPEN_INVESTIGATION','فتح تحقيق لتحديد ملابسات استعمال السلاح الأبيض عند مدخل الملهى.']],
 573:[
 ['PJ_INITIAL_INFORMATION','توقيف المعني ومرافقه أثناء انتظارهما تسلّم باقي المبلغ المتفق عليه.','verhaftet'],
 ['PJ_SEIZURE','حجز الطرود الأربعة والمبلغ المالي المعثور عليه داخل المركبة.','beschlagnahmt'],
 ['PJ_PROSECUTOR_NOTIFICATION','إخطار السيد وكيل الجمهورية المختص إقليميًا بالوقائع والمحجوزات.'],
 ['PJ_OPEN_INVESTIGATION','مواصلة التحريات لتحديد هوية الشخص الذي سلّم الدفعة الأولى والأشخاص الذين كان من المقرر أن يتسلّموا الطرود.']],
 440:[
 ['SR_SCENE_INSPECTION','معاينة ممر الراجلين وحالة الإنارة وتحديد موضع الصدم بالنسبة للرصيف.'],
 ['SR_HEARINGS','تدوين تصريحات السائق بشأن سرعة سيره وظروف رؤيته للراجل.'],
 ['SR_OPEN_INVESTIGATION','فتح تحقيق حول ظروف وقوع الحادث.']],
 374:[
 ['SR_SCENE_RESPONSE','تأمين المقطع المعني وتنظيم حركة المرور على مستوى رواق السير.'],
 ['SR_TECHNICAL_ASSISTANCE','الاستعانة بتقني حوادث المرور لمعاينة موضع الاصطدام والأضرار اللاحقة بالمركبة الأولى.'],
 ['SR_PROSECUTOR_NOTIFICATION','إخطار وكيل الجمهورية المختص إقليميًا بالحادث.'],
 ['SR_OPEN_INVESTIGATION','فتح تحقيق لتحديد ظروف اقتراب المركبة الثانية من الأولى والمسافة التي كانت تفصل بينهما.']],
 59:[
 ['SR_SCENE_RESPONSE','تأمين مكان الحادث وتنظيم حركة المرور في الاتجاهين.'],
 ['SR_TECHNICAL_ASSISTANCE','تحديد موضعي الاصطدامين رفقة تقني حوادث المرور ومعاينة الجزء الذي كانت تشغله السيارة المنقلبة من رواق التجاوز.'],
 ['SR_CIVIL_PROTECTION','التنسيق مع مصالح الحماية المدنية لإجلاء الجريحين إلى المؤسسة الاستشفائية.'],
 ['SR_MORGUE','تسخير الطبيب المناوب لمعاينة جثة المتوفاة وتسليم شهادة معاينة الوفاة.'],
 ['SR_PROSECUTOR_NOTIFICATION','إخطار السيد وكيل الجمهورية المختص إقليميًا بحصيلة الحادث وظروف وقوعه.'],
 ['SR_OPEN_INVESTIGATION','مباشرة التحقيق في ظروف الاصطدامين والتحقق من حالة سائق المركبة من نوع Volvo وقت الحادث.']],
 23:[
 ['PJ_INITIAL_INFORMATION','سحب رخصة السياقة تحت الاختبار من المعنية بعين المكان.','an Ort und Stelle ab'],
 ['PJ_EXPERTISE','اقتياد المعنية إلى المستشفى للفحص الطبي وأخذ عينات من الدم والبول.','zur Blut- und Urinabnahme'],
 ['PJ_PROSECUTOR_NOTIFICATION','إخطار وكيل الجمهورية المختص إقليميًا بنتيجة المراقبة.'],
 ['PJ_OPEN_INVESTIGATION','مباشرة التحريات لتحديد مصدر مادة الأمفيتامين وظروف وجودها داخل المركبة.']]
};
function procedures(r,i){
 const g=gen(r),s=r.record_id,style=g.report_style,brief=g.evidence_limits?.includes('brief_only');
 const roles=g.people.map(p=>p.role).join(' '),minor=g.people.some(p=>p.minor_protected);
 let a=[];
 const add=(id,strings)=>a.push([id,pick(s+id,strings)]);
 const notify=type=>add(type+'_PROSECUTOR_NOTIFICATION',['إخطار السيد وكيل الجمهورية المختص إقليميًا بالوقائع.','إحاطة وكيل الجمهورية المختص إقليميًا بظروف الواقعة.','موافاة النيابة المختصة بالمعلومات الأولية حول القضية.','إبلاغ النيابة المختصة إقليميًا بالمعطيات الأولية.']);
 const investigation=(type,goal)=>add(type+'_OPEN_INVESTIGATION',type==='PJ'?['فتح تحقيق قصد '+goal+'.','مباشرة التحريات من أجل '+goal+'.','الشروع في التحري قصد '+goal+'.'] : ['فتح تحقيق قصد '+goal+'.','مباشرة التحقيق من أجل '+goal+'.']);
 const goal=topic(i,r);
 if(demo[i])a=demo[i];
 else if(brief){
  add(g.accident?'SR_OPEN_INVESTIGATION':'PJ_OPEN_INVESTIGATION',[goal+'.']);
 }else if(g.accident){
  const fatal=/deceased/.test(roles)&&i!==24;
  const late=[156,160,166,180,181,190,192,202,211,222,264,276,280,290,301,317,347,357,366,369,381,403,407,416,430,441,468,474,488,495,507,510,513].includes(i);
  if(late&&!brief&&g.people.some(p=>p.role.includes('injured'))&&num(s+'files',3)!==0)
   add('SR_OPEN_INVESTIGATION',['ضم الوثائق الطبية المتوفرة إلى ملف الحادث.','جمع المستندات المتعلقة بالإصابة وإرفاقها بالمحضر.']);
  if(!late&&(fatal||num(s+'patrol',4)!==0))add('SR_SCENE_RESPONSE',[
    'تشكيل دورية والتنقل إلى مكان الحادث لتأمينه.','التنقل إلى عين المكان واتخاذ التدابير اللازمة لضمان سلامة مستعملي الطريق.',
    'تأمين محيط الحادث وتسهيل حركة المرور بالمكان.','توجيه دورية إلى موقع الحادث لاتخاذ التدابير الأولية.']);
  if(!late&&num(s+'tech',3)!==0&&!/معاينة|الوقوف على/.test(goal))add('SR_TECHNICAL_ASSISTANCE',[
   'الاستعانة بتقني حوادث المرور لمعاينة مكان الحادث.','إجراء المعاينات الميدانية رفقة تقني حوادث المرور.','إعداد رسم تخطيطي لمكان الحادث بالتنسيق مع تقني حوادث المرور.']);
  if(fatal||r.target_category==='BOTH'||num(s+'notice',5)===0)notify('SR');
  if(fatal&&!late&&[13,59,64,210,266,268,388,448,450].includes(i))
   add('SR_MORGUE',['تسخير الطبيب المناوب لمعاينة الجثة وتحرير شهادة معاينة الوفاة.','توجيه تسخيرة للطبيب المناوب قصد معاينة الوفاة والموافاة بالشهادة الطبية.']);
  if(!late&&[52,58,61,77,98,100,108,165,171,219,248,268,294,314,350,388,480].includes(i))
   add('SR_CIVIL_PROTECTION',['التنسيق مع مصالح الحماية المدنية لتسهيل عملية الإسعاف.','تسهيل تدخل فرق الإسعاف بالتنسيق مع مصالح الحماية المدنية.']);
  if(!fatal&&!minor&&/witness/.test(roles)&&g.people.length>=2)add('SR_HEARINGS',['سماع من عاين الحادث بشأن حركة المرور وقت وقوعه.','جمع تصريحات الشهود حول الظروف التي سبقت الحادث.']);
  if(/^(معاينة|تحديد|الوقوف)/.test(goal)&&!late)a.push(['SR_SCENE_INSPECTION',goal+'.']);
  else if(late&&a.some(k=>k[0]==='SR_OPEN_INVESTIGATION'))investigation('SR','ضبط ظروف وقوع الحادث وتسلسل مراحله');
  else investigation('SR',goal);
  if(a.length===1&&!late)add('SR_OPEN_INVESTIGATION',['جمع المعلومات الأولية وتحرير محضر بالواقعة.','تدوين ظروف وقوع الحادث في محضر.']);
 }else if(r.target_category==='SR'){
  add('SR_SCENE_INSPECTION',['تحديد موضع المخالفة المبلغ عنها بالنسبة إلى إشارات الطريق.','تدوين المعطيات المتعلقة بحركة السير وقت الواقعة.','معاينة خصائص المقطع المعني بحركة المرور.']);
  a.push(['SR_OPEN_INVESTIGATION',goal+'.']);
 }else{
  const both=r.target_category==='BOTH';
  const sensitive=minor||i===825||/sexual|child|partner|domestic/.test(r.sub_crime_type);
  const serious=/deceased|fatal|injured|homicide|weapon|gun|knife|shoot|robbery|assault/.test(roles+' '+r.sub_crime_type);
  if(num(s+'info',5)<2||g.people.length===1)add('PJ_INITIAL_INFORMATION',both?
   ['تدوين ظروف السير التي سبقت الواقعة.','تسجيل المعطيات الأولية المتعلقة بالمركبة وظروف سيرها.','ضبط مكان الواقعة المرورية وتوقيتها في المحضر.']:
   ['تدوين المعلومات الأولية المتعلقة بالقضية.','جمع المعطيات الأولية حول ظروف الواقعة.','تسجيل المعلومات المتوفرة عن الأطراف المعنية بالوقائع.']);
  if(serious||sensitive||both||num(s+'notice',2)===0)notify('PJ');
  if(!sensitive&&!/deceased|fatal|killed|dead|death|unknown|unidentified|denied|absent|unavailable|no (interview|hearing)|disputed|anonymous|homicide/i.test(roles+' '+g.context_note+' '+r.sub_crime_type)&&g.people.filter(p=>p.name&&!/doctor|remote|expert|supplier|reference|interpreter/.test(p.role)).length>=2&&num(s+'hearing',3)===0)
   add('PJ_HEARINGS',['تلقي تصريحات الأطراف الحاضرة كل على حدة.','تدوين أقوال المعنيين حول ظروف الواقعة.']);
  investigation('PJ',goal);
  if(a.length===1)a.unshift(['PJ_INITIAL_INFORMATION','تسجيل المعلومات الأولية حول الواقعة.']);
 }
 return a.map(([module_id,text_ar,anchor])=>{
  assert(allowed.has(module_id));const start=anchor?r.raw_facts_text.indexOf(anchor):-1;
  if(anchor)assert(start>=0);
  return {module_id:anchor?'SOURCE_ACTION':module_id,text_ar,provenance:anchor?'source_fact':'synthetic_procedure',...(anchor?{source_anchor:{start,end:start+anchor.length,text:anchor}}:{}),required_in_synthetic_draft:true};
 });
}
const totals={records:source.length,roles:0,enriched_adults:0,unchanged_roles:0,profiles_by_field:{},source_actions_in_plans:0,synthetic_actions:0,plan_sizes:{},by_class:{},records_without_added_personal_details:[],review_required:true};
const byIdentity=new Map(),plans=new Map(),all=new Map(),inc=(obj,k)=>obj[k]=(obj[k]||0)+1;
function validate(r,i){
 const g=gen(r),e=g.synthetic_enrichment;assert(e);
 const original=structuredClone(r);delete gen(original).synthetic_enrichment;assert.deepEqual(original,source[i]);
 assert.equal(e.profiles.length,g.people.length);assert(e.actions.length>0&&e.review_required);
 const texts=new Set();
 for(const [j,entry] of e.profiles.entries()){
  const p=g.people[j],a=entry.additions;
  assert.equal(entry.person_id,p.person_id);assert.equal(entry.code,p.code);totals.roles++;
  if(Object.keys(a).length){
   assert(p.name&&!p.minor_protected&&(p.age??p.possible_ages[0])>=18);
   for(const k of Object.keys(a)){assert(!(k in p),i+' '+k);inc(totals.profiles_by_field,k)}
   for(const t of ['birth','residence'])if(a[t+'_commune'])assert(places(a[t+'_wilaya']).includes(a[t+'_commune']),i+' '+a[t+'_commune']);
   if(a.children_count)assert(['متزوج','متزوجة'].includes(a.marital_status_ar));
   if(linked.has(r.candidate_id)){
     const k=[...[r.candidate_id,g.keep_with_candidate].filter(Boolean).sort(),p.name,p.code].join('/');
     if(byIdentity.has(k))assert.deepEqual(a,byIdentity.get(k));byIdentity.set(k,a);
   }
   totals.enriched_adults++;
  }else totals.unchanged_roles++;
 }
 if(!e.profiles.some(x=>Object.keys(x.additions).length))totals.records_without_added_personal_details.push(r.record_id);
 inc(totals.by_class,r.target_category);inc(totals.plan_sizes,e.actions.length);
 incPlan(plans,e.actions.map(a=>a.text_ar).join('\n'));
 for(const a of e.actions){
  assert(!texts.has(a.text_ar));texts.add(a.text_ar);
  if(a.provenance==='source_fact'){
   const x=a.source_anchor;assert.equal(r.raw_facts_text.slice(x.start,x.end),x.text);totals.source_actions_in_plans++;
  }else{
   assert.equal(a.provenance,'synthetic_procedure');assert(allowed.has(a.module_id));
   assert(!/توقيف|الوضع تحت النظر|تفتيش|حجز |اعتراف|غرز|خياطة|نسبة الكحول|جراحة|المادة الفعالة/.test(a.text_ar));
   if(/MORGUE/.test(a.module_id))assert(g.accident&&g.people.some(p=>p.role.includes('deceased'))&&i!==24);
   if(/HEARINGS/.test(a.module_id))assert(g.people.length>=2);
   if(/SCENE_RESPONSE|TECHNICAL_ASSISTANCE|CIVIL_PROTECTION/.test(a.module_id))assert(g.accident);
   totals.synthetic_actions++;
  }
 }
}
function incPlan(m,k){m.set(k,(m.get(k)||0)+1)}
for(const [i,src] of source.entries()){
 const r=structuredClone(src),g=gen(r);
 g.synthetic_enrichment={
   version:1,review_required:true,profile_basis:'Fictional additions only. Keep all source and reviewed profile fields. Use selected details naturally and omit conflicts.',
   profiles:profiles(r,i),actions:procedures(r,i),
   heading_ar:g.report_style==='PJ_LED'?'الإجراءات الأولية المتخذة':'الإجراءات المتخذة',
   instructions:'Synthetic draft mode only. Use the listed synthetic procedures plus all supported source actions once, even where the source actions are not repeated here. No extra measures or inferred results. The source and evidence limits take priority over this plan. Keep injuries and hospital destination concise in the narrative or casualty section, quantities in the inventory and laboratory results distinct from procedure. Never expand treatment into separate steps. No empty headings. Exclude later judicial and administrative outcomes.'
 };
 assert(!all.has(r.record_id));all.set(r.record_id,r);
}
const docs={};for(const k of cats){
 const records=[...all.values()].filter(r=>r.target_category===k.toUpperCase());
 docs['input_'+k+'.json']={schema:'swiss_enriched_v1',target_category:k.toUpperCase(),count:records.length,records};
}
const verify=process.argv.includes('--check');
let i=0;
for(const [file,doc] of Object.entries(docs)){
 const rows=verify?read(out+file):doc;
 assert.deepEqual(rows,doc);
 for(const r of rows.records)validate(r,i++);
}
assert.equal(i,949);
totals.distinct_procedure_plans=plans.size;totals.most_repeated_plan=Math.max(...plans.values());
totals.reviewed_snapshot_sha256=hash(JSON.stringify(source));totals.bank_version=bank.metadata.version;
if(verify)assert.deepEqual(read(out+'audit.json'),totals);
else{
 fs.mkdirSync(out,{recursive:true});
 for(const [file,doc] of Object.entries({...docs,'audit.json':totals}))fs.writeFileSync(out+file,JSON.stringify(doc,null,2)+'\n');
}
console.log(JSON.stringify(totals));
