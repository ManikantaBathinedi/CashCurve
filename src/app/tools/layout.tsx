import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b max-w-5xl mx-auto w-full">
        <Link href="/" className="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
          <img src="/logo.png" alt="CashCurve" className="h-8 w-8 rounded-xl" />
          <span className="text-lg font-bold tracking-tight">CashCurve</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/tools"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            All Tools
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-all hover:opacity-90 active:scale-95"
          >
            Dashboard
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="flex-1 px-6 py-8 max-w-5xl mx-auto w-full">{children}</main>
      <footer className="border-t py-5 text-center text-xs text-muted-foreground">
        <p>
          <Link href="/" className="hover:text-foreground transition-colors">CashCurve</Link>
          {" — "}Free financial calculators. No sign-up required.
        </p>
      </footer>
    </div>
  );
}
