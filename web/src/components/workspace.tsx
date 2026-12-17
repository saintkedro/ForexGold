"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { leaveDemo } from "@/lib/actions";
import { Logo } from "./logo";

const NAV = [
  { href: "/app", label: "Overview" },
  { href: "/app/practice", label: "Practice" },
  { href: "/app/config", label: "Risk" },
  { href: "/app/accounts", label: "Accounts" },
  { href: "/app/diagnostics", label: "Activity" },
  { href: "/app/download", label: "Terminal" },
];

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
        <Link href="/app" className="sidebar-brand">
          <Logo light />
        </Link>
        <div className="sidebar-balance">
          <span>Practice balance</span>
          <strong>${equity.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
        </div>
        <nav className="sidebar-nav" aria-label="Workspace">
          {NAV.map((item) => {
            const current = item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} aria-current={current ? "page" : undefined}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <form action={leaveDemo} className="sidebar-leave">
          <button type="submit">Sign out</button>
        </form>
      </aside>
      <div className="workspace-main">{children}</div>
    </div>
  );
}
