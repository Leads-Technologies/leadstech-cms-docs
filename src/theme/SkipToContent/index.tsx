import React from 'react';
import {SkipToContentLink} from '@docusaurus/theme-common';

// Keep the library's fallback fragment, translation and navigation handling.
// WebKit needs an explicit tab stop. Some engines drop focus when the theme
// removes the temporary tabindex, so retain a programmatic target on main.
export default function SkipToContent() {
  return <SkipToContentLink className="handbook-skip" tabIndex={0} onClickCapture={()=>{
    requestAnimationFrame(()=>{
      const main=document.querySelector('main');
      if(main) {
        main.tabIndex=-1;
        main.focus({preventScroll:true});
      }
    });
  }}/>;
}
