import {test,expect,type Page} from '@playwright/test'
import {docPath} from './paths'
import groups from '../../navigation.json'

// Measure Prism tokens and relationship labels in the browser, including samples an
// automatic accessibility audit may mark incomplete. Only opaque backgrounds
// are counted. Treat unsupported colors as failures rather than silent passes.
async function readable(page:Page) {
  return page.locator('article').evaluate(article=>{
    const colors=new Map<string,number>()
    const luminance=(rgb:string)=>{
      if (!colors.has(rgb)) {
        const channels=rgb.match(/^rgb\((\d+), (\d+), (\d+)\)$/)
        if(!channels) throw new Error('Check color with alpha or a non-RGB palette: '+rgb)
        const [r,g,b]=channels.slice(1).map(x=>Number(x)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4)
        colors.set(rgb,.2126*r+.7152*g+.0722*b)
      }
      return colors.get(rgb)!
    }
    let minimum=Infinity
    let samples=0
    const issues=new Set<string>()
    const blocks=article.querySelectorAll('pre code')
    const labels=article.querySelectorAll('[data-dictionary] section h4, [data-dictionary] section p')
    for (const block of [...blocks,...labels]) {
      const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT)
      while(walker.nextNode()){
        const node=walker.currentNode
        if(!node.textContent?.trim()) continue
        const el=node.parentElement!
        const ink=getComputedStyle(el).color
        let background=''
        for(let parent:HTMLElement|null=el;parent;parent=parent.parentElement) {
          const style=getComputedStyle(parent)
          if(style.opacity!=='1') issues.add('translucent text')
          if(style.backgroundImage!=='none') issues.add('pattern behind text')
          if(style.backgroundColor!=='rgba(0, 0, 0, 0)'){
            background=style.backgroundColor
            break
          }
        }
        const fg=luminance(ink), bg=luminance(background)
        const ratio=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)
        samples++
        minimum=Math.min(minimum,ratio)
        if(ratio<4.5) issues.add(ink+' on '+background+' = '+ratio.toFixed(2))
      }
    }
    for(const a of article.querySelectorAll('.theme-doc-markdown :is(p,li,td,dd) a:not(.hash-link)')){
      if(a.getClientRects().length && !getComputedStyle(a).textDecorationLine.includes('underline')) issues.add('indistinct link')
    }
    for(const table of article.querySelectorAll('table')) {
      if(table.scrollWidth>table.clientWidth+1 && table.tabIndex!==0) issues.add('unfocusable table')
    }
    for(const figure of article.querySelectorAll('figure.diagram')) {
      const summary=figure.querySelector('details.diagram-description > summary')
      const panel=figure.querySelector(':scope > .diagram-scroll')
      if(!summary?.getClientRects().length || !figure.querySelector('.diagram-description li') ||
        !panel || summary.getBoundingClientRect().bottom>panel.getBoundingClientRect().top) issues.add('unavailable diagram transcript')
    }
    return {blocks:blocks.length,labels:labels.length,samples,minimum:Number.isFinite(minimum)?minimum:null,issues:[...issues]}
  })
}

for (const [width,theme] of [[390,'light'],[1440,'dark']] as const) {
  test('Contrast, links, diagram text and inner table scrolling at '+width+'px',async({page},testInfo)=>{
    test.setTimeout(180_000)
    await page.setViewportSize({width,height:900})
    await page.addInitScript(t=>localStorage.setItem('theme',t),theme)
    const metrics=[]
    for(const id of groups.flatMap(g=>g.docs)){
      await page.goto(docPath(id),{waitUntil:'domcontentloaded'})
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true')
      await expect(page.locator('html')).toHaveAttribute('data-theme',theme)
      await page.evaluate(async()=>{
        await document.fonts.ready
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      })
      const report=await readable(page)
      expect.soft(report.issues,id).toEqual([])
      metrics.push({id,...report})
    }
    expect(metrics.reduce((n,p)=>n+p.blocks,0)).toBeGreaterThanOrEqual(41)
    await testInfo.attach('readability-'+theme+'.json',{contentType:'application/json',body:JSON.stringify(metrics)})
  })
}

test('Dictionary counts and empty relationships have solid, readable backgrounds',async({page})=>{
  await page.setViewportSize({width:390,height:850})
  await page.addInitScript(()=>localStorage.setItem('theme','light'))
  await page.goto(docPath('content/dictionary'))
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true')
  const chart=page.getByRole('region',{name:'型別關係'})
  await expect(chart.locator('h4 span')).toHaveCount(2)
  expect(await readable(page)).toMatchObject({labels:2,issues:[]})
  await page.getByRole('combobox',{name:'選擇資料資源'}).selectOption('payload-kv')
  await expect(chart.locator('h4 span')).toHaveText(['0','0'])
  expect(await readable(page)).toMatchObject({labels:4,issues:[]})
  // Restore the former transparent heading over the dotted canvas.
  await chart.locator('h4').first().evaluate(el=>el.style.background='transparent')
  expect((await readable(page)).issues).toContain('pattern behind text')
})

test('Negative UI controls detect fading, unmarked links, hidden table content and missing steps',async({page})=>{
  await page.setViewportSize({width:320,height:850})
  await page.goto(docPath('operations/permissions'))
  await expect(page.locator('article table[tabindex="0"]').first()).toBeVisible()
  await page.locator('article table[tabindex="0"]').first().evaluate(el=>el.removeAttribute('tabindex'))
  expect((await readable(page)).issues).toContain('unfocusable table')
  await page.goto(docPath('api/rest'))
  await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true')
  await page.addStyleTag({content:'article pre code,article pre code *{background:white!important;color:#aaa!important}'})
  expect((await readable(page)).issues.join()).toContain(' on ')
  await page.goto(docPath('architecture/overview'))
  await page.addStyleTag({content:'article a{text-decoration:none!important}.diagram-description{display:none!important}'})
  const {issues}=await readable(page)
  expect(issues).toContain('indistinct link')
  expect(issues).toContain('unavailable diagram transcript')
})
