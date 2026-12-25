'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DuckDBInstance}=require('@duckdb/node-api');
process.chdir(path.resolve(__dirname,'../../..'));
const out='generation_inputs/expansion/',bank=require('../../../sources/algerian_entity_bank_v4_5_controlled_enrichment.json');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const lines=async function*(f){
 const stream=fs.createReadStream(f);const input=require('node:readline').createInterface({input:stream,crlfDelay:Infinity});
 for await(const line of input)if(line.trim())yield JSON.parse(line)
};
const count=(a,k)=>a[k]=(a[k]||0)+1;
const stats={reserved:{},china:{files:{},reasons:{},eligible:{}},swiss:{languages:{},areas:{},sections:{},reasons:{},eligible:{}},outputs:{}};
const prior=new Set(),priorParts=new Set(),seen=new Set(),bags=new Map();
const canon=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu,'');
const clauses=s=>s.split(/[，,。；;\n]/).map(canon).filter(x=>x.length>=18);
function reserve(s){prior.add(hash(canon(s)));for(let x of clauses(s))priorParts.add(x)}
const incident=s=>s.replace(/^[^。！\n]{0,55}?(?:指控|经审理查明|审理查明|经查明|本院查明)[：:，,\s]*/,'').trim();
const courtZH=/公诉|检察|证据|刑事责任|法律责任|责任认定|事故责任|民事|刑事拘留|逮捕|取保候审|刑事附带|公诉机关认为|公诉机关针对|为证实|为证明|认为被告人|庭审|本院|追究.{0,12}刑事责任|刑法第|量刑|刑事判决|判处|有期徒刑|起诉书|当庭|法院|上述事实|上述指控|证据如下|公诉人|检察院|审理|依法惩处|意见书等|下列证据|建议|被告人.{0,7}辩称|证据.{0,6}证实|证据有|道路交通事故认定书认定|负.{0,13}责任|承担.{0,12}责任|赔偿|赔付|谅解|调解|和解|缓刑|前科|释放证明|判决|审判|法庭|起诉|诉讼|指控|裁定|检察机关|卷宗|证实上述|刑满释放|被判|依法判|犯.{1,12}罪|累犯|证人.{0,20}证言|提请|法律规定|附带民事|书证|物证照片|辩护人|罪名|认罪|判刑/;
function zhSegments(raw){
 const kept=[];let filtered=false;
 for(let x of raw.matchAll(/[^。！？\n]+[。！？]?/gu)){
 let s=incident(x[0]);if(!s)continue;
 if(courtZH.test(s)||s.length<7){filtered=true;continue}
 kept.push({section:'fact',start:x.index+x[0].indexOf(s),text:s})
 }
 return {kept,filtered}
}
const zhTypes=[
 ['theft',/盗窃/,/窃取|盗走|盗得|偷走|窃得|盗窃|偷盗/],['assault',/故意伤害/,/殴打|打伤|刺伤|砍伤|打击|拳打|持刀|击打|打了|捅伤|踢打/],
 ['robbery',/抢劫|抢夺/,/抢走|抢得|抢劫|抢夺|劫取/],['fraud',/诈骗/,/骗取|骗得|骗走|诈骗/],['drugs',/毒品|吸毒/,/吸食|冰毒|海洛因|甲基苯丙胺|大麻/],
 ['damage',/毁坏财物/,/砸|毁坏|损坏/],['abduction',/拘禁|绑架/,/限制|拘禁|控制|绑架/],['fire',/放火|失火/,/引燃|点燃|起火|燃烧|火灾/],
 ['weapons',/枪支|弹药/,/枪支|猎枪|气枪|手枪|弹药/],['homicide',/故意杀人/,/杀害|刺|捅|砍|掐|勒|死亡/],['extortion',/敲诈勒索/,/勒索|威胁|索要/],
 ['gambling',/赌场|赌博/,/赌博|赌资|抽头/],['forgery',/伪造|变造/,/伪造|变造|假证/],['public_order',/聚众斗殴|寻衅滋事/,/殴打|打架|砸|斗殴/],['bribery',/受贿|行贿/,/收受|贿赂|好处费/]
];
const crashZH=/撞|碰擦|刮擦|相碰|侧翻|翻车|翻入|碾压|倾翻|坠入|冲出|摔倒|翻倒|追尾|剐蹭|碰刮/;
const mixedZH=[['flight',/逃逸|逃离.{0,6}现场|驾车逃跑|弃车逃|逃离事故/],['alcohol',/醉酒|酒后驾|饮酒后|酒后无证|酒后持|酒后骑/],['drugs',/吸食.{0,12}毒|毒驾|海洛因|冰毒/],['false_documents',/伪造|变造|套牌|假牌|冒用|顶替|顶包/],['unlicensed',/无证驾|无证酒|未取得.{0,8}驾驶|未依法取得.{0,8}驾驶|吊销|未获得.{0,6}驾驶/],['wrong_way',/逆向行驶|逆行|逆向驾驶/],['evading_control',/冲卡|逃避检查|抗拒检查|强行冲/],['hazardous_goods',/液化石油气|运输汽油|运输柴油|危险化学品/]];
function zhClass(s,a,full){
 let accident=crashZH.test(s),road=/驾驶|驾车|行驶|骑.{0,6}车/.test(s),t=/交通肇事|危险驾驶/.test(a);
 if(!t){
 if(accident&&road||/交通事故|交警|酒后驾|醉酒驾|交通肇事|交通警察|收费站.{0,20}查获/.test(s))return;
 let k=zhTypes.find(([,l,e])=>l.test(a)&&e.test(s));return k&&['PJ',k[0],false]
 }
 if(!road||/逃逸|逃离|酒后|醉酒|无证|顶替|吸毒|毒驾/.test(full)&&!/逃逸|逃离|酒后|醉酒|无证|顶替|吸毒|毒驾/.test(s))return;
 let extra=mixedZH.filter(([,x])=>x.test(s)).map(([k])=>k);
 if(accident&&extra.length)return ['BOTH',extra[0],true,extra];
 if(!accident&&extra.length&&/查获|拦截|查处|检查|查扣/.test(s)&&/醉酒|酒后|酒精|乙醇|毒品|伪造|冲卡|危险化学品/.test(s))return ['BOTH','control_'+extra[0],false,extra];
 if(accident&&a==='[交通肇事]'&&/受伤|死亡|重伤|轻伤|损坏/.test(s)&&!/逃|酒|毒|无证|驾驶资格|逆行|套用|伪|假牌|驾驶证|冒名|未取得|自首后/.test(s)){
 let k=[['pedestrian',/行人|步行/],['electric_cycle',/电动/],['motorcycle',/摩托/],['bicycle',/自行车/],['tractor',/拖拉机/],['bus',/客车|公交/],['truck',/货车|重型/],['single_vehicle',/侧翻|翻车|冲出/]].find(([,r])=>r.test(s));
 return ['SR',k?.[0]||'collision',true]
 }
}
function sample(source,cat,kind,key,data){
 const meta=stats[source];count(meta.eligible,cat+'/'+kind);
 const bucket=[source,cat,kind].join('/');let b=bags.get(bucket);if(!b){b={n:0,rows:[]};bags.set(bucket,b)}
 let limit=source==='swiss'?500:cat==='SR'?400:cat==='PJ'?240:320;
 let slot=b.n<limit?b.n:parseInt(key.slice(0,12),16)%(b.n+1);b.n++;if(slot<limit)b.rows[slot]=data
}
async function china(){
 const db=await(await DuckDBInstance.create(':memory:')).connect();
 await db.run("SET threads=1;SET memory_limit='768MB'");
 const reasons=stats.china.reasons;
 for(let file of fs.readdirSync('sources/data').filter(f=>f.endsWith('.parquet')).sort((a,b)=>+!a.includes('train')- +!b.includes('train')||a.localeCompare(b))){
 if(!/^[\w.-]+$/.test(file))throw Error(file);
 let rows=0;
 const stream=await db.stream("select fact,accusation::varchar,file_row_number from read_parquet('sources/data/"+file+"',file_row_number=true)");
 for await(const chunk of stream)for(let [raw,a,row] of chunk.getRows()){
 rows++;
 if(!raw||raw.length<100||raw.length>2400){count(reasons,'length');continue}
 if(!/交通肇事|危险驾驶/.test(a)&&!zhTypes.some(([,x])=>x.test(a))){count(reasons,'outside_scope');continue}
 if(prior.has(hash(canon(raw)))){count(reasons,'prior');continue}
 const {kept,filtered}=zhSegments(raw);let s=kept.map(x=>x.text).join('\n');
 if(s.length<95||!/\d{4}年/.test(s)||!/[某×X]/.test(s)||s.length>1700){count(reasons,'weak_context');continue}
 const cls=zhClass(s,a,raw);if(!cls){count(reasons,'ambiguous_class');continue}
 if(clauses(s).some(x=>priorParts.has(x))){count(reasons,'prior_clause');continue}
 let key=hash(canon(s));if(seen.has(key)){count(reasons,'duplicate');continue}seen.add(key);
 sample('china',cls[0],cls[1],key,{raw,kept,filtered,cls,key,lang:'zh-CN',file:'sources/data/'+file,row:Number(row),split:file.split('-')[0]})
 }
 stats.china.files[file]=rows;console.log(file,rows)
 }
 db.closeSync()
}

const previousTexts=[];
async function exclude(){
 let n=0;for await(let r of lines('sources/generation_input.jsonl')){reserve(r.raw_facts_text);previousTexts.push(r.raw_facts_text);n++}
 stats.reserved.original=n;
 for(let f of ['generation_inputs/input_sr.json','generation_inputs/input_pj.json','generation_inputs/input_both.json','audits/pending_inputs.json']){
 const records=read(f).records;stats.reserved[f]=records.length;
 for(let r of records)if(!prior.has(hash(canon(r.raw_facts_text))))throw Error('missing previous '+r.record_id)
 }
 stats.reserved.distinct=prior.size
}
async function start(){
 await exclude();
 const cache=out+'tools/china.tmp.json';
 if(process.argv.includes('--resume')){const c=read(cache);stats.china=c.stats;for(let [k,v] of c.bags)bags.set(k,v)}
 else {await china();if(process.argv.includes('--stage')){fs.writeFileSync(cache,JSON.stringify({stats:stats.china,bags:[...bags]}));return}}
 await switzerland();publish()
}
start().catch(e=>{console.error(e);process.exitCode=1});

const courtCH=/expulsion|ordonné|interdiction|créance|assistance judiciaire|déclaré|détention|libération|décidé|conclu|requérant|sollicité|autorisation|reconnu coupable|dommages-intérêts|a admis|affaire|a statué|enquête pénale|saisi la|a refusé|constaté en fait|strafuntersuchung|untersuchungshaft|haftstrafe|vorsorglich|weisungs|einstellungs|ausweisung|entscheid|befund|gutachten|begutacht|gemeldet|rechtsmittel|rechtskraft|kläger|ankläger|zulässigkeit|zuständig|erwägung|rechtlich|bewilligung|trattamento|procedura|condanna|procuratore|ricorrente|arresto|gericht|urteil|verurteilt|urteilte|bestraf|staatsanwal|anklage|beschwerde|freigesprochen|freispruch|vorinstanz|verfügung|entscheid|verfahr|berufung|einsprache|dispositiv|strafbefehl|strafe|antrag|beantrag|gutheiss|schuldig|untersuchungsrichter|klage|anwaltschaft|verhandlung|entz[ou]g|entz[oö]gen|ausweisentzug|administrativmass|widerhandlung|sanktion|sprach .{0,30}frei|geltend|vorwurf|vorgeworfen|rechtspflege|entschädig|schadenersatz|versicherung|leistungspflicht|invaliden|arbeitsfähig|erwerbsunfähig|rente\b|\bsuva\b|versichert|krankenkasse|kosten|busse\b|\bArt\.|§|\b(?:stgb|svg|bge|abs|lit|cp|cpp|rs|lcr|cst|atf|tf|iv-stelle)\b|tribunal|jugement|condamn|cour\b|recour|recours|appel\b|appelé à statuer|procédure|procureur|ministère public|ordonnance|décision|prévenu|acquitt|peine\b|sursis|arrêt (?:du|attaqué|rendu|cantonal)|prononcé|plainte|poursuite|débout|requête|juge|indemni|réparat|assurance|assuré|invalidité|incapacité|rente\b|retrait|émolument|culpabil|coupable|instance|rejeté|conclusions|frais|amende|a retenu|retenus? les faits|constatations|accusation|reproch|infraction|sentenza|condann|ricors|pubblico ministero|giudic|pretura|procedimento|impugn|decreto|assolto|appello|revoca|decisione|corte\b|assicur|rendita|invalidità|risarc|pena\b|multa|accusa|istanza|reato|denuncia|querela|sanzion/iu;
const roadCH=/fahrzeug|lenker|lenkte|steuer (?:seines|ihres|eines)|wagen|motorrad|motorfahr|autobahn|fahrbahn|personenauto|motorroller|lastauto|lieferauto|fahrrad|radfahrer|[vV]elo(?:fahrer)?\b|\b(?:pw|auto|lkw|pkw|bus)\b|véhicule|voiture|automobil|volant|cycliste|camion|scooter|motocycl|moto\b|autoroute|piéton|veicolo|autovettura|vettura|motocicl|ciclista|autostrada|pedone/iu;
const crashCH=/kollid|kollision|prallte|zusammenstoss|zusammenstoß|zusammenstiess|zusammensties|stiess .{0,200}zusammen|verunfallte|angefahren|überrollt|überschlug|erfasste (?:er|sie|d|ein)|angefahren|fuhr .{0,120}(?:auf .{0,80}auf|gegen)|von der (?:fahrbahn|strasse) ab|schleuder|verkehrsunfall|selbstunfall|auffahrunfall|collision|heurt[éea]|percut[éea]|renvers[éea]|embouti|sortie de route|accident (?:de (?:la )?(?:route|circulation|voiture|moto)|sur la route)|invest[iì] (?:un|il|la)|urtato|scontr[oa]|impatt[oa]|incidente (?:della circolazione|stradale)/iu;
const mixedCH=[
 ['alcohol',/angetrunken|alkoholisiert|alkoholisierung|betrunken|blutalkohol|alkoholkonzentration|promille|ébriété|taux d'alcool|alcoolémie|sous l['’]influence de l['’]alcool|stato di ebbrezza|alcolemia/iu],
 ['drugs',/kokain|heroin|cannabis|haschisch|drogeneinfluss|marihuana|betäubungsmittel|cocaïne|héroïne|stupéfiant|marijuana|stupefacenti|cocaina|eroina/iu],
 ['flight',/fahrerflucht|flüchtete|ergriff die flucht|entfernte sich .{0,45}unfall|ohne anzuhalten|fuite|sans s['’]arrêter|délit de fuite|fugg[iì]|senza fermarsi/iu],
 ['unlicensed',/ohne .{0,18}führerausweis|trotz .{0,18}ausweisentzug|sans permis de conduire|senza patente/iu],
 ['wrong_way',/geisterfahr|entgegen der vorgeschriebenen fahrtrichtung|à contresens|contromano/iu],
 ['deliberate',/absichtlich .{0,40}(?:fuhr|rammte)|vorsätzlich .{0,25}angefahren|volontairement (?:percuté|heurté)|intenzionalmente investito/iu]
];
const chTypes=[
 ['violence',/schlug .{0,100}(?:kopf|gesicht|faust|messer|ein\b)|faustschl[aä]g|fusstritt|prügelte|stach .{0,80}(?:messer|ein\b)|würgte|niedergeschlagen|erschoss|schoss .{0,55}auf|coups? (?:de |d['’])(?:poing|pied|couteau|feu|arme|bâton)|a (?:violemment )?frappé|poignardé|étranglé|a tiré .{0,35}sur|a tué|colpi (?:di |d['’])|pugni|accoltellato|ha sparato|ha ucciso/iu],
 ['property',/entwendete|stahl\b|gestohlen|brach .{0,45}(?:wohnung|haus|geschäft).{0,25}ein\b|erbeutete|überfiel|dérobé|soustrait|s['’]est emparé|a volé|a cambriolé|a braqué|ha rubato|ha sottratto|si è impossessato/iu],
 ['threats',/bedrohte|drohte .{0,50}(?:töten|umzubringen|erschiessen)|menacé .{0,65}(?:mort|tuer|arme|couteau)|minacciato .{0,40}(?:arma|morte)/iu],
 ['arson',/in brand (?:gesetzt|gesteckt)|setzte .{0,55}in brand|zündete .{0,45}an\b|a mis le feu|ha appiccato/iu],
 ['drugs',mixedCH[1][1]]
];
const controls=/verkehrskontrolle|polizeikontrolle|verkehrspolizei|blutkontrolle|polizeilich kontrolliert|kontrollierte .{0,35}(?:fahrzeug|wagen|fahrer)|von der polizei angehalten|contrôle (?:routier|de circulation|de police)|intercepté|contrôle de son véhicule|controllo (?:della polizia|stradale)/iu;
const motion=/\bfuhr\b|führte .{0,40}(?:fahrzeug|wagen)|lenkte|lenker|fahrend|unterwegs|am steuer|conduisait|circulait|au volant|conduisant|guidava|alla guida|circolava/iu;
function chClass(s,penal){
 let road=roadCH.test(s),accident=road&&crashCH.test(s);
 let extra=mixedCH.filter(([,r])=>r.test(s)).map(([k])=>k);
 if(accident||road&&controls.test(s)&&motion.test(s)){
 if(!motion.test(s)||!accident&&/chantier|aufenthalt|permis de séjour|asile|asyl|séjour|waffensammlung/iu.test(s))return;
 if(extra.length&&!/nicht (?:alkoholisiert|betrunken)|négatif|negativ|0[.,]0+ (?:promille|g)|aucune trace|pas .{0,20}alcool/i.test(s))return ['BOTH',(accident?'':'control_')+extra[0],accident,extra];
 if(accident&&!extra.length&&!/alkohol|alcool|drogue|drogen|fuite|flucht|revoc|flüchte|raser|autorennen|rennen\b|promille|stupéfiant|ubriac|ebbrezza|faustschlag|frappé|police .{0,30}poursuit/iu.test(s)&&motion.test(s))return ['SR','collision',true];
 return
 }
 if(!penal||crashCH.test(s)||controls.test(s)||road&&extra.length&&motion.test(s))return;
 for(const [kind,r] of chTypes)if(r.test(s)){
 if(kind==='drugs'&&!/verkauft|kaufte|übernahm|beschlagnahmt|sicher[zg]|sichergestellt|transportiert|eingeführt|versteckt|aufgefunden|a vendu|a acheté|a acquis|livré|transporté|saisi|retrouvé|dissimulé|sequestrat|trasportato|acquistato|venduto/iu.test(s))continue;
 return ['PJ',kind,false]
 }
}
function collect(raw){
 const markers=[...raw.matchAll(/(?:^|\s)([A-F])\.(?!_)(?:-\s*|[a-z]\.?(?=\s)|(?=\s))/gu)];
 let kept=[],filtered=false;
 for(const [i,m] of markers.entries()){
 const section=m[1];if(section>'B')break;
 const start=m.index+m[0].length,end=markers[i+1]?.index??raw.length;
 let block=raw.slice(start,end),prev=0;
 function add(to){
 const chunk=block.slice(prev,to);let text=chunk.trim();
 if(text.length>=14&&!/^\d+\.$/.test(text)&&!courtCH.test(text)&&!/(?:^|\s)[C-Z]\.(?:-|\s)|https?:|@|[a-z] \)\s*$|^[a-z]\.$/u.test(text)&&/[.!?]$/.test(text))kept.push({section,start:start+prev+chunk.indexOf(text),text});
 else if(text)filtered=true;
 prev=to
 }
 for(const p of block.matchAll(/[.!?]\s+(?=[A-ZÀ-Ü0-9])/gu)){
 if(/(?:\d|\b(?:Dr|Fr|St|ca|bzw|Nr|M|Mme|Art|Me|Av|Prof|Lic|al|Abs|lit|ch|S|geb|gebürt|Ziff|vgl|med))\.$/u.test(block.slice(Math.max(0,p.index-8),p.index+1)))continue;
 add(p.index+1)
 }
 add(block.length)
 }
 return {kept,filtered,markers:markers.map(m=>m[1])}
}
async function switzerland(){
 const meta=stats.swiss,deny=k=>count(meta.reasons,k);meta.files={};
 for(const split of ['train','val','test']){
 const file='sources/swiss_judgment_prediction/'+split+'.jsonl';let row=-1;
 for await(let r of lines(file)){
 row++;count(meta.languages,r.language);count(meta.areas,r['legal area']);
 const raw=r.text||'',data=collect(raw),{markers}=data;let {kept,filtered}=data;
 for(const k of new Set(markers))count(meta.sections,k);
 if(!kept.length){deny('no_clean_passage');continue}
 const groups=[];
 for(let x of kept){
 const p=groups.at(-1)?.at(-1);
 if(!p||p.section!==x.section||raw.slice(p.start+p.text.length,x.start).trim())groups.push([]);
 groups.at(-1).push(x)
 }
 let valid=groups.filter(g=>{
 let t=g.map(x=>x.text).join('\n');
 return /\b(?:19|20)\d\d\b/.test(t)&&t.length>=165&&chClass(t,r['legal area']==='penal law')
 });
 if(valid.length!==1){deny('no_single_event_run');continue}
 filtered=filtered||groups.length>1;kept=valid[0];
 let s=kept.map(x=>x.text).join('\n');
 if(s.length<165||s.length>4800||!/[A-Z]\._/u.test(s)||!/\b(?:19|20)\d{2}\b/.test(s)){deny('weak_context');continue}
 let cls=chClass(s,r['legal area']==='penal law');
 const tail=raw.slice(kept.at(-1).start+kept.at(-1).text.length).split(/(?:^|\s)[C-F]\.(?!_)(?:-|\s|[a-z]\.?(?=\s))/u)[0];
 if(cls&&cls[0]!=='PJ'&&/(?:est décédé|a succombé|est morte?|wurde .{0,30}verletzt|erlag |verstarb|est entré en collision|a (?:ensuite )?(?:percuté|heurté)|(?:kollidierte|prallte) |a été blessé|a été tué|ha perso la vita|è decedut)/iu.test(tail)){deny('possible_missing_outcome');continue}
 if(cls&&cls[0]==='BOTH'&&/Fussgänger F\._, der in alkoholisiertem|neben ihrem Velo auf der Fahrbahn|La victime avait passé la soirée dans un café|bog ohne anzuhalten in die vortrittsberechtigte|immobilis(?:a|ée) à contresens/u.test(s)){
 cls=['SR','collision',true];count(meta,'sr_context_override')
 }
 if(cls&&/invaso la corsia di contromano ed urtato/.test(s)){deny('ambiguous_departure');continue}
 
 if(cls&&/immobilisa à contresens sur la voie de dépassement/.test(s)){deny('possible_missing_outcome');continue}
 if(cls&&/signes extérieurs d'ébriété/.test(s)&&controls.test(s)&&!cls[2])cls=['BOTH','control_alcohol',false,['alcohol','flight']];
 if(cls&&cls[0]!=='PJ'){
 const event=cls[2]?crashCH:controls;
 const h=s.search(event);
 if(h>1300||!motion.test(s.slice(Math.max(0,h-900),h+400))||cls[0]==='BOTH'&& !mixedCH.some(([,r])=>r.test(s.slice(Math.max(0,h-750),h+850)))){deny('distant_signals');continue}
 if(cls[0]==='SR'&&!/Fussgänger F\._, der in alkoholisiertem|neben ihrem Velo auf der Fahrbahn|La victime avait passé la soirée dans un café|bog ohne anzuhalten in die vortrittsberechtigte|immobilis(?:a|ée) à contresens/u.test(s)&&mixedCH.some(([,r])=>r.test(raw))){deny('possible_mixed');continue}
 }
 if(!cls){deny('ambiguous_class');continue}
 let key=hash(canon(s));if(seen.has(key)){deny('duplicate');continue}seen.add(key);
 sample('swiss',cls[0],cls[1],key,{raw,kept,filtered,cls,key,lang:r.language,file,row,split,id:r.id,year:r.year})
 }
 meta.files[file]=row+1;console.log(split,row+1)
 }
}

const locations=bank.administrative_geography.commune_catalogue.data.flatMap(w=>w.dairas.flatMap(d=>d.communes.map(c=>({wilaya:w.arabic,daira:d.arabic,commune:c.arabic}))));
const names=bank.synthetic_person_entities;
const norm=n=>n.replace(/[\u064b-\u065fـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/\s+/g,' ').trim();
const banned=new Set([...names.excluded_source_full_names,...names.source_name_collision_policy.blocked_exact_full_names].map(norm));
const styles=['STYLE_01_CHRONOLOGY_FIRST','STYLE_02_EVENT_FIRST','STYLE_03_CONTEXT_FIRST','STYLE_04_ATTRIBUTION_AWARE','STYLE_05_CONCISE_RHYTHM','STYLE_08_BALANCED_NARRATIVE'];
function build(d,cn){
 let {raw,kept,cls,key,lang,file,row,split,id,year}=d;
 const [cat,kind,accident,extra]=cls,s=kept.map(x=>x.text).join('\n');
 const pick=(a,k)=>a[parseInt(hash(key+k).slice(0,10),16)%a.length];
 const geo=pick(locations,'setting'),setting='بلدية '+geo.commune+'، ولاية '+geo.wilaya;
 let options=[],taken=new Set();
 for(let i=0;i<6;i++){
 let gender=i%2?'female':'male',name;
 for(let j=0;j<100;j++){
 name=pick(names[gender+'_given_names'],'g'+i+'-'+j)+' '+pick(names.family_names,'f'+i+'-'+j);
 if(!banned.has(norm(name))&&!taken.has(norm(name)))break
 }
 if(banned.has(norm(name))||taken.has(norm(name)))throw Error('name pool');
 taken.add(norm(name));options.push({name,gender,age:pick(Array.from({length:53},(_,j)=>j+18),'age'+i)})
 }
 const matches=r=>[...new Set(s.match(r)||[])];
 const segments=kept.map(x=>({section:x.section,start:x.start,end:x.start+x.text.length}));
 if(segments.map(x=>raw.slice(x.start,x.end)).join('\n')!==s||hash(canon(s))!==key||prior.has(hash(canon(raw))))throw Error('invalid source');
 const ranges=segments.filter((x,i)=>i&&raw.slice(segments[i-1].end,x.start).trim());
 if(ranges.length)throw Error('discontinuous');
 return {record_id:cat+'_'+(cn?'CN':'CH')+'_'+key.slice(0,16),target_category:cat,sr:+(cat!=='PJ'),pj:+(cat!=='SR'),sub_crime_type:kind,
 source_dataset:cn?'CAIL2018':'swiss_judgment_prediction',source_language:lang,target_language:'ar',
 source_fact_sha256:hash(s),source_fact_length_chars:[...s].length,raw_facts_text:s,
 source_metadata:{file,row_zero_based:row,split,source_id:id,document_year:year,full_text_sha256:hash(raw),segments},
 style_variant:pick(styles,'style'),review_status:'candidate_needs_source_review',
 [cat.toLowerCase()+'_generation']:{report_style:accident?'SR_LED':'PJ_LED',accident,category_basis:extra||[kind],setting,geography:{...geo,fictional_only:true},
 source_mentions:{masked_references:matches(cn?/[\u4e00-\u9fff][0-9]?[某×X][某×X甲乙丙丁0-9]{0,3}/gu:/\b[A-Z](?:[0-9]+)?\._+/gu),
 explicit_role_phrases:matches(cn?/(?:被告人|被害人|受害人|犯罪嫌疑人|证人|驾驶员|乘车人|乘客|行人)[\u4e00-\u9fff][0-9]?[某×X][某×X甲乙丙丁0-9]{0,3}/gu:/(?:conducteur|conductrice|victime|passager|passagère|piéton|fahrer|lenker|lenkerin|beifahrer|opfer|conducente|vittima)\s+[A-Z]\._+/giu),
 amounts_and_measurements:matches(cn?/\d+(?:[.,]\d+)?(?:万余元|万元|余元|元|毫克|千克|克|公斤|毫升|公里|米|岁|时|分|年|月|日)/gu:/(?:Fr\.\s*)?\d[\d'’., ]{0,16}\s*(?:francs?|chf|ans\b|jahre|anni|km\/h|km|mg|kg|g\b|m\b|‰|promille|uhr|heures?)/giu),
 vehicle_terms:matches(cn?/电动自行车|电动三轮车|自行车|摩托车|电动车|货车|轿车|汽车|客车|面包车|公交车|拖拉机|挂车|三轮车|机动车/gu:/\b(?:\w*wagen|fahrrad|motorrad|auto|v[ée]lo|camion|voiture|scooter|moto|véhicule|autovettura|veicolo|automobile|bus)\b/giu)},
 unassigned_synthetic_adult_options:options,
 instructions:'Read expansion/README.md. Confirm the full incident, roles, class and person bindings before drafting. Never infer a person, age, guilt or cause from a category, mention or optional profile.'}}
}
function suitable(d,cn){
 let {raw,kept,cls}=d,s=kept.map(x=>x.text).join('\n'),[cat,kind,accident]=cls;
 if(!cn)return !/strafrecht|haftentlass|rechtskräftig|genehmig|bewährung|ersatzfreiheits|schuldspruch|straffällig|angeklagt|mit verfügung|schadenersatz|klagte|staatsanwalt|beschuldigt|massnahme|ausländerrecht|asylgesuch|betreibung|taggelder|taggeld|tagessätze|tages[s-]atz|teilinvalidität|expertise|rejet|acquittement|renvoi|non-lieu|indemnité|condamna|ordonna|a requis|a sollicité|a décidé|probation|pourvoi|sanction|détention|mise en accusation|réclusion|autorités|antécédents|arrêté du|séjour|opposition|incarcer|carcere|detenzione|istanza/iu.test(s);
 if(kept[0].start>40||kept.some((x,i)=>i&&raw.slice(kept[i-1].start+kept[i-1].text.length,x.start).trim()))return false;
 if(/行政罚款|罚款人民币|吊销了?机动车驾驶证|触犯|刑法|应予惩处|惩处。|其行为|构成×|退赃|刑律|定罪|追诉|坦白|服刑|刑期|开庭|无异议|判决|罪责|主犯|从犯|审理|罪刑|裁判|赃物估价|另案判决|中华人民共和国|^(?:称|在此期间|随后|后，|之后|次日|上述|另查明|[二三四五六七八九]|[2-9][、.])|责任|自首|庭上|检方|指控|移送|判决|拘役|刑罚|从轻|减轻|免予|拘留|退赔|原告|另案判|判令|公诉|起诉|判处|有罪|审结|交纳罚金|判刑|处罚|构成.{0,15}罪|归案后|供述|刑事|诉状|依法处理|罪行|笔录|犯罪事实|判罚|判定|赃款已|认定书|扣押清单|证据|民事|辩解|具结|证实|诉称|判缓/.test(s))return false;
 const tail=raw.slice(kept.at(-1).start+kept.at(-1).text.length);
 if(/(?:\d{4}年.{0,40}(?:时许|盗窃|被害人|抢走|殴打|驾驶|骗取)|抢救无效|当场死亡|报警并|拨打|逃离现场|被撞|撞倒|酒精含量为|重伤一级|重伤二级|轻伤一级|轻伤二级|当场查获|又于)/.test(tail))return false;
 if(cat==='BOTH'&&kind==='wrong_way'&&/被害人.{1,25}逆行|对方.{0,8}逆行|逆行的|逆向行驶的/.test(s))return false;
 if(cat==='SR'&&/逃逸|逃离|毒驾|顶替|醉驾|酒后|无证|逆行|伪造|套牌|醉酒|冒名|肇事逃|吊销|未取得|逃跑/.test(raw))return false;
 if(cat==='BOTH'&&!accident&&(/事故|相撞|翻车|肇事|受伤|死亡/.test(s)||!/交警|交通警察|执勤|巡逻|设卡|拦截|例行检查|民警.{0,12}查获/.test(s)))return false;
 if(cat==='BOTH'&&accident&&!/事故|受伤|撞击|致伤|死亡|损坏|碰撞|相撞|撞上|撞倒|追尾/.test(s))return false;
 return true
}
function publish(){
 const ids=new Set(),long=new Set();stats.final_filter={};
 const matchText=t=>canon(t).replace(/([\u4e00-\u9fff])[0-9]?[某×x][某×x甲乙丙丁0-9]{0,3}/gu,'$1某');
 const add=t=>{for(let m of matchText(t).matchAll(/.{36}/gu))long.add(m[0])};
 for(let t of priorParts)add(t);for(let t of previousTexts)add(t);
 const set={};
 for(const [bucket,b] of bags){
 const [src,cat]=bucket.split('/'),cn=src==='china',dir=cn?'cail2018':'swiss';
 const file=dir+'/input_'+cat.toLowerCase()+'.json';
 const init=file=>{set[file]??=[];stats.outputs[file]??={count:0,language:{},split:{},section:{},style:{},kind:{}}};init(file);
 for(let d of b.rows){
 if(d.key.startsWith('aef29f96ed5f5962')){count(stats.final_filter,'inverted_dates');continue}
 if(!suitable(d,cn)){count(stats.final_filter,'quality_or_continuity');continue}
 const t=d.kept.map(x=>x.text).join('\n');
 if([...matchText(t).matchAll(/(?=(.{36}))/gu)].some(m=>long.has(m[1]))){count(stats.final_filter,'shared_passage');continue}
 if(cat==='PJ'&&cn&&/伪造.{0,15}驾驶证.{0,12}驾驶/.test(t)&&/查获|检查驾驶证/.test(t)){d.cls=['BOTH','control_false_documents',false,['false_documents']];count(stats.china,'moved_forged_licence')}
 if(cat==='PJ'&&cn&&/追赶肇事车辆/.test(t)){d.cls=['BOTH','post_crash_assault',true,['assault']];count(stats.china,'moved_post_crash_assault')}
 const dest=dir+'/input_'+d.cls[0].toLowerCase()+'.json';init(dest);
 const records=set[dest],meta=stats.outputs[dest];
 const p=build(d,cn);if(ids.has(p.record_id))throw Error('duplicate');ids.add(p.record_id);add(t);
 records.push(p);meta.count++;count(meta.language,d.lang);count(meta.split,d.split);count(meta.section,d.kept[0].section);count(meta.style,d.cls[2]?'SR_LED':'PJ_LED');count(meta.kind,d.cls[1])
 }
 }
 if(Object.keys(set).length!==6)throw Error('missing class');
 for(let [file,records] of Object.entries(set)){
 if(!records.length)throw Error(file);
 records.sort((a,b)=>a.record_id.localeCompare(b.record_id));
 fs.mkdirSync(path.dirname(out+file),{recursive:true});
 fs.writeFileSync(out+file,JSON.stringify({schema:'event_candidates_v1',target_category:records[0].target_category,count:records.length,records},null,2)+'\n');
 console.log(file,records.length)
 }
 fs.writeFileSync(out+'inventory.json',JSON.stringify(stats,null,2)+'\n')
}

