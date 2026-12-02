/* 611 per-asset watermark overlays. Original image files are never modified. */
(()=>{
  "use strict";
  const normalizePath=value=>{
    if(!value)return "";
    try{return decodeURIComponent(new URL(value,document.baseURI).pathname).split("/").filter(Boolean).join("/")}
    catch{return String(value).split("?")[0].split("/").filter(Boolean).join("/")}
  };
  let assetMap={};
  const watermarks=new Map();
  const applied=new WeakMap();
  const updateAll=new Set();
  let resizeObserver=null;
  function removeApplied(img,entry){
    entry?.overlay?.remove();
    if(entry?.update)updateAll.delete(entry.update);
    applied.delete(img);
  }
  function findWatermark(img){
    const source=img.getAttribute("src")||img.currentSrc||img.src||"";
    const id=assetMap[normalizePath(source)];
    if(!id)return null;
    if(id==="legacy")return {id:"legacy"};
    return watermarks.get(id)||null;
  }
  function apply(img){
    if(!(img instanceof HTMLImageElement)||!img.isConnected)return;
    if(img.closest(".watermark-image-on,.watermark-on"))return;
    const wm=findWatermark(img);
    const previous=applied.get(img);
    if(!wm){if(previous)removeApplied(img,previous);return}
    if(previous&&previous.id===wm.id){previous.update();return}
    if(previous)removeApplied(img,previous);
    const parent=img.parentElement;
    if(!parent)return;
    if(getComputedStyle(parent).position==="static")parent.style.position="relative";
    const overlay=document.createElement("span");
    overlay.className="site-watermark-overlay site-watermark-"+(wm.position||"bottom-right");
    overlay.dataset.forImage="true";
    parent.append(overlay);
    const update=()=>{
      if(!img.isConnected||!overlay.isConnected)return;
      const imageRect=img.getBoundingClientRect(),parentRect=parent.getBoundingClientRect();
      overlay.style.left=(imageRect.left-parentRect.left+parent.scrollLeft)+"px";
      overlay.style.top=(imageRect.top-parentRect.top+parent.scrollTop)+"px";
      overlay.style.width=imageRect.width+"px";
      overlay.style.height=imageRect.height+"px";
      overlay.style.setProperty("--watermark-size",(wm.id==="legacy"?20:(wm.size??20))+"%");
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
    const entry={id:wm.id,overlay,update};
    applied.set(img,entry);
    updateAll.add(update);
    update();
    img.addEventListener("load",update);
    if(resizeObserver)resizeObserver.observe(img);
  }
  function scan(root=document){
    if(root instanceof HTMLImageElement)apply(root);
    root.querySelectorAll?.("img").forEach(apply);
  }
  window.apply611WatermarkToImage=apply;
  window.addEventListener("resize",()=>updateAll.forEach(update=>update()),{passive:true});
  fetch("works.json",{cache:"no-store"}).then(response=>{
    if(!response.ok)throw new Error("watermark data unavailable");
    return response.json();
  }).then(data=>{
    assetMap=data.assetWatermarks||{};
    (Array.isArray(data.watermarks)?data.watermarks:[]).forEach(item=>watermarks.set(item.id,item));
    if("ResizeObserver" in window)resizeObserver=new ResizeObserver(()=>updateAll.forEach(update=>update()));
    scan();
    const observer=new MutationObserver(records=>{
      for(const record of records){
        if(record.type==="attributes"){apply(record.target);continue}
        record.addedNodes.forEach(node=>{if(node.nodeType===1)scan(node)});
      }
    });
    observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["src"]});
    window.dispatchEvent(new CustomEvent("611-watermarks-ready"));
  }).catch(error=>console.warn("611 watermarks:",error));
})();