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
  const token=randomUUID();
  const who={tenant:'demo',site:'training',actor:'editor-1',canRead:true,canCreate:true,canApprove:true,locales:['zh-HK','en']};
  const lab=await startLab({
    authenticate:key=>key===token?who:undefined,
    inference:live?(await import('./openai.ts')).configuredInference():undefined,
    simulation:process.argv.includes('--lost-receipt')?{loseReceiptAtLine:9}:undefined,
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
  console.log('試試「如何建立一個新頁面？」或「'+example+'」');
  console.log(':text 用兩行文字檔，:excel 用十行 Excel。:attach 檔案路徑 可選自己的教學檔案。');
  const reader=createInterface({input:process.stdin,terminal:!!process.stdin.isTTY});
  const lines=reader[Symbol.asyncIterator]();
  async function ask(prompt:string) {
    process.stdout.write(prompt);
    const next=await lines.next();
    return next.done?undefined:next.value.trim();
  }
  const display=(value:unknown)=>console.log(JSON.stringify(value,null,2));
  try {
    for (;;) {
      let message=await ask('\n請輸入問題或指令 > ');
      if (message===undefined || message===':quit') break;
      try {
        let body:object|FormData;
        if (message===':excel' || message===':text' || message.startsWith(':attach ')) {
          const custom=message.startsWith(':attach ');
          const path=custom?message.slice(8).trim():message===':excel'?'fixtures/products.xlsx':'fixtures/pages.txt';
          const info=await stat(path);
          if (!info.isFile() || info.size>512*1024 || !/\.(txt|md|xlsx)$/i.test(path)) throw Error('請使用教學檔案');
          const form=new FormData();
          form.set('message',custom?(await ask('請另行輸入這份附件的用途 > '))??'':attachmentMessage);
          form.set('file',new File([await readFile(path)],basename(path)));
          body=form;
        } else body={message};
        const route=await request('/agent/messages',body);
        display(route);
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
  } finally {reader.close();await lab.close();}
}
chat().catch(()=>{console.error('無法啟動。請檢查 Node.js 版本及 README 所列環境變數。');process.exitCode=1;});
