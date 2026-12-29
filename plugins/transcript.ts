// Transcribe the Mermaid subset used by this handbook. Fail on an unfamiliar
// statement instead of silently dropping a step from the accessible version.
const clean=(s:string)=>s.replace(/<br\s*\/?>/gi,' ').replace(/\s+/g,' ').trim();

export function transcribe(code:string){
  const [header,...body]=code.trim().split(/\r?\n/).map(clean);
  const lines=body.filter(line=>line && !/^(?:accTitle:|accDescr:|%%|classDef |class )/.test(line));
  const labels=new Map<string,string>();
  const steps:string[]=[];
  function label(key:string){return labels.get(key)??key}
  function unsupported(line:string):never {throw Error('Unsupported diagram statement: '+line)}
  if(header.startsWith('flowchart')){
    const stripped=lines.map(line=>line.replace(/(\w+)[[({]+"([^"]+)"[\])}]+/g,(_,key,value)=>{
      labels.set(key,value);
      return key;
    }));
    for(const line of stripped){
      if(/^(?:subgraph )?\w+$/.test(line))continue;
      const edges=/(\w+)\s*(-->|-\.->)(?:\|([^|]+)\|)?\s*(?=(\w+))/g;
      const links=[...line.matchAll(edges)];
      if(!links.length || line.replace(edges,'')!==links.at(-1)![4]) unsupported(line);
      for(const [,from,edge,condition,to] of links){
        const via=[edge==='-.->'?'虛線':'',condition].filter(Boolean).join(' · ');
        steps.push(label(from)+(via?' → 〔'+via+'〕':'')+' → '+label(to));
      }
    }
  }else if(header==='sequenceDiagram'){
    for(const line of lines){
      const participant=line.match(/^participant (\w+)(?: as (.+))?$/);
      if(participant){labels.set(participant[1],participant[2]||participant[1]);continue}
      const action=line.match(/^(\w+)(--?>>)(\w+):\s*(.*)$/);
      if(action){
        steps.push(label(action[1])+(action[2]==='-->>'?' ⇢ ':' → ')+label(action[3])+'　'+action[4]);
        continue;
      }
      if(line.startsWith('Note ')){steps.push('備註　'+line.slice(line.indexOf(':')+1).trim());continue}
      const blocks:Record<string,string>={alt:'條件',else:'其他分支',loop:'重複',opt:'選用',end:'分支或區段結束'};
      const [key,...args]=line.split(' ');
      if(!Object.hasOwn(blocks,key))unsupported(line);
      steps.push('〔'+blocks[key]+'〕'+args.join(' '));
    }
  }else if(header==='stateDiagram-v2'){
    for(const line of lines){
      if(!line.includes('-->')) unsupported(line);
      steps.push(line.replace(/^\[\*\]/,'起點').replace(/\[\*\]$/,'終點').replace('-->','→').replace(/:\s*/,'　'));
    }
  }else if(header==='erDiagram'){
    const cardinality:Record<string,string>={'||':'恰一','o|':'零或一','o{':'零至多'};
    for(const line of lines){
      const parts=line.match(/^(\w+) (\S+)--(\S+) (\w+) : (.+)$/);
      if(!parts || !cardinality[parts[2]] || !cardinality[parts[3]]) unsupported(line);
      const [,from,a,b,to,relation]=parts;
      steps.push(from+'（'+cardinality[a]+'） ↔ '+to+'（'+cardinality[b]+'）　'+relation);
    }
  }else unsupported(header);
  if(!steps.length)unsupported(header);
  return {steps,labels:[...new Set(labels.values())]};
}
