import {unzipSync, strFromU8} from 'fflate';
import {maxRows, type Row} from './workflow.ts';

const limit = 512 * 1024;
// The same checks run in the browser and on the Node service. Only the XML
// parser differs. No entity expansion, workbook formulas or external lookups.
interface XmlTree {getElementsByTagNameNS(namespace:string,tag:string):ArrayLike<XmlElement>}
interface XmlElement extends XmlTree {
  getAttribute(name:string):string|null;
  getAttributeNS(namespace:string,name:string):string|null;
  readonly textContent:string|null;
}
export type ParseXml = (text:string)=>XmlTree;
const items = (node:XmlTree, tag:string) =>
  Array.from(node.getElementsByTagNameNS('*',tag));
const cellText = (node:XmlElement) => items(node,'t').map(t=>t.textContent).join('');

function parsePart(data:Uint8Array, parse:ParseXml) {
  if (!data) throw new Error('工作簿缺少必要的 XML 檔案，請使用教學範本。');
  const text = strFromU8(data);
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('不接受包含外部宣告的文件。');
  const doc = parse(text);
  if (items(doc,'parsererror').length) throw new Error('工作簿 XML 格式不完整。');
  return doc;
}

export async function readWorkbook(file:File, parse:ParseXml=text=>new DOMParser().parseFromString(text,'application/xml')):Promise<Row[]> {
  const xml = (data:Uint8Array)=>parsePart(data,parse);
  if (!/\.xlsx$/i.test(file.name) || !file.size || file.size>limit) {
    throw new Error('請使用小於或等於 512 KiB 的 .xlsx 教學範本。');
  }
  const data = new Uint8Array(await file.arrayBuffer());
  if (data.byteLength!==file.size) throw new Error('讀取工作簿時檔案大小不一致。');
  let budget = 2 * 1024 * 1024;
  let entries=0;
  const seen = new Set<string>();
  // Only read XML needed for the documented one-sheet template. Nothing is
  // executed, resolved as a filesystem path, or fetched from a workbook link.
  const parts = unzipSync(data, {filter({name,originalSize,size}) {
    budget -= Math.max(originalSize,size);
    if (++entries>80 || budget<0 || seen.has(name)) throw new Error('檔案超出示範範圍或有重複項目。');
    seen.add(name);
    if (/vbaProject|externalLinks|embeddings|activeX/i.test(name)) {
      throw new Error('不接受巨集、連結工作簿或嵌入物件。');
    }
    return ['xl/sharedStrings.xml','xl/worksheets/sheet1.xml','xl/workbook.xml','xl/_rels/workbook.xml.rels'].includes(name);
  }});
  const sheets=items(xml(parts['xl/workbook.xml']),'sheet');
  if (sheets.length!==1 || !['visible',null].includes(sheets[0].getAttribute('state'))) {
    throw new Error('範本只能有一張可見的工作表。');
  }
  const ref=sheets[0].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
  const rel=items(xml(parts['xl/_rels/workbook.xml.rels']),'Relationship').find(n=>n.getAttribute('Id')===ref);
  if (!/^((\/)?xl\/)?worksheets\/sheet1\.xml$/.test(rel?.getAttribute('Target')??'') || rel?.getAttribute('TargetMode')==='External') {
    throw new Error('工作表位置與教學範本不一致。');
  }
  const sheet=xml(parts['xl/worksheets/sheet1.xml']);
  if (items(sheet,'f').length || items(sheet,'mergeCell').length) throw new Error('請移除公式或合併儲存格，再以純文字上傳。');
  if (items(sheet,'col').some(c=>['1','true'].includes(c.getAttribute('hidden')??''))) throw new Error('請先取消隱藏欄位。');
  const shared=parts['xl/sharedStrings.xml']?items(xml(parts['xl/sharedStrings.xml']),'si').map(cellText):[];
  const rows:Row[]=[];
  let previous=0;
  for(const line of items(sheet,'row')) {
    const n=Number(line.getAttribute('r'));
    if(!Number.isSafeInteger(n) || n<=previous || n>1048576) throw new Error('工作表行號無效。');
    previous=n;
    if (['1','true'].includes(line.getAttribute('hidden')??'')) throw new Error('請先取消隱藏的資料行。');
    const values: Record<string,string> = Object.create(null);
    for(const cell of items(line,'c')){
      const ref=cell.getAttribute('r')?.match(/^([A-Z]+)(\d+)$/);
      if(!ref || Number(ref[2])!==n || ref[1] in values) throw new Error('儲存格位置無效或重複。');
      const raw=items(cell,'v')[0]?.textContent??'';
      const type=cell.getAttribute('t');
      let value=raw;
      if(type==='s') {
        if(!/^\d+$/.test(raw) || shared[Number(raw)]===undefined) throw new Error('找不到共用文字。');
        value=shared[Number(raw)];
      } else if(type==='inlineStr') value=cellText(cell);
      else if(raw && type!=='str') throw new Error(`第 ${n} 行只接受純文字。`);
      if(value.trim() && !['A','B','C'].includes(ref[1])) throw new Error('只接受 title、language、content 三欄。');
      values[ref[1]]=value.trim();
    }
    const {A:title='',B:language='',C:content=''}=values;
    if(n===1) {
      if(title!=='title'||language!=='language'||content!=='content') throw new Error('第一行必須依序為 title、language、content。');
    } else if(title||language||content) {
      rows.push({line:n,title,language,content});
      if(rows.length>maxRows) throw new Error('每批最多 10 筆資料，請先分拆檔案。');
    }
  }
  if(!items(sheet,'row').length || items(sheet,'row')[0].getAttribute('r')!=='1') throw new Error('找不到第一行欄位名稱。');
  if(!rows.length) throw new Error('工作表沒有產品資料。');
  return rows;
}
