'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {DuckDBInstance}=require('@duckdb/node-api');
process.chdir(path.resolve(__dirname,'../../..'));
const out='generation_inputs/expansion/';
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const canon=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu,'');
const lines=async function*(f){for await(let line of require('node:readline').createInterface({input:fs.createReadStream(f),crlfDelay:Infinity}))if(line.trim())yield JSON.parse(line)};
async function verify(){
const wanted=process.argv[2],prior=new Set(),byFile=new Map(),ids=new Set(),facts=new Set(),inventory=read(out+'inventory.json');
let checked=0;
if(!wanted)for await(let p of lines('sources/generation_input.jsonl'))prior.add(hash(canon(p.raw_facts_text)));
for(let [file,m] of Object.entries(inventory.outputs)){
 assert(/^(swiss|cail2018)\/input_(sr|pj|both)\.json$/.test(file));
 let data=read(out+file);assert.equal(data.records.length,m.count);assert.equal(m.count,data.count);
 for(let r of data.records){
 if(wanted&&wanted!==r.record_id)continue;
 const meta=r.source_metadata,c=r.target_category,s=r.raw_facts_text;
 assert.equal(c,data.target_category);assert.equal(c.toLowerCase(),file.split('_')[1].split('.')[0]);
 assert.equal(r.pj,+(c!=='SR'));assert.equal(r.sr,+(c!=='PJ'));
 assert.equal(hash(s),r.source_fact_sha256);assert.equal([...s].length,r.source_fact_length_chars);
 let key=hash(canon(s));assert(!prior.has(key)&&!facts.has(key)&&!ids.has(r.record_id));facts.add(key);ids.add(r.record_id);
 let gen=r[c.toLowerCase()+'_generation'];assert.equal(gen.report_style,gen.accident?'SR_LED':'PJ_LED');assert.equal(new Set(gen.unassigned_synthetic_adult_options.map(p=>p.name)).size,6);
 assert(!('label' in meta||'label' in r));assert(!/判处|有期徒刑|判决|法院|tribunal|urteil|verurteilt|condamné|sentenza|jugement|procureur|procédure|gericht|staatsanwaltschaft|beschwerde/iu.test(s));
 assert(/^sources\/(?:data\/[\w.-]+\.parquet|swiss_judgment_prediction\/(?:train|val|test)\.jsonl)$/.test(meta.file));
 if(!byFile.has(meta.file))byFile.set(meta.file,new Map());
 assert(!byFile.get(meta.file).has(meta.row_zero_based));byFile.get(meta.file).set(meta.row_zero_based,r)
 }
}
assert(ids.size,'unknown ID');
function match(r,raw,source){
 let m=r.source_metadata;assert.equal(hash(raw),m.full_text_sha256);assert(!prior.has(hash(canon(raw))));
 let end=0;
 for(let p of m.segments){
 assert(p.start>=end&&p.end>p.start&&p.end<=raw.length);
 if(end)assert(!raw.slice(end,p.start).trim());
 end=p.end;assert(source?['A','B'].includes(p.section):p.section==='fact')
 }
 if(source){
 assert.equal(source.id,m.source_id);assert.equal(source.language,r.source_language);
 let stop=raw.search(/(?:^|\s)[C-F]\.(?!_)(?:-|\s|[a-z]\.?(?=\s))/u);assert(stop<0||end<=stop)
 }
 assert.equal(m.segments.map(p=>raw.slice(p.start,p.end)).join('\n'),r.raw_facts_text);
 if(wanted)console.log(JSON.stringify({candidate:r,full_source_text:raw},null,2));
 checked++
}
let db=await(await DuckDBInstance.create(':memory:')).connect();
for(let [file,rows] of byFile){
 if(file.endsWith('.jsonl')){
 let i=0;for await(let source of lines(file)){let r=rows.get(i++);if(r)match(r,source.text,source)}
 }else{
 const nums=[...rows.keys()];assert(nums.every(n=>Number.isSafeInteger(n)&&n>=0));
 let res=await db.runAndReadAll("SELECT fact,file_row_number FROM read_parquet('"+file+"',file_row_number=true) WHERE file_row_number IN ("+nums.join(',')+")");
 for(let [s,n] of res.getRows())match(rows.get(Number(n)),s)
 }
}
db.closeSync();assert.equal(checked,ids.size);if(!wanted)console.log({source_rows_checked:checked,files:byFile.size,unique_ids:ids.size,distinct_passages:facts.size,prior_distinct:prior.size})
}
verify().catch(e=>{console.error(e);process.exitCode=1});

