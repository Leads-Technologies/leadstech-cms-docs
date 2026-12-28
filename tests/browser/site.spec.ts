import {test, expect, type Page} from '@playwright/test';
import {docPath} from './paths';
import course from '../../course.json';
const [architectureGuide,...caseIds]=course[8].docs;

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
  await expect(page.getByRole('heading',{level:1})).toContainText('AI Agent Engineering');
  await expect(page.locator('main a[id^="part-"]')).toHaveCount(12);
  await expect(page.locator('main ol a')).toHaveCount(5);
  for(const [n,part] of course.entries()){
    const card=page.locator('#part-'+String(n).padStart(2,'0'));
    await expect(card).toHaveAttribute('href',docPath(part.docs[0]));
    for(const message of [part.en,part.goal,part.prereq,part.outcome])await expect(card).toContainText(message);
  }
  await fits(page);
  await page.screenshot({path:info.outputPath('home.png'), fullPage:true});
  for(const width of [1280,997,850,768,681,320,390]) {
    await page.setViewportSize({width,height:844});
    await fits(page);
    await expect(page.getByRole('button',{name:'搜尋文件'})).toBeInViewport();
  }
  await page.screenshot({path:info.outputPath('phone.png')});
  await page.getByRole('button',{name:'搜尋文件'}).click();
  const search=page.getByRole('searchbox',{name:'搜尋關鍵字'});
  await search.fill('MCP Client');
  await expect(page.locator('#doc-result-0')).toBeVisible();
  await page.screenshot({path:info.outputPath('search.png')});
  await search.press('Enter');
  await expect(page).toHaveURL(/\/docs\/mcp\/build-mcp-client$/);
  await fits(page);
  expect(errors).toEqual([]);
});

test('文件導覽、已讀進度、圖表縮放及深色模式',async ({page},info)=>{
  await visit(page,'/docs/architecture/reference-architecture');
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
  await expect(page.locator('.reading-progress')).toContainText('1 / 154');
  await page.locator('a.pagination-nav__link--next').click();
  await expect(page).toHaveURL(/application-layer$/);
  await expect(page.locator('a.pagination-nav__link--prev')).toHaveAttribute('href',docPath('architecture/reference-architecture'));
  await page.locator('a.pagination-nav__link--prev').click();
  await expect(page.locator('h1')).toHaveText('通用 AI Agent Reference Architecture');
  await expect(page.getByRole('button',{name:'已完成本篇'})).toBeVisible();
  await page.getByRole('button',{name:/切換淺色/}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.setViewportSize({width:375,height:812});
  await page.locator('.diagram').scrollIntoViewIfNeeded();
  await fits(page);
  await page.screenshot({path:info.outputPath('mobile-diagram.png')});
  await page.getByRole('button',{name:'切換導覽列'}).click();
  await expect(page.getByRole('link',{name:'Reference Architecture',exact:true}).first()).toBeVisible();
});

test('實戰入口、時序圖、語法高亮、複製和模擬器',async({page},info)=>{
  await visit(page,'/docs/architecture/communication-patterns');
  await page.locator('.navbar__items').getByRole('link',{name:'實戰案例'}).click();
  await expect(page.locator('h1')).toContainText('混合型 CMS AI Agent 架構導讀');
  await expect(page.locator('.pagination-nav__link--next')).toHaveAttribute('href',docPath(caseIds[0]));
  await page.locator('.theme-doc-sidebar-menu').getByRole('link',{name:/Case 3/}).click();
  await expect(page.locator('h1')).toContainText('Bulk Page Creation Agent');
  const svg=page.locator('svg.mermaid-sequence');
  await expect(svg).toBeVisible();
  for(const role of ['編輯者','Host','MCP Client','MCP Server','CMS'])await expect(svg).toContainText(role);
  await page.getByRole('button',{name:'放大圖表'}).click();
  await page.screenshot({path:info.outputPath('sequence.png')});
  await page.getByRole('button',{name:'關閉圖表'}).click();
  await expect(page.locator('.language-json .token.property').first()).toBeVisible();
  const json=page.locator('.theme-code-block.language-json').first();
  await json.hover();
  await expect(json.getByRole('button',{name:'複製程式碼至剪貼簿'})).toBeVisible();
  await page.getByRole('link',{name:'批量建頁模擬器'}).click();
  await expect(page).toHaveURL(/\/lab$/);
});

test('鍵盤搜尋、中文內容和程式碼索引',async({page})=>{
  await visit(page,'/');
  await page.keyboard.press('Control+k');
  const search=page.getByRole('searchbox',{name:'搜尋關鍵字'});
  await expect(search).toBeFocused();
  await search.fill('批量建頁');
  const results=page.getByRole('dialog').getByRole('link');
  await expect(results.nth(1)).toBeVisible();
  await search.press('ArrowDown');
  const selected=await results.nth(1).getAttribute('href');
  const selectedTitle=await results.nth(1).locator('strong').innerText();
  await search.press('Enter');
  await expect(page).toHaveURL(new URL(selected!,page.url()).href);
  // The SPA updates the URL before replacing the previous page's heading.
  await expect(page.locator('h1')).toHaveText(selectedTitle);
  await page.keyboard.press('Control+k');
  await expect(search).toBeFocused();
  await search.fill('zz下雨沒有找到這一課xyz');
  await expect(page.getByRole('dialog')).toContainText('找不到相關文章');
  await search.fill('zodTextFormat');
  await expect(results.first()).toHaveAttribute('href',new RegExp('^'+docPath('case-studies/basic-llm-application')+'#'));
  await search.fill('embedChunk');
  await expect(results.first()).toHaveAttribute('href',new RegExp('^'+docPath('case-studies/cms-documentation-qa-agent')+'#'));
  await expect(results.first()).toContainText('embedChunk');
  await search.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('圖號、全形數字和中英文圖名能找到並直接跳到對應圖表',async({page})=>{
  await visit(page,'/');
  await page.keyboard.press('Control+k');
  const search=page.getByRole('searchbox',{name:'搜尋關鍵字'});
  const results=page.getByRole('dialog').getByRole('link');
  for (const [query,number,path] of [
    ['圖1',1,'overview/what-is-ai-agent'], ['圖 2',2,'tool-calling/function-calling'],
    ['圖　３',3,'rag/rag-architecture'], ['圖 4',4,'rag/rag-architecture'],
    ['圖5',5,'mcp/mcp-architecture'], ['圖6',6,'mcp/tools'],
    ['圖７',7,'orchestration/state-management'], ['圖8',8,'orchestration/human-in-the-loop'],
    ['圖9',9,'orchestration/retry-and-recovery'], ['圖10',10,'architecture/reference-architecture'],
    ['圖 11',11,'architecture/deployment-architecture'], ['圖 12',12,caseIds[0]],
    ['圖 13',13,caseIds[1]], ['圖 14',14,caseIds[2]], ['圖 15',15,caseIds[3]],
    ['圖 16',16,caseIds[4]], ['圖 17',17,caseIds[4]],
    ['RAG Offline Indexing Flow',3,'rag/rag-architecture'],
    ['離線索引與版本切換',3,'rag/rag-architecture'],
  ] as const){
    await search.fill(query);
    await expect(results).toHaveCount(1);
    await expect(results.first()).toContainText('圖 '+number);
    await expect(results.first()).toHaveAttribute('href',new RegExp('^'+docPath(path)+'#'));
  }
  await search.fill('圖 22');
  await expect(page.getByRole('dialog')).toContainText('找不到相關文章');
  await search.fill('知識查詢流程');
  await expect(results.first()).toContainText('RAG Online Retrieval Flow');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/docs\/rag\/rag-architecture#.+/);
  await expect(page.getByRole('heading',{name:/圖 4/})).toBeInViewport();
  await expect(page.locator('.diagram-body svg.mermaid').nth(1)).toBeInViewport();
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'搜尋文件'}).click();
  await search.fill('Tool Calling Lifecycle');
  await results.first().click();
  await expect(page).toHaveURL(/\/docs\/tool-calling\/function-calling#.+/);
  await expect(page.getByRole('heading',{name:/圖 2/})).toBeInViewport();
  await expect(page.locator('.diagram-body svg.mermaid')).toBeInViewport();
  await fits(page);
});

test('RAG 的權限、引用及無答案',async({page},info)=>{
  await visit(page,'/docs/case-studies/cms-documentation-qa-agent');
  const lab=page.getByRole('region',{name:'檢索練習'});
  await lab.getByRole('button',{name:'怎樣新增英文版？'}).click();
  await expect(lab.getByRole('link').first()).toHaveText(/新增語言版本/);
  await expect(lab).toContainText(/cosine \d\.\d{4}/);
  await lab.getByRole('button',{name:'How to manage media assets?'}).click();
  await expect(lab.getByRole('link').first()).toContainText('Media Library');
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
test('主線階段與兩條專題路線可到達，實戰依次開啟 Case 0 至 4',async({page})=>{
  await visit(page,'/');
  const stages=page.getByRole('navigation',{name:'由入門到進階'});
  for(const [name,part] of [['Understand','00'],['Design','06'],['Build','08'],['Decide','09']]){
    await stages.getByRole('link',{name:new RegExp(name)}).click();
    await expect(page.locator('#part-'+part)).toBeInViewport();
  }
  for(const [name,id] of [['Knowledge Retrieval Track','knowledge-retrieval-track'],['Tool Integration Track','tool-integration-track']]){
    await page.getByRole('link',{name:new RegExp(name)}).click();
    await expect(page).toHaveURL(new RegExp('/docs/overview/learning-roadmap#'+id+'$'));
    await expect(page.locator('h2#'+id)).toBeInViewport();
    await visit(page,'/');
  }
  await page.locator('main').getByRole('link',{name:'實戰案例',exact:true}).click();
  await expect(page.locator('#hands-on')).toBeInViewport();
  for(const [i,id] of caseIds.entries()){
    await expect(page.locator('main ol a').nth(i)).toHaveAttribute('href',docPath(id));
  }
  await page.getByRole('link',{name:'混合型 CMS AI Agent 架構導讀'}).click();
  await expect(page).toHaveURL(new RegExp('/docs/'+architectureGuide+'$'));
  await page.locator('.pagination-nav__link--next').click();
  for(const [i,id] of caseIds.entries()){
    await expect(page).toHaveURL(new RegExp('/docs/'+id+'$'));
    await expect(page.locator('h1')).toContainText('Case '+i);
    await page.locator('.pagination-nav__link--next').click();
  }
  await expect(page).toHaveURL(/\/docs\/technology\/selection-overview$/);
});

test('舊網址保留查詢字串，合併已讀進度後可從首頁續讀',async({page,context})=>{
  await visit(page,'/');
  await page.evaluate(()=>localStorage.setItem('cms-ai-agent.completed.v1',
    JSON.stringify(['introduction/overview','fundamentals/what-is-ai-agent','missing'])));
  await page.goto('./docs/introduction/overview?from=book#top');
  await expect(page).toHaveURL(/\/overview\/what-is-ai-agent\?from=book#top$/);
  await expect(page.locator('.reading-progress')).toContainText('1 / 154');
  await expect(page.getByRole('button',{name:'已完成本篇'})).toBeVisible();
  const other=await context.newPage();
  await visit(other,'/');
  await expect(other.getByRole('link',{name:'繼續閱讀'})).toHaveAttribute('href',docPath(course[0].docs[1]));
  await page.getByRole('button',{name:'已完成本篇'}).click();
  await expect(other.getByRole('link',{name:'繼續閱讀'})).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button',{name:'標記為已讀'})).toBeVisible();
  await page.getByRole('button',{name:'標記為已讀'}).click();
  await other.getByRole('link',{name:'繼續閱讀'}).click();
  await expect(other).toHaveURL(/evolution-of-ai-applications$/);
});

test('FAQ 和詞彙深層連結可直達問題和定義並重溫原理',async({page})=>{
  await visit(page,'/');
  const open=async(query:string)=>{
    await page.keyboard.press('Control+k');
    const input=page.getByRole('searchbox',{name:'搜尋關鍵字'});
    await input.fill(query);
    await expect(page.locator('#doc-result-0')).toBeVisible();
    await input.press('Enter');
  };
  await open('FAQ 429');
  await expect(page).toHaveURL(/faq\/performance-and-cost#http-429/);
  await expect(page.getByRole('heading',{name:/HTTP 429/})).toBeInViewport();
  await open('FAQ 看到另一個租戶');
  await expect(page).toHaveURL(/faq\/security#/);
  await expect(page.getByRole('heading',{name:/偶爾看到/})).toBeInViewport();
  await open('Glossary MRR');
  await expect(page).toHaveURL(/references\/glossary#evaluation$/);
  await expect(page.locator('h2#evaluation')).toBeInViewport();
  const lookup=page.getByRole('search',{name:'詞彙速查'});
  await lookup.getByRole('searchbox').fill('冪等鍵');
  await expect(lookup.getByRole('link').first()).toContainText('Idempotency Key');
  await lookup.getByRole('searchbox').fill('mrr');
  await lookup.getByRole('link',{name:/Mean Reciprocal Rank/}).click();
  await expect(page).toHaveURL(/\/rag\/rag-evaluation$/);
});

test('實戰清單按課保存，工程覆核只限當次檢查',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const panel=page.getByRole('region',{name:'實戰驗收'});
  for(const [i,id] of caseIds.entries()) {
    await visit(page,'/docs/'+id);
    const inputs=panel.getByRole('checkbox');
    const count=i<3?3:4;
    await expect(inputs).toHaveCount(count);
    await expect(panel).toContainText('已核對 0 / '+count+' 項');
    await inputs.first().check();
    await expect(panel).toContainText('已核對 1 / '+count+' 項');
    await fits(page);
  }
  await visit(page,'/docs/'+caseIds[0]);
  await expect(panel.getByRole('checkbox').first()).toBeChecked();
  await panel.getByRole('button',{name:'清除勾選'}).click();
  await visit(page,'/docs/'+caseIds[0]);
  await expect(panel.getByRole('checkbox').first()).not.toBeChecked();
  await expect(page.getByRole('button',{name:'標記為已讀'})).toHaveAttribute('aria-pressed','false');
  await visit(page,'/docs/references/engineering-checklists');
  const criteria=page.getByRole('region',{name:'範圍與合約檢查'});
  await expect(page.locator('article input[type=checkbox]')).toHaveCount(16);
  await expect(criteria.getByRole('link',{name:'Reference Architecture'}))
    .toHaveAttribute('href',docPath('architecture/reference-architecture'));
  await criteria.getByRole('checkbox').first().check();
  await expect(criteria).toContainText('已核對 1 / 4 項');
  await page.reload();
  await expect(criteria).toContainText('已核對 0 / 4 項');
});
