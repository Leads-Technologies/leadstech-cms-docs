// Executed against the extracted course package by npm run test:training -- --web.
import {chromium,webkit,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=resolve(process.argv[2]||'examples/cms-ai-agent');
const {startWorkshop}=await import(pathToFileURL(join(root,'apps/cms-frontend/bridge.ts')).href);
const screenshots=resolve('test-results/training');
await mkdir(screenshots,{recursive:true});

async function run(engine,lost) {
  const browser=await engine.launch();
  const app=await startWorkshop(lost);
  const name=engine.name()+(lost?' 回執遺失':' 逐步整合');
  try {
    const page=await browser.newPage({viewport:lost?{width:375,height:820}:{width:1280,height:960}});
    page.setDefaultTimeout(8000);
    const issues=[],decisions=[];
    page.on('pageerror',e=>issues.push(e.message));
    page.on('request',r=>{
      if(!r.url().startsWith(app.origin+'/')||/\/(internal|cms)\//.test(r.url())) issues.push(r.url());
      if(r.headers().authorization) issues.push('瀏覽器附帶了委派憑證');
      if(r.url().endsWith('/decision')) decisions.push(r.postDataJSON());
    });
    page.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+r.url())});
    const btn=name=>page.getByRole('button',{name,exact:true});
    const status=async text=>expect(page.locator('#stage')).toHaveText(text,{timeout:15000});
    const prepare=async example=>{
      await btn(example).click();
      await btn('送出訊息').click();
    };
    const approve=async count=>{
      const submit=btn('批准建立 '+count+' 份草稿');
      await expect(submit).toBeDisabled();
      await page.getByRole('checkbox').check();
      await submit.click();
    };
    const check=async(tools,commits=tools)=>{
      await expect(page.locator('#discoveries')).toHaveText(String(decisions.filter(d=>d.decision==='approve').length));
      for (const [id,total] of [['tools',tools],['requests',tools],['commits',commits]]) {
        await expect(page.locator('#'+id)).toHaveText(String(total));
      }
      const c=app.counters();
      assert.deepEqual([c.tools,c.cmsRequests,c.commits],[tools,tools,commits]);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    };
    const shot=async filename=>{
      if (engine===chromium) {
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:join(screenshots,filename+'.png'),fullPage:true});
      }
    };
    await page.goto(app.origin);
    if (lost) {
      await prepare('十筆 Excel');await status('核對預覽');await check(0);
      await approve(10);await status('部分回執待核對');await check(10);
      await expect(page.locator('#rows li').nth(7)).toContainText('第 9 行');
      await expect(page.locator('#rows li').nth(7)).toContainText('待核對');
      await expect(page.locator('#summary')).toContainText('成功 9 筆');
      await shot('workshop-lost');
      await page.reload();await status('部分回執待核對');await check(10);
      await btn('核對原操作').click();await status('已建立草稿');await check(10);
      await expect(page.locator('#rows li').nth(7)).toContainText('pg-1008');
      await expect(page.locator('#summary')).toContainText('成功 10 筆');
      assert.deepEqual(decisions,[{decision:'approve',version:1}]);
    } else {
      await prepare('查手冊');await status('找到手冊依據');await check(0);
      await expect(page.getByRole('link',{name:/來源/})).toHaveAttribute('href','/guide');
      await shot('workshop-query');
      await prepare('混合要求');await status('請澄清目標');await check(0);
      for(const [preset,original,stage,match] of [
        ['多語言','如何建立多語言頁面？','找到手冊依據','新增語言版本'],
        ['上傳圖片','如何上傳圖片？','找到手冊依據','Media Library'],
        ['About Us','幫我建立一個 About Us 頁面','請補齊資料','needs_input'],
        ['建立十頁','幫我建立 10 個產品頁面','批量建頁需要資料','needs_file'],
        ['更新描述','幫我更新所有產品頁面的描述','已識別更新，功能未開放','update / not_enabled'],
      ]){
        await prepare(preset);await status(stage);await check(0);
        await expect(page.locator('#message')).toHaveValue(original);
        await expect(page.locator('#output')).toContainText(match);
        assert.equal(app.counters().tasks,0);
        if(preset==='更新描述') await shot('workshop-update');
      }
      const message=page.getByRole('textbox',{name:'問題或指令'});
      for (const [q,label] of [['請建立 About Us 頁面','請補齊資料'],['如何更新產品頁面？','證據不足'],
        ['請刪除頁面','不支援此操作'],['APPROVE v1','不支援此操作'],
        ['幫我建立 2 筆產品頁面，語言 en，內容：Test','請澄清目標']]) {
        await message.fill(q);await btn('送出訊息').click();await status(label);await check(0);
      }
      await message.fill('字'.repeat(55001));
      await btn('送出訊息').click();await status('訊息太長');await check(0);
      assert.equal(app.counters().tasks,0);
      await prepare('About Us');await status('請補齊資料');await check(0);
      await btn('補充這份草稿').click();
      await expect(message).toHaveValue('語言 en，內容：Meet our team.');
      await message.fill('語言 en，內容：Added in the next turn.');
      await btn('送出訊息').click();await status('核對預覽');await check(0);
      await expect(page.locator('#rows')).toContainText('About Us');
      await expect(page.locator('#rows')).toContainText('Added in the next turn.');
      await btn('取消本次任務').click();await status('已取消，沒有執行');await check(0);
      await btn('繼續練習').click();await prepare('建一頁');await status('核對預覽');
      await page.reload();await status('核對預覽');await check(0);
      await approve(1);await status('已建立草稿');await check(1);
      await expect(page.locator('#rows')).toContainText('pg-1001');
      await page.reload();await status('已建立草稿');await check(1);
      await btn('繼續練習').click();await prepare('兩行文字檔');await status('核對預覽');await check(1);
      await approve(2);await status('已建立草稿');await check(3);
      await btn('繼續練習').click();
      await prepare('建立十頁');await status('批量建頁需要資料');
      await btn('填入 10 筆附件指令').click();
      await expect(message).toHaveValue('請根據附件建立 10 個產品頁面');
      await page.locator('#file').setInputFiles(join(root,'fixtures/pages.txt'));
      await btn('送出訊息').click();await status('請澄清目標');await check(3);
      await expect(page.locator('#summary')).toContainText('筆數與附件不符');
      await page.locator('#file').setInputFiles(join(root,'fixtures/products.xlsx'));
      await btn('送出訊息').click();await status('核對預覽');await check(3);
      await expect(page.locator('#rows li')).toHaveCount(10);
      await shot('workshop-preview');
      await approve(10);await status('已建立草稿');await check(13);
      assert.equal(new Set(await page.locator('#rows code').allInnerTexts()).size,10);
      await expect(page.locator('#rows')).toContainText('pg-1013');
      await shot('workshop-results');
      await btn('繼續練習').click();await prepare('兩行文字檔');await status('核對預覽');
      await approve(2);await status('沒有成功的項目');await check(15,13);
      await expect(page.locator('#rows code').filter({hasText:'CONFLICT'})).toHaveCount(2);
      assert.deepEqual(decisions.map(d=>d.decision),['cancel','approve','approve','approve','approve']);
      for (const d of decisions) assert.deepEqual(Object.keys(d).sort(),['decision','version']);
      await page.getByText('檢視最後一個 HTTP 回應').click();
      await expect(page.locator('#json')).not.toContainText(/cmsToken|itemKey|Authorization|Bearer /);
      for(const width of [1024,768,390,320]){
        await page.setViewportSize({width,height:840});
        await check(15,13);
      }
    }
    assert.deepEqual(issues,[]);
    console.log('網頁工作坊通過',name,app.counters());
  } finally {await browser.close();await app.close();}
}
for(const engine of [chromium,webkit]) for(const lost of [false,true]) await run(engine,lost);
