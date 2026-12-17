import Link from "next/link";

import { leaveDemo } from "@/lib/actions";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <main>
      <nav>
        <Link href="/app">Home</Link>
        <Link href="/app/config">Preset</Link>
        <Link href="/app/accounts">MT5 account</Link>
        <Link href="/app/diagnostics">Activity</Link>
        <Link href="/app/download">Download</Link>
        <form action={leaveDemo}>
          <button type="submit">Leave demo</button>
        </form>
      </nav>
      {children}
      <footer>
        Demo only. Live trading is off. Trading can lose money, and a research report is not a promise of profit.
      </footer>
    </main>
  );
}
