"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  ArrowRightLeft,
  PieChart,
  Target,
  FlaskConical,
  Inbox,
  Landmark,
  Settings,
  BarChart3,
  HandCoins,
  Sparkles,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuBadge,
} from "@/components/ui/sidebar";
import { useData } from "@/lib/store";

const navItems = [
  { title: "Overview", href: "/dashboard", icon: LayoutDashboard, tourId: "nav-home" },
  { title: "Income & Flow", href: "/dashboard/cash-flow", icon: ArrowRightLeft, tourId: "nav-cashflow" },
  { title: "Where Money Goes", href: "/dashboard/spending", icon: PieChart, tourId: "nav-spending" },
  { title: "Investments & Assets", href: "/dashboard/investments", icon: BarChart3, tourId: "nav-investments" },
  { title: "Loans", href: "/dashboard/loans", icon: HandCoins, tourId: "nav-loans" },
  { title: "Goals", href: "/dashboard/goals", icon: Target, tourId: "nav-goals" },
  { title: "What If", href: "/dashboard/simulator", icon: FlaskConical, tourId: "nav-simulator" },
  { title: "Ask CashCurve", href: "/dashboard/ask", icon: Sparkles, tourId: "nav-ask" },
  { title: "Inbox", href: "/dashboard/inbox", icon: Inbox, tourId: "nav-inbox" },
  { title: "Accounts", href: "/dashboard/accounts", icon: Landmark, tourId: "nav-accounts" },
];

const secondaryItems = [
  { title: "Settings", href: "/dashboard/settings", icon: Settings, tourId: "nav-settings" },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { unreadAlertCount } = useData();

  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader className="p-4">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <img src="/logo.png" alt="CashCurve" className="h-11 w-11 rounded-lg shadow-sm shadow-primary/25" />
          <div className="group-data-[collapsible=icon]:hidden">
            <span className="font-semibold text-lg tracking-tight block leading-tight">
              CashCurve
            </span>
            <span className="text-[10px] text-muted-foreground leading-none">
              See tomorrow&apos;s money, today.
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigate</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu data-tour="sidebar-nav">
              {navItems.map((item) => (
                <SidebarMenuItem key={item.href} data-tour={item.tourId}>
                  <SidebarMenuButton
                    render={<Link href={item.href} />}
                    isActive={pathname === item.href}
                    tooltip={item.title}
                  >
                    <item.icon className="h-4 w-4" />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                  {item.title === "Inbox" && unreadAlertCount > 0 && (
                    <SidebarMenuBadge className="bg-risk text-risk-foreground text-[10px] font-bold min-w-5 h-5 flex items-center justify-center rounded-full">
                      {unreadAlertCount}
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>System</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu data-tour="sidebar-settings">
              {secondaryItems.map((item) => (
                <SidebarMenuItem key={item.href} data-tour={item.tourId}>
                  <SidebarMenuButton
                    render={<Link href={item.href} />}
                    isActive={pathname === item.href}
                    tooltip={item.title}
                  >
                    <item.icon className="h-4 w-4" />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-border/40">
        <div className="group-data-[collapsible=icon]:hidden">
          <p className="text-xs text-muted-foreground/60 leading-relaxed">
            Crafted by{" "}
            <span className="font-semibold text-muted-foreground/80">Manime</span>
          </p>
        </div>
        <div className="hidden group-data-[collapsible=icon]:flex items-center justify-center">
          <span className="text-[11px] font-bold text-muted-foreground/50">M</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
