import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "سياسة الخصوصية وحماية بيانات العملاء | تيكس Tix مصر",
  description:
    "سياسة الخصوصية في تيكس Tix: البيانات اللي بنجمعها عند التسوق، وإزاي بنستخدمها ونحميها، وحقوقك في الاطلاع على بياناتك أو تعديلها أو حذفها من حسابك.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
