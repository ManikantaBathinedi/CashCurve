"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard error:", error);
  }, [error]);

  function handleReset() {
    reset();
  }

  function handleClearData() {
    if (
      window.confirm(
        "This will delete ALL your financial data and reload CashCurve with demo data. Are you sure?"
      )
    ) {
      localStorage.removeItem("cashcurve-data");
      localStorage.removeItem("cashcurve-prefs");
      window.location.reload();
    }
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-md w-full space-y-6 text-center">
        <div className="mx-auto h-16 w-16 rounded-full bg-risk/15 flex items-center justify-center">
          <AlertTriangle className="h-8 w-8 text-risk" />
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">Something went wrong</h2>
          <p className="text-muted-foreground text-sm">
            An unexpected error occurred. Your data is still saved locally.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 py-2.5 text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            Try Again
          </button>

          <button
            onClick={handleClearData}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-risk/30 text-risk px-4 py-2.5 text-sm font-medium hover:bg-risk/10 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Reset All Data
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          If this keeps happening, try exporting your data from Settings
          before resetting.
        </p>
      </div>
    </div>
  );
}
