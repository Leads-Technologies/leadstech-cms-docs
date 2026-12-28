import {readFile} from 'node:fs/promises';
import path from 'node:path';
import type {LoadContext, Plugin} from '@docusaurus/types';
import {createSlugger} from '@docusaurus/utils';
import course from '../course.json';
import published from '../examples/public-files.json';

const {readExample}: {readExample: (file: string) => string} = require('./example-source.cjs');

export type Entry = {
  id: string;
  path: string;
  title: string;
  label: string;
  category: string;
  sections: {
    heading: string;
    text: string;
    anchor?: string;
    diagram?: {title: string; number?: string};
  }[];
};

function indexArticle(id: string, category: string, mdx: string): Entry {
  const title = mdx.match(/^title: "(.+)"$/m)?.[1];
  if (!title) throw new Error('文件欠缺標題 ' + id);
  const label = mdx.match(/^sidebar_label: "(.+)"$/m)?.[1] || title;
  const slugger = createSlugger();
  const plain = mdx
    .replace(/^---[\s\S]+?\n---\s*/, '')
    .replace(/^import .*$/gm, '')
    .replace(/^```(\w*)[^\n]*\n([\s\S]*?)\n```\s*$/gm, (_,lang,code:string) => {
      // Expose declaration names without copying entire programs into the search index.
      if (lang === 'example') {
        const file = code.trim();
        const names = Array.from(readExample(file).matchAll(
          /^(?:export )?(?:async )?(?:function|type|interface|class|const) +(\w+)/gm,
        ), m => m[1]);
        return [file, ...names].join(' ');
      }
      // Never treat code comments as headings, or index a graph's markup.
      if (lang !== 'mermaid') return code.replace(/\s+/g,' ');
      return code.split('\n').filter(line => /^\s*acc(?:Title|Descr):/.test(line)).join('\n');
    })
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<\/?(?:div|details|summary|Download|[A-Z]\w+)\b[^>]*>|^:::.*$|^### /gm, '')
    .replace(/[`*|]/g, '')
    .replace(/^[- ]{3,}$/gm, '');
  const [intro, ...blocks] = plain.split(/^## /m);
  const sections: Entry['sections'] = [];
  if (intro.trim()) sections.push({heading: title, text: intro.trim().replace(/\s+/g, ' ')});
  for (const block of blocks) {
    const [heading, ...paragraphs] = block.split('\n');
    const anchor = slugger.slug(heading);
    const caption = block.match(/^\s*accTitle:\s*(.+)$/m)?.[1]?.trim();
    const text = paragraphs.join('\n').replace(/^\s*accTitle:\s*(.+)$/gm,'$1。')
      .replace(/^\s*accDescr:\s*/gm,'').replace(/\s+/g, ' ').trim();
    const number = heading.match(/^圖\s*(\d+)\s/)?.[1];
    sections.push({heading, text, anchor, diagram: caption ? {title:caption, number} : undefined});
  }
  return {id, path: '/docs/' + id, title, label, category, sections};
}

const pages: Entry[] = [
  {id: 'home', path: '/', category: '課程導覽', title: 'AI Agent Engineering Learning Center', label: '首頁',
    sections: [{heading: '學習路線', text: '由入門到進階，查看十二部分的目標、先修和成果，以及專題與實戰入口。'}]},
  {id: 'assistant', path: '/assistant', category: '實戰練習', title: '統一入口練習', label: 'CMS 助手模擬器',
    sections: [{heading: '統一入口', text: '在瀏覽器模擬意圖分流、文件問答、單頁建立及附件任務。'}]},
  {id: 'lab', path: '/lab', category: '實戰練習', title: '批量建頁模擬器', label: 'Excel 練習',
    sections: [{heading: '批量建頁', text: '在瀏覽器練習匯入 Excel、檢查十筆資料、批准和逐筆核對 CMS 草稿。'}]},
];

// Queries and lesson text stay in the browser. Load the index on first open.
export default function localSearch({siteDir}: LoadContext): Plugin {
  return {
    name: 'course-search',
    getPathsToWatch: () => [path.join(siteDir, 'docs/**/*.mdx'), path.join(siteDir, 'course.json'),
      path.join(siteDir, 'examples/public-files.json'),
      ...published['cms-ai-agent'].filter(file => file.endsWith('.ts'))
        .map(file => path.join(siteDir, 'examples/cms-ai-agent', file))],
    async loadContent() {
      const lessons = await Promise.all(course.flatMap(({docs, name}) =>
        docs.map(async id => indexArticle(id, name, await readFile(path.join(siteDir, 'docs', id + '.mdx'), 'utf8')))));
      return [...lessons, ...pages];
    },
    async contentLoaded({content, actions}) {
      await actions.createData('articles.json', JSON.stringify(content));
    },
  };
}
