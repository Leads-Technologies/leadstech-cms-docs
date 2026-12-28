import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';
import course from './course.json';

const sidebars: SidebarsConfig = {
  learning: course.map(({name, docs, groups}, index) => ({
    type: 'category' as const,
    label: `${String(index).padStart(2, '0')}. ${name}`,
    items: groups.length === 0 ? docs : groups.map(({name, start}, i) => ({
      type: 'category' as const,
      label: name,
      items: docs.slice(start, groups[i + 1]?.start),
    })),
  })),
};
export default sidebars;
