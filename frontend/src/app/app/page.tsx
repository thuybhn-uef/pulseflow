import type { Metadata } from "next";
import OttiSipApp from "@/components/ottisip/OttiSipApp";

export const metadata: Metadata = { title: "OttiSip — Sip with Otti" };

export default function AppPage() {
  return <OttiSipApp />;
}
