import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "الشروط والأحكام لاستخدام منصة تيكس Tix للتسوق أونلاين",
  description:
    "الشروط والأحكام لاستخدام موقع وتطبيق تيكس Tix في مصر: إنشاء الحساب، الطلبات والأسعار والدفع، التوصيل خلال 1-3 أيام، ومسؤوليات العميل والتاجر.",
  path: "/terms",
});

export default function Page() {
  return (
    <PolicyPage endpoint="/terms-policy" titleKey="termsTitle">
      <p>مرحباً بك في منصة TIX للتجارة الإلكترونية. باستخدامك لهذا الموقع، فإنك توافق على الالتزام بهذه الشروط والأحكام.</p>
      <h3 className="text-text font-bold">1. الاستخدام العام</h3>
      <p>يجب أن تكون 18 عاماً على الأقل لاستخدام هذا الموقع.</p>
      <h3 className="text-text font-bold">2. الطلبات والمدفوعات</h3>
      <p>جميع الأسعار المعروضة بالجنيه المصري (EGP) وتشمل الضرائب المطبقة.</p>
    </PolicyPage>
  );
}
