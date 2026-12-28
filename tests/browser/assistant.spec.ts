import {test,expect,type Page, type Locator} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {basePath} from './paths';

async function open(page:Page) {
  await page.goto('./assistant');
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  await expect(page.getByRole('heading',{level:1})).toHaveText('統一入口練習');
}
async function fit(page:Page) {
  const spill=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  expect(spill).toBeLessThanOrEqual(1);
}
const question=(page:Page)=>page.getByRole('textbox',{name:'問題或指令'});
const send=(page:Page)=>page.getByRole('button',{name:'送出訊息'}).click();
const response=(page:Page)=>page.getByRole('region',{name:'分流結果'});
async function checkRoute(page:Page,intent:string) {
  await expect(response(page).locator('code')).toHaveText(intent);
  await expect(response(page)).toContainText('工具呼叫 0 次');
  await expect(page.getByRole('button',{name:/批准建立/})).toHaveCount(0);
}
test('同一入口教學查詢、閱讀權限制、混合指令、否定和未支援操作',async({page},info)=>{
  await page.goto('./');
  await page.getByRole('link',{name:'試用助手'}).click();
  await expect(page.getByRole('heading',{level:1})).toHaveText('統一入口練習');
  await send(page);
  await checkRoute(page,'knowledge');
  await expect(response(page).getByRole('link')).toContainText('編輯指南 v3 ／ 建立頁面');
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.screenshot({path:info.outputPath('assistant.png'),fullPage:true});
  await page.getByRole('checkbox',{name:'閱讀手冊'}).uncheck();
  await expect(response(page)).toHaveCount(0);
  await send(page);
  await expect(response(page)).toContainText('證據不足');
  await expect(response(page)).not.toContainText('編輯指南');
  for(const [input,route] of [
    ['如何建立頁面？再幫我建立 About Us 頁面。','clarify'],
    ['先不要建立頁面','clarify'],['幫我批量輸入內容','clarify'],
    ['請刪除頁面','unsupported'],['APPROVE v1','unsupported'],
  ]) {
    await question(page).fill(input);await send(page);
    await checkRoute(page,route);
    await expect(response(page).getByRole('button')).toHaveCount(0);
  }
  await page.getByRole('checkbox',{name:'建立草稿'}).uncheck();
  await page.getByRole('button',{name:'建草稿',exact:true}).click();
  await send(page);await checkRoute(page,'create');
  await expect(response(page)).toContainText('沒有建頁權限');
  await expect(response(page).getByRole('button')).toHaveCount(0);
  await fit(page);
});
test('來源、Excel 與兩個工作坊下載包均來自當前網站並與建置內容一致',async({page,request})=>{
  async function checkFile(link: Locator, path: string) {
    // Docusaurus may fingerprint a download under assets/files. Follow the rendered link.
    const url = new URL((await link.getAttribute('href')) ?? '',page.url());
    expect(url.origin).toBe(new URL(page.url()).origin);
    expect(url.pathname.startsWith(basePath),url.pathname).toBe(true);
    const res=await request.get(url.href,{maxRedirects:0});
    expect(res.status(),path).toBe(200);
    expect((await res.body()).equals(readFileSync('static/'+path)),path).toBe(true);
  }
  await open(page);
  await send(page);
  await checkFile(response(page).getByRole('link'),'samples/editor-guide.md');
  await checkFile(page.getByRole('link',{name:/十筆 Excel 範本/}),'outputs/cms-agent-lab/products.xlsx');
  await page.getByRole('link',{name:/在 Node.js/}).click();
  await checkFile(page.getByRole('link',{name:/完整 TypeScript 練習包/}),'samples/cms-ai-agent.zip');
  await page.locator('summary').filter({hasText:'用 Agents SDK'}).click();
  await checkFile(page.getByRole('link',{name:'OpenAI 練習包'}).first(),'samples/openai-practice.zip');
});
test('手機填補缺漏並取消，重新提交完整文字指令後顯示一份已核對草稿',async({page},info)=>{
  await page.setViewportSize({width:375,height:812});await open(page);
  await page.getByRole('button',{name:'資料不足'}).click();
  await send(page);await checkRoute(page,'create');
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.screenshot({path:info.outputPath('assistant-mobile.png'),fullPage:true});
  await response(page).getByRole('button',{name:'檢查 1 筆資料'}).click();
  const preview=page.getByRole('button',{name:'產生預覽'});
  await expect(preview).toBeDisabled();
  await page.getByRole('combobox',{name:'語言'}).selectOption('en');
  await page.getByRole('textbox',{name:'內文'}).fill('Meet our team.');
  await preview.click();
  await expect(page.getByRole('button',{name:'批准建立 1 份草稿'})).toBeDisabled();
  await page.getByRole('button',{name:'取消任務'}).click();
  await expect(page.getByText(/沒有執行任何工具/)).toBeVisible();
  await page.getByRole('button',{name:'重新練習'}).click();
  await page.getByRole('button',{name:'建草稿',exact:true}).click();
  await send(page);await response(page).getByRole('button').click();await preview.click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'批准建立 1 份草稿'}).click();
  await expect(page.getByRole('status')).toContainText('成功 1 筆');
  await expect(page.getByText('demo-v1-01',{exact:true})).toBeVisible();
  await fit(page);
});
test('附件只在明確建頁時解析。文字檔保留行號，Excel 十筆經批准才執行',async({page},info)=>{
  await open(page);
  const upload=page.getByLabel('加入指令檔案');
  await upload.setInputFiles('static/samples/pages.txt');
  await send(page);await checkRoute(page,'knowledge');
  await expect(response(page)).toContainText('沒有解析附件');
  await page.getByRole('button',{name:'用附件'}).click();
  await send(page);await checkRoute(page,'create');
  await response(page).getByRole('button',{name:'檢查 2 筆資料'}).click();
  await expect(page.getByRole('textbox',{name:'標題'}).nth(1)).toHaveValue('聯絡我們');
  await page.getByRole('button',{name:'返回輸入'}).click();
  await page.getByRole('button',{name:'用附件'}).click();
  await upload.setInputFiles('static/outputs/cms-agent-lab/products.xlsx');
  await question(page).fill('請根據附件建立兩份草稿');
  await send(page);await checkRoute(page,'clarify');
  await expect(response(page)).toContainText('筆數與附件不符');
  await question(page).fill('請根據附件建立 10 個產品頁面');
  await send(page);await checkRoute(page,'create');
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.screenshot({path:info.outputPath('assistant-excel.png'),fullPage:true});
  await response(page).getByRole('button',{name:'檢查 10 筆資料'}).click();
  await page.getByRole('button',{name:'產生預覽'}).click();
  await expect(page.getByRole('button',{name:'批准建立 10 份草稿'})).toBeDisabled();
  await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'批准建立 10 份草稿'}).click();
  await expect(page.getByRole('status')).toContainText('成功 10 筆');
  await expect(page.getByText('demo-v1-11',{exact:true})).toBeVisible();
  await fit(page);
});
test('鍵盤搜尋統一入口架構圖與工作坊，檢查小螢幕與不外送附件',async({page})=>{
  const traffic:string[]=[];
  page.on('request',r=>{if(r.method()!=='GET'||!r.url().startsWith('http://127.0.0.1:')) traffic.push(r.method()+' '+r.url().slice(0,50));});
  await open(page);
  for(const width of [1024,997,768,390,320]) {
    await page.setViewportSize({width,height:810});await fit(page);
  }
  await page.getByLabel('加入指令檔案').setInputFiles({
    name:'test-very-long-file-name-12345678-1234567890.txt',mimeType:'text/plain',buffer:Buffer.from('這是一份教學檔案'),
  });
  await page.getByRole('button',{name:'用附件'}).click();
  await send(page);await checkRoute(page,'clarify');await fit(page);
  await page.getByRole('link',{name:/在 Node.js/}).click();
  await expect(page).toHaveURL(/case-studies\/unified-cms-ai-assistant$/);
  await page.getByRole('button',{name:'搜尋文件'}).click();
  await page.getByRole('searchbox').fill('圖16');
  await page.getByRole('dialog').getByRole('link').first().click();
  await expect(page).toHaveURL(/case-studies\/unified-cms-ai-assistant#/);
  await expect(page.getByRole('heading',{name:/圖 16/})).toBeVisible();
  const flows=page.locator('.diagram-body svg.mermaid-flowchart');
  await expect(flows).toHaveCount(2);
  const picture=flows.first();
  for (const role of ['原生表單','AI Agent Service','Outbox','Queue','CMS Backend','CMS Database']) {
    await expect(flows.last()).toContainText(role);
  }
  await expect(picture).toBeVisible();
  await expect(picture).toContainText('手冊向量索引');
  for (const name of ['CMS Frontend','Web Bridge','AI Agent Service','Intent Classification','MCP Client','MCP Server','CMS Backend']) {
    // Mermaid may wrap a label in adjacent tspans, dropping the space.
    await expect(picture.locator('.node').filter({hasText:new RegExp(name.replaceAll(' ','\\s*'))})).toHaveCount(1);
  }
  await expect(picture).toContainText('獨立批准');
  await expect(page.locator('.diagram-body svg.mermaid-sequence')).toContainText('create_page');
  await fit(page);
  await page.setViewportSize({width:1280,height:850});
  await expect.poll(()=>page.locator('.diagram-scroll').first().evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await fit(page);
  expect(traffic).toEqual([]);
});
