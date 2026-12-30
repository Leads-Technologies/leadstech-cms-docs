import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import type {LoadContext, Plugin} from '@docusaurus/types';
import {load} from 'cheerio';
import {createSlugger} from '@docusaurus/utils';
import {transcribe} from './transcript.ts';
import {renderDiagram} from './diagrams.ts';
import groups from '../navigation.json';
import {http,graphql as gql} from '../src/contracts.ts';
import resources from '../data/resources.json';
import tools from '../data/mcp.json';
import routes from '../data/routes.json';
import models from '../data/models.json';
import ideas from '../data/proposals.json';

import aliases from '../data/figureAliases.json';
const historicalTerms:Record<string,string[]>=aliases;
export type Diagram = {title:string; summary:string; labels?:string};
export type Figure = Diagram & {category:string; path:string; article:string; digest:string};
export type Entry = {
  id:string; path:string; title:string; label:string; category:string; parameters?:string[];
  sections: {heading:string; text:string; anchor?:string; diagram?:Diagram; diagramTerms?:string[]}[];
};

export function indexArticle(id:string, category:string, mdx:string): Entry {
  const title = mdx.match(/^title: "(.+)"$/m)?.[1];
  if (!title) throw new Error('文件欠缺標題 ' + id);
  const label = mdx.match(/^sidebar_label: "(.+)"$/m)?.[1] || title;
  const slugger = createSlugger();
  const plain = mdx.replace(/^---[\s\S]+?\n---\s*/, '').replace(/^import .*$/gm, '')
    .replace(/^```(\w*)[^\n]*\n([\s\S]*?)\n```\s*$/gm, (_,lang,code:string) => {
      if (lang !== 'mermaid') return code.replace(/\s+/g,' ');
      const description = code.split('\n').filter(line => /^\s*acc(?:Title|Descr):/.test(line));
      if (description.length !== 2) throw new Error('圖表需要標題及說明 ' + id);
      return description.join('\n');
    })
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<\/?(?:div|details|summary|[A-Z]\w+)\b[^>]*>|^:::.*$|^### /gm, '')
    .replace(/[`*|]/g, '').replace(/^[- ]{3,}$/gm, '');
  const [intro, ...blocks] = plain.split(/^## /m);
  const sections: Entry['sections'] = [];
  if (intro.trim()) sections.push({heading:title, text:intro.trim().replace(/\s+/g, ' ')});
  for (const block of blocks) {
    const [heading, ...paragraphs] = block.split('\n');
    const anchor = slugger.slug(heading);
    const caption = block.match(/^\s*accTitle:\s*(.+)$/m)?.[1]?.trim();
    const summary = block.match(/^\s*accDescr:\s*(.+)$/m)?.[1]?.trim();
    const text = paragraphs.join('\n').replace(/^\s*accTitle:\s*(.+)$/gm,'$1。')
      .replace(/^\s*accDescr:\s*/gm,'').replace(/\s+/g, ' ').trim();
    sections.push({heading,text,anchor,diagram:caption && summary ? {title:caption,summary} : undefined});
  }
  if (sections.filter(s=>s.diagram).length !== (mdx.match(/^```mermaid/gm) || []).length)
    throw new Error('每張圖需有獨立二級標題 ' + id);
  return {id,path:'/docs/'+id,title,label,category,sections};
}

function reference(kind:string, key:string, category:string, detail:string, id='api/explorer'):Entry {
  const query = new URLSearchParams({kind,q:key});
  return {id:kind+'-'+key,path:'/docs/'+id+'?'+query.toString(),label:category,title:key,category:'技術索引',
    sections:[{heading:key,text:detail}]};
}

export default function localSearch({siteDir}: LoadContext): Plugin {
  return {
    name:'cms-search',
    getPathsToWatch: () => ['docs/**/*.mdx','navigation.json','data/*.json'].map(f=>path.join(siteDir,f)),
    async loadContent() {
      const previews:Record<string,string>={};
      const articles=await Promise.all(groups.flatMap(({docs,name}) =>
        docs.map(async id=>{
          const mdx=await readFile(path.join(siteDir,'docs',id+'.mdx'),'utf8');
          const article=indexArticle(id,name,mdx);
          const blocks=[...mdx.matchAll(/^```mermaid\n([\s\S]*?)\n```/gm)];
          for (const [i,s] of article.sections.filter(s=>s.diagram).entries()) {
            const key=article.path+'#'+encodeURIComponent(s.anchor!);
            try {
              const svg=await renderDiagram(blocks[i][1]);
              previews[key]=svg;
              // Read what the diagram actually displays, including participants and edge labels.
              const $=load(svg,{xmlMode:true});
              const lines=$('text').toArray().flatMap(el=>{
                const spans=$(el).find('tspan');
                return [$(el).text(),spans.toArray().map(t=>$(t).text()).join(' ')];
              });
              const {labels:nodes,steps}=transcribe(blocks[i][1]);
              // Keep rendered strings separate from the transcript. A label may itself
              // contain a middle dot, so a joined string cannot recover its boundaries.
              const aliases=historicalTerms[s.diagram!.title]??[];
              s.diagramTerms=[...new Set([...lines.map(t=>t.trim()).filter(Boolean),...aliases])];
              const labels=[...new Set([...nodes,...steps,...lines]
                .filter(Boolean).map(key=>key.replace(/\s+/g,' ').trim()))].join(' · ');
              // Historical search aliases must never be shown as current instructions.
              s.diagram!.labels=[labels,...aliases].join(' · ');
              s.text+='　圖中標籤　'+labels;
            }
            catch (error) {throw new Error('無法繪製 '+key+' '+String(error));}
          }
          return article;
        })));
      const figures:Figure[]=articles.flatMap(a=>a.sections.flatMap(s=>{
        if(!s.diagram)return [];
        const path=a.path+'#'+encodeURIComponent(s.anchor!);
        const digest=createHash('sha256').update(previews[path]).digest('hex');
        return [{...s.diagram,article:a.label,category:a.category,path,digest}];
      }));
      const entries=[
        ...articles,
        ...tools.map(t=>({...reference('mcp',t.name,'MCP 工具',t.purpose+' '+t.permission+' '+t.note+'　參數　'+t.parameters.map(p=>p.name).join(' · '),'ai/tools'),parameters:t.parameters.map(p=>p.name)})),
        ...ideas.map(t=>reference('proposal',t.name,'建議功能',t.purpose,'ai/proposals')),
        ...resources.map(r=>reference('resources',r.slug,r.kind,r.name+' '+r.group)),
        ...models.map(m=>({
          id:'model-'+m.slug,path:'/docs/content/dictionary?resource='+m.slug,
          label:'欄位字典',title:m.type+' · '+m.slug,category:'技術索引',
          sections:[{heading:m.name,text:m.name+' '+m.type+' '+m.fields.map(f=>m.type+'.'+f.field).join(' ')}],
        })),
        ...routes.map(r=>({
          id:'route-'+r.label+'-'+r.pattern,
          path:'/docs/architecture/paths?'+new URLSearchParams({tag:r.label,q:r.pattern}).toString(),
          label:'應用路由',title:r.pattern+' · '+r.label,category:'技術索引',
          sections:[{heading:r.purpose,text:r.area+' '+r.purpose+' '+r.file+' '+r.component}],
        })),
        ...gql.map(g=>({...reference('graphql',g.field,g.operation,g.state+' '+g.condition+' '+g.purpose+' '+g.type+'　引數　'+g.args),parameters:g.args==='無'?[]:g.args.split(', ').map(arg=>arg.split(':')[0])})),
        ...http.map(h=>reference('http',h.method+' '+h.path,'HTTP',h.state+' '+h.purpose+' '+h.group+' '+h.condition)),
      ];
      return {entries,figures,previews:Object.fromEntries(figures.map(f=>[f.path,previews[f.path]]))};
    },
    async contentLoaded({content,actions}) {
      const {entries,figures,previews}=content as {entries:Entry[]; figures:Figure[];previews:Record<string,string>};
      await actions.createData('previews.json',JSON.stringify(previews));
      await actions.createData('articles.json',JSON.stringify(entries));
      await actions.createData('figures.json',JSON.stringify(figures));
    },
  };
}
