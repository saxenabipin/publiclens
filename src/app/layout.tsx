import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PublicLens · Paycheck Power",
  description:
    "See what your salary is really worth in another country, and how much inflation has eaten into it. Built on free World Bank, IMF and OECD data.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-[var(--border)]">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="font-display text-xl font-semibold">PublicLens</span>
              <span className="text-sm text-muted">Paycheck Power</span>
            </Link>
            <nav>
              <Link href="/methods" className="text-sm font-medium text-muted hover:text-foreground">
                Data &amp; methods
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">{children}</main>
        <footer className="border-t border-[var(--border)]">
          <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted sm:px-6">
            Data: World Bank WDI, IMF World Economic Outlook, OECD. National averages for guidance only, not financial advice.{" "}
            <Link href="/methods" className="underline underline-offset-2">
              How this works
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
