"use client";
import { useEffect, useRef } from "react";
/** One visible-card observation per mount; server deduplicates per UTC day.
 * No browser identity, storage, URLs or automatic third-party capture. */
export function RequestViewObservation({requestId}:{requestId:string}){
 const marker=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const element=marker.current?.closest("article");if(!element || typeof IntersectionObserver === "undefined")return;
  let sent=false;
  const observer=new IntersectionObserver(entries=>{
   if(sent||!entries.some(e=>e.isIntersecting && e.intersectionRatio>=0.25))return;sent=true;observer.disconnect();
   void fetch("/api/analytics/request-view",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId})}).catch(()=>{});
  },{threshold:0.25});observer.observe(element);return()=>observer.disconnect();
 },[requestId]);
 return <span ref={marker} aria-hidden="true"/>;
}
