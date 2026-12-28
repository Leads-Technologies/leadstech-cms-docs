import {test,expect,type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {strFromU8,strToU8,unzipSync,zipSync} from 'fflate';
import Ajv from 'ajv';
import schema from '../../static/samples/preview.schema.json';

const workbook='static/outputs/cms-agent-lab/products.xlsx';
const valid=new Ajv().compile(schema);
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
const check=(page:Page)=>page.getByRole('checkbox',{name:/我已核對/});
async function approve(page:Page,n:number) {
  const submit=button(page,'批准建立 '+n+' 份草稿');
  await expect(submit).toBeDisabled();
  await check(page).check();
  await submit.click();
  await expect(page.getByRole('heading',{name:'執行結果',exact:true})).toBeVisible();
}
async function noSpill(page:Page) {
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
}
async function captureLab(page:Page,path:string) {
  // A full-page screenshot taken mid-scroll places the sticky navbar over
  // earlier steps. Return to the start of the page before capturing it.
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.screenshot({path,fullPage:true});
}
test.beforeEach(async ({page})=>{
  await page.goto('./lab');
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
});

test('單頁缺值、取消與重新批准',async({page},info)=>{
  await expect(page.locator('input[type=file]')).toBeHidden();
  const chooser = page.waitForEvent('filechooser');
  await button(page,'選取 Excel').click();
  await (await chooser).setFiles([]);
  await page.screenshot({path:info.outputPath('lab.png')});
  const instruction=page.locator('#instruction');
  await instruction.fill('建立 10 個產品頁面');
  await button(page,'解析指令').click();
  await expect(page.getByRole('alert')).toContainText('列明每個頁面');
  await instruction.fill('建立一個 About Us 頁面。');
  await button(page,'解析指令').click();
  await expect(page.getByLabel('標題',{exact:true})).toHaveValue('About Us');
  await expect(button(page,'產生預覽')).toBeDisabled();
  await page.getByRole('combobox',{name:'語言'}).selectOption('en');
  await page.getByLabel('內文',{exact:true}).fill('Meet our team.');
  await button(page,'產生預覽').click();
  await page.getByText('查看教學用 JSON 輸入').click();
  const preview = JSON.parse((await page.locator('main pre').textContent())!);
  expect(valid(preview)).toBe(true);
  expect(preview.items[0].arguments).toEqual({title:'About Us',language:'en',content:'Meet our team.'});
  await check(page).check();
  await button(page,'取消任務').click();
  await expect(page.locator('main')).toContainText('沒有執行任何工具');
  await expect(page.locator('main')).not.toContainText('demo-v');
  await button(page,'重新練習').click();
  await button(page,'解析指令').click();
  await button(page,'產生預覽').click();
  await check(page).check();
  await button(page,'返回修改').click();
  await button(page,'產生預覽').click();
  await expect(page.locator('main')).toContainText('預覽 v2');
  await approve(page,1);
  await expect(page.locator('main')).toContainText('demo-v2-01');
});

test('真實 xlsx 讀取、必填檢查、重複與十筆回執',async({page},info)=>{
  const writes:string[]=[];
  page.on('request',req=>{if(req.method()!=='GET' && req.method()!=='HEAD')writes.push(req.url());});
  await page.locator('input[type=file]').setInputFiles(workbook);
  await expect(page.locator('fieldset')).toHaveCount(10);
  await expect(page.locator('fieldset input').first()).toHaveValue('輕量背包');
  await expect(page.locator('fieldset input').last()).toHaveValue('帆布提袋');
  const content=page.locator('fieldset textarea').nth(5);
  const saved=await content.inputValue();
  await content.fill(' ');
  await expect(page.getByRole('alert')).toContainText('第 7 行的內文');
  await expect(button(page,'產生預覽')).toBeDisabled();
  await content.fill(saved);
  const title=page.locator('fieldset input').nth(1);
  await title.fill('輕量背包');
  await expect(page.getByRole('alert')).toContainText('第 3 行與另一筆同語言的標題重複');
  await title.fill('保溫杯');
  await button(page,'產生預覽').click();
  await captureLab(page,info.outputPath('batch.png'));
  await page.getByText('查看教學用 JSON 輸入').click();
  const input=JSON.parse((await page.locator('main pre').textContent())!);
  expect(valid(input)).toBe(true);
  expect(input.items).toHaveLength(10);
  await page.getByText('查看教學用 JSON 輸入').click();
  await approve(page,10);
  await captureLab(page,info.outputPath('batch-success.png'));
  await page.getByText('查看教學用 JSON 結果').click();
  const report=JSON.parse((await page.locator('main pre').textContent())!);
  expect(report).toMatchObject({status:'succeeded',succeeded:10,failed:0,unknown:0});
  expect(new Set(report.results.map((r:{pageId:string})=>r.pageId)).size).toBe(10);
  expect(writes).toEqual([]);
});

test('只修正第四筆衝突，保留其餘回執',async({page},info)=>{
  await button(page,'載入 10 筆範例').click();
  await button(page,'產生預覽').click();
  await check(page).check();
  await page.getByLabel('練習情境').selectOption('conflict');
  await expect(check(page)).not.toBeChecked();
  await approve(page,10);
  await expect(page.locator('main')).toContainText('成功 9 筆');
  await expect(page.locator('main')).toContainText('失敗 1 筆');
  await captureLab(page,info.outputPath('conflict.png'));
  await button(page,'修正失敗項目').click();
  await expect(page.locator('fieldset')).toHaveCount(1);
  await expect(page.locator('legend')).toHaveText('第 5 行');
  await expect(button(page,'產生預覽')).toBeDisabled();
  await page.locator('fieldset input').fill('輕量背包');
  await expect(button(page,'產生預覽')).toBeDisabled();
  await page.locator('fieldset input').fill('桌面閱讀燈 2027');
  await button(page,'產生預覽').click();
  await approve(page,1);
  await expect(page.locator('main')).toContainText('先前已成功 9 筆');
  await expect(page.locator('main')).toContainText('demo-v2-05');
});

test('手機逾時對帳不重送',async({page},info)=>{
  await page.setViewportSize({width:360,height:800});
  await noSpill(page);
  await page.screenshot({path:info.outputPath('mobile-lab.png'),fullPage:true});
  await button(page,'載入 10 筆範例').click();
  await expect(page.locator('fieldset')).toHaveCount(10);
  await noSpill(page);
  await button(page,'產生預覽').click();
  await noSpill(page);
  await page.getByLabel('練習情境').selectOption('timeout');
  await approve(page,10);
  await expect(page.locator('main')).toContainText('待核對 1 筆');
  await expect(button(page,'修正失敗項目')).toHaveCount(0);
  await button(page,'模擬核對原操作').click();
  await expect(page.locator('main')).toContainText('成功 10 筆');
  await expect(page.locator('main')).toContainText('demo-v1-09');
  await expect(page.locator('main')).toContainText('沒有重新呼叫');
  await noSpill(page);
});

test('拒絕不合規工作簿，錯誤後可重新載入',async({page})=>{
  const file=page.locator('input[type=file]');
  const upload=async(buffer:Buffer)=>file.setInputFiles({name:'fixture.xlsx',mimeType:'application/octet-stream',buffer});
  await upload(Buffer.alloc(512*1024+1));
  await expect(page.getByRole('alert')).toContainText('512 KiB');
  const sheet='xl/worksheets/sheet1.xml';
  const parts=unzipSync(readFileSync(workbook));
  const original=strFromU8(parts[sheet]);
  const head=original.match(/<(?:\w+:)?sheetData\b[^>]*>/)![0];
  for (const [example,error] of [
    ['<row r="1"><c r="A1"><f>1+1</f></c></row>','公式'],
    ['<row r="1" hidden="1"></row>','取消隱藏'],
  ]) {
    parts[sheet]=strToU8(original.replace(head,head+example));
    await upload(Buffer.from(zipSync(parts)));
    await expect(page.getByRole('alert')).toContainText(error);
    await expect(page.locator('fieldset')).toHaveCount(0);
  }
  await file.setInputFiles(workbook);
  await expect(page.locator('fieldset')).toHaveCount(10);
});
