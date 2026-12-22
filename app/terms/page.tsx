import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "الشروط والأحكام لاستخدام منصة تيكس Tix للتسوق أونلاين",
  description:
    "الشروط والأحكام لاستخدام موقع وتطبيق تيكس Tix في مصر: إنشاء الحساب، الطلبات والأسعار والدفع، التوصيل خلال 1-3 أيام، ومسؤوليات العميل والتاجر.",
  path: "/terms",
});

export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
