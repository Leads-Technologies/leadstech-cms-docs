import {startWorkshop} from './bridge.ts';

const lost=process.argv.includes('--lost-receipt');
const app=await startWorkshop(lost);
console.log('CMS AI Agent 本機工作坊　'+app.origin+'/');
console.log('只供單人使用。僅用教學資料，所有任務會在關閉後清除。按 Ctrl+C 停止。');
if (lost) console.log('故障演練　Excel 第 9 行回執遺失，請用「核對原操作」找回。');
let stopping=false;
function stop(){
  if (stopping) return;
  stopping=true;
  void app.close().catch(()=>{process.exitCode=1;});
}
process.on('SIGINT',stop);
process.on('SIGTERM',stop);
