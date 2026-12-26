import { useLayoutEffect, useSyncExternalStore, type RefObject } from "react";

// The mobile browser keeps its own bars, keyboard, and gestures, including in landscape.
export function handsetLayout(width:number, height:number, touch:boolean, agent:string, mobile:boolean) {
  return mobile || /iPhone|iPod|Android.+Mobile|Windows Phone/i.test(agent)
    || width <= 600 || (touch && height <= 600 && width <= 1024);
}
function snapshot(){
  const ua=navigator as Navigator & {userAgentData?:{mobile?:boolean}};
  return handsetLayout(window.innerWidth,window.innerHeight,matchMedia("(pointer: coarse)").matches,
    ua.userAgent,ua.userAgentData?.mobile===true);
}
function subscribe(onChange:()=>void){
  window.addEventListener("resize",onChange);
  return ()=>window.removeEventListener("resize",onChange);
}
export function useHandset(){
  return useSyncExternalStore(subscribe,snapshot,()=>typeof window!=="undefined"&&snapshot());
}

export function useHandsetViewport(ref:RefObject<HTMLDivElement|null>,active:boolean){
  useLayoutEffect(()=>{
    const root=ref.current;
    if(!active||!root)return;
    const viewport=window.visualViewport;
    document.documentElement.classList.add("handset-mode");
    let frame=0;
    function fit(){
      if(!root)return;
      // Preserve pinch zoom. On iOS the visual viewport can move up while typing.
      if(viewport && Math.abs(viewport.scale-1)>.025)return;
      const height=Math.round(viewport?.height || window.innerHeight);
      if(height<1)return;
      root.style.setProperty("--visible-height",height+"px");
      root.style.setProperty("--visible-top",Math.max(0,Math.round(viewport?.offsetTop||0))+"px");
      const focus=document.activeElement;
      if(!(focus instanceof HTMLElement)||!root.contains(focus)||
        !focus.matches("input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea"))return;
      const pane=focus.closest<HTMLElement>(".mobile-scroll,.sheet-content");
      if(!pane)return;
      const area=pane.getBoundingClientRect(),field=focus.getBoundingClientRect();
      const top=area.top+10,bottom=area.bottom-12;
      if(field.top<top || field.height>bottom-top)pane.scrollTop+=field.top-top;
      else if(field.bottom>bottom)pane.scrollTop+=field.bottom-bottom;
    }
    function schedule(){
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(fit);
    }
    fit();
    viewport?.addEventListener("resize",schedule);
    viewport?.addEventListener("scroll",schedule);
    window.addEventListener("resize",schedule);
    window.addEventListener("pageshow",schedule);
    root.addEventListener("focusin",schedule);
    root.addEventListener("focusout",schedule);
    return ()=>{
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize",schedule);
      viewport?.removeEventListener("scroll",schedule);
      window.removeEventListener("resize",schedule);
      window.removeEventListener("pageshow",schedule);
      root.removeEventListener("focusin",schedule);
      root.removeEventListener("focusout",schedule);
      document.documentElement.classList.remove("handset-mode");
    };
  },[ref,active]);
}
