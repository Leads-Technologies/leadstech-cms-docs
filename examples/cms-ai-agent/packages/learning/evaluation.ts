import {routeMessage,type Inference,type Intent,type Route} from './router.ts';
import {sections} from './knowledge.ts';
import type {Page} from './workflow.ts';

export type Case = {
  message:string;intent:Intent;status:Route['status'];section?:string;
  suite?:'assistant';expectedPage?:Page;expectedRows?:number;
};

// Check the service's final interpretation, including fields that must stay empty.
// A correct "create" label does not establish that the requested data survived.
function actionData(item:Case,result:Route):boolean|null {
  if (item.expectedRows!==undefined) {
    return result.status==='needs_file' && result.expectedRows===item.expectedRows;
  }
  if (item.expectedPage) {
    if (!('rows' in result) || result.rows.length!==1) return false;
    const actual=result.rows[0];
    const {title,language,content}=item.expectedPage;
    return actual.title===title && actual.language===language && actual.content===content;
  }
  return null;
}
export async function measure(cases:Case[],adapter?:Inference) {
  if (!cases.length) throw Error('題集不可為空');
  const rows=[];
  for (const [index,item] of cases.entries()) {
    const observed:{model?:Intent;attempted:boolean}={attempted:false};
    const inference:Inference|undefined=adapter && {
      async classify(message,file) {
        observed.attempted=true;
        const candidate=await adapter.classify(message,file);
        observed.model=candidate.intent;
        return candidate;
      },
      retrieve:adapter.retrieve,
    };
    try {
      // There is deliberately no HTTP task service, MCP or CMS in this runner.
      const result=await routeMessage(item.message,undefined,{canRead:()=>true,canCreate:()=>true,inference});
      const source=sections.find(s=>s.label===item.section);
      const evidenceMatches=item.section ?
        result.status==='answered' && result.source==='編輯指南 v3 ／ '+item.section && result.message===source?.text
        : result.status!=='answered';
      const data=actionData(item,result);
      rows.push({
        id:index+1,expected:item.intent,model:observed.model??'-',route:result.intent,status:result.status,
        data,matches:item.intent===result.intent && item.status===result.status && evidenceMatches && data!==false,
        source:item.section?evidenceMatches:null,abstain:item.status==='insufficient'?result.status==='insufficient':null,
        attempted:observed.attempted,error:false,
      });
    } catch {
      // Never print API exceptions, prompts, answers or source content.
      rows.push({id:index+1,expected:item.intent,model:observed.model??'-',route:'error',status:'error',
        data:item.expectedPage || item.expectedRows!==undefined?false:null,
        matches:false,source:item.section?false:null,abstain:item.status==='insufficient'?false:null,
        attempted:observed.attempted,error:true});
    }
  }
  const fraction=(correct:number,count:number)=>count?correct+'/'+count:'N/A';
  const attempted=rows.filter(r=>r.attempted);
  const source=rows.filter(r=>r.source!==null);
  const data=rows.filter(r=>r.data!==null);
  const abstain=rows.filter(r=>r.abstain!==null);
  return {
    summary:{
      cases:rows.length,
      modelIntent:fraction(attempted.filter(r=>r.expected===r.model).length,attempted.length),
      effectiveIntent:fraction(rows.filter(r=>r.expected===r.route).length,rows.length),
      sourceAndText:fraction(source.filter(r=>r.source).length,source.length),
      actionData:fraction(data.filter(r=>r.data).length,data.length),
      abstention:fraction(abstain.filter(r=>r.abstain).length,abstain.length),
      complete:fraction(rows.filter(r=>r.matches).length,rows.length),
      errors:rows.filter(r=>r.error).length,
    },rows,
  };
}
