"use client";

import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Calculator, Banknote, TrendingUp, Percent, Home, ArrowDownRight, BarChart3 } from "lucide-react";

const calculators = [
  { title: "EMI Calculator", description: "Loan EMI & interest", href: "/tools/emi-calculator", icon: Banknote },
  { title: "SIP Calculator", description: "Investment growth", href: "/tools/sip-calculator", icon: TrendingUp },
  { title: "Compound Interest", description: "Lump-sum growth", href: "/tools/compound-interest", icon: Percent },
  { title: "Rent vs Buy", description: "Home decision helper", href: "/tools/rent-vs-buy", icon: Home },
  { title: "Prepay vs Invest", description: "Best use of extra cash", href: "/tools/prepay-vs-invest", icon: ArrowDownRight },
  { title: "SIP vs Lump Sum", description: "Investment strategy", href: "/tools/sip-vs-lumpsum", icon: BarChart3 },
];

export function CalculatorDropdown() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger title="Financial Calculators" className="flex items-center justify-center rounded-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-8 w-8" aria-label="Financial Calculators">
          <Calculator className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
            Financial Tools
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {calculators.map((calc) => (
            <DropdownMenuItem key={calc.href} className="p-0">
              <Link href={calc.href} className="flex items-center gap-3 px-2 py-1.5 w-full">
                <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                  <calc.icon className="h-3.5 w-3.5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium">{calc.title}</p>
                  <p className="text-[11px] text-muted-foreground">{calc.description}</p>
                </div>
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
