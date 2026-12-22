import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "استعادة كلمة المرور | تيكس Tix مصر",
  description: "نسيت كلمة المرور؟ استعد حسابك على تيكس Tix بخطوات بسيطة.",
  path: "/forgot-password",
  index: false,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
