// Use the same mount point as Docusaurus. An absolute /docs/... URL skips a Pages project path.
export const basePath = process.env.BASE_URL || '/';
export const docPath = (id: string) => basePath + 'docs/' + id;
