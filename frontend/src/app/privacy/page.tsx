import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "PulseFlow — Privacy Policy" };

export default function PrivacyPage() {
  return <LegalPage doc="privacy" />;
}
