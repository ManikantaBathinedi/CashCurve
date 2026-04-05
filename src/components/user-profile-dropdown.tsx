"use client";

import { useState, useRef } from "react";
import { useData, hasArchivedData, restoreArchivedData } from "@/lib/store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  User,
  LogIn,
  LogOut,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  HelpCircle,
  Info,
  BarChart3,
  TrendingUp,
  Target,
  Wallet,
  Bell,
  Shield,
  Sparkles,
  ArrowRight,
  Landmark,
  Brain,
  MessageSquarePlus,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FeedbackDialog } from "@/components/feedback-dialog";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function UserProfileDropdown() {
  const { userProfile, setUserProfile, logout, exportAllData, importAllData } = useData();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [importStatus, setImportStatus] = useState<"idle" | "success" | "error">("idle");
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loginFoundArchive, setLoginFoundArchive] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setUserProfile({ name: name.trim(), email: email.trim(), createdAt: new Date().toISOString() });
    setLoginOpen(false);
    setName("");
    setEmail("");
    setLoginFoundArchive(false);
  }

  function handleLoginNameChange(value: string) {
    setName(value);
    setLoginFoundArchive(false);
    if (value.trim().length >= 2) {
      setLoginFoundArchive(hasArchivedData(value));
    }
  }

  function handleLoginRestore() {
    if (!name.trim()) return;
    if (restoreArchivedData(name)) {
      window.location.reload();
    }
  }

  function handleExport() {
    const json = exportAllData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cashcurve-backup-${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    try { localStorage.setItem("cashcurve-exported", Date.now().toString()); } catch {}
  }

  function handleImportClick() {
    fileInputRef.current?.click();
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const ok = importAllData(text);
      setImportStatus(ok ? "success" : "error");
      setTimeout(() => setImportStatus("idle"), 3000);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function openSignOut() {
    setDropdownOpen(false);
    setTimeout(() => setSignOutOpen(true), 150);
  }

  function handleSignOutWithBackup() {
    handleExport();
    // Small delay so download starts before page reloads
    setTimeout(() => logout(), 500);
  }

  function openSignIn() {
    setDropdownOpen(false);
    setTimeout(() => setLoginOpen(true), 150);
  }

  function openEditProfile() {
    if (userProfile) {
      setName(userProfile.name);
      setEmail(userProfile.email || "");
    }
    setDropdownOpen(false);
    setTimeout(() => setEditProfileOpen(true), 150);
  }

  function handleEditProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setUserProfile({ ...userProfile!, name: name.trim(), email: email.trim() });
    setEditProfileOpen(false);
    setName("");
    setEmail("");
  }

  function openHelp() {
    setDropdownOpen(false);
    setTimeout(() => setHelpOpen(true), 150);
  }

  function openAbout() {
    setDropdownOpen(false);
    setTimeout(() => setAboutOpen(true), 150);
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleImportFile}
      />

      <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
        <DropdownMenuTrigger className="flex items-center justify-center rounded-full transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-9 w-9">
          <Avatar size="sm">
            <AvatarFallback className="bg-primary/15 text-primary text-[10px] font-semibold">
              {userProfile ? getInitials(userProfile.name) : <User className="h-3 w-3" />}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>

        <DropdownMenuContent side="bottom" align="end" sideOffset={8} className="w-56">
          {userProfile && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuLabel>
                  <div>
                    <p className="text-sm font-medium">{userProfile.name}</p>
                    {userProfile.email && (
                      <p className="text-xs text-muted-foreground font-normal">{userProfile.email}</p>
                    )}
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}

          <DropdownMenuGroup>
            {userProfile && (
              <DropdownMenuItem onClick={openEditProfile}>
                <Pencil className="h-4 w-4 mr-2" />
                Edit Profile
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={handleExport}>
              <Download className="h-4 w-4 mr-2" />
              Export Data
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleImportClick}>
              <Upload className="h-4 w-4 mr-2" />
              Import Data
              {importStatus === "success" && <CheckCircle2 className="h-3.5 w-3.5 ml-auto text-safe" />}
              {importStatus === "error" && <AlertTriangle className="h-3.5 w-3.5 ml-auto text-risk" />}
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem onClick={openHelp}>
              <HelpCircle className="h-4 w-4 mr-2" />
              Help & Guide
            </DropdownMenuItem>
            <DropdownMenuItem onClick={openAbout}>
              <Info className="h-4 w-4 mr-2" />
              About CashCurve
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { setDropdownOpen(false); setTimeout(() => setFeedbackOpen(true), 150); }}>
              <MessageSquarePlus className="h-4 w-4 mr-2" />
              Send Feedback
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          {userProfile ? (
            <DropdownMenuItem onClick={openSignOut} variant="destructive">
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={openSignIn}>
              <LogIn className="h-4 w-4 mr-2" />
              Sign In
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Edit profile dialog */}
      <Dialog open={editProfileOpen} onOpenChange={setEditProfileOpen}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Edit Profile</DialogTitle>
            <DialogDescription>
              Update your name and email. All data stays on your device.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditProfile} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Name <span className="text-risk">*</span></label>
              <Input
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Email <span className="text-muted-foreground text-xs">(optional)</span></label>
              <Input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditProfileOpen(false)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Help & Guide dialog */}
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="sm:max-w-[520px] max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-chart-2" />
              Help & Guide
            </DialogTitle>
            <DialogDescription>
              Everything you need to know to get the most out of CashCurve.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="flex-1 -mx-6 px-6">
            <div className="space-y-5 pb-2">
              {[
                {
                  icon: Wallet,
                  color: "text-chart-2",
                  bg: "bg-chart-2/10",
                  title: "Track Your Money",
                  steps: [
                    "Use the + button (bottom-right) to quickly add income or expenses.",
                    "Categorize each transaction — CashCurve auto-detects anomalies if spending is unusual.",
                    "Import bank statements via CSV from Settings > Data & Security.",
                  ],
                },
                {
                  icon: BarChart3,
                  color: "text-caution",
                  bg: "bg-caution/10",
                  title: "Understand Your Spending",
                  steps: [
                    "\"Where Money Goes\" breaks down spending by category with charts.",
                    "Anomaly badges flag transactions that are unusually high for that category.",
                    "Use time range filters (7d / 30d / 90d / 1y) to zoom in or out.",
                  ],
                },
                {
                  icon: TrendingUp,
                  color: "text-safe",
                  bg: "bg-safe/10",
                  title: "Forecast & Plan",
                  steps: [
                    "\"Income & Flow\" shows a 30-day cash-flow forecast based on your patterns.",
                    "Set your expected monthly income in Settings so forecasting works even before you log salary.",
                    "The Overview page shows a quick financial health snapshot with alerts.",
                  ],
                },
                {
                  icon: Target,
                  color: "text-chart-4",
                  bg: "bg-chart-4/10",
                  title: "Set & Track Goals",
                  steps: [
                    "Create savings goals with a target amount and deadline.",
                    "Log contributions towards each goal to track progress.",
                    "\"Almost there!\" badges appear when you're close to finishing.",
                  ],
                },
                {
                  icon: Landmark,
                  color: "text-caution",
                  bg: "bg-caution/10",
                  title: "Manage Loans",
                  steps: [
                    "Add home, car, personal, or education loans with EMI details.",
                    "View amortization schedules showing principal vs interest over time.",
                    "Simulate early payoffs to see how much interest you can save.",
                    "Loan balances are included in your Total Net Worth calculation.",
                  ],
                },
                {
                  icon: Sparkles,
                  color: "text-chart-5",
                  bg: "bg-chart-5/10",
                  title: "What If Simulator",
                  steps: [
                    "Model financial scenarios — \"What if I cut subscriptions by 50%?\"",
                    "Compare projected savings across different strategies.",
                    "Risk indicators warn you if a scenario puts you in the red.",
                  ],
                },
                {
                  icon: Brain,
                  color: "text-primary",
                  bg: "bg-primary/10",
                  title: "Ask CashCurve — AI Advisor",
                  steps: [
                    "Chat naturally — \"Can I afford a ₹50,000 phone?\" or \"How am I doing financially?\"",
                    "AI is grounded to YOUR data — it reads your accounts, transactions, goals, loans & investments in real-time.",
                    "Enable AI in Settings > AI Assistant. Works with Azure OpenAI (GPT-4o mini).",
                    "When AI is off, a built-in rule engine still answers common questions using your data.",
                  ],
                },
                {
                  icon: Bell,
                  color: "text-risk",
                  bg: "bg-risk/10",
                  title: "Stay Informed",
                  steps: [
                    "Inbox shows proactive alerts — overspending warnings, goal nudges, weekly summaries.",
                    "Enable daily reminders in Settings to build a logging habit.",
                    "Use ⌘K (or Ctrl+K) to quickly search and navigate anywhere.",
                  ],
                },
              ].map((section) => (
                <div key={section.title} className="rounded-xl border p-4 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className={`h-8 w-8 rounded-lg ${section.bg} flex items-center justify-center shrink-0`}>
                      <section.icon className={`h-4 w-4 ${section.color}`} />
                    </div>
                    <h3 className="text-sm font-semibold">{section.title}</h3>
                  </div>
                  <ul className="space-y-1.5 pl-[42px]">
                    {section.steps.map((step, i) => (
                      <li key={i} className="text-xs text-muted-foreground leading-relaxed flex gap-2">
                        <ArrowRight className="h-3 w-3 mt-0.5 shrink-0 text-muted-foreground/50" />
                        {step}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="rounded-xl border border-chart-2/20 bg-chart-2/5 p-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">Tip:</strong> Press <kbd className="rounded border bg-muted px-1 py-0.5 text-[10px] font-mono">⌘K</kbd> anytime to open the command palette for quick navigation, or use the floating <strong>+</strong> button to add transactions instantly.
                </p>
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* About dialog */}
      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader className="items-center text-center">
            <img src="/logo.png" alt="CashCurve" className="h-14 w-14 rounded-2xl mx-auto mb-2" />
            <DialogTitle className="text-xl">CashCurve</DialogTitle>
            <DialogDescription className="text-center">
              See tomorrow&apos;s money, today.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Version 1.0.0</p>
            </div>

            <div className="rounded-xl border p-4 space-y-3">
              <p className="text-sm text-muted-foreground leading-relaxed">
                CashCurve is a personal financial foresight app that helps you track spending, forecast cash flow, set savings goals, and make smarter money decisions — all without ever leaving your browser.
              </p>
              <div className="space-y-2">
                {[
                  { icon: Shield, label: "100% local — your data never leaves your device" },
                  { icon: TrendingUp, label: "30-day forecast on your Salary Account" },
                  { icon: Wallet, label: "Liquid & Total Net Worth with full breakdown" },
                  { icon: Target, label: "Savings goals with progress tracking" },
                  { icon: BarChart3, label: "Spending analytics with anomaly detection" },
                  { icon: Sparkles, label: "What-If scenario simulator" },
                  { icon: Brain, label: "AI-powered financial advisor — ask questions in plain English" },
                ].map((feat) => (
                  <div key={feat.label} className="flex items-center gap-2.5 text-xs text-muted-foreground">
                    <feat.icon className="h-3.5 w-3.5 text-chart-2 shrink-0" />
                    {feat.label}
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center space-y-1">
              <p className="text-xs text-muted-foreground">
                Crafted by <span className="font-semibold text-foreground">Manime</span>
              </p>
              <p className="text-xs text-muted-foreground/60">
                Built with Next.js, Tailwind CSS & Recharts.
              </p>
              <p className="text-xs text-muted-foreground/60">
                No server. No cloud. No tracking. Just your finances.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Feedback dialog */}
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />

      {/* Login dialog */}
      <Dialog open={loginOpen} onOpenChange={(open) => { setLoginOpen(open); if (!open) { setLoginFoundArchive(false); } }}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Sign In</DialogTitle>
            <DialogDescription>
              Enter your name to sign in. If you&apos;ve used CashCurve before on this browser, your data will be found automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleLogin} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Name <span className="text-risk">*</span></label>
              <Input
                placeholder="Your name"
                value={name}
                onChange={(e) => handleLoginNameChange(e.target.value)}
                required
                autoFocus
              />
            </div>
            {loginFoundArchive && (
              <div className="rounded-xl border border-safe/30 bg-safe/10 p-3">
                <p className="text-sm font-medium mb-1">Welcome back! 👋</p>
                <p className="text-xs text-muted-foreground mb-2.5">
                  We found your previously saved data.
                </p>
                <Button type="button" size="sm" onClick={handleLoginRestore} className="gap-1.5 w-full">
                  Restore My Data
                </Button>
              </div>
            )}
            {!loginFoundArchive && (
              <>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Email <span className="text-muted-foreground text-xs">(optional)</span></label>
                  <Input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setLoginOpen(false)}>Cancel</Button>
                  <Button type="submit">Create Profile</Button>
                </div>
              </>
            )}
          </form>
        </DialogContent>
      </Dialog>

      {/* Sign Out confirmation dialog */}
      <Dialog open={signOutOpen} onOpenChange={setSignOutOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Sign Out</DialogTitle>
            <DialogDescription>
              Your data is saved in this browser. Would you like to download a backup before signing out?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <Button onClick={handleSignOutWithBackup} className="w-full gap-2">
              <Download className="h-4 w-4" /> Download Backup & Sign Out
            </Button>
            <Button variant="outline" onClick={() => logout()} className="w-full gap-2">
              <LogOut className="h-4 w-4" /> Sign Out Without Backup
            </Button>
            <Button variant="ghost" onClick={() => setSignOutOpen(false)} className="w-full">
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
