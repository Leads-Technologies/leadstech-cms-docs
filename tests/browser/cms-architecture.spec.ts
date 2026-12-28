import {test,expect,type Locator} from '@playwright/test';
import {docPath} from './paths';
import traces from '../../examples/cms-ai-agent/fixtures/architecture.json';

const guide=docPath('case-studies/hybrid-cms-agent-architecture');
const names=['文件問答','建立一頁','建立十頁','混合要求','取消任務','回執遺失','同名衝突'];

// Compare the two diagrams by visible labels. Mermaid can wrap a label in
// several tspans, and may assign different IDs when a diagram is moved.
async function checkOverview(svg:Locator, roles:string[]) {
  await expect(svg.locator('.node')).toHaveCount(9);
  const positions=await svg.locator('.node').evaluateAll(nodes=>nodes.map(node=>{
    const box=node.getBoundingClientRect();
    return {name:node.textContent?.replace(/\s/g,''),x:box.left+box.width/2,y:box.top+box.height/2};
  }));
  const [user,frontend,agent,llm,kb,index,tool,backend,db]=roles.map(role=>{
    const position=positions.find(p=>p.name===role.replace(/\s/g,''));
    expect(position,role).toBeDefined();
    return position!;
  });
  expect(user.y).toBeLessThan(frontend.y);
  expect(frontend.y).toBeLessThan(agent.y);
  expect(agent.y).toBeLessThan(llm.y);
  expect(llm.x).toBeLessThan(kb.x);
  expect(kb.x).toBeLessThan(tool.x);
  expect(Math.abs(llm.y-kb.y)).toBeLessThan(2);
  expect(Math.abs(kb.y-tool.y)).toBeLessThan(2);
  expect(index.y).toBeGreaterThan(kb.y);
  expect(backend.y).toBeGreaterThan(tool.y);
  expect(db.y).toBeGreaterThan(backend.y);
  expect(Math.abs(backend.x-db.x)).toBeLessThan(2);
}

test('系統架構入口及原有圖 1 書籤能對照通用圖、實戰圖和服務分流圖',async({page})=>{
  await page.goto('./');
  await page.locator('.navbar__items').getByRole('link',{name:'系統架構'}).click();
  const overview=docPath('architecture/overview');
  await expect(page).toHaveURL(new RegExp(overview+'$'));
  await page.goto(overview+'#圖-1整體系統架構');
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  const jump=page.getByRole('link',{name:'Part 08 的實戰架構圖'});
  await expect(jump).toBeInViewport();
  const picture=page.locator('.diagram-body svg.mermaid').first();
  await checkOverview(picture,['使用者','應用前端','AI Agent Service','LLM API','RAG Knowledge Base',
    '操作手冊與索引','Tool Adapter','報告匯出服務','匯出紀錄']);
  await jump.click();
  await expect(page).toHaveURL(new RegExp(guide+'#'));
  await expect(picture).toBeInViewport();
  await page.getByRole('link',{name:'Case 4 的服務內部分流圖'}).click();
  await expect(page).toHaveURL(/unified-cms-ai-assistant#/);
  await expect(picture).toBeInViewport();
  for(const name of ['Web Bridge','Intent Classification','Router','獨立批准與重驗','MCP Client']) {
    await expect(picture.locator('.node').filter({hasText:new RegExp(name.replaceAll(' ','\\s*'))})).toHaveCount(1);
  }
});

test('混合型架構圖、批准時序及本機部署圖能獨立閱讀，支援鍵盤搜尋',async({page})=>{
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox').fill('混合型 CMS AI Agent 架構導讀');
  await page.getByRole('dialog').getByRole('link').first().click();
  await expect(page).toHaveURL(new RegExp(guide+'(#.+)?$'));
  const diagrams=page.locator('.diagram-body svg.mermaid');
  await expect(diagrams).toHaveCount(3);
  await checkOverview(diagrams.first(),['CMS User','CMS Frontend','AI Agent Service','LLM API','RAG Knowledge Base',
    '文件與向量索引','CMS MCP Server','CMS Backend','CMS Database']);
  for(const role of ['REST API / 訊息與批准','答案、預覽與進度','MCP Client / stdio','Tool Result',
    'REST API / 建立草稿','頁面 ID 或錯誤','草稿與回執']) {
    await expect(diagrams.first().locator('text').filter({hasText:role})).toHaveCount(1);
  }
  for(const label of ['tools/list','tools/call','/internal/grant','/cms/pages','202 running']) {
    await expect(diagrams.nth(1)).toContainText(label);
  }
  for(const label of ['主程序','共用 HTTP 入口','stdio','/internal/grant','/cms/pages']) {
    await expect(diagrams.nth(2)).toContainText(label);
  }
  const zoom=page.getByRole('button',{name:'放大圖表'});
  await zoom.nth(2).click();
  await expect(page.getByRole('dialog')).toContainText('MCP Server');
  await page.keyboard.press('Escape');
  await expect(diagrams).toHaveCount(3);
  await page.locator('a.pagination-nav__link--next').click();
  await expect(page.getByRole('heading',{level:1})).toContainText('Case 0');
});

test('手機可在主圖切換全圖與分段閱讀，放大從使用者入口開始',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(guide);
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  const figure=page.locator('figure.diagram').first();
  const frame=figure.locator(':scope > .diagram-scroll');
  const more=figure.getByRole('button',{name:'顯示全圖'});
  const pan=figure.getByRole('button',{name:'分段閱讀'});
  const overflow=()=>frame.evaluate(el=>el.scrollWidth-el.clientWidth);
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});
    await figure.scrollIntoViewIfNeeded();
    await expect(more).toBeVisible();
    await expect.poll(overflow).toBeGreaterThan(1);
    await more.click();
    await expect(pan).toBeVisible();
    await expect.poll(overflow).toBeLessThanOrEqual(1);
    await expect(figure.locator('.node')).toHaveCount(9);
    await figure.getByRole('button',{name:'放大圖表'}).click();
    const dialog=page.getByRole('dialog');
    await expect(dialog.locator('.node').filter({hasText:'CMS User'})).toBeInViewport({ratio:.99});
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect.poll(overflow).toBeLessThanOrEqual(1);
    await pan.click();
    await expect.poll(overflow).toBeGreaterThan(1);
    await expect(frame).toHaveAttribute('tabindex','0');
    await expect(frame.locator('.node').filter({hasText:'CMS User'})).toBeInViewport({ratio:.99});
  }
  await page.setViewportSize({width:1440,height:1000});
  await expect(more).toHaveCount(0);
  await expect.poll(overflow).toBeLessThanOrEqual(1);
});

test('混合型助手逐步比對七組 HTTP 快照與清單、工具、請求和提交次數',async({page},info)=>{
  const issues:string[]=[];
  page.on('pageerror',error=>issues.push(error.message));
  page.on('request',r=>{
    if(r.method()!=='GET'||!r.url().startsWith('http://127.0.0.1:')||/\/(agent|internal|cms)\//.test(r.url())) {
      issues.push(r.method()+' '+r.url().slice(0,100));
    }
  });
  await page.goto(guide);
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  const panel=page.getByRole('region',{name:'混合型助手請求重播'});
  const button=(name:string)=>panel.getByRole('button',{name,exact:true});
  await expect(panel.getByRole('group').getByRole('button')).toHaveCount(7);
  await panel.getByText('查看本步請求與回應摘要').click();
  const [request,response]=[panel.locator('pre').first(),panel.locator('pre').last()];
  for(const [i,report] of traces.entries()){
    const width=[1440,390,1024,768,375,320,1280][i];
    await page.setViewportSize({width,height:875});
    await button(names[i]).click();
    await expect(button(names[i])).toHaveAttribute('aria-pressed','true');
    await expect(button('上一步')).toBeDisabled();
    await expect(panel).toContainText(report.message);
    for(const [j,frame] of report.frames.entries()) {
      if(j)await button('下一步').click();
      await expect(panel).toContainText(frame.intent+' / '+frame.status);
      await expect(panel).toContainText('HTTP '+frame.http);
      await expect(request).toBeVisible();
      if (!frame.body) {
        await expect(request).toContainText('GET 只讀取原任務');
      } else if ('file' in frame.body && frame.body.file && frame.body.message) {
        await expect(request).toContainText('multipart/form-data');
        await expect(request).toContainText(frame.body.file);
        await expect(request).toContainText(frame.body.message);
      } else {
        expect(JSON.parse(await request.innerText())).toEqual(frame.body);
      }
      expect(JSON.parse(await response.innerText())).toMatchObject({intent:frame.intent,status:frame.status});
      await expect(panel.locator('details')).not.toContainText(/itemKey|cmsToken|Authorization|Bearer |[a-f0-9]{8}-[a-f0-9]{4}/);
      const totals=frame.counters?Object.values(frame.counters).map(String):['—','—','—','—'];
      await expect(panel.locator('dd')).toHaveText(totals);
      if(frame.step==='read') {
        for (const name of ['MCP Client','MCP Server','CMS Backend']) await expect(panel).toContainText(name);
      }
      if(frame.status==='needs_reconciliation') {
        await expect(panel).toContainText('成功 9 筆');
        await expect(panel).toContainText('待核對 1 筆');
        await panel.screenshot({path:info.outputPath('trace-lost-mobile.png')});
      }
      if(frame.step==='reconcile'){
        await expect(panel).toContainText('成功 10 筆');
        await expect(panel).toContainText('CMS 操作簿');
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
    }
    await expect(button('下一步')).toBeDisabled();
    if(report.frames.length>1) {
      await button('上一步').click();
      await button('看最終結果').click();
      await expect(button('下一步')).toBeDisabled();
      await button('回到開頭').click();
      await expect(button('上一步')).toBeDisabled();
    }
  }
  expect(issues).toEqual([]);
});
