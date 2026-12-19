"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { leaveDemo } from "@/lib/actions";
import { Logo } from "./logo";

type NavItem = { href: string; label: string; sub?: boolean };

type NavSection = { title: string; items: NavItem[] };

const SECTIONS: NavSection[] = [
  {
    title: "Market Intelligence",
    items: [
      { href: "/app/intelligence", label: "Overview" },
      { href: "/app/intelligence/chart", label: "Charts", sub: true },
      { href: "/app/intelligence/strength", label: "Strength", sub: true },
      { href: "/app/intelligence/sessions", label: "Sessions", sub: true },
      { href: "/app/intelligence/signals", label: "Signals", sub: true },
      { href: "/app/intelligence/calendar", label: "Calendar", sub: true },
      { href: "/app/intelligence/alerts", label: "Alerts", sub: true },
    ],
  },
  {
    title: "Market Watch",
    items: [{ href: "/app/watch", label: "Watchlist" }],
  },
  {
    title: "Practice Trading",
    items: [
      { href: "/app/practice/dashboard", label: "Dashboard" },
      { href: "/app/practice", label: "Practice desk", sub: true },
      { href: "/app/practice/paper", label: "Paper positions", sub: true },
      { href: "/app/practice/analytics", label: "Analytics", sub: true },
      { href: "/app/config", label: "Risk", sub: true },
      { href: "/app/accounts", label: "Accounts", sub: true },
      { href: "/app/diagnostics", label: "Activity", sub: true },
      { href: "/app/download", label: "Terminal", sub: true },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/app/intelligence") return pathname === href;
  if (href === "/app/practice") return pathname === "/app/practice";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Workspace({
  equity,
  children,
}: {
  equity: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  return (
    <div className="workspace">
      <aside className="sidebar">
        <Link href="/app/intelligence" className="sidebar-brand">
          <Logo light />
        </Link>
        <div className="sidebar-balance">
          <span>Practice balance</span>
          <strong>
            ${equity.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </strong>
        </div>
        <nav className="sidebar-nav" aria-label="Workspace">
          {SECTIONS.map((section) => (
            <div key={section.title}>
              <div className="sidebar-section">{section.title}</div>
              {section.items.map((item) => {
                const current = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={item.sub ? "sidebar-sub" : undefined}
                    aria-current={current ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <form action={leaveDemo} className="sidebar-leave">
          <button type="submit">Sign out</button>
        </form>
      </aside>
      <div className="workspace-main">{children}</div>
    </div>
  );
}