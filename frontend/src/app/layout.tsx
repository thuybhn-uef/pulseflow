import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "vietnamese"], variable: "--font-inter" });
const sora = Sora({ subsets: ["latin"], variable: "--font-sora" });

export const metadata: Metadata = {
  title: "PulseFlow — Hydration, caffeine & eye-break rhythm",
  description:
    "PulseFlow folds hydration, caffeine half-life and 20-20-20 eye breaks into one Energy Rhythm Score that lives on your Dynamic Island.",
};

export const viewport: Viewport = { themeColor: "#070B14" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${sora.variable}`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
