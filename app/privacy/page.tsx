import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "سياسة الخصوصية وحماية بيانات العملاء | تيكس Tix مصر",
  description:
    "سياسة الخصوصية في تيكس Tix: البيانات اللي بنجمعها عند التسوق، وإزاي بنستخدمها ونحميها، وحقوقك في الاطلاع على بياناتك أو تعديلها أو حذفها من حسابك.",
  path: "/privacy",
});

export default function Page() {
  return (
    <PolicyPage endpoint="/privacy-policy" titleKey="privacyTitle">
      <p>نحن في TIX نحترم خصوصيتك ونلتزم بحماية بياناتك الشخصية.</p>
      <h3 className="text-text font-bold">1. البيانات التي نجمعها</h3>
      <p>نجمع البيانات اللازمة لمعالجة طلباتك: الاسم، البريد الإلكتروني، رقم الهاتف، عنوان التوصيل.</p>
      <h3 className="text-text font-bold">2. استخدام البيانات</h3>
      <p>تُستخدم بياناتك لمعالجة الطلبات وتحسين تجربة التسوق. لا نشارك بياناتك مع أطراف ثالثة إلا لأغراض التوصيل والدفع.</p>
      <h3 className="text-text font-bold">3. أمان البيانات</h3>
      <p>نستخدم تقنيات تشفير متقدمة لحماية بياناتك المالية والشخصية.</p>
    </PolicyPage>
  );
}
