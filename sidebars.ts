import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';
import course from './course.json';

const sidebars: SidebarsConfig = {
  learning: course.map(({name, docs}, index) => ({
    type: 'category' as const,
    label: `${String(index + 1).padStart(2, '0')}　${name}`,
    items: docs,
  })),
};
export default sidebars;
