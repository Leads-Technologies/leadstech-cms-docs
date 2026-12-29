import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {load} from 'cheerio';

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
const ids = new Map();
const links = [];
const figures = new Map();
let assets = 0;
for (const [route,file] of pages) {
  const html = text(file);
  const $ = load(html);
  const url = new URL(route,site);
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
  diagrams.each((_,figure)=>{
    const svg = $(figure).find('svg.mermaid[role="img"]');
    assert.equal(svg.length,1,'Missing diagram '+route);
    const title = svg.find('title').first();
    const desc = svg.find('desc').first();
    assert.equal(title.attr('id'),svg.attr('aria-labelledby'));
    assert.equal(desc.attr('id'),svg.attr('aria-describedby'));
    assert.ok(title.text().trim() && desc.text().trim(),route);
    assert.ok(!svg.find('script,foreignObject,[onload],[onclick]').length,'Unsafe SVG '+route);
    const heading = $(figure).prevAll('h2').first().attr('id');
    assert.ok(heading,route);
    const href = '/' + route + '#' + encodeURIComponent(heading);
    assert.ok(!figures.has(href),href);
    figures.set(href,{title:title.text(),summary:desc.text()});
  });
}
const entries = generated('articles');
const atlas = generated('figures');
const previews = generated('previews');
assert.equal(entries.length,docs.length + ['http','graphql','resources','mcp','proposals','models','routes'].reduce((n,f)=>n+json('data/'+f+'.json').length,0));
assert.equal(new Set(entries.map(e=>e.id)).size,entries.length,'Duplicate search IDs');
assert.equal(atlas.length,figures.size);
assert.equal(Object.keys(previews).length,atlas.length);
for (const {path,title,summary} of atlas) {
  assert.deepEqual(figures.get(path),{title,summary},path);
  const $ = load(previews[path],{xmlMode:true});
  assert.equal($('svg title').text(),title,path);
  assert.equal($('svg desc').text(),summary,path);
}
for (const e of entries) {
  links.push([site,base+e.path.slice(1)]);
  for (const {anchor} of e.sections) if (anchor) links.push([site,base+e.path.slice(1)+'#'+encodeURIComponent(anchor)]);
}
for (const [from,href] of links) {
  const to = new URL(href,from);
  if (to.origin !== site.origin) {assert.equal(to.protocol,'https:',href);continue;}
  assert.ok(to.pathname.startsWith(base),'Outside Pages base '+href+' from '+from);
  const route = decodeURIComponent(to.pathname.slice(base.length));
  assert.ok(ids.has(route),'Missing page '+href+' from '+from);
  const anchor = decodeURIComponent(to.hash.slice(1));
  if (anchor) assert.ok(ids.get(route).has(anchor),'Missing anchor '+href+' from '+from);
}
console.log(pages.size,'pages ·',atlas.length,'accessible diagrams ·',entries.length,'search entries ·',links.length,'links ·',assets,'asset references');
