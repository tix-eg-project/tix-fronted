import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "سياسة الاستبدال والإرجاع خلال 14 يوم | تيكس Tix مصر",
  description:
    "سياسة الاستبدال والإرجاع في تيكس Tix: اطلب الإرجاع خلال 14 يوم من الاستلام من صفحة طلبك، واعرف أسباب الإرجاع ومين بيتحمل الشحن وشروط كل فئة.",
  path: "/return-policy",
});

export default function ReturnPolicyPage() {
  return <LegalPage kind="returns" />;
}
