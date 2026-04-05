import Link from "next/link";
import { Calculator, TrendingUp, Percent, Home, ArrowDownRight, BarChart3 } from "lucide-react";

const tools = [
  {
    href: "/tools/emi-calculator",
    icon: Calculator,
    title: "EMI Calculator",
    description: "Calculate monthly loan payments for any amount, interest rate, and tenure.",
    color: "text-chart-2",
    bg: "bg-chart-2/15",
  },
  {
    href: "/tools/sip-calculator",
    icon: TrendingUp,
    title: "SIP Calculator",
    description: "See how systematic monthly investments grow with compound returns over time.",
    color: "text-safe",
    bg: "bg-safe/15",
  },
  {
    href: "/tools/compound-interest",
    icon: Percent,
    title: "Compound Interest",
    description: "Calculate how a lump-sum investment grows with annually compounding interest.",
    color: "text-primary",
    bg: "bg-primary/15",
  },
  {
    href: "/tools/rent-vs-buy",
    icon: Home,
    title: "Rent vs Buy",
    description: "Should you rent or buy a home? Compare total costs and wealth over time.",
    color: "text-caution",
    bg: "bg-caution/15",
  },
  {
    href: "/tools/prepay-vs-invest",
    icon: ArrowDownRight,
    title: "Prepay vs Invest",
    description: "Got extra cash? See if prepaying your loan or investing earns you more.",
    color: "text-risk",
    bg: "bg-risk/15",
  },
  {
    href: "/tools/sip-vs-lumpsum",
    icon: BarChart3,
    title: "SIP vs Lump Sum",
    description: "Compare investing all at once versus spreading it as monthly SIP.",
    color: "text-chart-4",
    bg: "bg-chart-4/15",
  },
];

export default function ToolsPage() {
  return (
    <div>
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Financial Tools</h1>
        <p className="text-muted-foreground max-w-md mx-auto">
          Free calculators and comparison tools to help you make smarter financial decisions.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 max-w-3xl mx-auto">
        {tools.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="group rounded-2xl border bg-card/50 p-6 transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 hover:bg-card"
          >
            <div className={`h-11 w-11 rounded-xl ${t.bg} flex items-center justify-center mb-4`}>
              <t.icon className={`h-5 w-5 ${t.color}`} />
            </div>
            <h2 className="text-base font-semibold mb-1 group-hover:text-primary transition-colors">
              {t.title}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{t.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
