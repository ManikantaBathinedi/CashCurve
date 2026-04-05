"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { useData } from "@/lib/store";
import { askAdvisor, type AdvisorResponse, type FinancialContext } from "@/lib/financial-advisor";
import { askAi, buildFinancialSnapshot, type AiChatMessage } from "@/lib/ai-advisor";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  Trash2,
  Brain,
  Zap,
  Loader2,
  Settings,
  ArrowRight,
} from "lucide-react";

/** Lightweight MD→HTML for chat bubbles (headers, bold, bullets, numbered lists) */
function renderMarkdown(md: string): string {
  const escaped = md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const lines = escaped.split("\n");
  const html: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) { html.push("</ul>"); inUl = false; }
    if (inOl) { html.push("</ol>"); inOl = false; }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();

    // Headers
    if (/^#{1,3}\s/.test(line)) {
      closeLists();
      const text = line.replace(/^#{1,3}\s+/, "");
      html.push(`<p class="font-semibold mt-2 mb-0.5">${applyInline(text)}</p>`);
      continue;
    }

    // Unordered list: - or • or *
    const ulMatch = line.match(/^\s*[-•*]\s+(.*)/);
    if (ulMatch) {
      if (inOl) { html.push("</ol>"); inOl = false; }
      if (!inUl) { html.push('<ul class="list-disc pl-4 space-y-0.5">'); inUl = true; }
      html.push(`<li>${applyInline(ulMatch[1])}</li>`);
      continue;
    }

    // Ordered list: 1. 2. etc.
    const olMatch = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (olMatch) {
      if (inUl) { html.push("</ul>"); inUl = false; }
      if (!inOl) { html.push('<ol class="list-decimal pl-4 space-y-0.5">'); inOl = true; }
      html.push(`<li>${applyInline(olMatch[1])}</li>`);
      continue;
    }

    // Blank line
    if (!line.trim()) {
      closeLists();
      html.push('<div class="h-1.5"></div>');
      continue;
    }

    // Normal paragraph
    closeLists();
    html.push(`<p>${applyInline(line)}</p>`);
  }

  closeLists();
  return html.join("\n");
}

function applyInline(text: string): string {
  return text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  verdict?: AdvisorResponse["verdict"];
  tip?: string;
  isAi?: boolean;
}

const SUGGESTIONS = [
  "Can I buy a new watch for ₹5,000?",
  "When can I afford a car for ₹1,50,000?",
  "How much can I spend this month?",
  "How am I doing financially?",
  "Where does my money go?",
  "Will I be okay by month end?",
  "How much more do I need for a bike worth ₹80,000?",
  "Can I afford an EMI of ₹5,000?",
];

const verdictIcon: Record<string, typeof CheckCircle2> = {
  yes: CheckCircle2,
  no: XCircle,
  maybe: AlertTriangle,
  info: Info,
};

const verdictColor: Record<string, string> = {
  yes: "text-safe",
  no: "text-risk",
  maybe: "text-caution",
  info: "text-chart-2",
};

const verdictBg: Record<string, string> = {
  yes: "bg-safe/10 border-safe/20",
  no: "bg-risk/10 border-risk/20",
  maybe: "bg-caution/10 border-caution/20",
  info: "bg-chart-2/10 border-chart-2/20",
};

export default function AskPage() {
  const {
    accounts,
    transactions,
    spendableBalance,
    liquidBalance,
    totalNetWorth,
    avgMonthlyExpenses,
    currentMonthExpenses,
    currentMonthIncome,
    currentMonthNet,
    lastMonthExpenses,
    lastMonthIncome,
    savingsRate,
    runwayMonths,
    financialScore,
    forecast,
    recurringTotal,
    recurringCount,
    recurringTemplates,
    upcomingBills7Days,
    dailyAvgSpend,
    currency,
    expectedMonthlyIncome,
    categoryBreakdown,
    goals,
    loans,
    investments,
    budgets,
    monthlySnapshots,
    aiSettings,
    updateAiSettings,
  } = useData();

  const aiActive = aiSettings.enabled;

  const enableAi = () => updateAiSettings({ ...aiSettings, enabled: true });

  const financialContext: FinancialContext = {
    spendableBalance,
    liquidBalance,
    totalNetWorth,
    avgMonthlyExpenses,
    avgMonthlyIncome: expectedMonthlyIncome,
    currentMonthExpenses,
    currentMonthIncome,
    currentMonthNet,
    lastMonthExpenses,
    lastMonthIncome,
    savingsRate,
    runwayMonths,
    financialScore,
    forecast: {
      daysUntilRisk: forecast.daysUntilRisk,
      lowestBalance: forecast.lowestBalance,
      lowestDateLabel: forecast.lowestDateLabel,
      endOfMonthBalance: forecast.endOfMonthBalance,
      bufferStatus: forecast.bufferStatus,
      safeUntilLabel: forecast.safeUntilLabel,
    },
    recurringTotal,
    recurringCount,
    upcomingBills7Days,
    dailyAvgSpend,
    currencySymbol: currency.symbol,
    categoryBreakdown: categoryBreakdown.map((c) => ({ name: c.name, value: c.value, pct: c.pct })),
    goals: goals.map((g) => ({ name: g.name, targetAmount: g.targetAmount, currentAmount: g.currentAmount, monthlyContribution: g.monthlyContribution })),
    loans: loans.map((l) => ({ name: l.name, outstandingBalance: l.outstandingBalance, emiAmount: l.emiAmount })),
  };

  const CHAT_STORAGE_KEY = "cashcurve-chat-history";
  const AI_HISTORY_KEY = "cashcurve-ai-history";

  // Load persisted chat on mount
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const stored = localStorage.getItem(CHAT_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  });
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const aiHistoryRef = useRef<AiChatMessage[]>(
    typeof window !== "undefined"
      ? (() => { try { const s = localStorage.getItem(AI_HISTORY_KEY); return s ? JSON.parse(s) : []; } catch { return []; } })()
      : []
  );

  // Persist chat messages to localStorage
  useEffect(() => {
    try { localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages)); } catch {}
  }, [messages]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleSend = useCallback(
    async (text?: string) => {
      const question = (text ?? input).trim();
      if (!question || loading) return;

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        text: question,
      };

      setMessages((prev) => [...prev, userMsg]);
      setInput("");

      if (aiActive) {
        // AI mode
        setLoading(true);

        const snapshot = buildFinancialSnapshot({
          currencySymbol: currency.symbol,
          accounts: accounts.map((a) => ({ name: a.name, type: a.type, balance: a.balance })),
          recentTransactions: transactions
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 15)
            .map((t) => ({
              date: t.date,
              description: t.description,
              category: t.category,
              amount: t.amount,
              accountName: accounts.find((a) => a.id === t.accountId)?.name ?? "Unknown",
            })),
          goals: goals.map((g) => ({ name: g.name, targetAmount: g.targetAmount, currentAmount: g.currentAmount, monthlyContribution: g.monthlyContribution })),
          loans: loans.map((l) => ({ name: l.name, outstandingBalance: l.outstandingBalance, emiAmount: l.emiAmount })),
          investments: investments.map((i) => ({ name: i.name, assetClass: i.assetClass, units: i.units, buyPrice: i.buyPrice, currentPrice: i.currentPrice })),
          recurringBills: recurringTemplates.map((t) => ({ name: t.description, amount: t.amount, dayOfMonth: t.dayOfMonth, category: t.category })),
          budgets: Object.entries(budgets).map(([category, limit]) => ({ category, limit })),
          categoryBreakdown: categoryBreakdown.map((c) => ({ name: c.name, value: c.value, pct: c.pct })),
          monthlySnapshots: monthlySnapshots.map((m) => ({ label: m.label, income: m.income, expenses: m.expenses })),
          spendableBalance,
          liquidBalance,
          totalNetWorth,
          avgMonthlyExpenses,
          avgMonthlyIncome: expectedMonthlyIncome,
          currentMonthExpenses,
          currentMonthIncome,
          currentMonthNet,
          lastMonthExpenses,
          lastMonthIncome,
          savingsRate,
          runwayMonths,
          financialScore,
          dailyAvgSpend,
          recurringTotal,
          recurringCount,
          upcomingBills7Days,
          forecast: {
            daysUntilRisk: forecast.daysUntilRisk,
            lowestBalance: forecast.lowestBalance,
            lowestDateLabel: forecast.lowestDateLabel,
            endOfMonthBalance: forecast.endOfMonthBalance,
            bufferStatus: forecast.bufferStatus,
            safeUntilLabel: forecast.safeUntilLabel,
          },
        });

        const result = await askAi(question, snapshot, aiHistoryRef.current);

        if (result.error) {
          // AI failed — fall back to rule-based engine so user still gets an answer
          const fallback = askAdvisor(question, financialContext);
          setMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              text: fallback.answer,
              verdict: fallback.verdict,
              tip: `⚠️ AI unavailable (${result.error}) — answered using the built-in advisor.`,
            },
          ]);
        } else {
          aiHistoryRef.current = [
            ...aiHistoryRef.current,
            { role: "user", text: question },
            { role: "assistant", text: result.answer },
          ];
          try { localStorage.setItem(AI_HISTORY_KEY, JSON.stringify(aiHistoryRef.current)); } catch {}

          setMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              text: result.answer,
              verdict: "info" as const,
              isAi: true,
            },
          ]);
        }

        setLoading(false);
      } else {
        // Rule-based mode
        const response = askAdvisor(question, financialContext);
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: response.answer,
            verdict: response.verdict,
            tip: response.tip,
          },
        ]);
      }

      inputRef.current?.focus();
    },
    [input, loading, aiActive, financialContext, currency.symbol, accounts, transactions, goals, loans, investments, recurringTemplates, budgets, categoryBreakdown, monthlySnapshots, spendableBalance, liquidBalance, totalNetWorth, avgMonthlyExpenses, expectedMonthlyIncome, currentMonthExpenses, currentMonthIncome, currentMonthNet, lastMonthExpenses, lastMonthIncome, savingsRate, runwayMonths, financialScore, dailyAvgSpend, recurringTotal, recurringCount, upcomingBills7Days, forecast]
  );

  const handleClear = () => {
    setMessages([]);
    aiHistoryRef.current = [];
    try {
      localStorage.removeItem(CHAT_STORAGE_KEY);
      localStorage.removeItem(AI_HISTORY_KEY);
    } catch {}
  };

  return (
    <StaggerContainer className="space-y-6">
      <StaggerItem>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-primary" />
              Ask CashCurve
            </h1>
            <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1.5">
              {aiActive ? (
                <>
                  <Brain className="h-3.5 w-3.5 text-primary" />
                  AI-powered — ask anything about your finances naturally.
                </>
              ) : (
                <>
                  <Zap className="h-3.5 w-3.5" />
                  Ask anything about your money in plain English.
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {aiActive && (
              <span className="text-[11px] px-2 py-1 rounded-full bg-primary/10 text-primary font-medium flex items-center gap-1">
                <Brain className="h-3 w-3" /> AI
              </span>
            )}
            {messages.length > 0 && (
              <Button variant="ghost" size="sm" onClick={handleClear} className="text-muted-foreground">
                <Trash2 className="h-4 w-4 mr-1.5" />
                Clear
              </Button>
            )}
          </div>
        </div>
      </StaggerItem>

      {/* AI promo banner when AI is off */}
      {!aiActive && (
        <StaggerItem>
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center gap-4">
            <div className="h-10 w-10 rounded-lg bg-primary/15 flex items-center justify-center shrink-0">
              <Brain className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">Unlock AI-Powered Advice</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Get personalized, conversational answers grounded in your real financial data.
              </p>
            </div>
            <Button size="sm" onClick={enableAi} className="shrink-0 gap-1.5">
              <Brain className="h-3.5 w-3.5" /> Enable AI
            </Button>
          </div>
        </StaggerItem>
      )}

      {/* Chat area */}
      <StaggerItem>
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div ref={scrollRef} className="h-[calc(100vh-320px)] min-h-[400px] overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    {aiActive ? <Brain className="h-8 w-8 text-primary" /> : <MessageCircle className="h-8 w-8 text-primary" />}
                  </div>
                  <h2 className="text-lg font-semibold mb-1">
                    {aiActive ? "Your AI financial advisor is ready" : "What's on your mind?"}
                  </h2>
                  <p className="text-sm text-muted-foreground mb-6 max-w-sm">
                    {aiActive
                      ? "I understand your accounts, goals, loans, investments & transactions. Ask me anything — I'll crunch the numbers for you."
                      : "Ask about spending, affordability, goals, or any money question. Try a suggestion below to get started."}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => handleSend(s)}
                        className="text-xs px-3 py-2 rounded-full border border-foreground/10 bg-foreground/5 hover:bg-foreground/10 transition-colors text-left"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {msg.role === "user" ? (
                        <div className="max-w-[80%] rounded-2xl rounded-br-md bg-primary text-primary-foreground px-4 py-2.5 text-sm">
                          {msg.text}
                        </div>
                      ) : (
                        <div className={`max-w-[85%] space-y-2`}>
                          <div className={`rounded-2xl rounded-bl-md border px-4 py-3 text-sm ${msg.isAi ? "bg-primary/5 border-primary/20" : verdictBg[msg.verdict ?? "info"]}`}>
                            <div className="flex items-start gap-2">
                              {msg.isAi ? (
                                <Brain className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                              ) : msg.verdict ? (() => {
                                const Icon = verdictIcon[msg.verdict];
                                return <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${verdictColor[msg.verdict]}`} />;
                              })() : null}
                              <div className="space-y-1.5 min-w-0">
                                <div className="leading-relaxed prose-sm" dangerouslySetInnerHTML={{
                                  __html: renderMarkdown(msg.text),
                                }} />
                              </div>
                            </div>
                          </div>
                          {msg.tip && (
                            <div className="text-xs text-muted-foreground px-2 flex items-start gap-1.5">
                              <Info className="h-3 w-3 mt-0.5 shrink-0" />
                              {msg.tip}
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  ))}
                  {loading && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-start"
                    >
                      <div className="rounded-2xl rounded-bl-md border border-primary/20 bg-primary/5 px-4 py-3 text-sm flex items-center gap-2 text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        Thinking...
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              )}
            </div>

            {/* Input area */}
            <div className="border-t bg-muted/30 p-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex gap-2"
              >
                <Input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={aiActive ? "Ask anything about your finances..." : "e.g. Can I buy a new phone for ₹25,000?"}
                  className="flex-1 bg-background"
                  autoFocus
                  disabled={loading}
                />
                <Button type="submit" size="icon" disabled={!input.trim() || loading} className="shrink-0">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>
      </StaggerItem>
    </StaggerContainer>
  );
}
