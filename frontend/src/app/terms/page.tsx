import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "PulseFlow — Terms of Use" };

export default function TermsPage() {
  return <LegalPage doc="terms" />;
}
