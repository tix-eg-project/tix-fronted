import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "إنشاء حساب جديد على تيكس Tix مصر",
  description: "اعمل حساب مجاني على تيكس Tix وابدأ التسوق: تابع طلباتك، واحفظ عناوينك، واجمع نقاط. توصيل خلال 1-3 أيام ودفع عند الاستلام.",
  path: "/register",
  index: false,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
