import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";

const inter = Inter({ subsets: ["latin", "vietnamese"], variable: "--font-inter" });
const sora = Sora({ subsets: ["latin"], variable: "--font-sora" });

export const metadata: Metadata = {
  title: "OttiSip — Sip with Otti, your water buddy",
  description:
    "OttiSip turns every glass of water into a calm moment with Otti the sea otter: a living water lagoon, gentle safe-hydration nudges and a Dynamic Island companion.",
  appleWebApp: { title: "OttiSip" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#E6FBF8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${inter.variable} ${sora.variable}`}>
      <body className="min-h-dvh font-sans">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
