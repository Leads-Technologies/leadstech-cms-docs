import {test, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import course from '../../course.json';
import {checks} from '../../src/learning/checks';
import {docPath} from './paths';

const all=course.flatMap(section=>section.docs);
for(const [index,section] of course.entries()) {
  test('逐篇檢查 '+section.name,async({page},info)=>{
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text().slice(0,300));});
    for (const id of section.docs) {
      const response=await page.goto(docPath(id));
      expect(response?.status(),id).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('data-has-hydrated','true');
      await expect(page.locator('.theme-doc-markdown h1')).toBeVisible();
      await expect(page.locator('.theme-doc-markdown')).toContainText('本章總結');
      const i=all.indexOf(id);
      if (i>0) await expect(page.locator('.pagination-nav__link--prev')).toHaveAttribute('href',docPath(all[i-1]));
      if (i<all.length-1) await expect(page.locator('.pagination-nav__link--next')).toHaveAttribute('href',docPath(all[i+1]));
      for(const width of [1280,1024,768,320,390]) {
        await page.setViewportSize({width,height:846});
        const spill=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
        expect(spill,id+' 在 '+width+'px 會出現水平溢出').toBeLessThanOrEqual(1);
      }
      if (checks[id]) {
        const panel=page.getByRole('region',{name:'情境練習'});
        await expect(panel).toBeVisible();
        for (const [n,item] of checks[id].entries()) {
          await expect(panel).toContainText(item.question);
          const answer=n===0?(item.correct+1)%3:item.correct;
          await panel.getByRole('radio').nth(answer).click();
          await expect(panel).toContainText(n===0?'建議選擇':'答對了');
          await expect(panel.getByRole('link')).toHaveAttribute('href',docPath(item.review));
          if (n===1) await expect(panel).toContainText('本章答對 1 / 2 題');
          if (n===1 && index===2) await panel.screenshot({path:info.outputPath('quiz.png')});
          await panel.getByRole('button',{name:n===0?'下一題':'重新練習'}).click();
        }
        await expect(panel.getByRole('radio').first()).toBeEnabled();
      }
      const diagram=page.locator('svg.mermaid');
      const expected=readFileSync('docs/'+id+'.mdx','utf8').match(/^```mermaid\s*$/gm)?.length??0;
      await expect(diagram,id+' 的圖數應與原文一致').toHaveCount(expected);
      for(let n=0;n<expected;n++) {
        const figure=diagram.nth(n);
        await expect(figure).toBeVisible();
        await expect(figure.locator('text').first()).toBeAttached();
        // A resize switches scroll hints and navigation breakpoints. Measure
        // the chart currently in the document, never a stale element handle.
        await expect.poll(()=>figure.evaluate(svg=>{
          const size=svg.getBoundingClientRect();
          return svg.isConnected && size.width>0 ? size.height : 0;
        }),{message:id+' 的第 '+(n+1)+' 張圖必須實際呈現'}).toBeGreaterThan(25);
      }
    }
    expect(errors,info.title+' '+index).toEqual([]);
  });
}
