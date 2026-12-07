import type { Metadata } from "next";
import Studio from "@/components/studio";

export const metadata: Metadata = { title: "PulseFlow — Today & Live Activity Studio" };

export default function AppPage() {
  return <Studio />;
}
