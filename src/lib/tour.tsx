"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

// ── Tour Step Definitions ──

export interface TourStep {
  /** CSS selector to highlight */
  target: string;
  title: string;
  description: string;
  /** Which side to place the tooltip */
  placement: "top" | "bottom" | "left" | "right";
  /** Navigate to this route before showing the step */
  navigateTo?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: "[data-tour='nav-home']",
    title: "Overview",
    description:
      "Your financial command center. See your 30-day forecast, foresight metrics, and upcoming risks — all at a glance.",
    placement: "right",
    navigateTo: "/dashboard",
  },
  {
    target: "[data-tour='dashboard-kpis']",
    title: "Key Metrics",
    description:
      "These four cards track what matters most — how many months of runway you have, net cash flow, upcoming bills, and your overall financial health score.",
    placement: "bottom",
    navigateTo: "/dashboard",
  },
  {
    target: "[data-tour='nav-cashflow']",
    title: "Income & Flow",
    description:
      "Track income vs. expenses over time. Add transactions manually, import bank CSV files, or set up recurring templates. See exactly where money comes in and goes out.",
    placement: "right",
    navigateTo: "/dashboard/cash-flow",
  },
  {
    target: "[data-tour='nav-spending']",
    title: "Where Money Goes",
    description:
      "See your spending broken down by category with donut charts and trends. Anomaly detection highlights unusual spikes so nothing slips past you.",
    placement: "right",
    navigateTo: "/dashboard/spending",
  },
  {
    target: "[data-tour='nav-investments']",
    title: "Investments & Assets",
    description:
      "Track your entire portfolio and physical assets — stocks, mutual funds, gold, real estate, vehicles, and more. See gain/loss, allocation breakdown, and how they affect your net worth.",
    placement: "right",
    navigateTo: "/dashboard/investments",
  },
  {
    target: "[data-tour='nav-loans']",
    title: "Loans & EMIs",
    description:
      "Track all your loans — home, car, personal, education. See outstanding balances, EMI schedules, and how they impact your monthly cash flow.",
    placement: "right",
    navigateTo: "/dashboard/loans",
  },
  {
    target: "[data-tour='nav-goals']",
    title: "Savings Goals",
    description:
      "Set savings targets with deadlines. Track progress with visual bars, contribute funds, and see forecasted completion dates.",
    placement: "right",
    navigateTo: "/dashboard/goals",
  },
  {
    target: "[data-tour='nav-simulator']",
    title: "Scenarios",
    description:
      "Model financial scenarios before committing. What if you cut subscriptions? What if rent goes up? See the projected impact instantly.",
    placement: "right",
    navigateTo: "/dashboard/simulator",
  },
  {
    target: "[data-tour='nav-ask']",
    title: "AI Chat",
    description:
      "Ask anything about your finances — salary splits, savings advice, budget tips. Your personal AI advisor that knows your accounts and spending.",
    placement: "right",
    navigateTo: "/dashboard/ask",
  },
  {
    target: "[data-tour='nav-inbox']",
    title: "Alerts & Inbox",
    description:
      "Smart alerts surface problems early — overspending warnings, goal milestones, unusual transactions, and actionable insights.",
    placement: "right",
    navigateTo: "/dashboard/inbox",
  },
  {
    target: "[data-tour='nav-accounts']",
    title: "Accounts",
    description:
      "See all your accounts in one place — checking, savings, credit cards, investments. Track net worth over time.",
    placement: "right",
    navigateTo: "/dashboard/accounts",
  },
  {
    target: "[data-tour='nav-settings']",
    title: "Settings & Feedback",
    description:
      "Choose your currency, import CSVs, manage templates, switch themes, and replay this tour. Found a bug? Click your profile icon (top-right) → \"Send Feedback\" — we read every report! 🐛",
    placement: "right",
    navigateTo: "/dashboard/settings",
  },
  {
    target: "[data-tour='cmd-k']",
    title: "Quick Navigation (⌘K)",
    description:
      "Press ⌘K (or Ctrl+K) anytime to instantly search pages, switch themes, or jump anywhere. It works from any page. You're all set — enjoy CashCurve! 🎉",
    placement: "bottom",
    navigateTo: "/dashboard",
  },
];

// ── Tour State Management ──

const TOUR_STORAGE_KEY = "cashcurve-tour-completed";

interface TourContextType {
  /** Whether the welcome splash should show */
  showWelcome: boolean;
  /** Whether the spotlight tour is active */
  isTourActive: boolean;
  /** Current step index (0-based) */
  currentStep: number;
  /** Total steps */
  totalSteps: number;
  /** Current step data */
  step: TourStep | null;
  /** Start the spotlight tour (after welcome) */
  startTour: () => void;
  /** Advance to next step */
  nextStep: () => void;
  /** Go back one step */
  prevStep: () => void;
  /** Skip/end the tour */
  endTour: () => void;
  /** Dismiss the welcome splash without touring */
  dismissWelcome: () => void;
  /** Replay the tour from Settings */
  replayTour: () => void;
  /** Whether the tour has been completed before */
  hasCompletedTour: boolean;
}

const TourContext = createContext<TourContextType | null>(null);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const [showWelcome, setShowWelcome] = useState(false);
  const [isTourActive, setIsTourActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [hasCompletedTour, setHasCompletedTour] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  // Check localStorage on mount
  useEffect(() => {
    const completed = localStorage.getItem(TOUR_STORAGE_KEY);
    if (!completed) {
      setShowWelcome(true);
      setHasCompletedTour(false);
    } else {
      setHasCompletedTour(true);
    }
    setHydrated(true);
  }, []);

  const markCompleted = useCallback(() => {
    localStorage.setItem(TOUR_STORAGE_KEY, "true");
    setHasCompletedTour(true);
  }, []);

  const startTour = useCallback(() => {
    setShowWelcome(false);
    setCurrentStep(0);
    setIsTourActive(true);
  }, []);

  const nextStep = useCallback(() => {
    if (currentStep < TOUR_STEPS.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      // Tour complete
      setIsTourActive(false);
      markCompleted();
    }
  }, [currentStep, markCompleted]);

  const prevStep = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
    }
  }, [currentStep]);

  const endTour = useCallback(() => {
    setIsTourActive(false);
    setShowWelcome(false);
    markCompleted();
  }, [markCompleted]);

  const dismissWelcome = useCallback(() => {
    setShowWelcome(false);
    markCompleted();
  }, [markCompleted]);

  const replayTour = useCallback(() => {
    setShowWelcome(true);
    setHasCompletedTour(false);
    localStorage.removeItem(TOUR_STORAGE_KEY);
  }, []);

  if (!hydrated) return <>{children}</>;

  return (
    <TourContext.Provider
      value={{
        showWelcome,
        isTourActive,
        currentStep,
        totalSteps: TOUR_STEPS.length,
        step: isTourActive ? TOUR_STEPS[currentStep] : null,
        startTour,
        nextStep,
        prevStep,
        endTour,
        dismissWelcome,
        replayTour,
        hasCompletedTour,
      }}
    >
      {children}
    </TourContext.Provider>
  );
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error("useTour must be used within TourProvider");
  return ctx;
}
