import type { Metadata } from "next";
import Studio from "@/components/studio";

export const metadata: Metadata = { title: "OttiSip — Sip with Otti" };

export default function AppPage() {
  return <Studio />;
}
