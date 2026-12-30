// A sidebar may unmount during navigation. Apply focus only after Docusaurus
// commits the destination and restores the rest of the document from inert.
let pending:{path:string, until:number}|undefined;

export function focusAfterMobileLink(path:string){
  pending={path,until:performance.now()+8000};
}

export function onRouteDidUpdate({location}:{location:{pathname:string}}) {
  const request=pending;
  pending=undefined;
  if(!request || request.path!==location.pathname || performance.now()>request.until)return;

  const controller=new AbortController();
  const stop=()=>controller.abort();
  for(const event of ['pointerdown','keydown']){
    document.addEventListener(event,stop,{signal:controller.signal,capture:true});
  }
  let frames=0;
  const enter=()=>{
    if(controller.signal.aborted || window.location.pathname!==request.path || ++frames>60){
      stop();
      return;
    }
    const main=document.querySelector<HTMLElement>('main');
    if(!main || main.closest('[inert]')){requestAnimationFrame(enter);return;}
    const owner=document.activeElement;
    // The stock skip link resets focus to its parent on a PUSH. In WebKit
    // that div can retain focus even after its temporary tabindex is gone.
    if(!owner || owner===document.body || owner===document.querySelector('.handbook-skip')?.parentElement ||
      owner.closest('[inert],.navbar-sidebar,.navbar__toggle')){
      main.tabIndex=-1;
      main.focus({preventScroll:true});
    }else if(owner!==main){
      stop();
      return;
    }
    if(frames<5 || document.activeElement!==main)requestAnimationFrame(enter);
    else stop();
  };
  requestAnimationFrame(enter);
}
