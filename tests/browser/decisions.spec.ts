import {test,expect} from '@playwright/test';

test('統一入口的五句產品需求先分流，再按權限、能力與資料決定下一步',async({page},info)=>{
  await page.goto('./assistant');
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  const field=page.getByRole('textbox',{name:'問題或指令'});
  const send=page.getByRole('button',{name:'送出訊息'});
  const result=page.getByRole('region',{name:'分流結果'});
  for(const [button,value,intent,text,detail] of [
    ['多語言','如何建立多語言頁面？','knowledge','新增語言版本','RAG 查詢'],
    ['上傳圖片','如何上傳圖片？','knowledge','Media Library','RAG 查詢'],
    ['資料不足','幫我建立一個 About Us 頁面','create','補充欄位','等待補齊欄位'],
    ['更新描述','幫我更新所有產品頁面的描述','update','功能未開放','停在能力檢查'],
    ['建立十頁','幫我建立 10 個產品頁面','create','需要逐筆資料','等待附件'],
  ]){
    await page.getByRole('button',{name:button,exact:true}).click();
    await expect(field).toHaveValue(value);
    await send.click();
    await expect(result.locator('code')).toHaveText(intent);
    await expect(result).toContainText(text);
    await expect(result).toContainText(detail);
    await expect(result).toContainText('工具呼叫 0 次');
    await expect(page.getByRole('button',{name:/批准建立/})).toHaveCount(0);
    if (intent==='update') {
      await expect(result.getByRole('button')).toHaveCount(0);
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      await page.screenshot({path:info.outputPath('update-route.png'),fullPage:true});
    }
  }
  await result.getByRole('button',{name:'填入 10 筆附件指令'}).click();
  await expect(field).toHaveValue('請根據附件建立 10 個產品頁面');
  await expect(result).toHaveCount(0);
  const file=page.getByLabel('加入指令檔案');
  await file.setInputFiles('static/samples/pages.txt');await send.click();
  await expect(result).toContainText('筆數與附件不符');
  await expect(result).toContainText('工具呼叫 0 次');
  await file.setInputFiles('static/outputs/cms-agent-lab/products.xlsx');await send.click();
  await result.getByRole('button',{name:'檢查 10 筆資料'}).click();
  await page.getByRole('button',{name:'產生預覽'}).click();
  await expect(page.getByRole('button',{name:'批准建立 10 份草稿'})).toBeDisabled();
});

test('從站內搜尋到 Framework 選型，分別調整模型、狀態和分工',async({page},info)=>{
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  await page.getByRole('button',{name:'搜尋文件'}).click();
  await page.getByRole('searchbox').fill('LangChain LangGraph');
  const target=page.getByRole('dialog').getByRole('link').filter({hasText:'Agent Framework 比較'}).first();
  await target.click();
  await expect(page).toHaveURL(/technology\/agent-framework-comparison/);
  const guide=page.getByRole('region',{name:'哪些需求已經有證據支持？'});
  await expect(guide).toContainText('維持單一 Agent');
  await guide.getByLabel(/跨日審批/).check();
  await expect(guide).toContainText('比較 LangGraph');
  await expect(guide).toContainText('直接 API 和現有 SDK');
  await guide.getByLabel(/多個模型/).check();
  await expect(guide).toContainText('比較 LangChain');
  await expect(guide).toContainText('維持單一 Agent');
  await guide.getByLabel(/上下文互相干擾/).check();
  await expect(guide).toContainText('唯讀專家');
  await guide.screenshot({path:info.outputPath('framework-guide.png')});
  await page.setViewportSize({width:320,height:850});
  await guide.getByRole('button',{name:'還原首版條件'}).click();
  await expect(guide.getByRole('checkbox',{checked:true})).toHaveCount(0);
  await expect(guide).toContainText('由現有後端管理任務');
  await expect(guide).toContainText('維持單一 Agent');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
});

test('決策矩陣保留否決條件，重算同分、成本優先、全零和還原',async({page})=>{
  await page.goto('./docs/technology/decision-matrix');
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  const panel=page.getByRole('region',{name:/調整權重/});
  const scores=panel.getByRole('status');
  await expect(scores).toContainText('4.05');
  await expect(scores).toContainText('4.25');
  await expect(scores).toContainText('4.85');
  await expect(scores).toContainText('得分較高的是 B');
  const recovery=panel.getByRole('slider',{name:'恢復能力權重'});
  const cost=panel.getByRole('slider',{name:'成本權重'});
  await recovery.press('ArrowLeft');
  await cost.press('ArrowRight');
  await expect(scores).toContainText('合格方案同分');
  await recovery.press('ArrowLeft');
  await cost.press('ArrowRight');
  await expect(scores).toContainText('得分較高的是 A');
  await expect(scores).toContainText('C 未通過租戶隔離');
  for (const slider of await panel.getByRole('slider').all()) await slider.press('Home');
  await expect(scores).toContainText('至少保留一項非零權重');
  await panel.getByRole('button',{name:'還原權重'}).click();
  await expect(scores).toContainText('得分較高的是 B');
});
