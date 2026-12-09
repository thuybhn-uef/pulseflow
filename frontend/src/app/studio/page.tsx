import type { Metadata } from "next";
import LiveStudio from "@/components/livestudio/LiveStudio";

export const metadata: Metadata = { title: "OttiSip — Live Activity Studio" };

export default function StudioPage() {
  return <LiveStudio />;
}
