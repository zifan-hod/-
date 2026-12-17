/* Staged protected grading adapter. Not mounted until cloud acceptance passes.
   Uses the caller's official SDK instance; never calls AI or direct SQL writes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ZhiliaoExerciseGrade=api;})(typeof globalThis==='object'?globalThis:this,()=>{
  'use strict';
  const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const nil='00000000-0000-0000-0000-000000000000';
  const stable=v=>Array.isArray(v)?'['+v.map(stable).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}':JSON.stringify(v);
  function error(code,retryable=false){const e=Error(code);e.code=code;e.retryable=retryable;return e;}
  const positive=v=>Number.isSafeInteger(v)&&v>0;
  const attemptId=v=>positive(v)||typeof v==='string'&&/^[1-9][0-9]*$/.test(v);
  const businessCodes=new Set(['AUTH_REQUIRED','REQUEST_ID_REQUIRED','REQUEST_ID_CONFLICT','RATE_LIMITED','INVALID_INPUT','QUESTION_NOT_READY','INDEPENDENT_REVIEW_REQUIRED']);
  function validate(request){
    if(!request||request.schema!==1||typeof request.owner_id!=='string'||!request.owner_id||!positive(request.exercise_id)||!positive(request.version)||request.version>2147483647||!UUID.test(request.client_request_id)||request.client_request_id===nil)throw error('INVALID_REQUEST');
    let json;try{json=JSON.stringify(request.answer)}catch{throw error('INVALID_REQUEST')}
    if(!json||new TextEncoder().encode(json).length>16000)throw error('INVALID_REQUEST');
    const copy=JSON.parse(json);if(!copy||typeof copy!=='object'||Array.isArray(copy))throw error('INVALID_REQUEST');
    return {schema:1,owner_id:request.owner_id,exercise_id:request.exercise_id,answer:copy,version:request.version,client_request_id:request.client_request_id.toLowerCase()};
  }
  function response(data,request){
    if(data?.ok===false){if(!businessCodes.has(data.code))throw error('UNEXPECTED_RESPONSE');throw error(data.code,data.code==='RATE_LIMITED'||data.code==='AUTH_REQUIRED')}
    const fields=['ok','attempt_id','exercise_id','client_request_id','version','is_correct','score','source'];
    if(!data||Object.keys(data).some(k=>!fields.includes(k))||data.ok!==true||!attemptId(data.attempt_id)||data.exercise_id!==request.exercise_id||data.client_request_id!==request.client_request_id||data.version!==request.version||typeof data.is_correct!=='boolean'||data.score!==(data.is_correct?100:0)||data.source!=='server_objective_v2')throw error('UNEXPECTED_RESPONSE');
    return Object.fromEntries(fields.map(k=>[k,data[k]]));
  }
  function create({cloud,storage,uuid=()=>crypto.randomUUID(),delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){
    if(!cloud?.auth?.getSession||!cloud?.database?.rpc||!storage)throw error('ADAPTER_NOT_READY');
    const prefix='zhiliao.formal-grade.v2.pending.',inflight=new Map();
    const key=r=>prefix+encodeURIComponent(r.owner_id)+'.'+r.client_request_id;
    async function owner(){const result=await cloud.auth.getSession();if(result?.error||!result?.data?.user?.id)throw error('AUTH_REQUIRED',true);return result.data.user.id;}
    async function check(id){if(await owner()!==id)throw error('ACCOUNT_CHANGED')}
    function remember(request){const json=stable(request),k=key(request);try{const old=storage.getItem(k);if(old!==null&&old!==json)throw error('REQUEST_ID_CONFLICT');storage.setItem(k,json);if(storage.getItem(k)!==json)throw error('LOCAL_SAVE_FAILED')}catch(e){if(e.code==='REQUEST_ID_CONFLICT')throw e;throw error('LOCAL_SAVE_FAILED')}return request;}
    async function prepare({exercise_id,answer,version}){return remember(validate({schema:1,owner_id:await owner(),exercise_id,answer,version,client_request_id:uuid()}));}
    async function send(input){
      const request=validate(input);await check(request.owner_id);remember(request);
      for(let attempt=0;attempt<3;attempt++){
        let result;try{result=await cloud.database.rpc('grade_exercise_v2',{p_exercise_id:request.exercise_id,p_answer:request.answer,p_client_request_id:request.client_request_id,p_version:request.version})}
        catch{await check(request.owner_id);throw error('NETWORK_UNCONFIRMED',true)}
        await check(request.owner_id);
        if(result?.error){
          // Actual official SDK wraps PostgreSQL codes as DATABASE_<code>.
          // Match codes, never message text; keep unknown namespaces unrecognized.
          const code=typeof result.error.code==='string'?result.error.code.replace(/^DATABASE_/,''):'';
          if(code==='40001'||code==='40P01'){
            if(attempt<2){await delay(50*2**attempt);await check(request.owner_id);continue}
            throw error('RETRY_SAME_REQUEST',true);
          }
          if(code==='PGRST202'||code==='42883')throw error('RPC_NOT_READY');
          if(code==='42501')throw error('PERMISSION_DENIED');
          throw error('SAVE_UNCONFIRMED',true);
        }
        const confirmed=response(result?.data,request);let localPendingCleanup=false;
        try{storage.removeItem(key(request))}catch{localPendingCleanup=true}
        return {status:'confirmed',result:confirmed,localPendingCleanup};
      }
    }
    function submit(input){let request;try{request=validate(input)}catch(e){return Promise.reject(e)}const k=key(request),old=inflight.get(k),body=stable(request);if(old){if(old.body!==body)return Promise.reject(error('REQUEST_ID_CONFLICT'));return old.promise}const promise=send(request).finally(()=>{if(inflight.get(k)?.promise===promise)inflight.delete(k)});inflight.set(k,{body,promise});return promise;}
    async function pending(){const id=await owner(),start=prefix+encodeURIComponent(id)+'.',rows=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(!k?.startsWith(start))continue;let r;try{r=validate(JSON.parse(storage.getItem(k)))}catch{throw error('PENDING_DATA_INVALID')}if(r.owner_id!==id||key(r)!==k)throw error('PENDING_DATA_INVALID');rows.push(r)}return rows;}
    async function retry(client_request_id){if(!UUID.test(client_request_id)||client_request_id===nil)throw error('INVALID_REQUEST');const id=await owner();let stored;try{stored=storage.getItem(prefix+encodeURIComponent(id)+'.'+client_request_id)}catch{throw error('LOCAL_READ_FAILED')}if(!stored)throw error('PENDING_NOT_FOUND');let request;try{request=validate(JSON.parse(stored))}catch{throw error('PENDING_DATA_INVALID')}if(request.owner_id!==id||request.client_request_id!==client_request_id)throw error('PENDING_DATA_INVALID');return submit(request);}
    return {prepare,submit,retry,pending};
  }
  return {create};
});
