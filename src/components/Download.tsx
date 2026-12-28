import React, {type ReactNode} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';

// These are files under static/, including Markdown worksheets which the
// docs plugin would otherwise try to resolve as lessons.
export default function Download({path, children}: {path: string; children: ReactNode}) {
  const href = useBaseUrl(path);
  return <a href={href} download>{children}</a>;
}
