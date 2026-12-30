import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {load} from 'cheerio';
import {renderDiagram} from '../plugins/diagrams.ts';
import {transcribe} from '../plugins/transcript.ts';
import {hash} from './csv.mjs';
import {verifyTables} from './references.mjs';
import {fonts} from './snapshot.mjs';
import {checkDownloadLinks} from './downloads.mjs';
import {verifySearch} from './verify-search.mjs';
import {checkFiles} from './public-files.mjs';

const text = name => readFileSync(name,'utf8');
const json = name => JSON.parse(text(name));
const base = process.env.BASE_URL || '/';
const origin = process.env.SITE_URL || 'http://127.0.0.1:3280';
const site = new URL(base,origin);
const generated = name => json('.docusaurus/cms-search/default/' + name + '.json');
const docs = json('navigation.json').flatMap(group => group.docs);
const pages = new Map([['','build/index.html'],...docs.map(id=>['docs/'+id,'build/docs/'+id+'.html'])]);
const files = readdirSync('build',{recursive:true});
assert.deepEqual(files.filter(f=>f.endsWith('.html')).sort(),
  [...pages.values()].map(f=>f.slice(6)).concat('404.html').sort(), 'Unexpected built routes');
assert.ok(existsSync('build/img/mark.svg'));
for (const file of files) {
  assert.doesNotMatch(file, /(?:^|\/)(?:\.env|\.git|backups?|samples?|labs?|exercises?)(?:\.|\/|$)|\.(?:zip|tgz|dump|bundle|xlsx|bak|map)$/i);
}
checkFiles(['build','.docusaurus/cms-search/default']);
const styles = files.filter(f=>f.endsWith('.css')).map(f=>text('build/'+f)).join('\n');
const fontFiles = files.filter(f=>f.endsWith('.woff2'));
assert.equal(fontFiles.length,2,'Check licensed fonts in the site bundle');
for (const font of ['inter','jetbrains-mono']) {
  const name = font+'-latin-wght-normal';
  const asset = fontFiles.find(f=>f.startsWith('assets/fonts/'+name+'-'));
  assert.ok(asset && styles.includes(base+asset),'Check font URL '+name);
  const original = readFileSync('node_modules/@fontsource-variable/'+font+'/files/'+name+'.woff2');
  assert.ok(original.equals(readFileSync('build/'+asset)),name+' font data changed');
  const path = 'licenses/' + font + '-OFL.txt';
  assert.equal(text('build/' + path),text('static/' + path));
  assert.match(text('build/' + path), /SIL Open Font License, Version 1\.1/i);
}
const review=json('data/review.json');
assert.deepEqual(verifyTables('build/reference'),review.tables,'CSV content mismatch between review and build');
assert.deepEqual(fonts('build/licenses'),review.state.licences,'OFL files do not match review');
const downloaded=new Set();
const licenceFiles=new Set(Object.keys(review.state.licences).map(n=>'licenses/'+n));
const ids = new Map();
const links = [];
const figures = new Map();
let assets = 0;
for (const [route,file] of pages) {
  const html = text(file);
  const $ = load(html,{sourceCodeLocationInfo:true});
  const url = new URL(route,site);
  const version=review.core.slice(0,8);
  assert.ok($('footer').text().includes('Core '+version),'Wrong footer revision: '+route);
  if(!route){
    assert.ok($('main a[href$="/docs/operations/reference"]').first().text().includes(version),'Wrong homepage revision');
    assert.equal($('main b').filter((_,el)=>$(el).text().includes('操作提示')).text(),'Core '+version+' 操作提示','Wrong homepage notice revision');
  }
  assert.equal($('link[rel="canonical"]').attr('href'),url.href,file);
  assert.equal($('main h1').length,1,'One heading per page '+route);
  assert.ok($('meta[name=description]').attr('content')?.trim(),route);
  assert.doesNotMatch(html,/\/Users\/[a-z0-9_-]+\/(?:projects|Backups|\.codex)\/|\/private\/(?:tmp|var)\/|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:postgres(?:ql)?|mysql):\/\/[^\s]+:[^\s]+@|(?:sk|pk)_(?:live|test)_[a-zA-Z0-9]{12,}/i);
  const found = $('[id]').toArray().map(node=>node.attribs.id);
  assert.equal(new Set(found).size,found.length,'Duplicate element IDs on '+route);
  ids.set(route,new Set(found));
  $('a[href]').each((_,node)=>{links.push([url,node.attribs.href]);});
  $('img[src],script[src],link[rel=stylesheet],link[rel=icon]').each((_,node)=>{
    const src = node.attribs.src ?? node.attribs.href;
    if (src.startsWith('data:')) return;
    const ref = new URL(src,url);
    assert.equal(ref.origin,site.origin,src);
    assert.ok(ref.pathname.startsWith(base) && existsSync(join('build',decodeURIComponent(ref.pathname.slice(base.length)))),src);
    assets++;
  });
  if (!route) continue;
  const source = text(route+'.mdx');
  const expected = (source.match(/^```mermaid$/gm) || []).length;
  const diagrams = $('article figure.diagram');
  assert.equal(diagrams.length,expected,route);
  const blocks=[...source.matchAll(/^\x60{3}mermaid\n([\s\S]*?)\n\x60{3}/gm)];
  const rendered=await Promise.all(blocks.map(m=>renderDiagram(m[1])));
  diagrams.each((i,figure)=>{
    const svg = $(figure).find('svg.mermaid[role="img"]');
    assert.equal(svg.length,1,'Missing diagram '+route);
    assert.ok($(figure).find('details.diagram-description li').length,'Missing readable diagram steps '+route);
    const title = svg.find('title').first();
    const desc = svg.find('desc').first();
    assert.equal(title.attr('id'),svg.attr('aria-labelledby'));
    assert.equal(desc.attr('id'),svg.attr('aria-describedby'));
    assert.ok(title.text().trim() && desc.text().trim(),route);
    assert.ok(!svg.find('script,foreignObject,[onload],[onclick]').length,'Unsafe SVG '+route);
    // Mermaid renders one positioned tspan per line. Check wraps, not single-line
    // edge labels such as 是 and 否. A long line followed by a lone character
    // is a cue to add an intentional break in the diagram source.
    svg.find('text').each((_,label)=>{
      const lines=$(label).children('tspan[y]').toArray().map(t=>$(t).text().trim());
      for(let j=1;j<lines.length;j++){
        if(lines[j-1].length>=7)assert.ok(!/^\p{Script=Han}$/u.test(lines[j]),
          'Stranded character in diagram label: '+route+' / '+title.text()+' / '+lines.join(' '));
      }
    });
    const heading = $(figure).prevAll('h2').first().attr('id');
    assert.ok(heading,route);
    const href = '/' + route + '#' + encodeURIComponent(heading);
    assert.ok(!figures.has(href),href);
    const {startOffset,endOffset}=svg[0].sourceCodeLocation;
    const image=html.slice(startOffset,endOffset);
    assert.ok(image===rendered[i],'Article SVG differs from reviewed Mermaid: '+href);
    const steps=$(figure).find('details.diagram-description li').toArray().map(li=>$(li).text());
    assert.ok(JSON.stringify(steps)===JSON.stringify(transcribe(blocks[i][1]).steps),'Wrong text transcript: '+href);
    figures.set(href,{title:title.text(),summary:desc.text(),digest:hash(image)});
  });
}
const entries = generated('articles');
const atlas = generated('figures');
const previews = generated('previews');
assert.equal(entries.length,docs.length + json('data/registration.json').extra.length + ['http','graphql','resources','mcp','proposals','models','routes'].reduce((n,f)=>n+json('data/'+f+'.json').length,0));
assert.equal(new Set(entries.map(e=>e.id)).size,entries.length,'Duplicate search IDs');
assert.equal(atlas.length,figures.size);
assert.equal(Object.keys(previews).length,atlas.length);
const assetsJSON=files.filter(f=>f.endsWith('.json') && text('build/'+f)===JSON.stringify(previews));
assert.equal(assetsJSON.length,1,'Missing or altered gallery JSON in Pages asset');
for (const {path,title,summary,digest} of atlas) {
  assert.deepEqual(figures.get(path),{title,summary,digest},path);
  assert.equal(hash(previews[path]),digest,'Gallery SVG differs from article: '+path);
  const $ = load(previews[path],{xmlMode:true});
  assert.equal($('svg title').text(),title,path);
  assert.equal($('svg desc').text(),summary,path);
}
verifySearch(entries,atlas,previews);
for (const e of entries) {
  links.push([site,base+e.path.slice(1)]);
  for (const {anchor} of e.sections) if (anchor) links.push([site,base+e.path.slice(1)+'#'+encodeURIComponent(anchor)]);
}
checkDownloadLinks(links.map(([,href])=>href),review.downloadsCommit,review.core);
for (const [from,href] of links) {
  const to = new URL(href,from);
  if (to.origin !== site.origin) {assert.equal(to.protocol,'https:',href);continue;}
  assert.ok(to.pathname.startsWith(base),'Outside Pages base '+href+' from '+from);
  const route = decodeURIComponent(to.pathname.slice(base.length));
  if(licenceFiles.has(route)) { downloaded.add(route);continue; }
  assert.ok(ids.has(route),'Missing page '+href+' from '+from);
  const anchor = decodeURIComponent(to.hash.slice(1));
  if (anchor) assert.ok(ids.get(route).has(anchor),'Missing anchor '+href+' from '+from);
}
assert.deepEqual(downloaded,licenceFiles,'Link both font licences from the site');
const missing=load(text('build/404.html'));
assert.equal(missing('main h1').text(),'找不到這個頁面');
for(const el of missing('main a').toArray()) {
  const ref=new URL(el.attribs.href,site);
  assert.ok(ref.origin===site.origin && ref.pathname.startsWith(base) && ids.has(ref.pathname.slice(base.length)),ref.href);
}
console.log(pages.size,'pages ·',atlas.length,'accessible diagrams ·',entries.length,'search entries ·',links.length,'links ·',assets,'asset references');
