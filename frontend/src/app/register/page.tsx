import type { Metadata } from "next";
import { AuthPage } from "@/components/auth";

export const metadata: Metadata = { title: "PulseFlow — Sign up" };

export default function Page() {
  return <AuthPage mode="register" />;
}
