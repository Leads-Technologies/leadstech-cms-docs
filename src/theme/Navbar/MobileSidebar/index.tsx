import React, {useEffect} from 'react';
import Original from '@theme-original/Navbar/MobileSidebar';
import {useNavbarMobileSidebar} from '@docusaurus/theme-common/internal';

export default function MobileSidebar() {
  const {shown,toggle}=useNavbarMobileSidebar();
  useEffect(()=>{
    if(!shown) return;
    const close=(e:KeyboardEvent)=>{
      if(e.key!=='Escape' || e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      toggle();
      requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('button.navbar__toggle')?.focus());
    };
    document.addEventListener('keydown',close);
    return ()=>document.removeEventListener('keydown',close);
  },[shown,toggle]);
  return <Original/>;
}
