import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { CommandPalette } from "@/components/command-palette";
import { WelcomeSplash } from "@/components/welcome-splash";
import { TourSpotlight } from "@/components/tour-spotlight";
import { OnboardingWizard } from "@/components/onboarding-wizard";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserProfileDropdown } from "@/components/user-profile-dropdown";
import { QuickAddFab } from "@/components/quick-add-fab";
import { ExportPdfReport } from "@/components/export-pdf-report";
import { CalculatorDropdown } from "@/components/calculator-dropdown";
import { KeyboardShortcuts } from "@/components/keyboard-shortcuts";
import { NotificationBanner } from "@/components/notification-banner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-1 sm:gap-2 border-b px-3 sm:px-4">
          <SidebarTrigger className="-ml-1" />
          <kbd data-tour="cmd-k" className="ml-auto pointer-events-none hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground sm:flex">
            <span className="text-xs">⌘</span>K
          </kbd>
          <div className="ml-auto sm:ml-0 flex items-center gap-0.5 sm:gap-1">
            <CalculatorDropdown />
            <ExportPdfReport />
            <ThemeToggle />
            <UserProfileDropdown />
          </div>
        </header>
        <main className="flex-1 overflow-auto p-4 sm:p-6">
          <NotificationBanner />
          {children}
        </main>
        <QuickAddFab />
      </SidebarInset>
      <CommandPalette />
      <KeyboardShortcuts />
      <OnboardingWizard />
      <WelcomeSplash />
      <TourSpotlight />
    </SidebarProvider>
  );
}
