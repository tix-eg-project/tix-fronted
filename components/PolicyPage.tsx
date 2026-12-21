// صفحات السياسات من السيرفر: النص كله موجود في الصفحة من أول تحميل (لجوجل والذكاء الاصطناعي).
import { apiGet, getLang } from "@/lib/catalog";
import dictionaries from "@/lib/i18n/dictionaries";

/** النص الجاي من لوحة التحكم فيه H1 خاص بيه، والصفحة ليها H1 واحد بس. */
function clean(html: string): string {
  return html.replace(/<(\/?)h1\b/gi, "<$1h2").replace(/\srtrvr-[a-z]+="[^"]*"/g, "");
}

export default async function PolicyPage({
  endpoint,
  titleKey,
  children,
}: {
  endpoint: string;
  titleKey: "privacyTitle" | "termsTitle" | "returnPolicyTitle";
  /** نص احتياطي لو لوحة التحكم مردتش */
  children: React.ReactNode;
}) {
  const lang = await getLang();
  const json = await apiGet(endpoint, lang, 600);
  const content: string = json?.data?.content || "";

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 md:py-14">
      <h1 className="section-title mb-6">{dictionaries.legal[lang][titleKey]}</h1>
      <div className="card p-6 md:p-8 prose prose-sm max-w-none text-text-muted leading-relaxed">
        {content ? (
          <div dir="rtl" dangerouslySetInnerHTML={{ __html: clean(content) }} />
        ) : (
          <div dir="rtl" className="space-y-4">{children}</div>
        )}
      </div>
    </div>
  );
}
