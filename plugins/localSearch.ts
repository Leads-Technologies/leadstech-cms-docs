import {readFile} from 'node:fs/promises';
import path from 'node:path';
import type {LoadContext, Plugin} from '@docusaurus/types';
import {createSlugger} from '@docusaurus/utils';
import course from '../course.json';

export type Entry = {
  id: string;
  title: string;
  label: string;
  category: string;
  sections: {
    heading: string;
    text: string;
    diagram?: {title: string; anchor: string; number?: string};
  }[];
};

function indexArticle(id: string, category: string, mdx: string): Entry {
  const title = mdx.match(/^title: (.+)$/m)?.[1]?.replace(/^["']|["']$/g, '');
  if (!title) throw new Error('文件欠缺標題 ' + id);
  const label = mdx.match(/^sidebar_label: (.+)$/m)?.[1]?.replace(/^["']|["']$/g, '') || title;
  const slugger = createSlugger();
  const plain = mdx
    .replace(/^---[\s\S]+?\n---\s*/, '')
    .replace(/^import .*$/gm, '')
    .replace(/```(\w*)\n([\s\S]+?)```/g, (_,lang,code:string) => {
      if (lang !== 'mermaid') return code.replace(/\s+/g,' ');
      // Preserve the accessible caption and description, never the graph source.
      return code.split('\n').filter(line => /^\s*acc(?:Title|Descr):/.test(line)).join('\n');
    })
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]*>|^:::.*$/gm, '')
    .replace(/[`*|]/g, '');
  const sections = plain.trim().split(/^## /m).filter(Boolean).map(block => {
    const [heading, ...paragraphs] = block.split('\n');
    const anchor = slugger.slug(heading);
    const caption = block.match(/^\s*accTitle:\s*(.+)$/m)?.[1]?.trim();
    const text = paragraphs.join('\n').replace(/^\s*accTitle:\s*(.+)$/gm,'$1。')
      .replace(/^\s*accDescr:\s*/gm,'').replace(/\s+/g, ' ').trim();
    const number = heading.match(/^圖\s*(\d+)\s/)?.[1];
    return {heading, text, diagram: caption ? {title:caption, anchor, number} : undefined};
  });
  return {id, title, label, category, sections};
}

// Build a lazy client chunk. No search query or lesson is sent to a search provider.
export default function localSearch({siteDir}: LoadContext): Plugin {
  return {
    name: 'cms-search',
    getPathsToWatch: () => [path.join(siteDir, 'docs/**/*.mdx'), path.join(siteDir, 'course.json')],
    loadContent: () => Promise.all(course.flatMap(({docs, name}) =>
      docs.map(async id => indexArticle(id, name, await readFile(path.join(siteDir, 'docs', id + '.mdx'), 'utf8'))))),
    async contentLoaded({content, actions}) {
      await actions.createData('articles.json', JSON.stringify(content));
    },
  };
}
