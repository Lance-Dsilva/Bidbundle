"use client";
import { useRef, useState } from "react";
export function NeighborReferralShare({requestId}:{requestId:string}){
 const pending=useRef(false);
 const [busy,setBusy]=useState(false);
 const [url,setUrl]=useState("");
 const [message,setMessage]=useState("");
 async function share(){
  if(pending.current)return;
  pending.current=true;setBusy(true);setMessage("");
  try{
   const response=await fetch(`/api/hoa/requests/${encodeURIComponent(requestId)}/neighbor-referral`,{method:"POST",credentials:"same-origin"});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error??"The referral link is unavailable.");
   if(typeof result.path!=="string"||!/^\/c\/[A-Za-z0-9_-]{32}\/r\/[A-Za-z0-9_-]{32}\?ref=[A-Za-z0-9_-]{32}$/.test(result.path))throw new Error("The referral link is unavailable.");
   const link=new URL(result.path,window.location.origin).href;setUrl(link);
   try{await navigator.clipboard.writeText(link);setMessage("Referral link copied. Share it with a neighbor in your community.");}
   catch{setMessage("Your link is ready. Select and copy it below.");}
  }catch(error){setMessage(error instanceof Error?error.message:"Please try again.");}
  finally{pending.current=false;setBusy(false);}
 }
 return <div className="mt-3 space-y-3"><button type="button" onClick={share} disabled={busy} className="bb-btn bb-btn-secondary min-h-11">{busy?"Preparing link…":"Copy referral link"}</button>{url?<label className="block text-sm">Your referral link<input className="mt-1 w-full rounded-lg border p-3" readOnly value={url} onFocus={event=>event.currentTarget.select()}/></label>:null}<p role="status" className="text-sm text-slate-600">{message}</p></div>;
}
