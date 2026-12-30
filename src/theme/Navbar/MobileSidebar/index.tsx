import React, {useEffect,useRef} from 'react';
import {focusAfterMobileLink} from '../../../mobileFocus';
import Original from '@theme-original/Navbar/MobileSidebar';
import {useNavbarMobileSidebar} from '@docusaurus/theme-common/internal';

function targets(menu:HTMLElement){
  return [...menu.querySelectorAll<HTMLElement>('a[href],button,input,select,[tabindex]')]
    .filter(el=>el.tabIndex>=0 && !el.closest('[inert],[hidden],[aria-hidden="true"]') &&
      !el.matches(':disabled') && el.getClientRects().length && getComputedStyle(el).visibility==='visible');
}

// Keep the original Docusaurus panels and its back-button handling. Only the
// open panel and header should receive keyboard input while the overlay is up.
export default function MobileSidebar() {
  const {shown,toggle,shouldRender}=useNavbarMobileSidebar();
  const wasOpen=useRef(false);
  const navigating=useRef(false);
  useEffect(()=>{
    const menu=document.querySelector<HTMLElement>('.navbar-sidebar');
    if(!menu || !shouldRender) {wasOpen.current=false;return;}
    menu.inert=!shown;
    if(!shown) {
      if(!wasOpen.current)return;
      wasOpen.current=false;
      const follow=navigating.current;
      navigating.current=false;
      if(follow)return;
      const id=requestAnimationFrame(()=>{
        document.querySelector<HTMLElement>('button.navbar__toggle')?.focus({preventScroll:true});
      });
      return ()=>cancelAnimationFrame(id);
    }
    wasOpen.current=true;
    menu.setAttribute('role','dialog');
    menu.setAttribute('aria-modal','true');
    menu.setAttribute('aria-label','文件導覽');
    const covered:HTMLElement[]=[];
    for(let branch:HTMLElement|null=menu;branch&&branch!==document.body;branch=branch.parentElement){
      for(const item of branch.parentElement?.children??[]){
        if(!(item instanceof HTMLElement)||item===branch||item.inert||
           item.matches('.navbar-sidebar__backdrop,script,style,link'))continue;
        item.inert=true;
        covered.push(item);
      }
    }
    const focusClose=()=>menu.querySelector<HTMLButtonElement>('.navbar-sidebar__close')?.focus({preventScroll:true});
    let frame=0,attempts=0;
    const enter=()=>{
      if(menu.contains(document.activeElement)||++attempts>90)return;
      focusClose();
      // The first frame of the theme transition can still have visibility:hidden.
      if(!menu.contains(document.activeElement))frame=requestAnimationFrame(enter);
    };
    frame=requestAnimationFrame(enter);
    const keydown=(e:KeyboardEvent)=>{
      if(e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]'))return;
      if(e.key==='Escape'){
        e.preventDefault();
        toggle();
      }else if(e.key==='Tab'&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
        const elements=targets(menu);
        if(!elements.length)return;
        const current=elements.indexOf(document.activeElement as HTMLElement);
        const next=current<0?(e.shiftKey?elements.length-1:0):
          (current+(e.shiftKey?-1:1)+elements.length)%elements.length;
        e.preventDefault();
        elements[next].focus();
      }else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
        // A shortcut must not open a second overlay behind this one.
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const click=(e:MouseEvent)=>{
      const link=e.target instanceof Element?e.target.closest<HTMLAnchorElement>('a[href]'):null;
      navigating.current=Boolean(link && link.pathname!==location.pathname && link.target!=='_blank' && link.origin===location.origin &&
        !link.matches('.menu__link--sublist') && !e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey);
      if(link && navigating.current)focusAfterMobileLink(link.pathname);
    };
    const panels=new MutationObserver(()=>{
      if(!menu.contains(document.activeElement)||document.activeElement?.closest('[inert]'))focusClose();
    });
    panels.observe(menu,{subtree:true,attributes:true,attributeFilter:['inert']});
    document.addEventListener('keydown',keydown,true);
    menu.addEventListener('click',click,true);
    return ()=>{
      cancelAnimationFrame(frame);
      panels.disconnect();
      document.removeEventListener('keydown',keydown,true);
      menu.removeEventListener('click',click,true);
      covered.forEach(item=>{item.inert=false});
      for(const attr of ['aria-modal','role','aria-label'])menu.removeAttribute(attr);
    };
  },[shown,toggle,shouldRender]);
  return <Original/>;
}
