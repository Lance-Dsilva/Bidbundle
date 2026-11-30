"use client";
import {useEffect} from "react";
/** Rendering/prefetching alone is not an open; wait for the document to be visible. */
export function InvitationOpenObservation({invitationId}:{invitationId:string}){
 useEffect(()=>{
  let sent=false;
  const observe=()=>{if(sent||document.visibilityState!=="visible")return;sent=true;void fetch("/api/analytics/invitation-open",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({invitationId})}).catch(()=>{});};
  observe();document.addEventListener("visibilitychange",observe);return()=>document.removeEventListener("visibilitychange",observe);
 },[invitationId]);return null;
}
