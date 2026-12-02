/* 611 per-asset watermark overlays. Original image files are never modified. */
(()=>{
  "use strict";
  const normalizePath=value=>{
    try{
      const url=new URL(value,document.baseURI);
      return decodeURIComponent(url.pathname).split("/").filter(Boolean).join("/");
    }catch{
      return String(value||"").split("?")[0].split("/").filter(Boolean).join("/");
    }
  };
  let assetMap={};
  const watermarks=new Map();
  let resizeObserver=null;
  const applied=new WeakMap();\n  const updateAll=new Set();
  function findWatermark(img){
    const path=normalizePath(img.currentSrc||img.src||img.getAttribute("src")||"");
    const id=assetMap[path];
    if(!id)return null;
    if(id==="legacy")return {id:"legacy"};
    return watermarks.get(id)||null;
  }
  function apply(img){
    if(!(img instanceof HTMLImageElement)||!img.isConnected)return;
    if(applied.has(img)){applied.get(img)();return}
    if(img.closest(".watermark-image-on,.watermark-on"))return;
    const wm=findWatermark(img);
    if(!wm)return;
    const parent=img.parentElement;
    if(!parent)return;
    let overlay=parent.querySelector(':scope > .site-watermark-overlay[data-for-image="true"]');
    if(!overlay){
      if(getComputedStyle(parent).position==="static")parent.style.position="relative";
      overlay=document.createElement("span");
      overlay.className="site-watermark-overlay";
      overlay.dataset.forImage="true";
      parent.append(overlay);
    }
    overlay.className="site-watermark-overlay site-watermark-"+(wm.position||"bottom-right");
    const update=()=>{
      if(!img.isConnected||!overlay.isConnected)return;
      const imageRect=img.getBoundingClientRect(),parentRect=parent.getBoundingClientRect();
      overlay.style.left=(imageRect.left-parentRect.left+parent.scrollLeft)+"px";
      overlay.style.top=(imageRect.top-parentRect.top+parent.scrollTop)+"px";
      overlay.style.width=imageRect.width+"px";
      overlay.style.height=imageRect.height+"px";
      const size=wm.id==="legacy"?20:(wm.size??20);
      overlay.style.setProperty("--watermark-size",size+"%");
      overlay.style.setProperty("--watermark-opacity",String(wm.opacity??.8));
      if(wm.id==="legacy"){
        overlay.textContent="© 611";
        overlay.style.removeProperty("--site-watermark-image");
        overlay.classList.add("site-watermark-legacy");
      }else{
        overlay.textContent="";
        overlay.classList.remove("site-watermark-legacy");
        const src=wm.path.startsWith("http")?wm.path:new URL(encodeURI(wm.path),document.baseURI).href;
        overlay.style.setProperty("--site-watermark-image",'url("'+src.replace(/"/g,"%22")+'")');
      }
    };
    update();
    applied.set(img,update);
    img.addEventListener("load",update);
    if(resizeObserver)resizeObserver.observe(img);
    window.addEventListener("resize",update,{passive:true});
  }
  window.addEventListener("resize",()=>updateAll.forEach(update=>update()),{passive:true});\n  function scan(root=document){
    if(root instanceof HTMLImageElement)apply(root);
    root.querySelectorAll?.("img").forEach(apply);
  }
  fetch("works.json",{cache:"no-cache"}).then(response=>{
    if(!response.ok)throw new Error("watermark data unavailable");
    return response.json();
  }).then(data=>{
    assetMap=data.assetWatermarks||{};
    (Array.isArray(data.watermarks)?data.watermarks:[]).forEach(item=>watermarks.set(item.id,item));
    if("ResizeObserver" in window)resizeObserver=new ResizeObserver(()=>scan());
    scan();
    const observer=new MutationObserver(records=>{
      for(const record of records)record.addedNodes.forEach(node=>{
        if(node.nodeType===1)scan(node);
      });
    });
    observer.observe(document.documentElement,{childList:true,subtree:true});
  }).catch(error=>console.warn("611 watermarks:",error));
})();
