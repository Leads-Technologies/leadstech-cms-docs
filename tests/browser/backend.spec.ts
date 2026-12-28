import {test,expect} from '@playwright/test';
import {createPage, type Adapter} from '../../examples/cms-ai-agent/apps/cms-mcp-server/create-page.ts';
import {demoGrant,startDemoCms} from '../../examples/cms-ai-agent/apps/cms-mcp-server/demo-cms.ts';
import {demoPage} from '../../examples/cms-ai-agent/packages/contracts/page.ts';

// API integration test. It exercises the HTTP hop on loopback independently
// from the separately installed MCP client and server packages.
test('本機 CMS HTTP 合約、拒絕與去重',async({request})=>{
  const grant=demoGrant();
  const cms=await startDemoCms(grant);
  try {
    const adapter:Adapter={endpoint:cms.endpoint,authorize:async()=>grant,send:req=>fetch(req)};
    const unauthenticated=await request.post(cms.endpoint.href,{data:demoPage});
    expect(unauthenticated.status()).toBe(403);
    const first=await createPage(demoPage,adapter);
    expect(first).toEqual({ok:true,receipt:{
      status:'draft',pageId:'pg-1001',title:'About Us',language:'en',
    }});
    expect(await createPage(demoPage,adapter)).toEqual(first);
    const changed=await request.post(cms.endpoint.href,{
      headers:{Authorization:'Bearer '+grant.cmsToken,'Idempotency-Key':grant.itemKey},
      data:{...demoPage,content:'An unapproved change'},
    });
    expect(changed.status()).toBe(409);
    grant.expiresAt=Date.now()-1;
    expect(await createPage(demoPage,adapter)).toEqual({ok:false,code:'FORBIDDEN'});
  } finally {cms.close();}
});
