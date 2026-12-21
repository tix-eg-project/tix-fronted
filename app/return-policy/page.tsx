import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "سياسة الاستبدال والإرجاع خلال 14 يوم | تيكس Tix مصر",
  description:
    "سياسة الاستبدال والإرجاع في تيكس Tix: اطلب الإرجاع خلال 14 يوم من الاستلام من صفحة طلبك، واعرف أسباب الإرجاع ومين بيتحمل الشحن وشروط كل فئة.",
  path: "/return-policy",
});

export default function Page() {
  return (
    <PolicyPage endpoint="/return-policy" titleKey="returnPolicyTitle">
      <p>نحرص على رضاك التام. إذا لم تكن راضياً عن أي منتج، يمكنك إرجاعه وفقاً للشروط التالية:</p>
      <h3 className="text-text font-bold">1. فترة الإرجاع</h3>
      <p>يمكنك إرجاع المنتج خلال 14 يوماً من تاريخ الاستلام بشرط أن يكون المنتج في حالته الأصلية.</p>
      <h3 className="text-text font-bold">2. شروط الإرجاع</h3>
      <p>يجب أن يكون المنتج غير مستخدم وفي عبوته الأصلية مع جميع الملحقات والفاتورة.</p>
      <h3 className="text-text font-bold">3. استرداد المبلغ</h3>
      <p>يتم استرداد المبلغ خلال 5-7 أيام عمل بعد استلام وفحص المنتج المرتجع.</p>
    </PolicyPage>
  );
}
