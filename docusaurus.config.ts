import type {Config} from '@docusaurus/types';
import type {UserThemeConfig} from '@docusaurus/theme-common';
import {themes} from 'prism-react-renderer';
import localSearch from './plugins/localSearch.ts';
import diagrams from './plugins/diagrams.ts';

import registration from './data/registration.json';

const colors:Record<string,string>={
  'rgb(100, 102, 149)':'#c7bfff','rgb(0, 0, 128)':'#b5c2ff','#808080':'#abb7c2',
  'rgb(106, 153, 85)':'#94c67c','rgb(209, 105, 105)':'#f18c8c',
  '#999988':'#515d6a','#e3116c':'#a81858','#36acaa':'#00655e','#00a4db':'#005d88','#d73a49':'#ae2635',
};
function readable(theme:typeof themes.github) {
  return {...theme,styles:theme.styles.map(rule=>({
  ...rule,style:{...rule.style, ...(rule.style.color && colors[rule.style.color]?{color:colors[rule.style.color]}:{})},
  }))};
}
const config: Config = {
  title: 'LeadsTech CMS 技術文件',
  tagline: '系統架構、資料模型、開發介面與維運手冊。',
  url: process.env.SITE_URL || 'http://127.0.0.1:3280',
  baseUrl: process.env.BASE_URL || '/',
  clientModules: [require.resolve('./src/mobileFocus.ts')],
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
      title: 'LeadsTech CMS',
      logo: {alt: '', src: 'img/mark.svg', width: 36, height: 36},
      items: [
        {label: '系統架構', to: '/docs/architecture/overview', position: 'left'},
        {label: '架構圖集', to: '/docs/architecture/atlas', position: 'left'},
        {label: 'API 索引', to: '/docs/api/explorer', position: 'left'},
        {label: 'AI 與 MCP', to: '/docs/ai/mcp', position: 'left'},
        {label: '開發與維運', to: '/docs/operations/local', position: 'left'},
        {type: 'search', position: 'right'},
      ],
    },
    footer: {
      style: 'light',
      copyright: 'LeadsTech CMS　／　技術文件　·　Core '+registration.core.slice(0,8),
    },
    prism: {
      theme: readable(themes.github),
      darkTheme: readable(themes.vsDark),
      additionalLanguages: ['bash', 'json', 'graphql', 'yaml', 'http', 'sql', 'diff'],
    },
  } satisfies UserThemeConfig,
};
export default config;
