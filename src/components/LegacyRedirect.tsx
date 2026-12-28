import React from 'react';
import {Redirect, useLocation} from '@docusaurus/router';

export default function LegacyRedirect({destination}: {destination: string}) {
  const {search, hash} = useLocation();
  return <Redirect to={{pathname: destination, search, hash}}/>;
}
