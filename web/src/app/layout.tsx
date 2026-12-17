import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ForexGold",
  description: "Practice workspace for a Forex and Gold assistant. Live trading is off.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
