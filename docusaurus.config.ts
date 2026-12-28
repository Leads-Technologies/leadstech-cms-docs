import type {Config} from '@docusaurus/types';
import type {UserThemeConfig} from '@docusaurus/theme-common';
import {themes} from 'prism-react-renderer';
import localSearch from './plugins/localSearch.ts';
import diagrams from './plugins/diagrams.ts';

const config: Config = {
  title: 'CMS AI Agent Learning Center',
  tagline: 'Learn how to build AI Agents for our CMS platform.',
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
    localSearch,
  ],
  themes: [['@docusaurus/theme-classic', {customCss: './src/css/custom.css'}]],
  themeConfig: {
    colorMode: {defaultMode: 'light', respectPrefersColorScheme: false},
    docs: {sidebar: {autoCollapseCategories: true, hideable: true}},
    navbar: {
      title: 'CMS AI Agent',
      logo: {alt: '', src: 'img/mark.svg', width: 36, height: 36},
      items: [
        {label: '學習路線', to: '/docs/introduction/learning-roadmap', position: 'left'},
        {label: '系統架構', to: '/docs/architecture/overview', position: 'left'},
        {label: '統一入口', to: '/assistant', position: 'left'},
        {label: '實戰專案', to: '/docs/workflow/bulk-page-creation', position: 'left'},
        {label: '參考資源', to: '/docs/references/official-documentation', position: 'left'},
        {type: 'search', position: 'right'},
      ],
    },
    footer: {
      style: 'light',
      copyright: 'CMS AI Agent Learning Center　／　內部技術教學',
    },
    prism: {
      theme: themes.github,
      darkTheme: themes.vsDark,
      additionalLanguages: ['bash', 'json', 'java', 'yaml', 'http', 'sql', 'diff'],
    },
  } satisfies UserThemeConfig,
};
export default config;
