"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AnimatedNumber } from "@/components/animated-number";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { AddGoalDialog } from "@/components/add-goal-dialog";
import { EditGoalDialog } from "@/components/edit-goal-dialog";
import { ConfirmDeleteDialog, useConfirmDelete } from "@/components/confirm-delete-dialog";
import { useData } from "@/lib/store";
import { generateChallenges, type Challenge } from "@/lib/challenges";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target,
  Plane,
  Laptop,
  Plus,
  TrendingUp,
  CalendarDays,
  CheckCircle2,
  Car,
  GraduationCap,
  Heart,
  Briefcase,
  Gem,
  Home,
  Trash2,
  Pencil,
  Trophy,
  Sparkles,
  PartyPopper,
  Flame,
  ShieldCheck,
  Gauge,
  PiggyBank,
  Wallet,
  HeartPulse,
  Scissors,
  Zap,
  Lightbulb,
} from "lucide-react";

const iconMap: Record<string, typeof Target> = {
  Target,
  Plane,
  Laptop,
  CheckCircle2,
  Car,
  GraduationCap,
  Heart,
  Briefcase,
  Gem,
  Home,
};

const colorMap: Record<string, {
  border: string; bg: string; bgLight: string; text: string;
  shadow: string; orb: string; badge: string; glow: string;
  cardBg: string; progressTrack: string;
}> = {
  safe: {
    border: "border-safe/40", bg: "bg-safe", bgLight: "bg-safe/30",
    text: "text-safe", shadow: "hover:shadow-safe/10", orb: "bg-safe/20",
    badge: "border-safe/40 bg-safe/25 text-safe font-semibold", glow: "shadow-safe/25",
    cardBg: "bg-gradient-to-br from-safe/20 to-safe/[0.06]",
    progressTrack: "bg-safe/30",
  },
  "chart-2": {
    border: "border-chart-2/40", bg: "bg-chart-2", bgLight: "bg-chart-2/30",
    text: "text-chart-2", shadow: "hover:shadow-chart-2/10", orb: "bg-chart-2/20",
    badge: "border-chart-2/40 bg-chart-2/25 text-chart-2 font-semibold", glow: "shadow-chart-2/25",
    cardBg: "bg-gradient-to-br from-chart-2/20 to-chart-2/[0.06]",
    progressTrack: "bg-chart-2/30",
  },
  "chart-4": {
    border: "border-chart-4/40", bg: "bg-chart-4", bgLight: "bg-chart-4/30",
    text: "text-chart-4", shadow: "hover:shadow-chart-4/10", orb: "bg-chart-4/20",
    badge: "border-chart-4/40 bg-chart-4/25 text-chart-4 font-semibold", glow: "shadow-chart-4/25",
    cardBg: "bg-gradient-to-br from-chart-4/20 to-chart-4/[0.06]",
    progressTrack: "bg-chart-4/30",
  },
  caution: {
    border: "border-caution/40", bg: "bg-caution", bgLight: "bg-caution/30",
    text: "text-caution", shadow: "hover:shadow-caution/10", orb: "bg-caution/20",
    badge: "border-caution/40 bg-caution/25 text-caution font-semibold", glow: "shadow-caution/25",
    cardBg: "bg-gradient-to-br from-caution/20 to-caution/[0.06]",
    progressTrack: "bg-caution/30",
  },
  risk: {
    border: "border-risk/40", bg: "bg-risk", bgLight: "bg-risk/30",
    text: "text-risk", shadow: "hover:shadow-risk/10", orb: "bg-risk/20",
    badge: "border-risk/40 bg-risk/25 text-risk font-semibold", glow: "shadow-risk/25",
    cardBg: "bg-gradient-to-br from-risk/20 to-risk/[0.06]",
    progressTrack: "bg-risk/30",
  },
};

/* ── Confetti burst component ── */
function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null;
  const particles = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * 360;
    const distance = 60 + Math.random() * 40;
    const colors = ["#10b981", "#6366f1", "#f59e0b", "#ec4899", "#06b6d4", "#8b5cf6"];
    const color = colors[i % colors.length];
    return { angle, distance, color, delay: Math.random() * 0.2, size: 4 + Math.random() * 4 };
  });
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
      {particles.map((p, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full"
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            top: "50%",
            left: "50%",
          }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{
            x: Math.cos((p.angle * Math.PI) / 180) * p.distance,
            y: Math.sin((p.angle * Math.PI) / 180) * p.distance,
            opacity: 0,
            scale: 0,
          }}
          transition={{ duration: 1, delay: p.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

/* ── Contribute input with custom amount ── */
function ContributeInput({
  goalId,
  defaultAmount,
  currencySymbol,
}: {
  goalId: string;
  defaultAmount: number;
  currencySymbol: string;
}) {
  const { contributeToGoal } = useData();
  const [amount, setAmount] = useState(defaultAmount.toString());
  const inputRef = useRef<HTMLInputElement>(null);

  function handleContribute() {
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) return;
    contributeToGoal(goalId, val);
    setAmount(defaultAmount.toString());
  }

  return (
    <div className="flex gap-1.5">
      <div className="relative flex-1">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-mono">
          {currencySymbol}
        </span>
        <Input
          ref={inputRef}
          type="number"
          min="1"
          step="1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleContribute()}
          className="h-8 pl-6 pr-2 text-xs font-mono"
        />
      </div>
      <Button
        variant="outline"
        size="sm"
        className="h-8 text-xs shrink-0 gap-1"
        onClick={handleContribute}
      >
        <Plus className="h-3 w-3" />
        Add
      </Button>
    </div>
  );
}

export default function GoalsPage() {
  const { goals, contributeToGoal, deleteGoal, currency, transactions, avgMonthlyExpenses, savingsRate, healthBreakdown } = useData();
  const [tab, setTab] = useState<"goals" | "challenges">("goals");
  const [justCompleted, setJustCompleted] = useState<Set<string>>(new Set());
  const prevGoals = useRef<Map<string, number>>(new Map());
  const { state: delState, confirmDelete, close: closeDelete } = useConfirmDelete();

  const sym = currency.symbol;

  // Detect newly completed goals for confetti
  useEffect(() => {
    goals.forEach((g) => {
      const prev = prevGoals.current.get(g.id);
      const wasComplete = prev !== undefined && prev >= g.targetAmount;
      const isComplete = g.currentAmount >= g.targetAmount;
      if (isComplete && !wasComplete && prev !== undefined) {
        setJustCompleted((s) => new Set(s).add(g.id));
        setTimeout(() => {
          setJustCompleted((s) => {
            const next = new Set(s);
            next.delete(g.id);
            return next;
          });
        }, 2500);
      }
    });
    const map = new Map<string, number>();
    goals.forEach((g) => map.set(g.id, g.currentAmount));
    prevGoals.current = map;
  }, [goals]);

  const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const overallPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
  const completedCount = goals.filter((g) => g.currentAmount >= g.targetAmount).length;

  const challenges = useMemo(
    () => generateChallenges(transactions, sym, avgMonthlyExpenses, savingsRate, healthBreakdown.total),
    [transactions, sym, avgMonthlyExpenses, savingsRate, healthBreakdown.total]
  );
  const completedChallenges = challenges.filter((c) => c.status === "completed").length;

  const challengeIconMap: Record<string, typeof Target> = {
    ShieldCheck, Gauge, PiggyBank, Wallet, HeartPulse, Scissors, Flame, Zap, Target,
  };

  return (
    <StaggerContainer className="space-y-8">
      <StaggerItem>
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Goals</h1>
            <p className="text-muted-foreground mt-1">
              Track savings goals with forecasted completion dates.
            </p>
          </div>
          <AddGoalDialog />
        </div>
      </StaggerItem>

      {/* Tab toggle */}
      <StaggerItem>
        <div className="flex rounded-lg border border-border/50 bg-muted/30 p-0.5 gap-0.5 w-fit" role="tablist">
          {([["goals", "Goals", Target], ["challenges", "Challenges", Flame]] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md transition-all ${
                tab === key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              {key === "challenges" && completedChallenges > 0 && (
                <span className="ml-1 h-4 min-w-4 rounded-full bg-safe text-[10px] font-bold text-white flex items-center justify-center px-1">
                  {completedChallenges}
                </span>
              )}
            </button>
          ))}
        </div>
      </StaggerItem>

      {tab === "goals" && (
      <>

      {/* Overall Progress */}
      <StaggerItem>
        <Card className="bg-gradient-to-r from-safe/15 via-chart-2/8 to-chart-4/15 border-safe/20 transition-all duration-300 hover:shadow-lg">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">
                  Overall Progress
                </p>
                <p className="text-3xl font-bold font-mono mt-1">
                  {sym}<AnimatedNumber value={totalSaved} /> 
                  <span className="text-lg text-muted-foreground font-normal">
                    {" "}/ {sym}{totalTarget.toLocaleString()}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-4">
                {completedCount > 0 && (
                  <div className="flex items-center gap-1.5 text-safe">
                    <Trophy className="h-4 w-4" />
                    <span className="text-sm font-medium">{completedCount} completed</span>
                  </div>
                )}
                <div className="text-right">
                  <p className="text-2xl font-bold font-mono">
                    <AnimatedNumber value={overallPct} suffix="%" />
                  </p>
                  <p className="text-xs text-muted-foreground">complete</p>
                </div>
              </div>
            </div>
            <div className="mt-4 h-3 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-safe via-chart-2 to-chart-4 transition-all duration-1000"
                style={{ width: `${overallPct}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Goal Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {goals.map((goal) => {
          const pct = Math.round((goal.currentAmount / goal.targetAmount) * 100);
          const isComplete = pct >= 100;
          const isNearing = pct >= 75 && pct < 100;
          const colors = colorMap[goal.color] ?? colorMap.safe;
          const GoalIcon = iconMap[goal.icon] ?? Target;
          const eta = goal.targetDate
            ? new Date(goal.targetDate).toLocaleDateString("en-US", {
                month: "short",
                year: "numeric",
              })
            : null;
          const showConfetti = justCompleted.has(goal.id);

          return (
            <StaggerItem key={goal.id}>
              <Card
                className={`relative overflow-hidden border-l-4 ${colors.border} ${colors.cardBg} transition-all duration-300 hover:-translate-y-0.5 ${
                  isComplete
                    ? `shadow-lg ${colors.glow} ring-1 ring-safe/20`
                    : isNearing
                    ? `hover:shadow-lg ${colors.shadow} ring-1 ring-chart-2/10`
                    : `hover:shadow-lg ${colors.shadow}`
                }`}
              >
                {/* Confetti burst on completion */}
                <ConfettiBurst active={showConfetti} />

                {/* Completed banner */}
                <AnimatePresence>
                  {isComplete && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      className="bg-safe/20 border-b border-safe/30 px-4 py-2.5 flex items-center gap-2"
                    >
                      <PartyPopper className="h-4 w-4 text-safe" />
                      <span className="text-xs font-bold text-safe tracking-wide">Goal achieved!</span>
                      <Sparkles className="h-3.5 w-3.5 text-safe ml-auto" />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* "Almost there" floating badge for nearing goals */}
                {isNearing && (
                  <div className="absolute top-3 right-14 z-10">
                    <motion.div
                      animate={{ scale: [1, 1.05, 1] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                    >
                      <Badge className="bg-chart-2/25 text-chart-2 border-chart-2/40 text-[10px] font-bold gap-1 shadow-sm">
                        <Sparkles className="h-3 w-3" /> Almost there!
                      </Badge>
                    </motion.div>
                  </div>
                )}

                <div className={`absolute top-0 right-0 h-32 w-32 ${colors.orb} rounded-full -translate-y-12 translate-x-12`} />
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-10 w-10 rounded-xl ${colors.bgLight} flex items-center justify-center ${
                        isComplete ? "ring-2 ring-safe/40" : ""
                      }`}
                    >
                      {isComplete ? (
                        <Trophy className="h-5 w-5 text-safe" />
                      ) : (
                        <GoalIcon className={`h-5 w-5 ${colors.text}`} />
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-sm font-semibold">
                        {goal.name}
                      </CardTitle>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={`text-xs font-bold ${isComplete ? "border-safe/40 bg-safe/20 text-safe" : colors.badge}`}
                  >
                    {Math.min(pct, 100)}%
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between items-baseline">
                    <span className={`text-2xl font-bold font-mono ${isComplete ? "text-safe" : ""}`}>
                      {sym}<AnimatedNumber value={goal.currentAmount} />
                    </span>
                    <span className="text-sm text-muted-foreground font-mono">
                      / {sym}{goal.targetAmount.toLocaleString()}
                    </span>
                  </div>
                  <div className={`h-2.5 rounded-full ${colors.progressTrack} overflow-hidden`}>
                    <motion.div
                      className={`h-full rounded-full ${
                        isComplete ? "bg-safe" : colors.bg
                      }`}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(pct, 100)}%` }}
                      transition={{ duration: 1, ease: "easeOut" }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <TrendingUp className={`h-3 w-3 ${colors.text}`} />
                      {sym}{goal.monthlyContribution}/mo
                    </span>
                    <span className="flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" />
                      {isComplete ? "Completed" : eta ? `ETA ${eta}` : "No target date"}
                    </span>
                  </div>

                  {/* Contribute input (only for incomplete goals) */}
                  {!isComplete && (
                    <ContributeInput
                      goalId={goal.id}
                      defaultAmount={goal.monthlyContribution}
                      currencySymbol={sym}
                    />
                  )}

                  {/* Actions row */}
                  <div className="flex gap-2 pt-1 border-t border-border/50">
                    <EditGoalDialog goal={goal}>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="flex-1 text-xs text-muted-foreground hover:text-foreground gap-1"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </Button>
                    </EditGoalDialog>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-muted-foreground hover:text-risk gap-1"
                      onClick={() => confirmDelete("Delete Goal", `Delete "${goal.name}"? Your contribution history will be lost.`, () => deleteGoal(goal.id))}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </StaggerItem>
          );
        })}
        {goals.length === 0 && (
          <StaggerItem className="col-span-full">
            <Card className="py-12 text-center text-muted-foreground">
              <CardContent>
                <Target className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">No goals yet</p>
                <p className="text-xs mt-1">Create your first savings goal to start tracking.</p>
              </CardContent>
            </Card>
          </StaggerItem>
        )}
      </div>
      </>
      )}

      {/* Challenges tab */}
      {tab === "challenges" && (
        <div className="space-y-4">
          {/* Challenges summary */}
          <StaggerItem>
            <Card className="bg-gradient-to-r from-chart-2/15 via-caution/8 to-risk/15 border-chart-2/20">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Active Challenges</p>
                    <p className="text-2xl font-bold font-mono mt-1">
                      {completedChallenges}/{challenges.length}
                      <span className="text-sm text-muted-foreground font-normal ml-2">completed</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {completedChallenges >= challenges.length && challenges.length > 0 && (
                      <Badge className="bg-safe/20 text-safe border-safe/30 gap-1">
                        <Trophy className="h-3 w-3" /> All done!
                      </Badge>
                    )}
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${
                      completedChallenges >= challenges.length ? "bg-safe/20" : "bg-chart-2/20"
                    }`}>
                      <Flame className={`h-6 w-6 ${
                        completedChallenges >= challenges.length ? "text-safe" : "text-chart-2"
                      }`} />
                    </div>
                  </div>
                </div>
                <div className="mt-3 h-2 rounded-full bg-muted/50 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-chart-2 to-safe transition-all duration-1000"
                    style={{ width: `${challenges.length > 0 ? (completedChallenges / challenges.length) * 100 : 0}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          </StaggerItem>

          {/* Challenge cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {challenges.map((ch) => {
              const ChallengeIcon = challengeIconMap[ch.icon] || Target;
              const isComplete = ch.status === "completed";
              const isFailed = ch.status === "failed";
              const diffColor = ch.difficulty === "easy" ? "text-safe" : ch.difficulty === "medium" ? "text-caution" : "text-risk";
              const diffBg = ch.difficulty === "easy" ? "bg-safe/15 border-safe/30" : ch.difficulty === "medium" ? "bg-caution/15 border-caution/30" : "bg-risk/15 border-risk/30";

              return (
                <StaggerItem key={ch.id}>
                  <Card className={`relative overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
                    isComplete ? "border-safe/40 bg-gradient-to-br from-safe/15 to-transparent shadow-sm shadow-safe/10" :
                    isFailed ? "border-risk/40 bg-gradient-to-br from-risk/10 to-transparent opacity-70" :
                    "border-border/50"
                  }`}>
                    {isComplete && (
                      <div className="absolute top-0 right-0">
                        <div className="h-12 w-12 bg-safe/15 rounded-bl-2xl flex items-end justify-start p-1.5">
                          <CheckCircle2 className="h-4 w-4 text-safe" />
                        </div>
                      </div>
                    )}

                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-3">
                        <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                          isComplete ? "bg-safe/20" : isFailed ? "bg-risk/20" : "bg-primary/15"
                        }`}>
                          <ChallengeIcon className={`h-5 w-5 ${
                            isComplete ? "text-safe" : isFailed ? "text-risk" : "text-primary"
                          }`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-sm font-semibold truncate">{ch.title}</CardTitle>
                          <Badge variant="outline" className={`text-[10px] mt-0.5 ${diffBg} ${diffColor}`}>
                            {ch.difficulty}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-3">
                      <p className="text-xs text-muted-foreground leading-relaxed">{ch.description}</p>

                      {/* Progress */}
                      <div>
                        <div className="flex justify-between items-baseline mb-1">
                          <span className={`text-lg font-bold font-mono ${
                            isComplete ? "text-safe" : isFailed ? "text-risk" : ""
                          }`}>
                            {ch.current.toLocaleString()}
                            <span className="text-xs text-muted-foreground font-normal"> {ch.unit}</span>
                          </span>
                          <span className="text-xs text-muted-foreground font-mono">
                            / {ch.target.toLocaleString()} {ch.unit}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <motion.div
                            className={`h-full rounded-full ${
                              isComplete ? "bg-safe" : isFailed ? "bg-risk" : "bg-primary"
                            }`}
                            initial={{ width: 0 }}
                            animate={{ width: `${ch.progress}%` }}
                            transition={{ duration: 1, ease: "easeOut" }}
                          />
                        </div>
                        <div className="flex justify-between items-center mt-1">
                          <span className={`text-[10px] font-semibold ${
                            isComplete ? "text-safe" : isFailed ? "text-risk" : "text-primary"
                          }`}>
                            {ch.progress}%
                          </span>
                          <span className={`text-[10px] font-medium ${
                            isComplete ? "text-safe" : isFailed ? "text-risk" : "text-muted-foreground"
                          }`}>
                            {isComplete ? "Completed!" : isFailed ? "Failed" : "In progress"}
                          </span>
                        </div>
                      </div>

                      {/* Tip */}
                      <div className="flex items-start gap-2 rounded-md bg-muted/30 p-2">
                        <Lightbulb className="h-3 w-3 text-chart-2 mt-0.5 shrink-0" />
                        <p className="text-[11px] text-muted-foreground leading-relaxed">{ch.tip}</p>
                      </div>
                    </CardContent>
                  </Card>
                </StaggerItem>
              );
            })}

            {challenges.length === 0 && (
              <StaggerItem className="col-span-full">
                <Card className="py-12 text-center text-muted-foreground">
                  <CardContent>
                    <Flame className="h-10 w-10 mx-auto mb-3 opacity-40" />
                    <p className="text-sm font-medium">No challenges available</p>
                    <p className="text-xs mt-1">Start adding transactions to unlock challenges!</p>
                  </CardContent>
                </Card>
              </StaggerItem>
            )}
          </div>
        </div>
      )}

      <ConfirmDeleteDialog state={delState} onClose={closeDelete} />
    </StaggerContainer>
  );
}
