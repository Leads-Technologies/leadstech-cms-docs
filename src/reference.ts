import {normalize} from './search';

type SearchRow = {name:string; tag:string; description:string; group:string; search?:string};
export function filterRows<T extends SearchRow>(rows:T[],query:string,tag:string,group:string) {
  const phrase=normalize(query);
  const terms=phrase.split(' ');
  const found=rows.filter(r=>{
    if ((tag && tag!==r.tag)||(group && group!==r.group)) return false;
    const value=normalize([r.name,r.tag,r.description,r.group,r.search].join(' '));
    return terms.every(t=>value.includes(t));
  });
  if (!phrase) return found;
  const score=(r:T)=>{
    const name=normalize(r.name);
    return name===phrase||normalize(r.tag+' '+r.name)===phrase?3:name.startsWith(phrase)?2:name.includes(phrase)?1:0;
  };
  return found.sort((a,b)=>score(b)-score(a));
}
