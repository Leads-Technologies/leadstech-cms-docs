import type {Config, LoadContext, Plugin} from '@docusaurus/types';
import type {UserThemeConfig} from '@docusaurus/theme-common';
import {themes} from 'prism-react-renderer';
import localSearch from './plugins/localSearch.ts';
import diagrams from './plugins/diagrams.ts';
import examples from './plugins/examples.ts';
import migration from './curriculum/migration.json';

const redirects = migration.filter(({fromId, to}) => fromId !== to)
  .map(({fromId, to}) => ({from: '/docs/' + fromId, to: '/docs/' + to}));

// The official redirect plugin only emits static files during postBuild.
// In development, register the same old paths with the client router.
function localRedirects({baseUrl}: LoadContext): Plugin {
  return {
    name: 'course-development-redirects',
    async contentLoaded({actions}) {
      for (const {from, to} of redirects) {
        actions.addRoute({
          path: baseUrl + from.slice(1),
          exact: true,
          component: '@site/src/components/LegacyRedirect.tsx',
          props: {destination: baseUrl + to.slice(1)},
        });
      }
    },
  };
}

const config: Config = {
  title: 'AI Agent Engineering Learning Center',
  tagline: '從模型請求學起，掌握檢索與工具呼叫。設計、實作並驗證可靠的 Agent 系統。',
  url: process.env.SITE_URL || 'http://127.0.0.1:3280',
  baseUrl: process.env.BASE_URL || '/',
  favicon: 'img/mark.svg',
  trailingSlash: false,
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  markdown: {
    mermaid: true,
    hooks: {onBrokenMarkdownLinks: 'throw', onBrokenMarkdownImages: 'throw'},
  },
  i18n: {defaultLocale: 'zh-Hant', locales: ['zh-Hant']},
  plugins: [
    ['@docusaurus/plugin-content-docs', {sidebarPath: './sidebars.ts', beforeDefaultRemarkPlugins: [diagrams]}],
    '@docusaurus/plugin-content-pages',
    examples,
    localSearch,
    process.env.NODE_ENV === 'development' ? localRedirects :
      ['@docusaurus/plugin-client-redirects', {redirects}],
  ],
  themes: [['@docusaurus/theme-classic', {customCss: './src/css/custom.css'}]],
  themeConfig: {
    colorMode: {defaultMode: 'light', respectPrefersColorScheme: false},
    docs: {sidebar: {autoCollapseCategories: true, hideable: true}},
    navbar: {
      title: 'AI Agent Engineering',
      logo: {alt: '', src: 'img/mark.svg', width: 36, height: 36},
      items: [
        {label: '學習路線', to: '/docs/overview/learning-roadmap', position: 'left'},
        {label: '系統架構', to: '/docs/architecture/overview', position: 'left'},
        {label: '實戰案例', to: '/docs/case-studies/hybrid-cms-agent-architecture', position: 'left'},
        {label: 'FAQ', to: '/docs/faq/general-concepts', position: 'left'},
        {label: '詞彙與參考', to: '/docs/references/glossary', position: 'left'},
        {type: 'search', position: 'right'},
      ],
    },
    footer: {
      style: 'light',
      copyright: 'AI Agent Engineering Learning Center　／　軟件工程課程',
    },
    prism: {
      theme: themes.github,
      darkTheme: themes.vsDark,
      additionalLanguages: ['bash', 'json', 'java', 'yaml', 'http', 'sql', 'diff'],
    },
  } satisfies UserThemeConfig,
};
export default config;
