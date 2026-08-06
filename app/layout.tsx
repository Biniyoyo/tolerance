import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://tolerance-five.vercel.app"),
  title: "TOLERANCE — measure the measurement",
  description:
    "Beauty apps give you a number. TOLERANCE measures how much that number moves when nothing about you changes — and tells you which of your scores you can actually trust.",
  openGraph: {
    title: "TOLERANCE — measure the measurement",
    description:
      "Error bars for beauty scores, built on YouCam Skin AI. Same face, seconds apart: oiliness moved 16 points.",
    url: "https://tolerance-five.vercel.app",
    siteName: "TOLERANCE",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
