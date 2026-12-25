'use strict';
process.chdir(require('node:path').resolve(__dirname,'../../..'));
const fs=require('node:fs'),assert=require('node:assert/strict'), hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
async function check(){
const lines=async function*(f){for await(const line of require('readline').createInterface({input:fs.createReadStream(f),crlfDelay:Infinity}))if(line)yield JSON.parse(line)};const swiss=async function*(){for(let split of ['train','val','test'])for await(let r of lines('sources/swiss_judgment_prediction/'+split+'.jsonl'))yield {...r,split}};const base='./generation_inputs/expansion/swiss/',records=['both','sr','pj'].flatMap(k=>JSON.parse(fs.readFileSync(base+'input_'+k+'.json','utf8')).records),by=new Map(records.map((x,i)=>[x.source_metadata.split+'-'+x.source_metadata.row_zero_based,i]));let all=[],prev,n;for await(let r of swiss()){if(r.split!==prev){n=0;prev=r.split}let k=by.get(prev+'-'+n++);if(k!=null){let x=records[k],m=x.source_metadata;all[k]=[x.record_id,m.segments[0].start,m.segments.at(-1).end,r.text]}};
const get=f=>JSON.parse(fs.readFileSync('./generation_inputs/expansion/swiss_reviewed/'+f+'.json','utf8'));
let queue=get('remaining'),held=get('held'),audit=get('audit'),active=[],sizes={},names=0,roles=0,companion=0,splits=[],protectedCount=0,years=0,ageSynthetic=0;
for(const k of ['sr','both','pj']){
 let d=get('input_'+k);assert.equal(d.count,d.records.length);sizes[k]=d.count;
 for(let r of d.records){assert.equal(r.target_category,k.toUpperCase());assert.equal(r.review_status,'individual_source_review');active.push(r)}
}
let idx=new Map(records.map((x,i)=>[x.record_id,i])),seen=new Set(),ids=new Set(),logs=new Map(audit.records.map(x=>[x.candidate_id,x]));
assert.equal(idx.size,950);assert.equal(all.length,950);
const resolutions=get('resolutions'),groups=new Map(),merged=new Set();
assert.equal(held.length,0);assert.equal(queue.length,0);
assert.equal(logs.size,950);assert.equal(audit.records.length,950);
assert.deepEqual(get('excluded'),audit.records.filter(x=>x.action==='exclude'));
for(const [i,a] of audit.records.entries()){
 const [id,,,s]=all[i];
 assert.equal(a.index,i);assert.equal(id,a.candidate_id);
 assert.equal(a.full_text_sha256,hash(s));
 assert.equal(a.action,resolutions[i]?.action);
 if(a.action)assert.equal(resolutions[i].id,id);
 assert.equal(a.held,false);
 if(a.action==='merge'||a.action==='exclude'){
   assert.deepEqual(a.outputs,[]);assert(a.note&&a.previous_note);
   for(const [l,h] of a.evidence_spans)assert(l>=0&&l<h&&h<=s.length);
   seen.add(id);
 }
 if(a.action==='split')assert.equal(a.outputs.length,resolutions[i].parts.length);
}
function fact(r){
 let i=idx.get(r.candidate_id),s=all[i][3],m=r.source_metadata,prev=0;
 assert.deepEqual({...m,segments:[]},{...records[i].source_metadata,segments:[]});
 let t=m.segments.map(({start,end})=>{assert(start>=prev&&start<end&&end<=s.length);prev=end;return s.slice(start,end)}).join('\n');
 assert.equal(hash(s),m.full_text_sha256);assert.equal(t,r.raw_facts_text);assert.equal(hash(t),r.source_fact_sha256)
}
for(let q of queue){
 assert.equal(q.candidate_id,all[q.index][0]);assert.equal(hash(all[q.index][3]),q.full_text_sha256);assert(!seen.has(q.candidate_id)&&!logs.has(q.candidate_id));seen.add(q.candidate_id);
}
for(let r of [...active,...held]){
 let id=r.candidate_id,cat=r.target_category,g=r[cat.toLowerCase()+'_generation'],log=logs.get(id);
 assert(log&&!ids.has(r.record_id));ids.add(r.record_id);
 let part=log;
 if(log.action==='split'){
   assert.equal(r.incident_count,log.outputs.length);
   assert(r.incident_number>=1&&r.incident_number<=r.incident_count);
   part=log.outputs[r.incident_number-1];
   if(!groups.has(id))groups.set(id,[]);
   groups.get(id).push(r);
 }else assert(!seen.has(id));
 seen.add(id);
 assert.equal(part.record_id,r.record_id);assert.equal(part.category,cat);assert.equal(log.held,held.includes(r));assert.equal(part.note,g.context_note);
 const resolution=resolutions[log.index];
 if(resolution){
   const d={...resolution,...resolution.parts?.[r.incident_number-1]};
   assert.deepEqual(r.split_policy,d.split_policy);
   assert.deepEqual(g.supplemental_evidence,d.supplemental_evidence);
   assert.equal(d.id,id);assert.equal(d.note,g.context_note);assert.deepEqual(g.evidence_limits,d.limits);
   if(d.cat)assert.equal(d.cat,cat);
   if(d.spans)assert.deepEqual(r.source_metadata.segments.map(({start,end})=>[start,end]),d.spans);
   assert.equal(g.report_style,g.accident?'SR_LED':cat==='SR'?'SR_TRAFFIC':'PJ_LED');
 }
 assert.equal(r.sr,+(cat!=='PJ'));assert.equal(r.pj,+(cat!=='SR'));assert(r.record_id.startsWith(cat+'_CH_'));
 fact(r);assert.equal([...r.raw_facts_text].length,r.source_fact_length_chars);
 if(g.related_source){
  const z=g.related_source;fact(z);
  let q=active.find(x=>x.candidate_id===z.candidate_id);
  assert(q&&q.source_metadata.split===r.source_metadata.split);
  const prev=q[cat.toLowerCase()+'_generation'];assert.equal(prev.keep_with_candidate,id);
  assert.equal(g.keep_with_candidate,q.candidate_id);
  for(let p of prev.people.filter(x=>z.same_codes.includes(x.code))){
   let t=g.people.find(x=>x.code===p.code);assert(t);assert.equal(p.name,t.name);assert.equal(p.age,t.age);assert.deepEqual(p.possible_ages,t.possible_ages);
  }
 }
 let c=g.companion_source;
 if(c){
  fact(c);
  const l=logs.get(c.candidate_id);
  assert.equal(l.companion_to,id);assert(!merged.has(c.candidate_id));merged.add(c.candidate_id);
  assert(c.same_incident&&c.aliases&&g.split_restriction);
  for(const code of Object.values(c.aliases))assert(g.people.some(x=>x.code===code));
  if(l.action==='merge_and_release'){
   const other=active.find(x=>x.candidate_id===c.candidate_id),gen=other[other.target_category.toLowerCase()+'_generation'];
   assert.equal(gen.keep_with_candidate,id);assert.equal(g.keep_with_candidate,other.candidate_id);
   const code=resolutions[l.index].shared_code;
   let p=gen.people.find(x=>x.code===code),q=g.people.find(x=>x.code===code);
   assert(p&&q&&p.name===q.name&&p.age===q.age&&p.gender===q.gender);
   for(const a of c.source_metadata.segments)for(const b of other.source_metadata.segments)assert(a.end<=b.start||b.end<=a.start);
  }else {
   assert.equal(l.action,'merge');assert.equal(l.note,c.context_note);
   assert.deepEqual(c.source_metadata.segments.map(({start,end})=>[start,end]),l.evidence_spans);
  }
  companion++;if(c.source_metadata.split!==r.source_metadata.split)splits.push([id,r.source_metadata.split,c.source_metadata.split])}
 assert.equal(Object.keys(r).filter(x=>x.endsWith('_generation')).length,1);
 assert(g.people.length&&g.context_note);
 let codes=new Set(),used=new Set();
 for(let p of g.people){
  assert(p.role&&!codes.has(p.code),id+' '+p.code);codes.add(p.code);
  if(p.minor_protected||p.age!=null&&p.age<18)assert(!p.name);
  if(p.name){assert(p.name_basis==='fictional'&&!used.has(p.name));used.add(p.name)}
  if(p.age_basis==='synthetic')assert(Number.isInteger(p.age)&&p.age>=18,id);
  if(p.birth_year)assert(p.age_basis==='birth_year_range'&&p.birth_year+p.possible_ages[1]<=r.source_metadata.document_year,id);
  if(p.age_basis==='birth_year_range'){assert(p.possible_ages[0]>0&&p.possible_ages[1]===p.possible_ages[0]+1&&p.age===null)}
  if(!log.held){roles++;if(p.name)names++;if(p.minor_protected)protectedCount++;if(p.possible_ages)years++;if(p.age_basis==='synthetic')ageSynthetic++}
 }
}
assert.equal(roles,audit.totals.profiles);assert.equal(seen.size,950);assert.equal(ids.size,audit.totals.active_inputs);assert.equal(companion,audit.totals.companions);
for(const [id,log] of logs){
 if(log.companion_to)assert(merged.has(id));
 if(log.action==='split'){
  const rows=groups.get(id);
  assert.equal(rows.length,log.outputs.length);
  const people=rows.map(r=>r[r.target_category.toLowerCase()+'_generation'].people[0]);
  for(const p of people){
    assert.equal(p.code,people[0].code);assert.equal(p.name,people[0].name);
    assert.equal(p.birth_year,people[0].birth_year);
    if(!p.birth_year)assert.equal(p.age,people[0].age);
  }
 }
}
// Two different appeals can describe a single collision. Preserve the source
// partition while checking the effective split and the saved reports.
const eventGroups=new Map();
for(const r of active.filter(r=>r.split_policy)){
 const p=r.split_policy;
 assert.deepEqual(p.source_splits,[r.source_metadata.split]);
 assert(p.event_group_id&&p.exclude_from_training);
 assert(['val','reference_only'].includes(p.effective_split));
 assert.equal(p.exclude_from_evaluation,p.effective_split==='reference_only');
 if(!eventGroups.has(p.event_group_id))eventGroups.set(p.event_group_id,[]);
 eventGroups.get(p.event_group_id).push(r);
}
for(const group of eventGroups.values()){
 assert(group.length>1);
 const valid=group.filter(r=>r.split_policy.effective_split==='val');
 assert.equal(valid.length,1);
 assert.equal(valid[0].source_metadata.split,'val');
 for(const r of group){
  const file='dataset/reports_swiss_'+r.target_category.toLowerCase()+'.json';
  if(!fs.existsSync(file))continue;
  const report=JSON.parse(fs.readFileSync(file,'utf8')).records.find(x=>x.id===r.record_id);
  assert(report,r.record_id);
  for(const [k,v] of Object.entries(r.split_policy))assert.deepEqual(report.provenance[k],v,r.record_id);
  assert.deepEqual(report.provenance.splits,r.split_policy.exclude_from_evaluation?[]:['val']);
 }
}
const routes=audit.records.flatMap(x=>x.outputs??[x]);
assert.equal(routes.length,active.length);
assert.equal(audit.totals.original_holds,Object.values(resolutions).filter(r=>r.action!=='update_primary').length);
assert.equal(audit.totals.split_sources,groups.size);
assert.equal(active.length,950-audit.totals.excluded-audit.totals.companion_only+[...groups.values()].reduce((n,rows)=>n+rows.length-1,0));
assert.equal(audit.totals.passage_changes,routes.filter(x=>x.passage_changed).length);
assert.equal(audit.totals.class_changes,routes.filter(x=>x.class_changed).length);
console.log(JSON.stringify({sizes,active:active.length,roles,names,ageSynthetic,protectedCount,years,companion,splits,withC:audit.records.filter(x=>x.section_C).length,changedActive:routes.filter(x=>!x.held&&x.class_changed).length,editedActive:routes.filter(x=>!x.held&&x.passage_changed).length,queue:queue.length,next:queue[0]?.candidate_id,held:held.length,total:seen.size}))
}
check().catch(e=>{console.error(e);process.exitCode=1})
