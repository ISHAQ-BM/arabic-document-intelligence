'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'../../..'));
const base='generation_inputs/expansion/',out=base+'swiss_reviewed/';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const write=(f,x)=>fs.writeFileSync(out+f,JSON.stringify(x,null,2)+'\n');
const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const bank=read('sources/algerian_entity_bank_v4_5_controlled_enrichment.json').synthetic_person_entities;
const groups=['both','sr','pj'];
const records=groups.flatMap(k=>read(base+'swiss/input_'+k+'.json').records);
const review={};
for(const f of fs.readdirSync(out+'decisions').filter(f=>f.endsWith('.json'))){
 for(const [k,d] of Object.entries(read(out+'decisions/'+f))){
 assert(!review[k]&&records[k], 'Duplicate or invalid decision '+k);review[k]=d;
 }
}
// Preserve the first-pass decisions and apply the final contextual review by source ID.
const resolutions=read(out+'resolutions.json');
const originalHolds=Object.keys(review).filter(i=>review[i].hold);
for(const i of originalHolds)assert(resolutions[i],'Unresolved hold '+i);
for(const [i,change] of Object.entries(resolutions)){
 const d=review[i];
 assert.equal(d.id,change.id);
 assert.equal(!!d.hold,change.action!=='update_primary');
 assert(['release','merge','merge_and_release','split','exclude','update_primary'].includes(change.action));
 assert.equal(!!change.parts,change.action==='split');
 if(change.parts)assert(change.parts.length>1);
 if(change.action.startsWith('merge'))assert(Object.values(review).some(x=>x.id===d.duplicate_of&&!x.hold));
 review[i]={...d,...change,hold:false,previous_note:d.note};
}
const patches={
'0.A':{profession:'مساعدة رئيس قسم بمحل للملابس',marital_status_ar:'متزوجة',children_count:1,son_age:7,birth_year:1969},
'4.A.A':{relation:'father of A.B._'},'4.A.B':{relation:'son of A.A._'},
'8.R':{birth_year:1978},'10.X':{birth_year:1961},'11.X':{birth_year:1972},
'12.X':{marital_status_ar:'متزوج',relation:'husband of witness and father of van owner'},
'24.B':{relation:'mother of A._'},'27.B':{profession:'مدير ملهى ليلي'},
'31.A':{birth_date:'25/09/1971'},'37.A':{birth_year:1974,profession:'عامل قوالب الخرسانة'},
'40.K':{birth_year:1963,profession:'بدون عمل'},
'53.A':{birth_date:'13/11/1958',profession:'رئيس فريق بناء',marital_status_ar:'متزوج',children_count:2},
'53.wife':{relation:'wife of A._'},'57.X':{marital_status_ar:'منفصل عن زوجته',children_minimum:2},
'61.D':{relation:'mother of A._'},'65.C':{marital_status_ar:'متزوج',children_count:3,profession:'مندوب تجاري'},
'65.F':{birth_year:1975},'65.E':{birth_year:1977},'65.B':{birth_year:1992},
'66.X':{birth_year:1977,profession:'طالب'}
};
const ages={'4.A.A':59,'4.A.B':30,'12.X':56,'12.wife':53,'12.son':27,'18.A':51,'24.A':28,'24.B':56,'32.A':44,'53.wife':32,'57.X':41,'57.wife':39,'61.A':34,'61.D':62,'65.C':51,'65.A':43,'66.colleague':20};
function people(i,r,d,g){
 const used=new Set(),known=Object.assign({},patches,d.profile||{}),ageMap=Object.assign({},ages,d.ages||{});
 return d.p?d.p.split(';').map((line,j)=>{
 const [token,demog,role]=line.trim().split(' '),key=i+'.'+token,spec=known[key]||{};
 assert(role&&/^[mfubnv]\d*$/.test(demog),line);
 const minor=/^[bn]/.test(demog)||demog==='v'&&/child|girl|daughter/.test(token+' '+role)||demog[0]==='v'&&demog.length>1&&+demog.slice(1)<18,gender=/^[mb]/.test(demog)?'male':/^[fv]/.test(demog)?'female':null;
 const code=/^[A-Z](?:\.[A-Z])?$/.test(token)?token+'._':token;
 const anonym=minor||!gender||/^[a-z]/.test(token)||demog[0]==='v'||/officer|supervisor|reference/.test(role);
 const pick=(arr,s)=>arr[parseInt(hash(d.id+key+s).slice(0,8),16)%arr.length];
 let name=null;
 if(!anonym){
 name=g.unassigned_synthetic_adult_options.find(p=>p.gender===gender&&!used.has(p.name))?.name;
 for(let k=0;!name&&k<150;k++){
 let n=pick(bank[gender+'_given_names'],'given'+k)+' '+pick(bank.family_names,'family'+k);
 if(!used.has(n)&&!bank.excluded_source_full_names.includes(n))name=n
 }
 assert(name&&!used.has(name));used.add(name)
 }
 let age=+demog.substring(1)||ageMap[key]||null;
 let age_basis=spec.birth_year?'birth_year_range':+demog.substring(1)?'source':age?'synthetic':'not_assigned';
 if(spec.birth_year)assert(age&&age_basis==='birth_year_range','Missing source age range at '+key);
 if(!age&&!anonym){age=pick(Array.from({length:36},(_,i)=>i+24),'years');age_basis='synthetic'}
 if(role==='treating_doctor'&&age&&age<28)age=36;
 if(minor)assert(!name&&(!age||age<18));
 return {person_id:'P'+(j+1),code,role,gender,name,age,age_basis,...(spec.birth_year?{possible_ages:[age,age+1],age:null}:{}),...spec,
 minor_protected:minor,name_basis:name?'fictional':'role_only',presentation:name?(spec.profession?'age_occupation':spec.marital_status_ar?'age_family':'age_only'):'role_only'}
 }):[]
}
async function main(){
 const byFile=new Map(),raw=[],queue=[],log=[],sets={SR:[],PJ:[],BOTH:[]},holds=[];
 for(let [i,r] of records.entries()){
 let m=r.source_metadata;if(!byFile.has(m.file))byFile.set(m.file,new Map());byFile.get(m.file).set(m.row_zero_based,i)
 }
 for(let [file,rows] of byFile){
 let ix=0;for await(let line of require('node:readline').createInterface({input:fs.createReadStream(file),crlfDelay:Infinity})){
 if(!line.trim())continue;
 let i=rows.get(ix++);if(i==null)continue;
 let source=JSON.parse(line),m=records[i].source_metadata;
 assert.equal(source.id,m.source_id);assert.equal(source.language,records[i].source_language);assert.equal(hash(source.text),m.full_text_sha256);
 raw[i]=source.text;
 assert.equal(m.segments.map(x=>source.text.slice(x.start,x.end)).join('\n'),records[i].raw_facts_text)
 }}
 const ids=new Set();
 for(let [i,r] of records.entries()){
 const decision=review[i],s=raw[i],prior=r.record_id,cat=r.target_category,m=r.source_metadata;
 const marks=[...s.matchAll(/(?:^|\s)([A-F])\.(?!_)(?:-\s*|[a-z]\.?(?=\s)|(?=\s))/gu)];
 const c=marks.find(v=>v[1]==='C'),next=marks.find(v=>c&&v.index>c.index&&v[1]>'C');
 const line={index:i,candidate_id:prior,file:m.file,row:m.row_zero_based,full_text_sha256:m.full_text_sha256,section_C:c?[c.index,next?.index||s.length]:null};
 if(!decision){queue.push({...line,review_status:'awaiting_individual_review',original_category:cat});continue}
 assert.equal(decision.id,prior);
 const {action,previous_note,duplicate_of,parts}=decision;
 const audit={...line,held:false,old_category:cat,note:decision.note,action,previous_note};
 log.push(audit);
 if(duplicate_of)audit.companion_to=duplicate_of;
 if(action==='merge'||action==='exclude'){
   audit.outputs=[];
   audit.evidence_spans=decision.spans;
   continue;
 }
 if(parts)audit.outputs=[];
 for(const [part,override] of (parts||[{}]).entries()){
 const d={...decision,...override},target=d.cat||cat;
 const g=r[cat.toLowerCase()+'_generation'];
 const peopleList=people(i,r,d,g);
 const segments=d.spans.map(([start,end])=>{
 assert(end>start&&end<=s.length);let section=marks.filter(v=>v.index<=start).at(-1)?.[1]||'intro';
 return {section,start,end}
 });
 if(!resolutions[i]?.spans&&!parts&&d.spans[0][0]===m.segments[0].start&&d.spans[0][1]===m.segments.at(-1).end)segments.splice(0,1,...m.segments);
 let t=segments.map(x=>s.slice(x.start,x.end)).join('\n');
 const changed=cat!==target,edited=hash(t)!==r.source_fact_sha256;
 const record_id=target+'_CH_'+hash(t.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu,'')).slice(0,16);
 assert(!ids.has(record_id));ids.add(record_id);
 const accident=d.accident??(target==='SR'||(target==='BOTH'&&(g.accident||i===25)));
 const route={record_id,category:target,passage_changed:edited,class_changed:changed,note:d.note};
 if(parts)audit.outputs.push(route);
 else Object.assign(audit,route);
 const generation={setting:g.setting,geography:g.geography,accident,report_style:accident?'SR_LED':target==='SR'?'SR_TRAFFIC':'PJ_LED',category_basis:d.kind?[d.kind]:g.category_basis,people:peopleList,context_note:d.note,
 instructions:'Follow incident wording and source qualifications. Use context_note as constraints, never as report prose. Anonymous roles stay anonymous. Preserve the order of events and the distinction between complaints, observations and later evidence. Do not repeat birth dates of minors. Omit allegations rejected in context_note. Use no zero casualty headings or empty seizure section. Omit unconfirmed procedures, court outcomes and claims of legal responsibility. Do not convert test values or treat later assessments as observations at the scene.'};
 const entry={...r,record_id,candidate_id:prior,target_category:target,sr:+(target!=='PJ'),pj:+(target!=='SR'),sub_crime_type:d.kind||r.sub_crime_type,raw_facts_text:t,source_fact_length_chars:[...t].length,source_fact_sha256:hash(t),source_metadata:{...m,segments},review_status:d.hold?'hold':'individual_source_review'};
 if(parts){
   entry.incident_number=part+1;
   entry.incident_count=parts.length;
   generation.instructions+=' Draft only this incident. Use the full source to check the scoped facts without importing the other incident. Group all records with this candidate_id together when splitting data.';
 }
 if(d.split_policy)entry.split_policy=d.split_policy;
 if(d.supplemental_evidence)generation.supplemental_evidence=d.supplemental_evidence;
 if(d.limits){
   generation.evidence_limits=d.limits;
   generation.instructions+=' Apply evidence_limits and context_note. Omit disputed conclusions, unknown numbers and unsupported headings, including any unconfirmed casualty total in a title. For brief_only, use a short factual account without filling gaps.';
 }
 const companionIndex=Object.keys(review).find(k=>review[k].duplicate_of===prior);
 if(companionIndex!=null){
 const other=records[companionIndex],decision=review[companionIndex];assert(decision.action.startsWith('merge'));
 const otherSegments=(decision.companion_spans||decision.spans).map(([start,end])=>({start,end}));
 const more=otherSegments.map(({start,end})=>raw[companionIndex].slice(start,end)).join('\n');
 generation.companion_source={candidate_id:other.record_id,source_metadata:{...other.source_metadata,segments:otherSegments},raw_facts_text:more,source_fact_sha256:hash(more),aliases:d.aliases,same_incident:true,...(decision.action==='merge'?{context_note:decision.note}:{})};
 generation.instructions+=' Include complementary facts from companion_source once. Resolve people using aliases and any companion context_note. Apply aliases to people only, never to location codes.';
 assert(d.aliases);
 if(decision.shared_code)generation.keep_with_candidate=other.record_id;
 generation.split_restriction='Keep both sources together and respect both original splits.';
 }
 if(action==='merge_and_release'){
   const parent=Object.values(sets).flat().find(x=>x.candidate_id===duplicate_of);
   assert(parent&&parent.source_metadata.split===m.split);
   const parentGen=parent[parent.target_category.toLowerCase()+'_generation'];
   const p=peopleList.find(x=>x.code===d.shared_code);
   const q=parentGen.people.find(x=>x.code===d.shared_code);
   assert(p&&q&&p.age===q.age&&p.gender===q.gender);
   p.name=q.name;
   generation.keep_with_candidate=duplicate_of;
   generation.instructions+=' Use only the separate driving incident. The same person also appears in the linked PJ input. Do not import its facts.';
 }
 if(d.related){
 const {index:j,source_id:linked,codes,spans}=d.related,other=records[j];
 assert.equal(other.record_id,linked);assert.equal(other.source_metadata.split,m.split);
 const otherGeneration=sets[target].find(x=>x.candidate_id===linked)[target.toLowerCase()+'_generation'];
 const additional=spans.map(([l,h])=>raw[j].slice(l,h)).join('\n');
 const metadata={...other.source_metadata,segments:spans.map(([start,end])=>({start,end}))};
 generation.related_source={candidate_id:linked,source_metadata:metadata,raw_facts_text:additional,source_fact_sha256:hash(additional),same_codes:codes};
 for(const code of codes){
 const p=generation.people.find(z=>z.code===code),q=otherGeneration.people.find(z=>z.code===code);
 assert(p&&additional.includes(code));if(!q)continue;
 assert.equal(p.gender,q.gender);assert.equal(p.age,q.age);assert.deepEqual(p.possible_ages,q.possible_ages);
 p.name=q.name;
 }
 generation.instructions+=' Use related_source only to supplement the same June incident once. Keep the May episodes in their own input.';
 generation.keep_with_candidate=linked;otherGeneration.keep_with_candidate=prior;
 }
 delete entry[cat.toLowerCase()+'_generation'];entry[target.toLowerCase()+'_generation']=generation;
 if(d.hold)holds.push(entry);else sets[target].push(entry)
 }
 }
 for(let cat of Object.keys(sets))write('input_'+cat.toLowerCase()+'.json',{schema:'swiss_context_v1',target_category:cat,count:sets[cat].length,records:sets[cat]});
 const routes=log.flatMap(x=>x.outputs??[x]);
 const excluded=log.filter(x=>x.action==='exclude');
 const totals={
   source_rows_checked:records.length,individual_reviews:log.length,
   original_holds:originalHolds.length,companions:log.filter(x=>x.companion_to).length,
   companion_only:log.filter(x=>x.action==='merge').length,excluded:excluded.length,
   split_sources:log.filter(x=>x.action==='split').length,active_inputs:routes.length-holds.length,
   passage_changes:routes.filter(x=>x.passage_changed).length,class_changes:routes.filter(x=>x.class_changed).length,
   held:holds.length,remaining:queue.length,
   profiles:Object.values(sets).flat().reduce((n,r)=>n+r[r.target_category.toLowerCase()+'_generation'].people.length,0)
 };
 write('excluded.json',excluded);
 assert.equal(records.length,950);assert.equal(queue.length+log.length,950);
 write('audit.json',{totals,records:log});write('remaining.json',queue);write('held.json',holds);console.log(totals)
}
main().catch(e=>{console.error(e);process.exitCode=1})
