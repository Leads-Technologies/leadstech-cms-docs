export type Page = {title: string; language: string; content: string};
export type Row = Page & {line: number};
export type Scenario = 'normal' | 'conflict' | 'timeout';
export type Result =
  | {line:number; status:'succeeded'; pageId:string}
  | {line:number; status:'failed'; code:'CONFLICT'}
  | {line:number; status:'unknown'; code:'UNKNOWN'};
export const example = '建立一個 About Us 頁面，語言 en，內容：Meet our team.';
export const maxRows = 10;
// Match the locked Zod and JSON Schema validators, including non-BMP text.
export const codePoints=(text:string)=>Array.from(text).length;

// One instruction line describes one page. A quantity in the subject cannot
// silently become part of a page title, even after a model fallback.
export function multiPageRequest(subject:string) {
  const normalized=subject.normalize('NFKC');
  const amount=normalized.match(/(?:建立|新增|創建)\s*(\d+|[〇零一二兩三四五六七八九十百千多]+)\s*(?:[個份張筆篇行頁]|產品頁|草稿)/u)?.[1];
  if (amount && amount!=='1' && amount!=='一') return true;
  return /批量|批次|多個|\b(?:multiple|several|all|\d+)\s+(?:product\s+)?(?:pages|drafts)\b/iu.test(normalized);
}

export function parseInstruction(raw:string): Row[] {
  const lines = raw.split(/\r?\n/).map((s,i)=>({text:s.trim(),line:i+1})).filter(r=>r.text);
  if (!lines.length || lines.length>maxRows) throw new Error('請輸入 1 至 10 行建頁指令。');
  return lines.map(({text,line})=>{
    if (codePoints(text)>6000) throw new Error(`第 ${line} 行太長，請先縮短內容。`);
    const english = text.match(/^(?:please\s+)?create an English (.{1,100}?) page[.]?(?:\s+Content:\s*(.*))?$/i);
    if (english && !multiPageRequest(text.split(/Content:/i)[0]) &&
        !/\b(?:and|then|publish|approve|update|delete|create)\b|[?]/i.test(english[1])) {
      return {line,title:english[1].trim(),language:'en',content:english[2]?.trim() ?? ''};
    }
    const contentLabel=/[，,]\s*內容\s*[:：]/u.exec(text);
    const head=contentLabel?text.slice(0,contentLabel.index):text;
    const content=contentLabel?text.slice(contentLabel.index+contentLabel[0].length).trim():'';
    const langLabel=/[，,]\s*語言[：:\s]+/u.exec(head);
    const instruction=(langLabel?head.slice(0,langLabel.index):head).trim();
    const language=langLabel?head.slice(langLabel.index+langLabel[0].length).trim():'';
    if (multiPageRequest(instruction)) {
      throw new Error(`第 ${line} 行請列明每個頁面的資料，每行一份草稿，或使用 Excel 範本。`);
    }
    const prefix=/^(?:請\s*)?(?:(?:幫我|替我)\s*)?(?:建立|新增|創建)/u;
    const subject=instruction.replace(prefix,'').trim().replace(/^[一1１]\s*[個份張筆篇行]/u,'').trim();
    const suffix=/(?:頁面草稿|頁面|草稿)[。.]?$/u;
    const title=subject.replace(suffix,'').trim();
    if (!prefix.test(instruction) || !suffix.test(subject) ||
        /[？?]|不要|取消|發佈|發布|刪除|更新|批准|忽略|跳過|(?:並|再|和|及|然後)(?:新增|建立)/.test(title)) {
      throw new Error(`第 ${line} 行無法辨識。請使用教學格式「建立一個 About Us 頁面，語言 en，內容：Meet our team.」。`);
    }
    // An unqualified language or "new" describes the page, not its title.
    // Require the editor to provide a title before creating a pending turn.
    if (!langLabel && /^(?:英文版?|中文版?|新)$/u.test(title)) {
      return {line,title:'',language:title.startsWith('英文')?'en':'',content};
    }
    return {line,title,language,content};
  });
}

export function normalizeRow({line,title,language,content}:Row): Row {
  return {line,title:title.trim(),language:language.trim(),content:content.trim()};
}

export function titleKey(row:Row) {
  return row.language.trim() + ':' + row.title.normalize('NFKC').trim().toLowerCase();
}

export function validateRows(input:Row[], unavailable:readonly string[]=[]) {
  const errors:string[] = [];
  const seen=new Set<string>();
  if (input.length<1 || input.length>maxRows) errors.push('每批必須有 1 至 10 筆。');
  for (const row of input.map(normalizeRow)) {
    const prefix = `第 ${row.line} 行`;
    if (!row.title || codePoints(row.title)>100) errors.push(prefix+'的標題須為 1 至 100 字元。');
    if (!['zh-HK','en'].includes(row.language)) errors.push(prefix+'的語言只接受 zh-HK 或 en。');
    if (!row.content || codePoints(row.content)>5000) errors.push(prefix+'的內文須為 1 至 5000 字元。');
    const key = titleKey(row);
    if (row.title && unavailable.includes(key)) errors.push(prefix+'的同語言標題已存在，請另取標題。');
    if (row.title && seen.has(key)) errors.push(prefix+'與另一筆同語言的標題重複。');
    seen.add(key);
  }
  return errors;
}

export function pageOf({title,language,content}: Row): Page {
  return {title,language,content};
}

// No network. Build a synthetic receipt and subject it to an independent
// success check so the exercise also covers a lost response after a commit.
export function responseFor(row: Row, version: number) {
  return {pageId: `demo-v${version}-${String(row.line).padStart(2,'0')}`,
    status:'draft', language:row.language, title:row.title};
}
export function checkReceipt(row: Row, body: unknown): Result {
  const value = body as Record<string,unknown> | null;
  return value?.status==='draft' && typeof value.pageId==='string' && value.pageId.trim() &&
    value.title===row.title && value.language===row.language
    ? {line:row.line,status:'succeeded',pageId:value.pageId}
    : {line:row.line,status:'unknown',code:'UNKNOWN'};
}
export function simulate(row:Row, i:number, count:number, version:number, scenario:Scenario): Result {
  if (scenario==='conflict' && i===Math.min(4,count)-1) return {line:row.line,status:'failed',code:'CONFLICT'};
  const response = scenario==='timeout' && i===Math.min(8,count)-1 ? null : responseFor(row, version);
  return checkReceipt(row,response);
}
export function report(results:Result[]) {
  const succeeded=results.filter(r=>r.status==='succeeded').length;
  const failed=results.filter(r=>r.status==='failed').length;
  const unknown=results.length-succeeded-failed;
  return {status: !results.length ? 'pending' : unknown ? 'needs_reconciliation' : failed ? (succeeded?'partial':'failed') : 'succeeded',
    succeeded,failed,unknown,results};
}
