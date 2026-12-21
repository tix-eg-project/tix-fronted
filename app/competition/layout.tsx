import type { Metadata } from "next";
import { getLang } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "مسابقة النقاط: اجمع نقاط واكسب جوايز | تيكس Tix مصر",
  description:
    "مسابقة النقاط من تيكس Tix: اجمع نقاط من مشترياتك ومهامك على الموقع، وتابع ترتيبك بين المتسابقين، واعرف مواعيد المسابقة والجوايز وشروط الاشتراك.",
  path: "/competition",
});

export default async function CompetitionLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <>
      <h1 className="sr-only">{lang === "en" ? "Tix points competition" : "مسابقة النقاط من تيكس"}</h1>
      {children}
    </>
  );
}
