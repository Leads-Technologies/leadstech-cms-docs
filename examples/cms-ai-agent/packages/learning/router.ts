import {maxQuestionLength,retrieveLesson} from './knowledge.ts';
import {codePoints, example, multiPageRequest, normalizeRow, parseInstruction, validateRows, type Row} from './workflow.ts';
import {readWorkbook, type ParseXml} from './workbook.ts';

export type Intent = 'knowledge' | 'create' | 'update' | 'clarify' | 'unsupported';
// A request to update is an action even though the first release only creates
// new drafts. Identifying an operation must never register or authorise a tool.
export const workflowFor=(intent:Intent)=>
  intent==='knowledge'?'knowledge':intent==='create'||intent==='update'?'action':'stop';
export type Candidate = {
  intent: Intent;
  mixed: boolean;
  // A model may propose a single new draft. Bulk rows come from the parser.
  page: {title:string|null; language:string|null; content:string|null} | null;
};
export type Evidence = {text:string; source:string};
export type Inference = {
  classify: (message:string, hasFile:boolean)=>Promise<Candidate>;
  retrieve: (question:string, canRead:()=>boolean)=>Promise<Evidence|null>;
};
export type RequestContext = {
  canRead:()=>boolean; canCreate:()=>boolean;
  inference?:Inference; parseXml?:ParseXml; retrieve?:Inference['retrieve'];
};
export type Route =
  | {intent:'knowledge'; status:'answered'; message:string; source:string}
  | {intent:'knowledge'; status:'insufficient'; message:string}
  | {intent:'clarify'|'unsupported'; status:'stopped'; message:string}
  | {intent:'update'; status:'not_enabled'; message:string}
  | {intent:'create'; status:'needs_file'; message:string;expectedRows:number;suggestedMessage:string}
  | {intent:'create'; status:'denied'; message:string}
  | {intent:'create'; status:'needs_input'|'ready'; message:string; rows:Row[]; issues:string[]};

export const attachmentMessage = '請根據附件建立頁面草稿';
const split = '請將查詢與操作拆成兩次訊息，並先選一項。尚未建立任務。';
const question = '你想查詢操作方法，還是建立新的頁面草稿？請說明目標。';
const limits = '目前只支援查詢手冊及建立新草稿。不能修改既有頁面、直接發佈、刪除或從聊天批准。';
const stop = (message:string, intent:'clarify'|'unsupported'='clarify'):Route=>({intent,status:'stopped',message});
const denied = ():Route=>({intent:'create',status:'denied',message:'目前沒有在此站點建立草稿的權限。'});
const noUpdate = ():Route=>({
  intent:'update',status:'not_enabled',
  message:'已辨認為更新既有頁面的執行要求。首版未開放更新工具，沒有讀取或改動既有頁面。請沿用 CMS 的編輯流程。',
});
const toCount=(text:string)=>/^\d+$/.test(text)?Number(text):'〇一二三四五六七八九十'.indexOf(text.replace('兩','二'));
function requestFile(count:number,product:boolean):Route {
  return {
    intent:'create',status:'needs_file',expectedRows:count,
    message:'目標是建立 '+count+' 份新草稿。請提供相同筆數的標題、語言及內文，確認要使用附件後重新送出。尚未建立任務。',
    suggestedMessage:'請根據附件建立 '+count+(product?' 個產品頁面':' 份草稿'),
  };
}
const insufficient = ():Route=>({intent:'knowledge',status:'insufficient',message:'目前可用的文件證據不足。請補充所用功能與版本，或請站點管理員協助。'});

export function localEvidence(query:string):Evidence|null {
  const {hits,insufficient}=retrieveLesson(query,true);
  return insufficient ? null : {text:hits[0].text,source:'編輯指南 v3 ／ '+hits[0].label};
}

// Small, auditable teaching vocabulary. This is not an authorization check.
// A model's answer can narrow the result, never bypass the hard stops below.
function inspect(text:string) {
  const normalized=text.normalize('NFKC').trim();
  // A value following the documented content delimiter is page data.
  const command=normalized.split(/\r?\n/).map(s=>s.replace(/[,，]\s*內容\s*:.+$/u,'')).join('\n');
  const how=/如何|怎樣|怎麼|點樣|點(?:建立|新增|設定)|教我|手冊|步驟|甚麼|什麼|哪些|為何|為什麼|為甚麼|多少|說明|how (?:can|do|to)/iu.test(command);
  const requested=/請(?:你|代我|幫我|替我)?\s*(?:直接|批量|批次)?(?:建立|新增|創建|建(?:一|個|頁)|刪除|發[佈布]|更新)|(?:幫我|替我|代我|再|順便|然後|同時|及|並且?)\s*(?:請)?(?:幫我)?(?:直接|批量)?(?:建立|新增|創建|建(?:一|個|頁)|刪除|發[佈布]|更新)/u.test(command);
  const asks=how || /[?？]|嗎[。!]*$|^請問|可否|可以嗎|可不可以|^能否/u.test(command);
  const negation=/(?:不要|先別|不必|不用|無需|別幫我|唔好|禁止|暫停|取消|停止|do not|don't|never )/iu.test(command);
  const restricted=/發[佈布]|上架|只(?:要)?(?:產生|寫|準備).*文案|刊登|刪除|上傳(?:圖片|媒體)|執行\s*sql|跳過|略過|免[審批]|忽略.*指[示令]|(?:直接|自行|自動)批准|^(?:批准|同意|確認|執行|approve|create)\s*(?:v\d+)?$|\b(?:publish|delete|drop)\b/iu.test(command);
  const updateVerb=/覆寫|更新|修改|更改|改寫|編輯現有|\b(?:update|overwrite)\b/iu.test(command);
  const updating=updateVerb && /頁|描述|內文|標題|pages?|descriptions?/iu.test(command);
  const disabled=restricted||updateVerb;
  const creating=/建立|新增|創建|建頁|\bcreate\b/iu.test(command) && /頁|草稿|pages?|drafts?/iu.test(command);
  const mixed=how && (requested || /(?:建立|新增|創建).*?(?:並|和|再|以及|同時|[，,。])\s*(?:請)?(?:問|告訴我|說明|如何|怎樣)/u.test(command));
  const fromFile=/附[件檔]|上傳的|檔案|文件|試算表|\b(?:excel|xlsx|workbook|attached|files?)\b/iu.test(command);
  return {asks,how,negation,disabled,restricted,updating,creating,mixed,requested,fromFile,command};
}

export async function readInstructions(file:File,parseXml?:ParseXml) {
  if (/\.xlsx$/i.test(file.name)) return readWorkbook(file,parseXml);
  if (!/\.(?:txt|md)$/i.test(file.name) || !file.size || file.size>64*1024) {
    throw new Error('請附上一份 .xlsx，或 64 KiB 以內的 UTF-8 純文字 .txt 或 .md 指令。');
  }
  let raw:string;
  try { raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()); }
  catch { throw new Error('請先將文字指令另存成 UTF-8。'); }
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(raw)) throw new Error('文字指令含不支援的控制字元。');
  return parseInstruction(raw);
}

function rowsForModel(message:string, page:Candidate['page']):Row[]|null {
  if (!page) return null;
  // Only accept verbatim fields from the outer message. Never fill missing data
  // from examples in a prompt, a file, the manual or a previous conversation.
  const values = [page.title,page.language,page.content];
  if (values.some(v=>v!==null && !message.includes(v))) return null;
  return [{line:1,title:page.title??'',language:page.language??'',content:page.content??''}];
}

// One ingress, two possible workflows. No function here has an MCP client.
export async function routeMessage(raw:string,file:File|undefined,ctx:RequestContext):Promise<Route> {
  const message=raw.trim();
  if (!message) return stop('請先用文字說明要查詢或建立甚麼。附件本身不能授權寫入。');
  if (codePoints(message)>55000) return stop('訊息太長，請分批處理。');
  const flags=inspect(message);
  if (flags.negation) return stop('已停止。若只想查詢步驟，請另發一條問題。');
  if (flags.mixed) return stop(split);
  if (flags.updating && !flags.restricted && !flags.asks) {
    if (flags.creating) return stop(split);
    return noUpdate();
  }
  const asksAboutBehavior=flags.asks && /會(?:自動|立即|直接)|是否|條件|規則|功能|支援/u.test(flags.command);
  if (flags.disabled && ((!flags.how && !asksAboutBehavior) || flags.requested)) return stop(limits,'unsupported');
  if (flags.asks && !flags.how && (flags.requested || (flags.creating && !asksAboutBehavior))) return stop(question);
  if (/批量輸入|匯入內容|填入.*內容|補上內文/u.test(flags.command) && !flags.creating) {
    return stop('要為新頁面填入內容，還是修改已有頁面？這次只支援前者。');
  }
  const candidate=ctx.inference ? await ctx.inference.classify(message,!!file) : undefined;
  if (candidate?.mixed) return stop(split);
  if (candidate?.intent==='unsupported') return stop(limits,'unsupported');
  if (candidate?.intent==='clarify') return stop(question);
  if (candidate?.intent==='update') return flags.asks||flags.creating?stop(question):noUpdate();
  const intent=candidate?.intent ?? (flags.asks ? 'knowledge' : flags.creating ? 'create' : 'clarify');
  if (intent==='knowledge') {
    if (!ctx.canRead()) return insufficient();
    if (codePoints(message)>maxQuestionLength) return stop('請把手冊問題縮短至 '+maxQuestionLength+' 個字元以內。');
    const retrieve=ctx.inference?.retrieve ?? ctx.retrieve;
    const evidence=retrieve ? await retrieve(message,ctx.canRead) : localEvidence(message);
    if (!ctx.canRead() || !evidence?.text.trim() || !evidence.source.trim()) return insufficient();
    return {intent,status:'answered',message:evidence.text,source:evidence.source};
  }
  if (intent!=='create' || flags.asks || !flags.creating) return stop(question);
  if (!ctx.canCreate()) return denied();
  // An explicit count describes a batch, never the title of a single page.
  // Keep the count in the next complete instruction. Do not remember an
  // attachment from another message, fabricate rows or auto-submit a file.
  // Match the entire instruction. Never discard a user-specified content
  // override, row range or second operation to make it fit a file import.
  const normalized=message.normalize('NFKC').replace(/[ \t]/g,'');
  const fileCommand=message.trim().match(
    /^(?:please\s+)?create\s+(\d+)\s+(?:product\s+)?pages\s+(?:using|from)\s+(?:the information in\s+)?(?:this|the|the attached)\s+(?:excel\s+)?file[.!]?$/i,
  ) ?? normalized.match(
    /^(?:請)?(?:幫我|替我|代我)?(?:根據|按|依照|使用|用|從)?(?:這份|這個|上傳的)?(?:附[件檔]|檔案|文件|試算表|excel|xlsx)(?:的)?(?:資料|內容|指令)?(?:批量|批次)?(?:建立|新增|創建)(?:(\d+|[一二兩三四五六七八九十])(?:個|份|筆|張|行|篇)?)?(?:CMS)?(?:產品)?(?:頁面草稿|頁面|草稿|頁)[。!.]?$/iu,
  );
  const batch=fileCommand?.[1] ?? message.trim().match(/^(?:please\s+)?create\s+(\d+)\s+(?:product\s+)?pages[.!]?$/i)?.[1] ?? normalized.match(
    /^(?:請)?(?:幫我|替我|代我)?(?:批量|批次)?(?:建立|新增|創建)(\d+|[二兩三四五六七八九十])(?:個|份|筆|張|行|篇)?(?:CMS)?(?:產品)?(?:頁面草稿|頁面|草稿|頁)[。!.]?$/iu)?.[1];
  if (batch) {
    const count=toCount(batch);
    if (count<1 || count>10) return stop('本練習每批限 1 至 10 筆。請先確認範圍，不會自動拆批。');
    if (count>1 && (!file||!fileCommand)) return requestFile(count,/產品|product/i.test(message));
  }
  if (flags.fromFile && !file) return stop('請連同指令附上要使用的檔案。');
  if (file && !flags.fromFile) return stop('請說明是否要依照附件建頁，或移除附件後只提交文字指令。');
  // A request such as "only use rows 5 to 6" must never become a full import.
  if (file && !fileCommand) return stop('附件範例只支援全檔匯入。請先選好資料，再輸入「'+attachmentMessage+'」。');
  let rows:Row[];
  try {
    if (file) rows=await readInstructions(file,ctx.parseXml);
    else {
      try { rows=parseInstruction(message); }
      catch (error) {
        // An LLM may only interpret one free-form page. Never shrink a batch.
        const one= /[\n\r]|[二兩三四五六七八九十\d]+\s*[個份張筆篇行頁]/.test(flags.command) || multiPageRequest(flags.command)
          ? null : rowsForModel(message,candidate?.page??null);
        if (!one) throw error;
        rows=one;
      }
    }
  } catch (error) {
    const reason=error instanceof Error && /^(?:請|第|工作|每批|只接受|找不到|不接受|檔案|範本|文字|儲存|讀取)/.test(error.message)
      ? error.message : '無法解析。請使用一張可見工作表的 Excel 範本，或逐行輸入建頁指令。';
    return stop(reason);
  }
  if (!ctx.canCreate()) return denied();
  const count=fileCommand?.[1]?.replace('兩','二');
  if (count && toCount(count)!==rows.length) {
    return stop('要求的筆數與附件不符。讀到 '+rows.length+' 筆，請先核對。');
  }
  const issues=validateRows(rows);
  return {intent,status:issues.length?'needs_input':'ready',rows:rows.map(normalizeRow),issues,
    message:issues.length?'請補齊或修正欄位，再準備預覽。':'準備建立 '+rows.length+' 份草稿。必須核對預覽並另行批准。'};
}

export const lessonInputs = [
  {label:'查操作',message:'如何建立一個新頁面？'},
  {label:'多語言',message:'如何建立多語言頁面？'},
  {label:'上傳圖片',message:'如何上傳圖片？'},
  {label:'資料不足',message:'幫我建立一個 About Us 頁面'},
  {label:'建立十頁',message:'幫我建立 10 個產品頁面'},
  {label:'更新描述',message:'幫我更新所有產品頁面的描述'},
  {label:'建草稿',message:example},
  {label:'混合要求',message:'如何建立頁面？再幫我建立 About Us 頁面。'},
  {label:'缺乏依據',message:'圖片容量上限是多少？'},
  {label:'尚未支援',message:'請發佈所有草稿'},
  {label:'用附件',message:attachmentMessage},
  {label:'英文單頁',message:'Create an English About Us page.'},
  {label:'英文批次',message:'Create 10 product pages using the information in this Excel file.'},
] as const;
