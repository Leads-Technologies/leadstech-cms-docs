import {randomUUID} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {basename} from 'node:path';
import {createInterface} from 'node:readline';
import {setTimeout as wait} from 'node:timers/promises';
import {startLab} from './http.ts';
import {example} from '../../packages/learning/workflow.ts';
import {attachmentMessage} from '../../packages/learning/router.ts';

async function chat() {
  const live=process.argv.includes('--openai');
  const bulk=process.argv.includes('--bulk');
  const textBatch=process.argv.includes('--text');
  const recovery=process.argv.indexOf('--recover');
  if (recovery>=0) {
    try {
      const {recover}=await import('../cases/journal.ts');
      console.log('唯讀核對，沒有重新執行。');
      console.log(JSON.stringify(recover(process.argv[recovery+1]),null,2));
    } catch {
      console.error('找不到有效的教學紀錄。請使用原目錄和批准時顯示的識別碼。');
      process.exitCode=1;
    }
    return;
  }
  const journal=bulk && process.argv.includes('--checkpoint')?
    (await import('../cases/journal.ts')).journal():undefined;
  const token=randomUUID();
  const who={tenant:'demo',site:'training',actor:'editor-1',canRead:true,canCreate:true,canApprove:true,locales:['zh-HK','en']};
  const lab=await startLab({
    authenticate:key=>key===token?who:undefined,
    inference:live?(await import('./openai.ts')).configuredInference():undefined,
    simulation:{
      journal,
      loseReceiptAtLine:process.argv.includes('--lost-receipt')?(textBatch?2:9):undefined,
      conflictAtLine:process.argv.includes('--conflict')?(textBatch?1:5):undefined,
    },
  });
  async function request(path:string,body?:object|FormData) {
    const headers=new Headers({Authorization:'Bearer '+token});
    if (body && !(body instanceof FormData)) headers.set('Content-Type','application/json');
    const res=await fetch(lab.origin+path,{
      headers,method:body?'POST':'GET',redirect:'error',
      body:body instanceof FormData?body:body?JSON.stringify(body):undefined,
      signal:AbortSignal.timeout(90000),
    });
    const data=await res.json();
    if (!res.ok) throw Error(data.error??data.message??'請求失敗');
    return data;
  }
  console.log(live?'連網模式。訊息會交給 OpenAI，請只使用合成資料，可能產生費用。':'離線模式。以固定規則及教學手冊代替模型。');
  console.log('本機教學站 training，所有草稿只在記憶體內。輸入 :quit 離開。');
  if (journal) console.log('批准後會在 .lab-data 保留行號、操作識別碼和教學回執。');
  if (!bulk) {
    console.log('試試「如何建立一個新頁面？」或「'+example+'」');
    console.log(':text 用兩行文字檔，:excel 用十行 Excel。:attach 檔案路徑 可選自己的教學檔案。:metrics 查看本機統計。');
  }
  const reader=createInterface({input:process.stdin,terminal:!!process.stdin.isTTY});
  const lines=reader[Symbol.asyncIterator]();
  async function ask(prompt:string) {
    process.stdout.write(prompt);
    const next=await lines.next();
    return next.done?undefined:next.value.trim();
  }
  const display=(value:unknown)=>console.log(JSON.stringify(value,null,2));
  let pending:string|undefined;
  try {
    for (let turn=0; !bulk || turn===0; turn++) {
      const message=bulk?(textBatch?':text':':excel'):await ask('\n請輸入問題或指令 > ');
      if (message===undefined || message===':quit') break;
      if (message===':metrics') {
        const events:Record<string,number>={};
        const starts=new Map<string,number>();
        const durations:number[]=[];
        for (const entry of lab.log) {
          events[entry.event]=(events[entry.event]??0)+1;
          if (entry.taskId && entry.event==='approved') starts.set(entry.taskId,entry.at);
          if (entry.taskId && entry.event==='finished' && starts.has(entry.taskId))
            durations.push(entry.at-starts.get(entry.taskId)!);
        }
        display({...lab.counters(),events,approvalToFinishMs:durations});
        continue;
      }
      const replyTo=/^(?:Content\s*[:：]|內容\s*[:：]|語言\s+)/iu.test(message)?pending:undefined;
      pending=undefined;
      try {
        let body:object|FormData;
        if (message===':excel' || message===':text' || message.startsWith(':attach ')) {
          const custom=message.startsWith(':attach ');
          const path=custom?message.slice(8).trim():message===':excel'?'fixtures/products.xlsx':'fixtures/pages.txt';
          const info=await stat(path);
          if (!info.isFile() || info.size>512*1024 || !/\.(txt|md|xlsx)$/i.test(path)) throw Error('請使用教學檔案');
          const form=new FormData();
          const instruction=custom?(await ask('請另行輸入這份附件的用途 > '))??'':
            message===':excel'?'Create 10 product pages using the information in this Excel file.':attachmentMessage;
          if (bulk) console.log(instruction, path);
          form.set('message',instruction);
          form.set('file',new File([await readFile(path)],basename(path)));
          body=form;
        } else body={message,replyTo};
        const route=await request('/agent/messages',body);
        display(route);
        if (route.status==='needs_input' && route.questionId) {
          pending=route.questionId;
          console.log('下一則可按此格式補充資料，仍需預覽及批准。',route.hint);
        }
        if (route.status==='needs_file') console.log('使用 :attach 加上對應筆數的檔案路徑，再輸入',route.suggestedMessage);
        if (route.status==='not_enabled') console.log('目標流程為 Agent + MCP。更新工具尚未開放，現階段安全停止。');
        if (route.status!=='awaiting_approval') continue;
        console.log('預覽時的累計工具次數',lab.counters().tools);
        const path='/agent/tasks/'+route.taskId;
        const phrase='APPROVE v'+route.version;
        const choice=await ask('請核對站點、數量和全文。輸入 '+phrase+' 批准這次預覽，其他輸入取消 > ');
        let result=await request(path+'/decision',{
          version:route.version,decision:choice===phrase?'approve':'cancel',
        });
        if (result.status==='running') console.log('已受理，正在逐筆查詢執行狀態。');
        const end=Date.now()+60000;
        while (result.status==='running' && Date.now()<end) {
          await wait(180);
          result=await request(path);
        }
        display(result);
        if (result.status==='running') console.log('尚未完成。不可假設失敗或重新提交。');
        if (result.status==='needs_reconciliation' &&
            await ask('輸入 CHECK 只核對原操作紀錄，不重送 > ')==='CHECK') {
          display(await request(path+'/reconcile',{version:route.version}));
        }
      } catch { console.error('請求未能完成，請檢查輸入、設定及原任務狀態，切勿盲目重試。'); }
      finally { console.log('本次啟動的累計計數',lab.counters()); }
    }
  } finally {reader.close();await lab.close();journal?.close();}
}
chat().catch(()=>{console.error('無法啟動。請檢查 Node.js 版本及 README 所列環境變數。');process.exitCode=1;});
