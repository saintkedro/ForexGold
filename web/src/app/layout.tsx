import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ForexGold",
  description: "Demo-only Forex and Gold assistant. Live trading is off.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
