"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  TrendingUp,
  Shield,
  Zap,
  Eye,
  BarChart3,
  Target,
  ArrowRight,
  Sparkles,
  Wallet,
  PieChart,
  MessageCircle,
  CreditCard,
  Home as HomeIcon,
  Bell,
  Calculator,
} from "lucide-react";

const features = [
  {
    icon: Eye,
    title: "Financial Foresight",
    description: "See your cash runway, forecast balances, and spot risks before they happen.",
    color: "text-chart-2",
    bg: "bg-chart-2/15",
  },
  {
    icon: PieChart,
    title: "Salary Split Advisor",
    description: "Get a personalised 50/20/30 breakdown adjusted for your EMIs, goals, and investments.",
    color: "text-amber-500",
    bg: "bg-amber-500/15",
  },
  {
    icon: MessageCircle,
    title: "AI Chat Assistant",
    description: "Ask anything about your finances — powered by AI that understands your full picture.",
    color: "text-primary",
    bg: "bg-primary/15",
  },
  {
    icon: BarChart3,
    title: "Smart Analytics",
    description: "Category breakdowns, spending trends, anomaly detection — all automatic.",
    color: "text-safe",
    bg: "bg-safe/15",
  },
  {
    icon: Zap,
    title: "What-If Simulator",
    description: "Model decisions before you make them. See impact on score, runway, and cash flow.",
    color: "text-caution",
    bg: "bg-caution/15",
  },
  {
    icon: Target,
    title: "Goals & Investments",
    description: "Track savings goals and your full portfolio — MFs, stocks, gold, FDs, crypto — in one view.",
    color: "text-chart-4",
    bg: "bg-chart-4/15",
  },
  {
    icon: HomeIcon,
    title: "Loan & EMI Tracker",
    description: "Monitor outstanding loans, EMI schedules, and see how they impact your monthly split.",
    color: "text-risk",
    bg: "bg-risk/15",
  },
  {
    icon: CreditCard,
    title: "Credit Card Reminders",
    description: "Set billing and payment due dates — get notified so you never miss a payment.",
    color: "text-[oklch(0.58_0.28_295)]",
    bg: "bg-[oklch(0.58_0.28_295_/_0.15)]",
  },
  {
    icon: Bell,
    title: "Smart Notifications",
    description: "Salary credits, upcoming bills, CC due dates — timely alerts right on your dashboard.",
    color: "text-chart-2",
    bg: "bg-chart-2/15",
  },
  {
    icon: Wallet,
    title: "Guided Onboarding",
    description: "A friendly step-by-step setup that gets you from zero to full dashboard in under 2 minutes.",
    color: "text-safe",
    bg: "bg-safe/15",
  },
  {
    icon: Shield,
    title: "100% Private",
    description: "Your data never leaves your device. No accounts, no servers, no tracking.",
    color: "text-caution",
    bg: "bg-caution/15",
  },
  {
    icon: Sparkles,
    title: "Export & Reports",
    description: "Generate and export financial reports anytime — CSV-ready for your records.",
    color: "text-primary",
    bg: "bg-primary/15",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground relative overflow-hidden">
      {/* Decorative background — rich, layered */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] h-[700px] w-[700px] rounded-full bg-chart-2/10 blur-3xl animate-float-slow" />
        <div className="absolute bottom-[-15%] right-[-5%] h-[600px] w-[600px] rounded-full bg-safe/10 blur-3xl animate-float-medium" />
        <div className="absolute top-[30%] right-[10%] h-[400px] w-[400px] rounded-full bg-primary/8 blur-3xl animate-float-fast" />
        <div className="absolute top-[60%] left-[5%] h-[350px] w-[350px] rounded-full bg-caution/6 blur-3xl animate-float-slow" />
      </div>

      {/* Nav */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="CashCurve" className="h-9 w-9 rounded-xl" />
          <span className="text-xl font-bold tracking-tight">CashCurve</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href="#tools"
            className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium transition-all hover:bg-accent active:scale-95 flex items-center gap-2 scroll-smooth"
          >
            <Calculator className="h-4 w-4" />
            Tools
          </a>
          <ThemeToggle />
          <Link
            href="/dashboard"
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-all hover:opacity-90 active:scale-95"
          >
            Open Dashboard
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="relative z-10 max-w-6xl mx-auto px-6 pt-10 sm:pt-16 pb-20">
        {/* Big centered logo */}
        <div className="flex flex-col items-center mb-10">
          <div className="h-24 w-24 sm:h-32 sm:w-32 rounded-3xl bg-gradient-to-br from-primary/20 via-chart-2/10 to-transparent border border-primary/20 shadow-2xl shadow-primary/20 flex items-center justify-center mb-5 overflow-hidden">
            <video
              src="/cashcurve%20gif.webm"
              autoPlay
              muted
              playsInline
              loop={false}
              className="h-16 w-16 sm:h-22 sm:w-22 rounded-2xl object-cover"
            />
          </div>
          <span className="text-2xl sm:text-3xl font-bold tracking-tight">CashCurve</span>
        </div>

        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-chart-2/30 bg-chart-2/10 px-4 py-1.5 text-sm text-chart-2 mb-6">
            <Sparkles className="h-4 w-4" />
            Personal Financial Intelligence
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-[1.1] mb-6">
            See tomorrow&apos;s money,{" "}
            <span className="bg-gradient-to-r from-chart-2 via-safe to-chart-4 bg-clip-text text-transparent">
              today
            </span>
            .
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            CashCurve is your personal CFO — it forecasts cash flow, splits your salary smartly,
            tracks goals &amp; investments, reminds you about bills, and even
            chats with you about your finances. All 100% private, on your device.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-brand px-8 py-3.5 text-base font-semibold text-white shadow-lg shadow-primary/25 transition-all hover:shadow-xl hover:shadow-primary/30 hover:scale-[1.02] active:scale-95"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-8 py-3.5 text-base font-semibold transition-all hover:bg-accent active:scale-95 scroll-smooth"
            >
              Learn More <ArrowRight className="h-4 w-4 rotate-90" />
            </a>
          </div>
        </div>

        {/* Dashboard Preview Mockup */}
        <div className="mt-16 sm:mt-20 relative mx-auto max-w-5xl">
          <div className="absolute -inset-4 bg-gradient-to-r from-chart-2/20 via-primary/20 to-safe/20 rounded-3xl blur-2xl opacity-60" />
          <div className="relative rounded-2xl border border-border/50 bg-card/80 backdrop-blur-sm shadow-2xl overflow-hidden">
            {/* Mock browser bar */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border/50 bg-muted/30">
              <div className="flex gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-risk/60" />
                <div className="h-2.5 w-2.5 rounded-full bg-caution/60" />
                <div className="h-2.5 w-2.5 rounded-full bg-safe/60" />
              </div>
              <div className="flex-1 mx-8">
                <div className="h-5 bg-muted/50 rounded-md max-w-xs mx-auto flex items-center justify-center">
                  <span className="text-[10px] text-muted-foreground font-mono">cashcurve-app.vercel.app/dashboard</span>
                </div>
              </div>
            </div>
            {/* Mock dashboard content */}
            <div className="p-6 grid grid-cols-12 gap-4 min-h-[300px]">
              {/* Left sidebar mock */}
              <div className="col-span-2 hidden sm:flex flex-col gap-2">
                <div className="h-6 w-full bg-primary/15 rounded-md" />
                {[1,2,3,4,5,6].map((i) => (
                  <div key={i} className="h-4 w-full bg-muted/40 rounded-sm" />
                ))}
              </div>
              {/* Main content mock */}
              <div className="col-span-12 sm:col-span-10 space-y-4">
                {/* Stats row */}
                <div className="grid grid-cols-4 gap-3">
                  <div className="rounded-xl bg-chart-2/10 border border-chart-2/20 p-3 animate-fade-up" style={{ animationDelay: "0.1s" }}>
                    <div className="h-2 w-12 bg-muted/50 rounded mb-2" />
                    <div className="text-lg font-bold font-mono text-chart-2">97.5%</div>
                    <div className="h-1.5 w-16 bg-chart-2/20 rounded mt-1" />
                  </div>
                  <div className="rounded-xl bg-safe/10 border border-safe/20 p-3 animate-fade-up" style={{ animationDelay: "0.2s" }}>
                    <div className="h-2 w-14 bg-muted/50 rounded mb-2" />
                    <div className="text-lg font-bold font-mono text-safe">₹20</div>
                    <div className="h-1.5 w-12 bg-safe/20 rounded mt-1" />
                  </div>
                  <div className="rounded-xl bg-caution/10 border border-caution/20 p-3 animate-fade-up" style={{ animationDelay: "0.3s" }}>
                    <div className="h-2 w-16 bg-muted/50 rounded mb-2" />
                    <div className="text-lg font-bold font-mono text-caution">₹500</div>
                    <div className="h-1.5 w-14 bg-caution/20 rounded mt-1" />
                  </div>
                  <div className="rounded-xl bg-primary/10 border border-primary/20 p-3 animate-fade-up" style={{ animationDelay: "0.4s" }}>
                    <div className="h-2 w-10 bg-muted/50 rounded mb-2" />
                    <div className="text-lg font-bold font-mono text-primary">₹0</div>
                    <div className="h-1.5 w-16 bg-primary/20 rounded mt-1" />
                  </div>
                </div>
                {/* Chart area mock */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2 rounded-xl border border-border/40 bg-card/50 p-4 h-40 flex items-end gap-1.5">
                    {[40, 65, 50, 80, 70, 90, 75, 85, 60, 95, 70, 88].map((h, i) => (
                      <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-chart-2/60 to-chart-2/20 animate-bar-grow" style={{ animationDelay: `${i * 0.1}s`, maxHeight: `${h}%` }} />
                    ))}
                  </div>
                  <div className="rounded-xl border border-border/40 bg-card/50 p-4 h-40 flex flex-col justify-center items-center">
                    <svg className="h-24 w-24 animate-donut-fill" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted/20" />
                      <circle cx="50" cy="50" r="40" fill="none" strokeWidth="8" className="text-chart-2" strokeDasharray="251.2" strokeDashoffset="75" strokeLinecap="round" transform="rotate(-90 50 50)" />
                      <circle cx="50" cy="50" r="40" fill="none" strokeWidth="8" className="text-safe" strokeDasharray="251.2" strokeDashoffset="188" strokeLinecap="round" transform="rotate(165 50 50)" />
                    </svg>
                    <div className="h-2 w-16 bg-muted/40 rounded mt-2" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Grid */}
        <section className="mt-24 sm:mt-32">
          <div id="features" className="text-center mb-12 scroll-mt-8">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Everything you need to{" "}
              <span className="text-chart-2">stay ahead</span>
            </h2>
            <p className="text-muted-foreground mt-3 max-w-lg mx-auto">
              From daily tracking to long-term planning — CashCurve handles it all.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {features.map((f) => (
              <div
                key={f.title}
                className="group rounded-2xl border bg-card/50 p-6 transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 hover:bg-card"
              >
                <div className={`h-11 w-11 rounded-xl ${f.bg} flex items-center justify-center mb-4`}>
                  <f.icon className={`h-5 w-5 ${f.color}`} />
                </div>
                <h3 className="text-base font-semibold mb-2">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Social proof / stats */}
        <section className="mt-24 sm:mt-32">
          <div className="rounded-2xl bg-gradient-to-r from-chart-2/10 via-safe/5 to-transparent border p-8 sm:p-12 text-center">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
              <div>
                <div className="text-3xl sm:text-4xl font-bold font-mono text-chart-2">12</div>
                <div className="text-sm text-muted-foreground mt-1">Dashboard Pages</div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-bold font-mono text-safe">AI</div>
                <div className="text-sm text-muted-foreground mt-1">Chat Assistant</div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-bold font-mono text-caution">0</div>
                <div className="text-sm text-muted-foreground mt-1">Data Sent to Servers</div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-bold font-mono text-chart-4">∞</div>
                <div className="text-sm text-muted-foreground mt-1">Scenarios to Model</div>
              </div>
            </div>
          </div>
        </section>

        {/* Free Financial Tools */}
        <section id="tools" className="mt-24 sm:mt-32 scroll-mt-8">
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm text-primary mb-4">
              <Calculator className="h-4 w-4" />
              Free Tools
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Financial{" "}
              <span className="bg-gradient-to-r from-chart-2 to-safe bg-clip-text text-transparent">Tools</span>
            </h2>
            <p className="text-muted-foreground mt-3 max-w-lg mx-auto">
              Quick, accurate calculators — no sign-up needed.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3 max-w-3xl mx-auto">
            {[
              {
                title: "EMI Calculator",
                description: "Calculate your monthly loan EMI, total interest, and repayment schedule.",
                href: "/tools/emi-calculator",
                color: "text-chart-2",
                bg: "bg-chart-2/15",
                border: "border-chart-2/20",
              },
              {
                title: "SIP Calculator",
                description: "See how systematic monthly investments grow over time with compounding.",
                href: "/tools/sip-calculator",
                color: "text-safe",
                bg: "bg-safe/15",
                border: "border-safe/20",
              },
              {
                title: "Compound Interest",
                description: "Watch your lump-sum grow — compare simple vs compound interest.",
                href: "/tools/compound-interest",
                color: "text-primary",
                bg: "bg-primary/15",
                border: "border-primary/20",
              },
              {
                title: "Rent vs Buy",
                description: "Should you rent or buy? Compare total costs and wealth over time.",
                href: "/tools/rent-vs-buy",
                color: "text-caution",
                bg: "bg-caution/15",
                border: "border-caution/20",
              },
              {
                title: "Prepay vs Invest",
                description: "Got extra cash? Find out the smarter move for your money.",
                href: "/tools/prepay-vs-invest",
                color: "text-risk",
                bg: "bg-risk/15",
                border: "border-risk/20",
              },
              {
                title: "SIP vs Lump Sum",
                description: "Compare investing all at once versus monthly SIP.",
                href: "/tools/sip-vs-lumpsum",
                color: "text-chart-4",
                bg: "bg-chart-4/15",
                border: "border-chart-4/20",
              },
            ].map((calc) => (
              <Link
                key={calc.href}
                href={calc.href}
                className={`group rounded-2xl border ${calc.border} ${calc.bg} p-6 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 hover:shadow-${calc.color}/10`}
              >
                <div className={`h-10 w-10 rounded-xl bg-background/80 flex items-center justify-center mb-3 shadow-sm`}>
                  <Calculator className={`h-5 w-5 ${calc.color}`} />
                </div>
                <h3 className="text-base font-semibold mb-1.5">{calc.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{calc.description}</p>
                <span className={`inline-flex items-center gap-1 mt-3 text-xs font-medium ${calc.color} group-hover:gap-2 transition-all`}>
                  Try it free <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mt-24 sm:mt-32 text-center pb-8">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-4">
            Ready to take control?
          </h2>
          <p className="text-muted-foreground mb-8 max-w-md mx-auto">
            No sign-up required. Your data stays on your device. Start in seconds.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-brand px-10 py-4 text-lg font-semibold text-white shadow-lg shadow-primary/25 transition-all hover:shadow-xl hover:shadow-primary/30 hover:scale-[1.02] active:scale-95"
          >
            Launch CashCurve <TrendingUp className="h-5 w-5" />
          </Link>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t py-6 text-center text-xs text-muted-foreground">
        <p>Crafted by <span className="font-medium text-foreground">Manime</span></p>
        <p className="mt-1">CashCurve — See tomorrow&apos;s money, today.</p>
      </footer>
    </div>
  );
}
