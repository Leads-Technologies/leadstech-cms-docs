import {join} from 'node:path';
import type {LoadContext, Plugin} from '@docusaurus/types';

// Resolve the reviewed sources before the MDX loader. A Remark transform alone
// cannot register a TypeScript file as a dependency of an individual lesson.
export default function examples({siteDir}: LoadContext): Plugin {
  return {
    name: 'course-examples',
    configureWebpack() {
      return {module: {rules: [{
        test: /\.mdx$/,
        include: join(siteDir, 'docs', 'case-studies'),
        enforce: 'pre',
        loader: join(__dirname, 'example-source.cjs'),
      }]}};
    },
  };
}
