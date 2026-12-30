import {expect,test,type Page} from '@playwright/test'
import {readFileSync,readdirSync} from 'node:fs'
import {basePath,docPath} from './paths'

async function visit(page:Page,id='') {
  const response=await page.goto(id?docPath(id):basePath,{waitUntil:'domcontentloaded'})
  expect(response?.status(),id).toBe(200)
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true')
}

test('All four flows start at 01 and all step names include their visible labels',async({page})=>{
  for(const id of ['','architecture/overview']) {
    await visit(page,id)
    const panel=page.getByRole('region',{name:'互動請求流程圖'})
    const buttons=panel.locator('button[aria-label]')
    const topics=panel.getByRole('group',{name:'選擇流程'}).getByRole('button')
    await expect(buttons).toHaveCount(5)
    await expect(topics).toHaveCount(4)
    await expect(buttons.first()).toHaveAttribute('aria-pressed','true')
    for(let t=0;t<4;t++){
      await topics.nth(t).press('Enter')
      await expect(buttons.first()).toHaveAttribute('aria-pressed','true')
      for (const [i,button] of (await buttons.all()).entries()){
        const label=(await button.locator('span,b,small').allTextContents()).join(' ')
        await expect(button).toHaveAccessibleName(label)
        await button.press('Space')
        await expect(button).toHaveAttribute('aria-pressed','true')
        await expect(panel.locator('[aria-live] span')).toHaveText('0'+(i+1))
        if(t===1 && i===2) await expect(panel.locator('[aria-live]')).toContainText('fromEditorData')
        if(t===3 && i===1) await expect(button).toContainText('/api/delivery/v1')
      }
    }
  }
})

test('Top search results include all overrides and accept a qualified argument',async({page})=>{
  await visit(page)
  const trigger=page.getByRole('button',{name:/搜尋文件/})
  await expect(trigger).toHaveAccessibleName(/搜尋文件 (Ctrl|⌘) K/)
  await trigger.click()
  const dialog=page.getByRole('dialog',{name:'搜尋技術文件'})
  const field=dialog.getByRole('searchbox')
  await field.fill('overrideLock')
  const links=dialog.locator('a')
  await expect(links.first()).toContainText('updatePages')
  for (const [i,name] of ['updatePages','updatePosts','updateEvents','updateNews'].entries()) {
    await expect(links.nth(i)).toContainText(name)
  }
  await field.fill('allNews where')
  await expect(links.first()).toContainText('allNews')
  await field.press('Enter')
  await expect(page.locator('[data-reference=graphql] details[open] summary b')).toHaveText('allNews')
})

test('Inactive versions, obsolete filters and history are distinguishable',async({page})=>{
  await visit(page,'api/explorer?kind=http&tag=retired&group=missing&state=unknown&q=pages&page=9999')
  const panel=page.locator('[data-reference]')
  await expect(panel.getByRole('alert')).toContainText('已調整')
  await expect(panel.getByRole('status')).not.toHaveText(/^0 \//)
  await panel.getByRole('button',{name:'更新網址'}).click()
  await expect(panel.getByRole('alert')).toHaveCount(0)
  expect(page.url()).not.toContain('retired')
  await expect(panel.getByLabel('篩選索引')).toHaveValue('pages')
  await panel.getByRole('button',{name:'清除篩選'}).click()
  await panel.getByLabel('篩選操作狀態').selectOption('exclude-inactive')
  await expect(panel.getByRole('status')).toHaveText('936 / 1122 項')
  await panel.getByLabel('篩選索引').fill('/api/media/:id/versions')
  await expect(panel.locator('details[open]')).toContainText('素材')
  await panel.getByRole('button',{name:'清除篩選'}).click()
  await expect(panel.getByRole('status')).toHaveText('1122 / 1122 項')
  await panel.getByRole('button',{name:'下一頁'}).click()
  await expect(panel).toBeFocused()
  await expect(panel.getByLabel('選擇頁數')).toHaveValue('2')
  await panel.getByRole('button',{name:/GraphQL/}).click()
  await panel.getByLabel('篩選索引').pressSequentially('allNews')
  await expect(panel.locator('details[open] summary b')).toHaveText('allNews')
  await page.goBack()
  await expect(panel).toHaveAttribute('data-reference','http')
  await expect(panel.getByLabel('選擇頁數')).toHaveValue('2')
  await expect(panel).toBeFocused()
  await page.goForward()
  await expect(panel).toHaveAttribute('data-reference','graphql')
  await expect(panel).toBeFocused()
  await expect(panel.getByLabel('篩選索引')).toHaveValue('allNews')
  await page.reload()
  await expect(panel).toBeFocused()
  await expect(panel.locator('details[open] summary b')).toHaveText('allNews')
})

test('Three deep links disclose JS requirements and retain query context in print',async({browser,page,baseURL})=>{
  const plain=await browser.newContext({javaScriptEnabled:false,baseURL})
  try{
    const noJS=await plain.newPage()
    for(const [url,value] of [
      ['ai/tools?kind=mcp&q=updatePages','updatePages'],
      ['api/explorer?kind=graphql&q=allNews','allNews'],
      ['content/dictionary?resource=posts','posts']
    ]){
      await noJS.goto(docPath(url))
      const notice=noJS.locator('main noscript').first()
      await expect(notice).toBeVisible()
      expect(await notice.textContent()).toContain('JavaScript')
      await visit(page,url)
      const panel=page.locator('[data-reference],[data-dictionary]')
      if(value==='posts') await expect(panel).toHaveAttribute('data-dictionary',value)
      else await expect(panel.locator('details[open] summary b')).toHaveText(value)
      await page.emulateMedia({media:'print'})
      await expect(panel.locator('div[class*="print"]').first()).toBeVisible()
      await expect(panel.locator('div[class*="print"]').first()).toContainText(value)
      await page.emulateMedia({media:'screen'})
    }
  }finally{await plain.close()}
})

test('Keyboard skip link and Escape return focus on small screens',async({page})=>{
  for(const width of [820,390,320]){
    await page.setViewportSize({width,height:800})
    await visit(page,'architecture/overview')
    const link=page.getByRole('link',{name:'跳至主要內容'})
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
    await link.press('Enter')
    await expect(page.locator('main[tabindex="-1"]')).toBeFocused()
    const toggle=page.locator('button.navbar__toggle')
    await toggle.focus()
    await expect(toggle).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(toggle).toHaveAttribute('aria-expanded','true')
    await page.keyboard.press('Escape')
    await expect(toggle).toHaveAttribute('aria-expanded','false')
    await expect(toggle).toBeFocused()
  }
})

test('Keyboard users can enter, traverse and leave all six original overflowing tables',async({page})=>{
  test.setTimeout(90000)
  for(const width of [320,390]){
    await page.setViewportSize({width,height:790})
    for(const id of ['operations/permissions','ai/assistant','api/overview','content/locales','content/model','operations/known-issues']){
      await visit(page,id)
      await page.evaluate(()=>document.fonts.ready)
      await expect.poll(()=>page.locator('article table').evaluateAll(tables=>tables.every(el=>
        el.scrollWidth<=el.clientWidth+1 || el.tabIndex===0))).toBe(true)
      const tables=page.locator('article table[tabindex="0"]')
      if(id==='operations/permissions')expect(await tables.count()).toBeGreaterThan(0)
      for(const table of await tables.all()){
        await table.focus()
        await page.keyboard.press('Shift+Tab')
        await expect(table).not.toBeFocused()
        await page.keyboard.press('Tab')
        await expect(table).toBeFocused()
        await page.keyboard.press('ArrowRight')
        await expect.poll(()=>table.evaluate(t=>t.scrollLeft)).toBeGreaterThan(0)
        await page.keyboard.press('End')
        await expect.poll(()=>table.evaluate(t=>t.scrollWidth-t.clientWidth-t.scrollLeft)).toBeLessThanOrEqual(1)
        await page.keyboard.press('Home')
        await expect.poll(()=>table.evaluate(t=>t.scrollLeft)).toBe(0)
        await page.keyboard.press('Shift+Tab')
        await expect(table).not.toBeFocused()
      }
    }
  }
})

test('Preview chunk failures leave a keyboard retry and working text links',async({page})=>{
  // Identify the emitted, content-addressed lazy JSON by its complete bytes.
  const source=readFileSync('.docusaurus/cms-search/default/previews.json')
  const chunks=readdirSync('build',{recursive:true,encoding:'utf8'}).filter(name=>
    name.endsWith('.json') && readFileSync('build/'+name).equals(source))
  expect(chunks.length).toBe(1)
  // Hold the first retry in flight. An aborted request and React rendering the
  // failure happen at different times, so wait for the actionable button.
  let requests=0
  let finishRetry!:()=>void
  const pending=new Promise<void>(resolve=>{finishRetry=resolve})
  await page.route('**/'+chunks[0],async route=>{
    const attempt=++requests
    if(attempt===2) await pending
    if(attempt<=2) return route.abort()
    return route.continue()
  })
  await visit(page,'architecture/atlas?q=MCP')
  const retry=page.getByRole('button',{name:'重試縮圖'})
  await expect(retry).toBeVisible()
  const results=page.locator('article [class*="figures"] a')
  const expected=await results.count()
  expect(expected).toBeGreaterThan(0)
  await expect(results.first()).toHaveAttribute('href',/\/docs\/.*#/)
  await retry.press('Enter')
  try {
    await expect.poll(()=>requests).toBe(2)
    await expect(retry).toBeDisabled()
    await expect(retry).toBeFocused()
    await expect(page.getByText('正在重新載入縮圖。')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(retry).toBeDisabled()
  } finally {
    finishRetry()
  }
  await expect(retry).toBeEnabled()
  await expect(retry).toBeFocused()
  await page.keyboard.press('Space')
  await expect(results.locator('img')).toHaveCount(expected)
  await expect(retry).toHaveCount(0)
  expect(requests).toBe(3)
  await expect(page.getByLabel('搜尋圖表')).toBeFocused()
  await expect(page.getByLabel('搜尋圖表')).toHaveValue('MCP')
  await results.first().locator('img').dispatchEvent('error')
  await expect(results.first()).toContainText('縮圖未能顯示')
  await retry.press('Enter')
  await expect(results.locator('img')).toHaveCount(expected)
})

test('The gallery filters all topics and the text view survives zoom and return',async({page})=>{
  await visit(page,'architecture/atlas')
  const topics=page.getByLabel('篩選主題')
  const names=await topics.locator('option').allTextContents()
  expect(names).toHaveLength(9)
  const cards=page.locator('article [class*="figures"] a')
  let total=0
  for(const name of names.slice(1)){
    await topics.selectOption({label:name})
    await expect(cards.first()).toContainText(name)
    const n=await cards.count()
    expect(n).toBeGreaterThan(0)
    total+=n
  }
  expect(total).toBe(68)
  await visit(page,'architecture/overview')
  const first=page.locator('article figure.diagram').first()
  for(const width of [320,390,820,1440]){
    await page.setViewportSize({width,height:836})
    const text=first.locator('details.diagram-description')
    await text.locator('summary').press('Enter')
    await expect(text.locator('li').first()).toBeVisible()
    await text.locator('summary').press('Enter')
    const expand=first.getByRole('button',{name:'放大圖表',exact:true})
    await expand.focus()
    const scroll=first.locator(':scope > .diagram-scroll')
    const before=await scroll.evaluate(el=>el.scrollLeft)
    await expand.press('Enter')
    const dialog=first.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button',{name:'放大',exact:true}).press('Space')
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
    await expect(expand).toBeFocused()
    await expect.poll(async()=>Math.abs(await scroll.evaluate(el=>el.scrollLeft)-before)).toBeLessThanOrEqual(1)
  }
})

test('Missing or invalid previews remain linked and retry uses fresh data',async({page})=>{
  const source=readFileSync('.docusaurus/cms-search/default/previews.json','utf8')
  const asset=readdirSync('build',{recursive:true,encoding:'utf8'}).find(n=>
    n.endsWith('.json')&&readFileSync('build/'+n,'utf8')===source)
  expect(asset).toBeTruthy()
  let count=0
  await page.route('**/'+asset,route=>{
    const data=JSON.parse(source)
    const keys=Object.keys(data)
    count++
    if(count<=2)delete data[keys[0]]
    if(count===2){
      data[keys[1]]=''
      data[keys[2]]=data[keys[3]]
    }
    return route.fulfill({json:data})
  })
  await visit(page,'architecture/atlas')
  const cards=page.locator('article [class*="figures"] a')
  const broken=cards.filter({hasText:'縮圖未能顯示'})
  const retry=page.getByRole('button',{name:'重試縮圖'})
  for(const n of [1,3]){
    await expect(broken).toHaveCount(n)
    await expect(cards.locator('img')).toHaveCount(68-n)
    for(const link of await broken.all())await expect(link).toHaveAttribute('href',/\/docs\/.*#/)
    await retry.press('Enter')
  }
  await expect(cards.locator('img')).toHaveCount(68)
  await expect(broken).toHaveCount(0)
  await expect(retry).toHaveCount(0)
  await expect(page.getByLabel('搜尋圖表')).toBeFocused()
  expect(count).toBe(3)
})

test('A direct index link and a reload after leaving it do not take focus',async({page})=>{
  await visit(page,'api/explorer?kind=graphql&q=allNews')
  const panel=page.locator('[data-reference]')
  await expect(panel).toHaveAttribute('data-reference','graphql')
  await expect(panel).not.toBeFocused()
  await panel.getByLabel('篩選索引').focus()
  await page.reload()
  await expect(panel).toBeFocused()
  await page.locator('nav.navbar a.navbar__brand').first().focus()
  await page.reload()
  await expect(panel).toHaveAttribute('data-reference','graphql')
  await expect(panel).not.toBeFocused()
})

test('Mobile navigation keeps both Tab directions inside and returns focus on exit',async({page})=>{
  for(const width of [320,390,820]){
    await page.setViewportSize({width,height:780})
    await visit(page,'architecture/overview')
    const toggle=page.locator('button.navbar__toggle')
    await toggle.press('Enter')
    const menu=page.getByRole('dialog',{name:'文件導覽'})
    const close=menu.locator('button.navbar-sidebar__close')
    await expect(close).toBeFocused()
    await expect(page.locator('main')).not.toBeFocused()
    const count=await menu.locator('a,button').count()
    for(const key of ['Tab','Shift+Tab']) {
      for(let n=0;n<Math.min(count+2,24);n++){
        await page.keyboard.press(key)
        expect(await menu.evaluate(side=>{
          const el=document.activeElement as HTMLElement
          return side.contains(el)&&!el.closest('[inert]')&&el.getClientRects().length>0
        }),width+' '+key+' '+n).toBe(true)
      }
    }
    await page.keyboard.press('Control+k')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await close.press('Enter')
    await expect(toggle).toBeFocused()
    await toggle.press('Enter')
    await expect(close).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(toggle).toBeFocused()
    await toggle.press('Enter')
    await expect(close).toBeFocused()
    const destination=menu.locator('.navbar-sidebar__item:not([inert]) a[href*="/docs/"]:not([aria-current]):not(.menu__link--sublist):visible').first()
    const href=await destination.getAttribute('href')
    expect(href).toBeTruthy()
    await destination.focus()
    await expect(destination).toBeFocused()
    await destination.press('Enter')
    await expect.poll(()=>new URL(page.url()).pathname).toBe(href)
    await expect(menu).toHaveCount(0)
    await expect(page.locator('main')).toBeFocused()
  }
})

test('Zero, midpoint and end survive zoom on a wide inline chart',async({page})=>{
  await page.setViewportSize({width:320,height:780})
  await visit(page,'architecture/overview')
  const figure=page.locator('figure.diagram').first()
  const frame=figure.locator(':scope > .diagram-scroll')
  const expand=figure.getByRole('button',{name:'放大圖表',exact:true})
  await expect(frame).toHaveAttribute('tabindex','0')
  for(const pos of [0,0.5,1])for(const escape of [true,false]){
    await expand.focus()
    const old=await frame.evaluate((el,p)=>{
      el.scrollLeft=(el.scrollWidth-el.clientWidth)*p
      return {left:el.scrollLeft,top:window.scrollY}
    },pos)
    await page.keyboard.press('Enter')
    const dialog=page.getByRole('dialog',{name:'放大圖表'})
    await dialog.getByRole('button',{name:'放大',exact:true}).click()
    if(escape)await page.keyboard.press('Escape')
    else await dialog.getByRole('button',{name:'關閉圖表'}).click()
    await expect(expand).toBeFocused()
    await frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const delta=await frame.evaluate((el,pre)=>[Math.abs(el.scrollLeft-pre.left),Math.abs(window.scrollY-pre.top)],old)
    expect(Math.max(...delta)).toBeLessThanOrEqual(1)
  }
})

test('The homepage reaches the repair list and its separate acceptance scopes',async({page})=>{
  await visit(page)
  await page.getByRole('link',{name:'已知問題與修復清單'}).click()
  const article=page.locator('article')
  await article.getByRole('link',{name:'Core 修復清單',exact:true}).click()
  const heading=article.locator('h2[id="core-修復清單"]')
  await expect(heading).toBeInViewport()
  expect(decodeURIComponent(new URL(page.url()).hash)).toBe('#core-修復清單')
  const checked=await heading.evaluate(el=>{
    const rows:number[]=[]
    for(let node=el.nextElementSibling;node&&node.tagName!=='H2';node=node.nextElementSibling){
      if(node.matches('table')||node.querySelector('table'))rows.push(node.querySelectorAll('tbody tr').length)
    }
    return rows
  })
  expect(checked).toEqual([5,7,4,1,4])
  await expect(article.getByText('另列的四項補查',{exact:true})).toBeVisible()
})

test('Complete diagram names and aliases reach the right heading even in a multi-chart article',async({page})=>{
  test.setTimeout(90000)
  const aliases:Record<string,string[]>=JSON.parse(readFileSync('data/figureAliases.json','utf8'))
  const atlas:Array<{title:string,path:string}>=JSON.parse(readFileSync('.docusaurus/cms-search/default/figures.json','utf8'))
  await visit(page)
  await page.getByRole('button',{name:/搜尋文件/}).click()
  const dialog=page.getByRole('dialog',{name:'搜尋技術文件'})
  const field=dialog.getByRole('searchbox')
  const results=dialog.locator('a[id^="doc-result-"]')
  const paths=()=>results.evaluateAll(elements=>elements.map(el=>decodeURIComponent(el.getAttribute('href')!)))
  for(const [title,queries] of Object.entries(aliases)){
    const path=decodeURIComponent(atlas.find(r=>r.title===title)!.path)
    for(const term of queries){
      await field.fill(term)
      await expect.poll(async()=>(await paths()).slice(0,14).some(url=>url.endsWith(path)),{message:term}).toBe(true)
    }
  }
  // 'Yes' and 'No' each appear on more than fourteen charts.
  for(const term of ['是','否']){
    await field.fill(term)
    await expect.poll(async()=>new Set(await paths()).size).toBeGreaterThan(14)
  }
  await field.fill('先查格式、期限與並行安 裝')
  await expect(results.first()).toContainText('網站 ZIP 的預覽、映射與發佈')
  await field.press('Enter')
  await expect(page.locator('h2[id="整站-zip-的相依解析"]')).toBeInViewport()
  expect(decodeURIComponent(new URL(page.url()).hash)).toBe('#整站-zip-的相依解析')
})
