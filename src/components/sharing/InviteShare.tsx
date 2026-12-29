"use client";
import { useState } from "react";

const button = "inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-900";

/** Text, email, copy or show a QR code for a ready-made invite (#120). */
export function InviteShare({ message, url, subject }: { message: string; url: string; subject: string }) {
  const [notice, setNotice] = useState("");
  const [qr, setQr] = useState<string | null>(null);

  async function copy() {
    try { await navigator.clipboard.writeText(url); setNotice("Link copied."); }
    catch { setNotice("Copy failed. Select the link in the message above."); }
  }
  async function showQr() {
    if (qr) return setQr(null);
    try {
      const { default: QRCode } = await import("qrcode");
      setQr(await QRCode.toDataURL(url, { width: 440, margin: 4, errorCorrectionLevel: "M" }));
    } catch { setNotice("The QR code could not be made. Copy the link instead."); }
  }

  return (
    <div className="mt-3">
      <p className="break-words rounded-xl bg-slate-50 p-3 text-sm text-slate-800">{message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a className={button} href={`sms:?&body=${encodeURIComponent(message)}`}>Text message</a>
        <a className={button} href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}>Email</a>
        <button type="button" className={button} onClick={() => void copy()}>Copy link</button>
        <button type="button" className={button} aria-expanded={qr !== null} onClick={() => void showQr()}>{qr ? "Hide QR code" : "Show QR code"}</button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {qr ? <img src={qr} alt="QR code for your invite link" width={220} height={220} className="mt-3 rounded-lg" /> : null}
      {notice ? <p role="status" className="mt-2 text-xs text-slate-600">{notice}</p> : null}
    </div>
  );
}
