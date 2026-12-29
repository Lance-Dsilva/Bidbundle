"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/Button";

export function EmailUnsubscribe({ token }: { token: string }) {
  const [state, setState] = useState<"ready" | "busy" | "done">("ready");
  const [error, setError] = useState<string | null>(null);

  const stop = async () => {
    setState("busy");
    setError(null);
    try {
      const response = await fetch(`/api/email-unsubscribe/${encodeURIComponent(token)}`, { method: "POST" });
      if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { error?: string } | null)?.error);
      setState("done");
    } catch (caught) {
      setError((caught instanceof Error && caught.message) || "That did not work. Please try again.");
      setState("ready");
    }
  };

  return (
    <main className="mx-auto max-w-xl space-y-5 px-5 py-16">
      <Link href="/" className="font-semibold">Bundleen</Link>
      <h1 className="text-3xl font-semibold">{state === "done" ? "Emails are off" : "Stop Bundleen emails?"}</h1>
      <p role={state === "done" ? "status" : undefined}>
        {state === "done" ? "We won’t email you reminders and updates anymore." : "You won’t get reminders and updates by email anymore."}{" "}
        We still email you about payments, changes to a service you joined, and your account. You can turn emails back on in your profile.
      </p>
      {state === "done" ? null : (
        <Button className="min-h-11" disabled={state === "busy"} onClick={() => void stop()} type="button">
          {state === "busy" ? "Saving…" : "Stop emails"}
        </Button>
      )}
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
    </main>
  );
}
