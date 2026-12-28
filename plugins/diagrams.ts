import {createRequire} from 'node:module';
import {join} from 'node:path';
import type {Code, Root} from 'mdast';

type Renderer = {
  initialize(config: Record<string, unknown>): void;
  render(id: string, source: string): Promise<{svg: string}>;
};

// The official standalone distribution runs locally in Node. Keep the
// renderer (and its dependencies) out of the documentation client bundle.
createRequire(join(__dirname, 'diagrams.ts'))('../vendor/mermaid-13.0.0/mermaid.min.js');
const mermaid = (globalThis as typeof globalThis & {mermaid: Renderer}).mermaid;
mermaid.initialize({
  startOnLoad:false, securityLevel:'strict', theme:'base', deterministic:true,
  fontFamily:'Inter, PingFang TC, Microsoft JhengHei, sans-serif',
  output:{cssVariables:false},
  themeVariables:{
    primaryColor:'#def7ef', primaryTextColor:'#153533', primaryBorderColor:'#3c9d8b',
    lineColor:'#416661', secondaryColor:'#e2efff', tertiaryColor:'#f1f6f5', actorBkg:'#dcf6ee',
    actorBorder:'#4d9d90', actorTextColor:'#193832', signalColor:'#284846', signalTextColor:'#1e3836',
  },
  flowchart:{htmlLabels:false, useMaxWidth:true, nodeSpacing:26, rankSpacing:34},
  sequence:{useMaxWidth:true, wrap:true, width:140, actorMargin:18},
});

// Let the standard Docusaurus mermaid transform forward these pre-rendered
// SVGs to @theme/Mermaid. An invalid code fence fails the MDX build.
export default function diagrams() {
  return async (tree: Root, file: {path: string}) => {
    const {visit} = await import('unist-util-visit');
    const blocks: Code[] = [];
    visit(tree, 'code', node => {if (node.lang === 'mermaid') blocks.push(node);});
    for (const [index, node] of blocks.entries()) {
      try {
        const {svg} = await mermaid.render('course-diagram-' + index, node.value);
        if (!svg.startsWith('<svg')) throw new Error('未取得 SVG');
        node.value = svg;
      } catch (cause) {
        throw new Error(`Mermaid ${file.path} 第 ${node.position?.start.line} 行無法繪製`,{cause});
      }
    }
  };
}
