/* Shared identity and read projection for every floor. No network, storage,
   AI, statistical scoring, database migration or inferred learning events. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./knowledge-registry'),require('./knowledge-graph'));
  else root.ZhiliaoKnowledgeCenter=factory(root.CodeMentorKnowledgeRegistry,root.CodeMentorKnowledgeGraph);
})(typeof globalThis==='object'?globalThis:this,(registry,engine)=>{
  'use strict';
  if(!registry||!engine)throw Error('统一知识中心缺少已存在的注册表或关系引擎。');
  const graph=engine.createGraph(registry.getRegistry()),copy=value=>JSON.parse(JSON.stringify(value));
  const relations=registry.getRelations(),core=new Map(graph.listAll({priority:'core'}).map(node=>[node.id,node.aliases.find(a=>a.type==='legacy_id').value]));
  const kinds=new Set(['course','learning_content','exercise','external_question','reading_note']);
  const externalTags={'数组':'ds.linear.array','链表':'ds.linear.linked_list','栈':'ds.linear.stack','队列':'ds.linear.queue','堆':'ds.tree.heap','二叉树':'ds.tree.binary_tree','二叉搜索树':'ds.tree.bst','二分查找':'ds.search.binary_search','哈希表':'ds.search.hash','递归':'ds.algo.recursion','动态规划':'ds.algo.dp','贪心':'ds.algo.greedy','回溯':'ds.algo.backtracking','分治':'ds.algo.divide_conquer','最短路':'ds.graph.shortest_path','最小生成树':'ds.graph.mst'};
  function list(filter={}){return graph.listAll(filter).filter(n=>!filter.category||n.category===filter.category);}
  function resolve(value,context){return graph.normalizeKp(value,context);}
  function legacyId(id){return core.get(id)||null;}
  function canonicalId(value,context){const result=resolve(value,context);return result.status==='matched'?result.id:null;}
  function resolveMany(values,context={}){
    let input=values,invalid=false;
    if(typeof input==='string'){if(input.trim().startsWith('[')){try{input=JSON.parse(input)}catch(_){invalid=true;input=[]}}else input=[input];}
    if(!Array.isArray(input)){invalid=input!=null;input=[];}
    const ids=[],issues=invalid?[{status:'invalid',input:values}]:[];
    for(const value of input){const result=resolve(value,context);if(result.status==='matched'){if(!ids.includes(result.id))ids.push(result.id);}else issues.push({input:value,status:result.status,candidates:result.candidates||[]});}
    return {ids,issues};
  }
  function recordKnowledge(record,context={}){
    // Explicit IDs are authoritative. Never hide a stale/invalid ID by falling
    // back to a Chinese label that happens to resemble a current node.
    if(Object.prototype.hasOwnProperty.call(record,'knowledge_ids')){
      if(!Array.isArray(record.knowledge_ids))return {ids:[],issues:[{status:'invalid_id_list',input:record.knowledge_ids}]};
      const ids=[],issues=[];
      for(const id of record.knowledge_ids){if(typeof id==='string'&&graph.getNode(id)){if(!ids.includes(id))ids.push(id);}else issues.push({status:'unknown_id',input:id});}
      return {ids,issues};
    }
    if(record.kp_id!=null)return recordKnowledge({knowledge_ids:[record.kp_id]});
    return resolveMany(record.knowledge_points??record.knowledge_point??record.knowledgePoints??[],{language:record.language||context.language,domain:context.domain});
  }
  function bind(type,record,context={}){
    if(!kinds.has(type)||!record||typeof record!=='object'||record.id==null)throw Error('数据关联需要明确的实体类型和稳定 ID。');
    let result;
    if(type==='external_question'&&!Object.prototype.hasOwnProperty.call(record,'knowledge_ids')){
      const ids=[],issues=[];
      for(const tag of record.knowledgePoints||[]){const id=externalTags[tag];if(id){if(!ids.includes(id))ids.push(id);}else{const matched=resolve(tag,{domain:'ds'});if(matched.status==='matched'){if(!ids.includes(matched.id))ids.push(matched.id);}else issues.push({input:tag,status:'requires_explicit_topic_id'});}}
      result={ids,issues};
    }else result=recordKnowledge(record,context);
    return {entity_type:type,entity_id:String(record.id),entity_version:record.question_version??record.version??null,knowledge_ids:result.ids,issues:result.issues};
  }
  function buildIndex(sources={}){
    const references=[],issues=[];
    const types={courses:'course',learningContent:'learning_content',exercises:'exercise',externalQuestions:'external_question',readingNotes:'reading_note'};
    for(const [field,type] of Object.entries(types))for(const record of sources[field]||[]){const link=bind(type,record);references.push(link);for(const issue of link.issues)issues.push({entity_type:type,entity_id:link.entity_id,...issue});}
    return {references,issues,forKnowledge(id,type){if(!graph.getNode(id))return [];return copy(references.filter(ref=>ref.knowledge_ids.includes(id)&&(!type||ref.entity_type===type)));}};
  }
  function projectLearning({attempts=[],diagnoses=[],exercises=[]},context={}){
    const index=new Map(exercises.map(row=>[String(row.id),row])),byKnowledge={},issues=[];
    const normalizedAttempts=attempts.map(row=>{
      const recorded=Object.prototype.hasOwnProperty.call(row,'knowledge_ids')||row.kp_id!=null;
      const source=recorded?row:index.get(String(row.exercise_id));
      const mismatch=!recorded&&source&&row.question_version!=null&&source.question_version!=null&&String(row.question_version)!==String(source.question_version);
      const result=mismatch?{ids:[],issues:[{status:'version_mismatch',input:row.exercise_id}]}:source?recordKnowledge(source,context):{ids:[],issues:[{status:'missing_exercise',input:row.exercise_id}]};
      const projected={...row,knowledge_ids:result.ids,knowledge_reference:recorded?'recorded_ids':'current_exercise_tags'};
      for(const id of result.ids)(byKnowledge[id]||(byKnowledge[id]=[])).push(projected);
      for(const issue of result.issues)issues.push({source:'attempt',record_id:row.id??null,...issue});return projected;
    });
    const normalizedDiagnoses=diagnoses.map(row=>{const result=recordKnowledge(row,context);for(const issue of result.issues)issues.push({source:'diagnosis',record_id:row.id??null,...issue});return {...row,knowledge_ids:result.ids};});
    return {attempts:normalizedAttempts,diagnoses:normalizedDiagnoses,byKnowledge,issues};
  }
  function canonicalMastery(results){const output={};for(const [key,result] of Object.entries(results||{})){const id=canonicalId(key,{language:'c'});if(id)output[id]={...result,id,legacy_id:legacyId(id)};}return output;}
  function validate(){const result=graph.validateGraph(),errors=result.errors.slice();for(const relation of relations)if(!graph.getNode(relation.from)||!graph.getNode(relation.to)||relation.from===relation.to)errors.push({code:'E_RELATED_NODE',relation});return {...result,valid:!errors.length,errors};}
  return Object.freeze({version:'1.0.0',schemaVersion:registry.schema_version,list,getNode:graph.getNode,resolve,resolveMany,canonicalId,legacyId,getCatalog:registry.getCatalog,
    prerequisites:graph.getDirectPrerequisites,allPrerequisites:graph.getAllPrerequisites,
    successors:id=>list().filter(node=>node.prerequisites.includes(id)).map(node=>node.id),
    related:id=>relations.filter(r=>r.from===id||r.to===id).map(r=>r.from===id?r.to:r.from),
    relations:()=>copy(relations),search:graph.searchKp,validate,recordKnowledge,bind,buildIndex,projectLearning,canonicalMastery});
});
