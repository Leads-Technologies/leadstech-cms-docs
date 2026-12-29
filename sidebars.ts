import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';
import sections from './navigation.json';

const sidebars: SidebarsConfig = {
  handbook: sections.map(({name, docs}) => ({
    type: 'category' as const, label: name, items: docs,
  })),
};
export default sidebars;
