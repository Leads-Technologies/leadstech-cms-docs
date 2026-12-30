// The sidebar can unmount during a route transition. Apply focus only after
// Docusaurus has committed the destination, including a remounted page shell.
let pending:{path:string, until:number}|undefined;

export function focusAfterMobileLink(path:string){
  pending={path,until:performance.now()+8000};
}

export function onRouteDidUpdate({location}:{location:{pathname:string}}) {
  const request=pending;
  pending=undefined;
  if(!request || request.path!==location.pathname || performance.now()>request.until)return;
  let frames=0;
  const enter=()=>{
    if(window.location.pathname!==request.path || ++frames>90)return;
    const owner=document.activeElement;
    if(owner && owner!==document.body && !owner.closest('[inert],.navbar-sidebar,.navbar__toggle'))return;
    const main=document.querySelector<HTMLElement>('main');
    if(!main || main.closest('[inert]')){requestAnimationFrame(enter);return;}
    main.tabIndex=-1;
    main.focus({preventScroll:true});
    // In WebKit the outgoing overlay can still suppress the first focus.
    // Never take focus back if the user has already moved into the page.
    requestAnimationFrame(()=>{
      const active=document.activeElement;
      if(!active || active===document.body || active.closest('[inert],.navbar-sidebar'))enter();
    });
  };
  requestAnimationFrame(()=>requestAnimationFrame(enter));
}
