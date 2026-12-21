import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "تسجيل الدخول لحسابك | تيكس Tix مصر",
  description: "سجّل دخولك على تيكس Tix علشان تتابع طلباتك، وتحفظ المنتجات في المفضلة، وتجمع نقاط على مشترياتك من أكبر تشكيلة منتجات أونلاين في مصر.",
  path: "/login",
  index: false,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
