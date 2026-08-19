import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "coverage-console",
  description:
    "Multi-tenant console for coverage-copilot, with Postgres row-level security.",
};

// Deliberately not Next.js's generated LayoutProps<"/"> type: that type only exists after
// `next build` or `next dev` has run at least once and populated .next/types/. `tsc --noEmit`
// against a fresh checkout (as CI does, before any build step) fails without it. A plain,
// portable prop type has no such build-order dependency.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
