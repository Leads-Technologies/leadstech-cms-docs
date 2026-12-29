import {test,expect,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {basePath,docPath} from './paths';
import groups from '../../navigation.json';

const failures = new WeakMap<Page,string[]>();

test.beforeEach(async ({page})=>{
  const errors:string[]=[];
  failures.set(page,errors);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{
    if (e.type()==='error'||/hydration|onRecoverableError/i.test(e.text())) errors.push(e.text().slice(0,220));
  });
  page.on('response',r=>{if (r.status()>=400) errors.push(r.status()+' '+r.url())});
});
test.afterEach(async ({page})=>{expect(failures.get(page)).toEqual([])});

async function visit(page:Page,id='') {
  const response=await page.goto(id?docPath(id):basePath,{waitUntil:'domcontentloaded'});
  expect(response?.status(),id).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
  await page.evaluate(()=>document.fonts.ready);
}

test('Home traces all four operations and links the last one to delivery',async ({page})=>{
  await visit(page);
  const map=page.getByRole('region',{name:'互動請求流程圖'});
  for (const [flow,step,word] of [
    ['網站請求','5 網頁輸出','Puck'],['儲存草稿','4 寫入檢查','衝突'],
    ['MCP 調用','3 MCP 入口','金鑰'],['內容交付','3 網站授權','預覽'],
  ]) {
    await map.getByRole('button',{name:flow,exact:true}).click();
    const node=map.getByRole('button',{name:new RegExp('^0'+step+' ')});
    await node.click();
    await expect(node).toHaveAttribute('aria-pressed','true');
    await expect(map.locator('p[aria-live]')).toContainText(word);
  }
  await map.getByRole('link',{name:'閱讀交付合約'}).click();
  await expect(page.locator('main h1')).toContainText('交付 API');
  expect(new URL(page.url()).pathname).toEqual(docPath('api/delivery'));
});

test('Search with keyboard, escaped paths, no results and navigation to MCP tool parameters',async ({page})=>{
  await visit(page);
  await page.keyboard.press('Control+k');
  const dialog=page.getByRole('dialog',{name:'搜尋技術文件'});
  const field=dialog.getByRole('searchbox');
  await expect(field).toBeFocused();
  await field.fill('zz-no-such-result-1456');
  await expect(dialog.getByRole('status')).toContainText('找不到');
  await field.fill('/api/pages');
  await expect(dialog.locator('#doc-result-0 strong')).toHaveText('GET /api/pages');
  await field.press('ArrowDown');
  await expect(dialog.getByRole('status')).not.toContainText('已選取 GET /api/pages');
  await field.fill('findPages');
  await expect(dialog.locator('#doc-result-0 strong')).toHaveText('findPages');
  await field.press('Enter');
  await expect(dialog).not.toBeVisible();
  const table=page.getByRole('table',{name:'findPages 輸入參數'});
  await expect(table).toBeVisible();
  await expect(table.locator('tbody tr')).toHaveCount(14);
  await expect(page.getByRole('link',{name:'GET /api/pages/:id',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'GET /api/pages',exact:true}).click();
  await expect(page.locator('[data-reference=http] details[open] summary b')).toHaveText('/api/pages');
  await expect(page.getByRole('searchbox',{name:'篩選索引'})).toHaveValue('GET /api/pages');
});

test('Diagram gallery filters previews, opens the matching heading and exports an accessible SVG',async ({page})=>{
  await visit(page,'architecture/atlas');
  await expect(page.getByRole('status')).toContainText('68 / 68');
  const cards=page.locator('article a:has(img[loading=lazy])');
  await expect(cards).toHaveCount(68);
  await expect.poll(()=>cards.first().locator('img').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  await page.getByLabel('篩選主題').selectOption({label:'系統架構'});
  await page.getByLabel('搜尋圖表').pressSequentially('平台元件');
  await expect(cards).toHaveCount(1);
  await cards.first().click();
  await expect(page.locator('main h1')).toContainText('系統架構');
  await expect.poll(()=>decodeURIComponent(new URL(page.url()).hash)).toEqual('#系統全景');
  const figure=page.locator('figure.diagram').first();
  await expect(figure).toBeInViewport();
  await figure.getByRole('button',{name:'放大圖表'}).click();
  const dialog=page.getByRole('dialog',{name:'放大圖表'});
  const picture=dialog.locator('svg.mermaid');
  await expect(picture).toBeVisible();
  const width=await picture.evaluate(n=>n.clientWidth);
  await dialog.getByRole('button',{name:'放大',exact:true}).click();
  await expect.poll(()=>picture.evaluate(n=>n.clientWidth)).toBeGreaterThan(width);
  await dialog.getByRole('button',{name:'符合寬度'}).click();
  await expect(dialog.locator('.diagram-scroll')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(figure.locator('svg.mermaid')).toHaveCount(1);
  const download=page.waitForEvent('download');
  await figure.getByRole('button',{name:'下載 SVG'}).click();
  const file=await download;
  expect(file.suggestedFilename()).toMatch(/\.svg$/);
  const svg=await readFile(await file.path(),'utf8');
  expect(svg.startsWith('<svg')).toBeTruthy();
  expect(svg).toContain('平台元件與資料邊界');
  expect(svg).toContain('<desc');
});

test('API tabs and URL filters stay in sync after typing, pagination and reloading',async ({page})=>{
  await visit(page,'api/explorer');
  const shell=page.locator('[data-reference]');
  const input=shell.getByLabel('篩選索引');
  await expect(shell.getByRole('status')).toHaveText('1122 / 1122 項');
  await shell.getByRole('button',{name:'下一頁'}).click();
  await expect(shell.getByLabel('選擇頁數')).toHaveValue('2');
  await shell.getByLabel('篩選類別').selectOption('GET');
  await expect(shell.getByLabel('選擇頁數')).toHaveValue('1');
  await input.pressSequentially('/api/pages');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('/api/pages');
  await expect(shell.locator('details[open] summary b')).toHaveText('/api/pages');
  await shell.getByRole('button',{name:/GraphQL/}).click();
  await expect(shell.getByRole('status')).toHaveText('547 / 547 項');
  await input.fill('allNews');
  await expect(shell.locator('details[open] summary b')).toHaveText('allNews');
  await page.reload();
  await expect(shell.locator('details[open]')).toContainText('docs/api/schema.graphql');
  await shell.getByRole('button',{name:/資源及權限/}).click();
  await expect(shell.getByRole('status')).toHaveText('68 / 68 項');
  await input.fill('pages');
  await expect(shell.locator('details[open]')).toContainText('讀*');
  await shell.getByRole('link',{name:'型別與關係'}).click();
  await expect(page.locator('[data-dictionary]')).toHaveAttribute('data-dictionary','pages');
});

test('The field dictionary follows actual Page.root references and distinguishes internal collections',async ({page})=>{
  await visit(page,'content/dictionary?resource=pages&q=root');
  const dictionary=page.locator('[data-dictionary]');
  await expect(dictionary.getByLabel('搜尋目前資源的欄位')).toHaveValue('root');
  const field=dictionary.getByRole('row').filter({hasText:'root?'});
  await expect(field).toContainText('SiteRoot');
  await field.getByRole('link',{name:'site-roots'}).click();
  await expect(dictionary).toHaveAttribute('data-dictionary','site-roots');
  await expect(dictionary.getByLabel('搜尋目前資源的欄位')).toHaveValue('');
  await dictionary.getByLabel('選擇資料資源').selectOption('payload-jobs');
  await expect(dictionary).toContainText('框架內部資源');
  await expect(dictionary.getByRole('link',{name:'權限表'})).toHaveCount(0);
  await dictionary.getByLabel('選擇資料資源').selectOption('site-theme');
  await dictionary.getByRole('link',{name:'HTTP 介面'}).click();
  await expect(page.locator('[data-reference=http] details[open] summary b')).toHaveText('/api/globals/site-theme');
});

test('MCP permissions, required inputs and proposed tools remain distinguishable',async ({page})=>{
  await visit(page,'ai/tools?q=installPagePackageDraft');
  const tool=page.locator('[data-reference=mcp] details[open]');
  await expect(tool).toContainText('payload-mcp-tool.installPagePackageDraft');
  await expect(tool.locator('tbody tr')).toHaveCount(5);
  await expect(tool.locator('tbody tr').filter({hasText:'confirmed'})).toContainText('必填');
  await page.getByRole('button',{name:'清除篩選'}).click();
  await expect(page.getByRole('status')).toContainText('23 / 23');
  await page.getByLabel('篩選範圍').selectOption('自訂工具');
  await expect(page.getByRole('status')).toContainText('6 / 23');
  await visit(page,'ai/proposals?q=compareDraft');
  const proposal=page.locator('[data-reference=proposal] details[open]');
  await expect(proposal).toContainText('驗收');
  await expect(proposal).toContainText('新增');
  await expect(proposal.getByRole('link',{name:/GET \/api\/pages/})).toHaveCount(2);
});

test('Dark appearance, mobile graph controls and search are keyboard accessible',async ({page})=>{
  await visit(page,'architecture/overview');
  await page.getByRole('button',{name:/切換淺色/}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.setViewportSize({width:375,height:800});
  const figure=page.locator('figure.diagram').first();
  await figure.getByRole('button',{name:'顯示全圖'}).click();
  await expect.poll(()=>figure.locator('.diagram-scroll').first().evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThan(2);
  await figure.getByRole('button',{name:'分段閱讀'}).click();
  await expect(figure.locator('.diagram-scroll').first()).toHaveAttribute('tabindex','0');
  await page.getByRole('button',{name:'搜尋文件'}).click();
  await expect(page.getByLabel('搜尋關鍵字')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button',{name:'切換導覽列'}).click();
  await expect(page.locator('.navbar-sidebar')).toBeVisible();
});

for (const group of groups) {
  test('All pages fit desktop and small screens · '+group.name,async ({page})=>{
    for (const id of group.docs) {
      await page.setViewportSize({width:1366,height:900});
      await visit(page,id);
      await expect(page.locator('article h1')).toHaveCount(1);
      for (const width of [1366,360]) {
        await page.setViewportSize({width,height:840});
        await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        const check=await page.evaluate(()=>{
          const diagrams = [...document.querySelectorAll<SVGSVGElement>('figure.diagram svg.mermaid')];
          return {
            overflow:document.documentElement.scrollWidth-window.innerWidth,
            broken:diagrams.filter(node=>node.getBoundingClientRect().height<20||!node.querySelector('desc')).length,
          };
        });
        expect(check.overflow,id+' at '+width).toBeLessThanOrEqual(1);
        expect(check.broken,id+' at '+width).toBe(0);
      }
    }
  });
}

test('Route references find an admin component and the HTTP API of a Next.js handler',async ({page})=>{
  await visit(page,'architecture/paths?tag=檢視&q=/admin/sites');
  const routes=page.locator('[data-reference=routes]');
  await expect(routes.locator('details[open]')).toContainText('@/components/SitesConsole');
  await routes.getByRole('button',{name:'清除篩選'}).click();
  await expect(routes.getByRole('status')).toContainText('91 / 91');
  await routes.getByLabel('篩選索引').fill('/api/storefront/media/[id]');
  await expect(routes.locator('details[open]')).toContainText('route.ts');
  await routes.getByRole('link',{name:'查看 HTTP 合約'}).click();
  await expect(page.locator('[data-reference=http] details[open]')).toContainText('/api/storefront/media/:id');
});
