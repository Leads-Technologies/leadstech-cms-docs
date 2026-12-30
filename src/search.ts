import type {Entry} from '../plugins/localSearch';

export const normalize = (s:string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();

export function prepareSearch(entries:Entry[]) {
  return entries.map(entry=>{
    const targets=new Map<string,number[]>();
    const sections=entry.sections.map((source,i)=>{
      const caption=normalize(source.diagram?.title||'');
      if(source.diagram){
        const keys=new Set([caption,...(source.diagramTerms??[]).map(normalize)]);
        for(const key of keys)targets.set(key,[...(targets.get(key)??[]),i]);
      }
      return {source,heading:normalize(source.heading),text:normalize(source.text),
        labels:normalize(source.diagram?.labels||''),caption};
    });
    return {entry,targets,sections,parameters:entry.parameters?.map(normalize),
      title:normalize(entry.title),label:normalize(entry.label),category:normalize(entry.category)};
  });
}

// Only whole, known questions are redirected to an existing section. Keep
// parameter scoring and arbitrary exact identifier queries unchanged.
const topics=new Map<string,string>([
  ['資料庫遷移','結構變更的順序'],
  ['資料庫移轉','結構變更的順序'],
  ['數據庫遷移','結構變更的順序'],
  ['資料庫回復','備份應包含甚麼'],
  ['資料庫還原','最小還原演練'],
  ['資料庫備份','備份應包含甚麼'],
  ['如何判斷舊草稿是否被更新','文件鎖不能防止舊版本覆寫'],
  ['舊草稿被覆蓋','文件鎖不能防止舊版本覆寫'],
  ['草稿版本衝突','文件鎖不能防止舊版本覆寫'],
  ['版本衝突','文件鎖不能防止舊版本覆寫'],
  ['草稿衝突','文件鎖不能防止舊版本覆寫'],
  ['跨站歷史','內容模型的歷史讀權'],
  ['離線表單','表單的網絡狀態與畫面不一致'],
  ['修復清單','core 修復清單'],
  ['core 問題清單','core 修復清單'],
  ['core 待修項目','core 修復清單'],
]);

export function search(index:ReturnType<typeof prepareSearch>, query:string) {
  const input=normalize(query);
  const phrase=topics.get(input.replace(/[？?]$/,'').trim())??input;
  if (!phrase) return [];
  const terms=[...new Set(phrase.split(' '))];
  const results=index.flatMap(({entry,parameters,title,label,category,sections,targets})=>{
    // A complete label identifies the picture, even when its words also
    // occur in another section or that section's heading. Keep all ties.
    const diagrams=targets.get(phrase)??[];
    const exactDiagram=diagrams.length>0;
    const header=title+' '+label+' '+category;
    const extra=terms.filter(t=>!header.includes(t));
    if (!sections.length) return [];
    if (!exactDiagram && extra.some(t=>!sections.some(s=>s.text.includes(t)||s.heading.includes(t)||s.labels.includes(t)))) return [];
    const relevant=extra.length?extra:terms;
    const scores=sections.map(({heading,text,caption,source,labels})=>
      relevant.reduce((n,t)=>n+(source.anchor && heading.includes(t)?10:0)+(caption.includes(t)?8:0)+(text.includes(t)?3:labels.includes(t)?2:0),0)
      + (heading===phrase?15:0)+(caption===phrase?30:0));
    const selected=exactDiagram?diagrams:[scores.indexOf(Math.max(...scores))];
    const exactPath = entry.id.startsWith('http-') && title.slice(title.indexOf(' ')+1)===phrase;
    // A complete identifier followed by argument names should beat substrings of longer names.
    const qualified = terms.length>1 && terms.includes(title) && (entry.id.startsWith('mcp-')||entry.id.startsWith('graphql-'));
    const parameter = parameters?.includes(phrase);
    return selected.map((best,position)=>{
      const {source:{heading,text,anchor,diagram},text:normalizedText}=sections[best];
      const offset=Math.max(0,...relevant.map(t=>normalizedText.indexOf(t)));
      const start=Math.max(0,offset-19);
      const snippet=exactDiagram && diagram ? heading+'  ·  '+diagram.summary :
        (anchor?heading+'  ·  ':'')+(start?'…':'')+text.slice(start,start+85)+(text.length>start+85?'…':'');
      const score=scores[best] + (exactDiagram?70:0) + (parameter?38:0) + (qualified?140:0) + (exactPath ? (title.startsWith('get ')?95:90):0)+(title.includes(phrase)?26:0)+(label.includes(phrase)?14:0)
        +(title===phrase||label===phrase?110:0)+(entry.category==='技術索引'?-12:0)
        +(entry.id.startsWith('proposal-')?-8:0);
      const path=entry.path+(anchor && (exactDiagram || extra.length || scores[best]>=18)?'#'+encodeURIComponent(anchor):'');
      const id=position?entry.id+'#'+anchor:entry.id;
      const resultTitle=exactDiagram&&diagram&&title!==phrase?diagram.title:entry.title;
      return {id,path,title:resultTitle,label:entry.label,category:entry.category,snippet,score,exactDiagram};
    });
  }).sort((a,b)=>b.score-a.score);
  // Short edge labels may be shared by more than fourteen diagrams.
  return results.filter((row,i)=>i<14||row.exactDiagram);
}
