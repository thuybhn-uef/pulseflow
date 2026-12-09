import type { Metadata } from "next";
import { AuthPage } from "@/components/auth";

export const metadata: Metadata = { title: "OttiSip — Log in" };

export default function Page() {
  return <AuthPage mode="login" />;
}
