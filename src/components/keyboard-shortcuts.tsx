"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const SHORTCUTS: { keys: string; label: string; action: string }[] = [
  { keys: "g h", label: "Go to Home", action: "/dashboard" },
  { keys: "g c", label: "Go to Cash Flow", action: "/dashboard/cash-flow" },
  { keys: "g s", label: "Go to Spending", action: "/dashboard/spending" },
  { keys: "g o", label: "Go to Goals", action: "/dashboard/goals" },
  { keys: "g i", label: "Go to Investments", action: "/dashboard/investments" },
  { keys: "g m", label: "Go to Simulator", action: "/dashboard/simulator" },
  { keys: "g n", label: "Go to Inbox", action: "/dashboard/inbox" },
  { keys: "g a", label: "Go to Accounts", action: "/dashboard/accounts" },
  { keys: "g t", label: "Go to Settings", action: "/dashboard/settings" },
];

export function KeyboardShortcuts() {
  const router = useRouter();
  const pendingRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // Skip when typing in inputs
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.target as HTMLElement)?.isContentEditable) return;

      const key = e.key.toLowerCase();

      // ? for shortcut help
      if (key === "?" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setToast((prev) => (prev ? null : "shortcuts"));
        return;
      }

      // Two-key combos (g + letter)
      if (pendingRef.current === "g") {
        const shortcut = SHORTCUTS.find((s) => s.keys === `g ${key}`);
        if (shortcut) {
          e.preventDefault();
          router.push(shortcut.action);
          setToast(shortcut.label);
          setTimeout(() => setToast(null), 1500);
        }
        pendingRef.current = null;
        if (timerRef.current) clearTimeout(timerRef.current);
        return;
      }

      if (key === "g" && !e.metaKey && !e.ctrlKey) {
        pendingRef.current = "g";
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          pendingRef.current = null;
        }, 800);
        return;
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [router]);

  if (toast === "shortcuts") {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setToast(null)}>
        <div className="bg-card border rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4" onClick={(e) => e.stopPropagation()}>
          <h3 className="text-lg font-bold mb-4">Keyboard Shortcuts</h3>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Command palette</span>
              <kbd className="rounded border bg-muted px-1.5 py-0.5 text-xs font-mono">⌘K</kbd>
            </div>
            {SHORTCUTS.map((s) => (
              <div key={s.keys} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{s.label}</span>
                <div className="flex gap-1">
                  {s.keys.split(" ").map((k) => (
                    <kbd key={k} className="rounded border bg-muted px-1.5 py-0.5 text-xs font-mono">{k}</kbd>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Show shortcuts</span>
              <kbd className="rounded border bg-muted px-1.5 py-0.5 text-xs font-mono">?</kbd>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-4 text-center">Press ? or click outside to close</p>
        </div>
      </div>
    );
  }

  if (toast && toast !== "shortcuts") {
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] rounded-lg border bg-card px-4 py-2 text-sm font-medium shadow-lg animate-in fade-in slide-in-from-bottom-2">
        {toast}
      </div>
    );
  }

  return null;
}
