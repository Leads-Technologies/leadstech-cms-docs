import {transcribe} from './transcript.ts';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import type {Code, Root} from 'mdast';

type Renderer = {
  initialize(config: Record<string, unknown>): void;
  render(id: string, source: string): Promise<{svg: string}>;
};

// The official standalone distribution runs locally in Node. Keep the
// renderer (and its dependencies) out of the documentation client bundle.
const localRequire=createRequire(join(__dirname, 'diagrams.ts'));
const {verifyVendor}=localRequire('../scripts/verify-vendor.cjs');
localRequire(verifyVendor());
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
  flowchart:{useMaxWidth:true, nodeSpacing:26, rankSpacing:36, wrappingWidth:179, minNodeWidth:94, padding:11},
  sequence:{useMaxWidth:true, wrap:true, width:140, actorMargin:18},
});

const renders = new Map<string,Promise<string>>();
export function renderDiagram(source:string):Promise<string> {
  const id = 'cms-' + createHash('sha256').update(source).digest('hex').slice(0,14);
  const prior = renders.get(id);
  if (prior) return prior;
  const task = mermaid.render(id,source).then(({svg})=>{
    if (!svg.startsWith('<svg') || !svg.includes('<title') || !svg.includes('<desc'))
      throw new Error('缺少圖表或無障礙說明');
    return svg;
  });
  renders.set(id,task);
  return task;
}

// Let the standard Docusaurus mermaid transform forward these pre-rendered
// SVGs to @theme/Mermaid. An invalid code fence fails the MDX build.
export default function diagrams() {
  return async (tree: Root, file: {path: string}) => {
    const {visit} = await import('unist-util-visit');
    const blocks: Code[] = [];
    visit(tree, 'code', node => {if (node.lang === 'mermaid') blocks.push(node);});
    for (const node of blocks) {
      try {
        const svg = await renderDiagram(node.value);
        node.value = JSON.stringify({svg,steps:transcribe(node.value).steps});
      } catch (cause) {
        throw new Error(`Mermaid ${file.path} 第 ${node.position?.start.line} 行無法繪製`,{cause});
      }
    }
  };
}
