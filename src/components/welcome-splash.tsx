"use client";

import { useState, useEffect } from "react";
import { useTour } from "@/lib/tour";
import { isOnboardingDone } from "@/components/onboarding-wizard";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  ArrowRightLeft,
  PieChart,
  Target,
  FlaskConical,
  Upload,
  ShieldCheck,
} from "lucide-react";

const features = [
  {
    icon: ArrowRightLeft,
    title: "Cash Flow Tracking",
    description: "See income vs expenses with real-time charts",
    color: "text-safe",
    bg: "bg-safe/10",
  },
  {
    icon: PieChart,
    title: "Spending Breakdown",
    description: "Know exactly where your money goes by category",
    color: "text-chart-2",
    bg: "bg-chart-2/10",
  },
  {
    icon: Target,
    title: "Savings Goals",
    description: "Set targets and track progress toward them",
    color: "text-chart-4",
    bg: "bg-chart-4/10",
  },
  {
    icon: FlaskConical,
    title: "What-If Simulator",
    description: "Model scenarios before making financial decisions",
    color: "text-caution",
    bg: "bg-caution/10",
  },
  {
    icon: Upload,
    title: "CSV Import",
    description: "Upload bank statements — parsed in your browser",
    color: "text-chart-5",
    bg: "bg-chart-5/10",
  },
  {
    icon: ShieldCheck,
    title: "Privacy First",
    description: "All data stays on your device, never leaves",
    color: "text-safe",
    bg: "bg-safe/10",
  },
];

export function WelcomeSplash() {
  const { showWelcome, startTour, dismissWelcome } = useTour();
  const [onboardingComplete, setOnboardingComplete] = useState(() => isOnboardingDone());

  // Re-check onboarding status when showWelcome changes (handles wizard just finishing)
  useEffect(() => {
    if (showWelcome) {
      setOnboardingComplete(isOnboardingDone());
    }
  }, [showWelcome]);

  return (
    <AnimatePresence>
      {showWelcome && onboardingComplete && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ delay: 0.1, duration: 0.3 }}
            className="relative w-full max-w-lg mx-4 rounded-2xl border bg-card shadow-2xl shadow-primary/10 overflow-hidden"
          >
            {/* Header with gradient */}
            <div className="relative p-8 pb-6 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-chart-2/5 to-transparent" />
              <div className="absolute top-0 right-0 h-32 w-32 bg-primary/5 rounded-full -translate-y-12 translate-x-12 blur-2xl" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-brand shadow-lg shadow-primary/25">
                    <img src="/logo.png" alt="CashCurve" className="h-7 w-7 rounded-lg" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                      Welcome to CashCurve
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      See tomorrow&apos;s money, today.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Feature grid */}
            <div className="px-8 pb-2">
              <div className="grid grid-cols-2 gap-3">
                {features.map((f, i) => (
                  <motion.div
                    key={f.title}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 + i * 0.07 }}
                    className="flex items-start gap-2.5 rounded-xl border p-3 transition-colors hover:bg-accent/50"
                  >
                    <div className={`rounded-lg p-1.5 ${f.bg} shrink-0`}>
                      <f.icon className={`h-4 w-4 ${f.color}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight">
                        {f.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                        {f.description}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="p-8 pt-6 flex flex-col gap-2">
              <Button onClick={startTour} className="w-full gap-2" size="lg">
                <Sparkles className="h-4 w-4" />
                Take a Quick Tour
              </Button>
              <Button
                variant="ghost"
                onClick={dismissWelcome}
                className="w-full text-muted-foreground"
              >
                Skip — I&apos;ll explore on my own
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
