import {test, expect, type Page} from '@playwright/test';
import {docPath} from './paths';

async function visit(page:Page, path:string) {
  await page.goto('.'+path);
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  await page.evaluate(()=>document.fonts.ready);
}

async function fits(page:Page) {
  const spill = await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  expect(spill).toBeLessThanOrEqual(1);
}

test('首頁、手機導覽與搜尋',async ({page},info)=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await visit(page,'/');
  await expect(page.getByRole('heading',{level:1})).toContainText('CMS AI Agent');
  await expect(page.getByRole('link',{name:/PHASE/})).toHaveCount(6);
  await fits(page);
  await page.screenshot({path:info.outputPath('home.png'), fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await fits(page);
  await page.screenshot({path:info.outputPath('phone.png')});
  await page.getByRole('button',{name:'搜尋文件'}).click();
  const search=page.getByRole('searchbox',{name:'搜尋關鍵字'});
  await search.fill('MCP Client');
  await expect(page.locator('#doc-result-0')).toBeVisible();
  await page.screenshot({path:info.outputPath('search.png')});
  await search.press('Enter');
  await expect(page).toHaveURL(/\/docs\/mcp\/mcp-client$/);
  await fits(page);
  expect(errors).toEqual([]);
});

test('文件導覽、已讀進度、圖表縮放及深色模式',async ({page},info)=>{
  await visit(page,'/docs/architecture/overview');
  await expect(page.locator('.theme-doc-sidebar-menu')).toBeVisible();
  await expect(page.locator('.diagram-body svg.mermaid')).toBeVisible();
  await page.screenshot({path:info.outputPath('architecture.png')});
  await page.locator('.diagram').screenshot({path:info.outputPath('diagram.png')});
  await fits(page);
  await page.getByRole('button',{name:'放大圖表'}).click();
  await expect(page.getByRole('dialog').locator('svg.mermaid')).toBeVisible();
  const zoom = page.getByRole('dialog').locator('[aria-live]');
  const before = parseInt((await zoom.textContent())!);
  await page.getByRole('button',{name:'放大',exact:true}).click();
  await expect(zoom).toHaveText((before+25)+'%');
  await page.getByRole('button',{name:'符合寬度'}).click();
  await fits(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.diagram-body svg.mermaid')).toBeVisible();
  await page.getByRole('button',{name:'標記為已讀'}).click();
  await expect(page.locator('.reading-progress')).toContainText('1 / 68');
  await page.locator('a.pagination-nav__link--next').click();
  await expect(page).toHaveURL(/cms-frontend$/);
  await expect(page.locator('a.pagination-nav__link--prev')).toHaveAttribute('href',docPath('architecture/overview'));
  await page.locator('a.pagination-nav__link--prev').click();
  await expect(page.locator('h1')).toHaveText('CMS AI Agent 整體系統架構');
  await expect(page.getByRole('button',{name:'已完成本篇'})).toBeVisible();
  await page.getByRole('button',{name:/切換淺色/}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.setViewportSize({width:375,height:812});
  await page.locator('.diagram').scrollIntoViewIfNeeded();
  await fits(page);
  await page.screenshot({path:info.outputPath('mobile-diagram.png')});
  await page.getByRole('button',{name:'切換導覽列'}).click();
  await expect(page.getByRole('link',{name:'整體系統架構',exact:true}).first()).toBeVisible();
});

test('八個角色的時序圖及實戰入口',async({page},info)=>{
  await visit(page,'/docs/architecture/component-communication');
  const svg=page.locator('svg.mermaid-sequence');
  await expect(svg).toBeVisible();
  await page.getByRole('button',{name:'放大圖表'}).click();
  await page.screenshot({path:info.outputPath('sequence.png')});
  await page.getByRole('button',{name:'關閉圖表'}).click();
  await page.locator('.navbar__items').getByRole('link',{name:'實戰專案'}).click();
  await expect(page.locator('h1')).toContainText('CMS Bulk Page Creation Agent');
  await expect(page.locator('.language-json .token.property').first()).toBeVisible();
  await page.getByRole('link',{name:'開啟批量建頁模擬器 →'}).click();
  await expect(page).toHaveURL(/\/lab$/);
});

test('鍵盤搜尋、中文內容和程式碼索引',async({page})=>{
  await visit(page,'/');
  await page.keyboard.press('Control+k');
  const search=page.getByRole('searchbox',{name:'搜尋關鍵字'});
  await expect(search).toBeFocused();
  await search.fill('批量建立');
  const results=page.getByRole('dialog').getByRole('link');
  await expect(results.nth(1)).toBeVisible();
  await search.press('ArrowDown');
  const selected=await results.nth(1).getAttribute('href');
  await search.press('Enter');
  await expect(page).toHaveURL(new RegExp(selected+'$'));
  await expect(page.locator('.theme-doc-markdown h1')).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(search).toBeFocused();
  await search.fill('zz下雨沒有找到這一課xyz');
  await expect(page.getByRole('dialog')).toContainText('找不到相關文章');
  await search.fill('zodTextFormat');
  await expect(results.first()).toHaveAttribute('href',docPath('fundamentals/structured-output'));
  await search.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('圖號、全形數字和中英文圖名能找到並直接跳到對應圖表',async({page})=>{
  await visit(page,'/');
  await page.keyboard.press('Control+k');
  const search=page.getByRole('searchbox',{name:'搜尋關鍵字'});
  const results=page.getByRole('dialog').getByRole('link');
  for (const [query,number,path] of [
    ['圖1',1,'architecture/overview'], ['圖 2',2,'rag/what-is-rag'],
    ['圖　３',3,'workflow/overview'], ['圖 4',4,'architecture/component-communication'],
    ['圖5',5,'architecture/deployment'], ['圖6',6,'workflow/unified-entry'],
    ['圖７',7,'workflow/integration-workshop'], ['任務執行流程',3,'workflow/overview'],
    ['Knowledge Query Flow',2,'rag/what-is-rag'],
  ] as const){
    await search.fill(query);
    await expect(results).toHaveCount(1);
    await expect(results.first()).toContainText('圖 '+number);
    await expect(results.first()).toHaveAttribute('href',new RegExp('^'+docPath(path)+'#'));
  }
  await search.fill('圖 22');
  await expect(page.getByRole('dialog')).toContainText('找不到相關文章');
  await search.fill('知識查詢流程');
  await expect(results.first()).toContainText('Knowledge Query Flow');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/docs\/rag\/what-is-rag#.+/);
  await expect(page.getByRole('heading',{name:/圖 2/})).toBeInViewport();
  await expect(page.locator('.diagram-body svg.mermaid')).toBeInViewport();
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'搜尋文件'}).click();
  await search.fill('Action-based Agent Flow');
  await results.first().click();
  await expect(page).toHaveURL(/\/docs\/workflow\/overview#.+/);
  await expect(page.getByRole('heading',{name:/圖 3/})).toBeInViewport();
  await expect(page.locator('.diagram-body svg.mermaid')).toBeInViewport();
  await fits(page);
});

test('RAG 的權限、引用及無答案',async({page},info)=>{
  await visit(page,'/docs/rag/rag-workflow');
  const lab=page.getByRole('region',{name:'檢索練習'});
  await lab.getByRole('button',{name:'怎樣新增英文版？'}).click();
  await expect(lab.getByRole('link')).toHaveText(/新增語言版本/);
  await lab.getByRole('checkbox').uncheck();
  await expect(lab).toContainText('可讀 0 節');
  await expect(lab.getByRole('link')).toHaveCount(0);
  await lab.getByRole('checkbox').check();
  await lab.getByRole('button',{name:'圖片容量上限是多少？'}).click();
  await expect(lab).toContainText('證據不足');
  await expect(lab).toContainText('未用作答案');
  await page.setViewportSize({width:360,height:780});
  await fits(page);
  await lab.screenshot({path:info.outputPath('rag.png')});
});
