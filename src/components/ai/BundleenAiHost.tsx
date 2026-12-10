"use client";

import { useAuth } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { BundleenAiWidget, type BundleenAiWidgetProps } from "./BundleenAiWidget";

type RegisterShell = (settings: BundleenAiWidgetProps) => () => void;
const ShellContext = createContext<RegisterShell | null>(null);

/** Keep the conversation mounted while authorized role layouts are exchanged. */
export function BundleenAiHost({ children }: { children: ReactNode }) {
  const { isLoaded, userId, sessionId } = useAuth();
  const [settings, setSettings] = useState<BundleenAiWidgetProps | null>(null);
  const register = useCallback<RegisterShell>(next => {
    setSettings(next);
    return () => setSettings(current => current === next ? null : current);
  }, []);

  return (
    <ShellContext.Provider value={register}>
      {children}
      {settings && isLoaded && userId && sessionId ? (
        <BundleenAiWidget key={JSON.stringify([userId, sessionId])} {...settings} />
      ) : null}
    </ShellContext.Provider>
  );
}

/** Only mounted by shells returned from the corresponding server-side access guard. */
export function BundleenAiShell({ suggestions, subtitle }: BundleenAiWidgetProps) {
  const register = useContext(ShellContext);
  useLayoutEffect(() => register?.({ suggestions, subtitle }), [register, suggestions, subtitle]);
  return null;
}
