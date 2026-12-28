// Browser entry. Only type imports, no SDK, credentials or permissions here.
import type {view,Task} from '../../packages/contracts/task.ts';
import type {Route} from '../../packages/learning/router.ts';

type Snapshot=ReturnType<typeof view>;
type Reply=Exclude<Route,{status:'ready'|'needs_input'}>|{intent:'create';status:'needs_input';message:string;issues:string[];questionId?:string;hint?:string}|Snapshot;
function element<T extends HTMLElement=HTMLElement>(id:string) {
  const el=document.getElementById(id);
  if (!el) throw Error('缺少介面欄位');
  return el as T;
}
const composer=element<HTMLFieldSetElement>('composer');
const message=element<HTMLTextAreaElement>('message');
const file=element<HTMLInputElement>('file');
const stage=element('stage'), summary=element('summary'), rows=element('rows'), controls=element('controls');
const error=element('error'), details=element<HTMLDetailsElement>('details');
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const taskPath=(id:string)=>'/agent/tasks/'+id;
const stageNames:Record<Task['status'],string>={
  awaiting_approval:'核對預覽', running:'正在建立草稿',cancelled:'已取消，沒有執行',
  expired:'預覽已過期',succeeded:'已建立草稿',needs_reconciliation:'部分回執待核對',
  partial:'部分完成',failed:'沒有成功的項目',
};
const prompts:Record<string,string>={
  languages:'如何建立多語言頁面？',image:'如何上傳圖片？',incomplete:'幫我建立一個 About Us 頁面',
  batch:'幫我建立 10 個產品頁面',update:'幫我更新所有產品頁面的描述',
  guide:'如何建立一個新頁面？', mixed:'如何建立頁面？再幫我建立 About Us 頁面。',
  one:'建立一個 About Us 頁面，語言 en，內容：Meet our team.',
  text:'請根據附件建立兩份草稿',excel:'請根據附件建立 10 個產品頁面',
};
let attachment:File|undefined;
let taskId='';
let replyTo:string|undefined;
let busy=false;

function attach(value?:File) {
  replyTo=undefined;
  attachment=value;
  element('remove').hidden=!value;
  element('filename').textContent=value?'已附加 '+value.name:'可附 .txt、.md 或 .xlsx，一批最多十筆。';
}
function button(parent:HTMLElement,label:string,action:()=>void,primary=false) {
  const b=document.createElement('button');
  b.type='button';b.textContent=label;
  if (primary) b.className='primary';
  b.onclick=action;parent.append(b);return b;
}
function announce(text:string,description:string,route:string) {
  element('route').textContent=route;
  stage.textContent=text;summary.textContent=description;
  rows.replaceChildren();controls.replaceChildren();
  error.hidden=true;
}
function focusResult() {
  stage.focus({preventScroll:true});
  if (element('output').getBoundingClientRect().top>innerHeight*.64)
    element('output').scrollIntoView({block:'start'});
}
function restart() {
  if (busy) return;
  taskId='';history.replaceState(null,'','/');
  composer.disabled=false;message.value='';file.value='';attach();
  details.hidden=true;details.open=false;element('json').textContent='';
  announce('請輸入另一個問題或指令','計數與已提交的草稿會保留到本機服務停止。','Agent Service');
  message.focus();
}
function displayAnswer(value:Exclude<Reply,Snapshot>) {
  const title=value.status==='answered'?'找到手冊依據':value.status==='insufficient'?'證據不足':
    value.status==='needs_file'?'批量建頁需要資料':value.status==='not_enabled'?'已識別更新，功能未開放':
    value.status==='needs_input'?'請補齊資料':value.intent==='clarify'?'請澄清目標':
    value.status==='denied'?'沒有權限':'不支援此操作';
  const target=value.intent==='knowledge'?'RAG 查詢（本機手冊）':
    value.status==='needs_file'?'等待附件，尚未解析或呼叫 MCP':
    value.status==='needs_input'?'等待補充，尚未呼叫 MCP':
    value.intent==='update'?'能力檢查已停止，沒有更新工具':'停止處理，沒有呼叫工具';
  announce(title,value.message,value.intent+' / '+value.status+'　·　'+target);
  if (value.status==='needs_file') {
    button(controls,'填入 '+value.expectedRows+' 筆附件指令',()=>{
      message.value=value.suggestedMessage;
      announce('請核對輸入','選擇對應筆數的檔案，再送出完整指令。','Agent Service');
      message.focus();
    });
  }
  if (value.status==='answered') {
    const link=document.createElement('a');
    link.href='/guide';link.target='_blank';link.rel='noopener';
    link.textContent='來源　'+value.source;controls.append(link);
  }
  if (value.status==='needs_input') {
    for (const issue of value.issues) {
      const li=document.createElement('li');li.textContent=issue;rows.append(li);
    }
    if (value.questionId && value.hint) button(controls,'補充這份草稿',()=>{
      replyTo=value.questionId;
      message.value=value.hint!;
      announce('補充缺少的欄位','請按格式填入內文。下一步會預覽整份草稿。','Agent Service');
      message.focus();message.select();
    });
  }
}
function displayTask(t:Snapshot) {
  const pending=t.status==='awaiting_approval';
  const counts='成功 '+t.succeeded+' 筆　失敗 '+t.failed+' 筆　待核對 '+t.unknown+' 筆';
  const label=t.site+' ／ v'+t.version+' ／ '+t.items.length+' 份草稿';
  announce(stageNames[t.status],pending?label+' ／ 有效至 '+new Date(t.expiresAt).toLocaleTimeString():
    t.status==='cancelled'||t.status==='expired'?label:counts+(t.status==='running'?'　未回報 '+t.remaining+' 筆':''),
    t.intent+' / '+t.status);
  for (const item of t.items) {
    const result=t.results.find(r=>r.line===item.line);
    const li=document.createElement('li');
    const heading=document.createElement('b');
    const {title,language,content}=item.arguments;
    heading.textContent='第 '+item.line+' 行　'+title+'　'+language;
    const body=document.createElement('p');
    body.textContent=content;
    li.append(heading,body);
    if (result) {
      const receipt=document.createElement('code');
      receipt.textContent=result.status==='succeeded'?'草稿 '+result.pageId:
        result.status==='unknown'?'待核對，請勿重送':'失敗 '+result.code;
      li.append(receipt);
    }
    rows.append(li);
  }
  const path=taskPath(t.taskId);
  if (pending) {
    const check=document.createElement('input');check.type='checkbox';
    const label=document.createElement('label');label.append(check,'我已核對 training 站點、語言及每一行內文，只建立草稿。');
    const group=document.createElement('div');group.className='buttons';controls.append(label,group);
    const approve=button(group,'批准建立 '+t.items.length+' 份草稿',()=>{
      if (check.checked) void send(path+'/decision',{decision:'approve',version:t.version});
    },true);
    approve.disabled=true;
    check.onchange=()=>{approve.disabled=!check.checked;};
    button(group,'取消本次任務',()=>void send(path+'/decision',{decision:'cancel',version:t.version}));
  } else if (t.status==='needs_reconciliation') {
    button(controls,'核對原操作',()=>void send(path+'/reconcile',{version:t.version}),true);
  } else if (t.status!=='running') {
    button(controls,'繼續練習',restart,true);
  }
}

function validSnapshot(t:Snapshot) {
  if (!uuid.test(t.taskId) || (taskId && taskId!==t.taskId) || !Object.hasOwn(stageNames,t.status) ||
      t.site!=='training' || t.version!==1 || !Number.isSafeInteger(t.expiresAt) ||
      !Array.isArray(t.items) || !t.items.length || t.items.length>10 || !Array.isArray(t.results)) return false;
  if (!t.items.every(i=>i.tool==='create_page' && Number.isSafeInteger(i.line) && i.line>0 &&
      ['en','zh-HK'].includes(i.arguments.language) &&
      [i.arguments.title,i.arguments.content].every(s=>typeof s==='string' && s.trim()))) return false;
  const lines=new Set(t.items.map(i=>i.line));
  const ids=new Set<string>();
  if (lines.size!==t.items.length || t.results.length>t.items.length) return false;
  for (const r of t.results) {
    if (!lines.delete(r.line)) return false;
    if (r.status==='succeeded') {
      if (typeof r.pageId!=='string' || !r.pageId.trim() || ids.has(r.pageId)) return false;
      ids.add(r.pageId);
    } else if (r.status!=='failed' && r.status!=='unknown') return false;
  }
  if (t.succeeded!==ids.size || t.remaining!==lines.size ||
      t.failed!==t.results.filter(r=>r.status==='failed').length ||
      t.unknown!==t.results.filter(r=>r.status==='unknown').length) return false;
  switch (t.status) {
    case 'awaiting_approval':case 'expired':case 'cancelled':return !t.results.length;
    case 'running':return true;
    case 'succeeded':return ids.size===t.items.length;
    case 'needs_reconciliation':return !lines.size && t.unknown>0;
    case 'partial':return !lines.size && !t.unknown && !!t.failed && !!ids.size;
    case 'failed':return t.failed===t.items.length;
    default:return false;
  }
}

// Only the intake and the explicit decision/reconciliation buttons issue POST.
// A timeout or a browser reload can only lead to a read of the existing task.
async function send(path:string,body?:FormData|object) {
  if (busy) return;
  busy=true;composer.disabled=true;controls.replaceChildren();
  if (body) {details.hidden=true;details.open=false;}
  const until=Date.now()+60000;
  let next=path;
  let focus=true;
  try {
    for (;;) {
      const headers=new Headers({'X-Lab-Request':'1'});
      if (body && !(body instanceof FormData)) headers.set('Content-Type','application/json');
      const reply=await fetch(next,{
        method:body?'POST':'GET',headers,credentials:'omit',redirect:'error',
        body:body instanceof FormData?body:body?JSON.stringify(body):undefined,
        signal:AbortSignal.timeout(18000),
      });
      for(const key of ['discoveries','tools','requests','commits']) {
        element(key).textContent=reply.headers.get('X-Lab-'+key)??'—';
      }
      if (reply.status===413) throw Error('檔案太大，請改用教學範本。');
      if (reply.status===409) throw Error(next==='/agent/messages'?
        '補充格式不符或對話已失效。請重新輸入完整指令。':'這個版本已被處理或過期，請讀取原任務。');
      if (reply.status===404) {
        taskId='';history.replaceState(null,'','/');
        throw Error('找不到本機任務，請核對工作坊是否曾重新啟動。');
      }
      if (reply.status===400) throw Error('請檢查資料。Excel 上限 512 KiB，文字檔上限 64 KiB。');
      if (!reply.ok) throw Error('HTTP '+reply.status+'，未能確認結果。');
      const data:Reply=await reply.json();
      element('json').textContent=(body?'POST ':'GET ')+next+'　HTTP '+reply.status+'\n'+JSON.stringify(data,null,2);
      details.hidden=false;
      if (!('taskId' in data)) {
        if (taskId || typeof data.message!=='string') throw Error('回應格式不符');
        displayAnswer(data);focusResult();break;
      }
      if (data.intent!=='create' || !validSnapshot(data)) throw Error('任務回執未通過檢查。');
      taskId=data.taskId;
      if (location.hash!=='#'+taskId) history.replaceState(null,'','/#'+taskId);
      displayTask(data);
      if (focus) focusResult();
      focus=false;
      if (data.status!=='running') break;
      if (Date.now()>=until) throw Error('仍在處理，稍後再查詢此任務。');
      await new Promise(resolve=>setTimeout(resolve,250));
      body=undefined;next=taskPath(taskId);
    }
  } catch (err) {
    announce('暫停處理','請勿把逾時當成失敗或再次提交相同操作。','Agent Service');
    error.textContent=err instanceof Error?err.message:'暫時無法取得回應。';error.hidden=false;
    if (taskId) button(controls,'讀取原任務',()=>void send(taskPath(taskId)),true);
    focusResult();
  } finally {busy=false;composer.disabled=!!taskId;}
}

element('intake').onsubmit=event=>{
  event.preventDefault();
  if (busy || taskId || !message.value.trim()) return;
  if (Array.from(message.value).length>55000) {
    details.hidden=true;
    announce('訊息太長','最多 55,000 個 Unicode 碼點。請分批，每次最多十筆。','Agent Service');
    focusResult();
    return;
  }
  if (!attachment) {
    const continuation=replyTo;
    replyTo=undefined;
    return void send('/agent/messages',{message:message.value,replyTo:continuation});
  }
  const form=new FormData();form.set('message',message.value);form.set('file',attachment);
  void send('/agent/messages',form);
};
document.querySelectorAll<HTMLButtonElement>('[data-case]').forEach(b=>b.onclick=async()=>{
  if (busy || taskId) return;
  const name=b.dataset.case!;
  if (!(name in prompts)) return;
  file.value='';attach();message.value=prompts[name];
  details.hidden=true;
  announce('請核對輸入','選擇例句不會自動提交。','Agent Service');
  if (name==='excel'||name==='text') {
    composer.disabled=true;
    const filename=name==='text'?'pages.txt':'products.xlsx';
    try {
      const response=await fetch('/'+filename,{credentials:'omit',redirect:'error'});
      if (!response.ok) throw Error();
      attach(new File([await response.blob()],filename));
    } catch {error.hidden=false;error.textContent='讀取練習檔案失敗。請從 fixtures 選取。';}
    finally {composer.disabled=false;}
  }
});
element('choose').onclick=()=>file.click();
file.onchange=()=>{if(file.files?.[0]) attach(file.files[0]);};
element('remove').onclick=()=>{file.value='';attach();};

const resume=location.hash.slice(1);
if (uuid.test(resume)) {
  taskId=resume;
  void send(taskPath(taskId));
} else composer.disabled=false;
