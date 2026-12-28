import test from 'node:test';
import assert from 'node:assert/strict';

// This process never delegates to a network fetch. No credential from the host
// is used, no upload occurs. These fake responses test SDK integration only.
Object.assign(process.env,{
  OPENAI_API_KEY:'synthetic-training-key',OPENAI_MODEL:'synthetic-model',
  TRAINING_STORE_ID:'vs_guide',TRAINING_FILE_ID:'file-guide',
  OPENAI_AGENTS_DISABLE_TRACING:'1',OPENAI_BASE_URL:'http://127.0.0.1:1/v1',
});
const attrs={tenant:'demo',site:'training',audience:'editor',language:'zh-HK',revision:'v3'};
const proposal={intent:'create',title:'About Us',language:null,content:null};
const text='先確認站點已啟用目標語言。';
const history=[];
let scenario='';
const response=output=>Response.json({
  id:'resp_001',object:'response',created_at:1,status:'completed',model:'synthetic-model',output,
  usage:{input_tokens:5,output_tokens:6,total_tokens:11},
});
const message=(text,annotations=[])=>({type:'message',id:'msg_01',role:'assistant',status:'completed',
  content:[{type:'output_text',text,annotations}]});
function checkFilters(filters) {
  assert.equal(filters.type,'and');
  assert(filters.filters.every(f=>f.type==='eq'));
  assert.deepEqual(Object.fromEntries(filters.filters.map(f=>[f.key,f.value])),attrs);
}
globalThis.fetch=async(input,init)=>{
  const request=new Request(input,init);
  const path=new URL(request.url).pathname;
  const data=request.headers.get('content-type')?.startsWith('application/json') && request.body
    ? await request.json():null;
  history.push([request.method,path]);
  assert.equal(request.headers.get('authorization'),'Bearer synthetic-training-key');
  if (scenario==='index') {
    if (path==='/v1/vector_stores') return Response.json({id:'vs_guide'});
    if (path==='/v1/files') {
      const form=await request.formData();
      assert.equal(form.get('purpose'),'assistants');
      assert.match(await form.get('file').text(),/編輯指南 v3/);
      return Response.json({id:'file-guide'});
    }
    assert.equal(path,'/v1/vector_stores/vs_guide/files');
    if (request.method==='POST') {
      assert.deepEqual(data.attributes,attrs);assert.equal(data.file_id,'file-guide');
      return Response.json({id:'file-guide'});
    }
    return Response.json({data:[{id:'file-guide',status:'completed'}],has_more:false});
  }
  if (scenario==='search') {
    assert.equal(path,'/v1/vector_stores/vs_guide/search');
    checkFilters(data.filters);
    return Response.json({object:'vector_store.search_results.page',data:[
      {file_id:'file-guide',score:0.8,content:[{type:'text',text}],attributes:attrs},
    ],has_more:false});
  }
  assert.equal(path,'/v1/responses');
  assert.equal(data.model,'synthetic-model');assert.equal(data.store,false);
  if (scenario==='prompt') return response([message('請補充語言和內文。')]);
  if (scenario==='extract' || scenario==='agent') {
    assert.equal(data.text.format.type,'json_schema');
    assert.equal(data.text.format.strict,true);
    assert(!data.tools?.length);
    return response([message(JSON.stringify(proposal))]);
  }
  if (scenario==='function') {
    if (data.tools) {
      assert.equal(data.tools[0].name,'measure_title');
      assert.equal(data.tool_choice,'required');
      assert.equal(data.parallel_tool_calls,false);
      return response([
        {type:'reasoning',id:'rs_01',summary:[],encrypted_content:'fixture'},
        {type:'function_call',name:'measure_title',id:'fc_01',call_id:'call_01',arguments:'{"title":"About Us"}'},
      ]);
    }
    assert.deepEqual(data.input.slice(1).map(v=>v.type),['reasoning','function_call','function_call_output']);
    assert.deepEqual(data.input.at(-1),{type:'function_call_output',call_id:'call_01',output:'{"count":8}'});
    return response([message('8 個碼點')]);
  }
  assert.equal(data.tool_choice.type,'file_search');
  assert.deepEqual(data.include,['file_search_call.results']);
  checkFilters(data.tools[0].filters);
  const hits=[{file_id:scenario==='wrong'?'other':'file-guide',text}];
  const citation={type:'file_citation',file_id:scenario==='fake'?'other':'file-guide',filename:'editor-guide.md',index:1};
  return response([
    {type:'file_search_call',id:'fs_01',queries:['語言'],status:scenario==='failed'?'failed':'completed',
      results:scenario==='empty'?[]:hits},
    message(text,scenario==='uncited'?[]:[citation]),
  ]);
};
const run=async(name,script=name)=>{
  scenario=name;history.length=0;
  return import('./'+script+'.ts');
};

test('prompt、extract 和 Agents SDK 使用不儲存的請求，模型未獲寫入工具',async()=>{
  await run('prompt');
  const {extract}=await run('extract');
  assert.deepEqual(await extract('建立 About Us 頁面',process.env.OPENAI_MODEL),proposal);
  await run('agent','draft-agent');
  assert.equal(history.length,1);
});
test('函式呼叫保留 reasoning、call_id 和已驗證的函式輸出',async()=>{
  await run('function');assert.equal(history.length,2);
});
test('文件上傳、索引狀態和檢索套用同一組站點與權限標籤',async()=>{
  await run('index','index-guide');assert.equal(history.length,4);
  await run('search','retrieve');assert.equal(history.length,1);
});
test('File Search 來源、拒答與故障分開處理',async()=>{
  const {answer}=await run('answer');
  const ask=()=>answer('如何新增英文版？',{model:'synthetic-model',storeId:'vs_guide',fileId:'file-guide'});
  assert.equal((await ask()).sources[0].id,'file-guide');
  for (scenario of ['uncited','empty','fake']) {
    const reply=await ask();
    assert.equal(reply.sources.length,0);
    assert.doesNotMatch(reply.text,/先確認/);
  }
  scenario='wrong';await assert.rejects(ask(),/授權/);
  scenario='failed';await assert.rejects(ask(),/檢索未完成/);
});
