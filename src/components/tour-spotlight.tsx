"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useTour } from "@/lib/tour";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function TourSpotlight() {
  const { isTourActive, step, currentStep, totalSteps, nextStep, prevStep, endTour } =
    useTour();
  const router = useRouter();
  const pathname = usePathname();
  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({});
  const [isNavigating, setIsNavigating] = useState(false);

  const measure = useCallback(() => {
    if (!step) return;
    const el = document.querySelector(step.target);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const padding = 8;
    setTargetRect({
      top: r.top - padding,
      left: r.left - padding,
      width: r.width + padding * 2,
      height: r.height + padding * 2,
    });

    // Calculate tooltip position
    const tooltipW = 340;
    const tooltipH = 180;
    const gap = 16;
    let style: React.CSSProperties = {};

    switch (step.placement) {
      case "right":
        style = {
          top: Math.max(16, r.top + r.height / 2 - tooltipH / 2),
          left: r.right + gap,
        };
        break;
      case "left":
        style = {
          top: Math.max(16, r.top + r.height / 2 - tooltipH / 2),
          left: Math.max(16, r.left - tooltipW - gap),
        };
        break;
      case "bottom":
        style = {
          top: r.bottom + gap,
          left: Math.max(16, r.left + r.width / 2 - tooltipW / 2),
        };
        break;
      case "top":
        style = {
          top: Math.max(16, r.top - tooltipH - gap),
          left: Math.max(16, r.left + r.width / 2 - tooltipW / 2),
        };
        break;
    }

    // Keep tooltip within viewport
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if ((style.left as number) + tooltipW > vw - 16) {
      style.left = vw - tooltipW - 16;
    }
    if ((style.top as number) + tooltipH > vh - 16) {
      style.top = vh - tooltipH - 16;
    }

    setTooltipStyle(style);
  }, [step]);

  useEffect(() => {
    if (!isTourActive || !step) return;

    // If the step requires a different page, navigate first
    if (step.navigateTo && pathname !== step.navigateTo) {
      setIsNavigating(true);
      setTargetRect(null);
      router.push(step.navigateTo);
      return;
    }

    // We're on the right page — find and highlight the element
    setIsNavigating(false);

    // Retry a few times in case the DOM hasn't rendered yet after navigation
    let attempts = 0;
    const maxAttempts = 8;
    const tryMeasure = () => {
      const el = document.querySelector(step.target);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        setTimeout(measure, 200);
      } else if (attempts < maxAttempts) {
        attempts++;
        setTimeout(tryMeasure, 150);
      } else {
        setTargetRect(null);
      }
    };

    // Small delay to let Next.js finish rendering the page
    const timer = setTimeout(tryMeasure, 100);
    return () => clearTimeout(timer);
  }, [isTourActive, step, pathname, router, measure]);

  // Re-measure on resize
  useEffect(() => {
    if (!isTourActive) return;
    const handler = () => measure();
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, [isTourActive, measure]);

  // Keyboard navigation
  useEffect(() => {
    if (!isTourActive) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "Enter") nextStep();
      else if (e.key === "ArrowLeft") prevStep();
      else if (e.key === "Escape") endTour();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isTourActive, nextStep, prevStep, endTour]);

  return (
    <AnimatePresence>
      {isTourActive && step && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[200]"
        >
          {/* Dark overlay with spotlight cutout using CSS mask */}
          <div
            className="absolute inset-0 bg-black/60"
            style={
              targetRect
                ? {
                    maskImage: `radial-gradient(ellipse ${targetRect.width * 0.6 + 50}px ${targetRect.height * 0.6 + 50}px at ${targetRect.left + targetRect.width / 2}px ${targetRect.top + targetRect.height / 2}px, transparent 70%, black 71%)`,
                    WebkitMaskImage: `radial-gradient(ellipse ${targetRect.width * 0.6 + 50}px ${targetRect.height * 0.6 + 50}px at ${targetRect.left + targetRect.width / 2}px ${targetRect.top + targetRect.height / 2}px, transparent 70%, black 71%)`,
                  }
                : {}
            }
            onClick={endTour}
          />

          {/* Spotlight ring around target */}
          {targetRect && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
              className="absolute rounded-xl border-2 border-primary/50 shadow-[0_0_0_4px_rgba(99,102,241,0.1)]"
              style={{
                top: targetRect.top,
                left: targetRect.left,
                width: targetRect.width,
                height: targetRect.height,
                pointerEvents: "none",
              }}
            />
          )}

          {/* Tooltip card */}
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="absolute w-[340px] rounded-xl border bg-card shadow-2xl shadow-primary/10 overflow-hidden"
            style={tooltipStyle}
          >
            {/* Step indicator bar */}
            <div className="flex gap-1 px-4 pt-4">
              {Array.from({ length: totalSteps }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    i <= currentStep ? "bg-primary" : "bg-muted"
                  }`}
                />
              ))}
            </div>

            <div className="p-4 pt-3">
              <div className="flex items-start justify-between mb-1">
                <h3 className="font-semibold text-base">{step.title}</h3>
                <button
                  onClick={endTour}
                  className="rounded-md p-1 hover:bg-muted transition-colors -mr-1 -mt-1"
                >
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {step.description}
              </p>
            </div>

            {/* Navigation */}
            <div className="flex items-center justify-between px-4 pb-4">
              <span className="text-xs text-muted-foreground">
                {currentStep + 1} of {totalSteps}
              </span>
              <div className="flex gap-2">
                {currentStep > 0 && (
                  <Button variant="outline" size="sm" onClick={prevStep}>
                    <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                    Back
                  </Button>
                )}
                <Button size="sm" onClick={nextStep}>
                  {currentStep === totalSteps - 1 ? (
                    "Finish"
                  ) : (
                    <>
                      Next
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
