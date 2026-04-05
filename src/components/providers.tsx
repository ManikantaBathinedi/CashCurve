"use client";

import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DataProvider } from "@/lib/store";
import { TourProvider } from "@/lib/tour";
import { ServiceWorkerRegistrar } from "@/components/service-worker-registrar";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <TooltipProvider>
        <TourProvider>
          <DataProvider>
            {children}
            <ServiceWorkerRegistrar />
          </DataProvider>
        </TourProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}
