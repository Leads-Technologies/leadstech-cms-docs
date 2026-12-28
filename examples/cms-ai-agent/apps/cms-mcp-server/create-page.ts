import {Page, Receipt, samePage} from '../../packages/contracts/page.ts';

export type Grant = {
  tenant: string;
  site: string;
  actor: string;
  action: 'create_page';
  expiresAt: number;
  itemKey: string;
  approvedPage: Page;
  cmsToken: string;
};

export type Adapter = {
  // Reload the current authorization for this operation on every call.
  authorize: () => Promise<Grant | null>;
  // An endpoint chosen by the operator, never from Tool arguments.
  endpoint: URL;
  send: (request: Request) => Promise<Response>;
};

export async function createPage(raw: unknown, adapter: Adapter) {
  const parsed = Page.safeParse(raw);
  if (!parsed.success) return {ok: false, code: 'INVALID_INPUT'} as const;
  const page = parsed.data;
  const grant = await adapter.authorize();
  if (!grant || grant.action !== 'create_page' || !grant.actor || !grant.tenant ||
      !grant.site || !grant.itemKey || !grant.cmsToken ||
      !Number.isFinite(grant.expiresAt) || grant.expiresAt <= Date.now() ||
      !samePage(grant.approvedPage, page)) {
    return {ok: false, code: 'FORBIDDEN'} as const;
  }

  try {
    const response = await adapter.send(new Request(adapter.endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + grant.cmsToken,
        'Idempotency-Key': grant.itemKey,
      },
      body: JSON.stringify(page),
    }));
    if (response.status === 403) return {ok:false, code:'FORBIDDEN'} as const;
    if (response.status === 409) return {ok:false, code:'CONFLICT'} as const;
    if (response.status === 422) return {ok:false, code:'INVALID_INPUT'} as const;
    if (response.status !== 201) return {ok:false, code:'UNKNOWN'} as const;
    const receipt = Receipt.safeParse(await response.json());
    if (!receipt.success || receipt.data.title !== page.title ||
        receipt.data.language !== page.language) {
      return {ok:false, code:'UNKNOWN'} as const;
    }
    return {ok:true, receipt:receipt.data} as const;
  } catch {
    // A timeout or an unreadable success may mean the CMS already committed.
    return {ok:false, code:'UNKNOWN'} as const;
  }
}
