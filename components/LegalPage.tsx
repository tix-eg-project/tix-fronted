"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FileText, ShieldCheck, RotateCcw, Headphones, ChevronLeft, ChevronRight } from "lucide-react";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { legalDefault, type LegalDoc, type LegalKind, type LegalSection } from "@/lib/legalDefaults";

const PAGES: { kind: LegalKind; href: string; endpoint: string; titleKey: string; icon: typeof FileText }[] = [
  { kind: "returns", href: "/return-policy", endpoint: "/return-policy", titleKey: "legal.returnPolicyTitle", icon: RotateCcw },
  { kind: "privacy", href: "/privacy", endpoint: "/privacy-policy", titleKey: "legal.privacyTitle", icon: ShieldCheck },
  { kind: "terms", href: "/terms", endpoint: "/terms-policy", titleKey: "legal.termsTitle", icon: FileText },
];

/**
 * Text written in the dashboard, made into sections: short lines that start
 * with a number or end with ":" become headings, "-"/"•" lines become a list,
 * the rest paragraphs. Text with HTML tags is kept as HTML.
 */
function parsePlain(text: string): LegalDoc {
  const lines = text.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean);
  const sections: LegalSection[] = [];
  let intro = "";
  let current: LegalSection | null = null;

  const isHeading = (l: string) =>
    l.length <= 90 &&
    (/^#{1,4}\s/.test(l) || /^(\d{1,2}|[٠-٩]{1,2})\s*[.)\-–]\s*\S/.test(l) || /[:：]$/.test(l)) &&
    !/[.!؟?]$/.test(l.replace(/[:：]$/, ""));

  for (const line of lines) {
    if (isHeading(line)) {
      current = {
        title: line.replace(/^#{1,4}\s*/, "").replace(/^(\d{1,2}|[٠-٩]{1,2})\s*[.)\-–]\s*/, "").replace(/[:：]$/, ""),
        body: [],
        bullets: [],
      };
      sections.push(current);
    } else if (/^\s*[-•*▪●◦✓✔]\s*/.test(line)) {
      if (!current) {
        current = { title: "", body: [], bullets: [] };
        sections.push(current);
      }
      current.bullets!.push(line.replace(/^\s*[-•*▪●◦✓✔]\s*/, ""));
    } else if (!current) {
      intro = intro ? `${intro}\n${line}` : line;
    } else {
      current.body!.push(line);
    }
  }
  return { intro, sections };
}

function hasHtml(s: string) {
  return /<\/?(p|h[1-6]|ul|ol|li|br|div|strong|b|span|table)\b/i.test(s);
}

function slug(i: number) {
  return `section-${i + 1}`;
}

export default function LegalPage({ kind }: { kind: LegalKind }) {
  const { t, lang, dir } = useLanguage();
  const page = PAGES.find((p) => p.kind === kind)!;
  const [raw, setRaw] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .get(page.endpoint)
      .then((res) => {
        const data = res.data?.data || res.data;
        const content = typeof data?.content === "string" ? data.content : "";
        if (alive) setRaw(content.trim() || null);
      })
      .catch(() => alive && setRaw(null))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [page.endpoint, lang]);

  // HTML from the editor: headings get anchors so the side list can link them.
  const html = useMemo(() => {
    if (!raw || !hasHtml(raw) || typeof window === "undefined") return null;
    const doc = new DOMParser().parseFromString(`<div>${raw}</div>`, "text/html");
    doc.querySelectorAll("script,style,iframe,object,embed").forEach((n) => n.remove());
    doc.querySelectorAll("*").forEach((el) => {
      [...el.attributes].forEach((a) => {
        if (/^on/i.test(a.name) || /javascript:/i.test(a.value)) el.removeAttribute(a.name);
      });
    });
    const toc: { id: string; title: string }[] = [];
    doc.querySelectorAll("h1,h2,h3").forEach((h, i) => {
      const id = slug(i);
      h.id = id;
      toc.push({ id, title: h.textContent?.trim() || "" });
    });
    return { body: doc.body.firstElementChild?.innerHTML ?? raw, toc };
  }, [raw]);

  const doc: LegalDoc = useMemo(() => {
    if (raw && !hasHtml(raw)) {
      const parsed = parsePlain(raw);
      if (parsed.sections.length || parsed.intro) return parsed;
    }
    return legalDefault(kind, lang);
  }, [raw, kind, lang]);

  const toc = html ? html.toc : doc.sections.map((s, i) => ({ id: slug(i), title: s.title })).filter((s) => s.title);
  const Chevron = dir === "rtl" ? ChevronLeft : ChevronRight;
  const Icon = page.icon;

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Hero */}
      <section className="bg-black text-white">
        <div className="container mx-auto px-4 py-10 md:py-14">
          <nav className="flex items-center gap-1.5 text-xs text-gray-400 mb-4">
            <Link href="/" className="hover:text-white">{t("header.home")}</Link>
            <Chevron className="w-3 h-3" />
            <span>{t("extras.policies")}</span>
          </nav>
          <div className="flex items-center gap-4">
            <span className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
              <Icon className="w-6 h-6 md:w-7 md:h-7" />
            </span>
            <div>
              <h1 className="text-2xl md:text-4xl font-bold">{t(page.titleKey)}</h1>
              <p className="text-sm text-gray-400 mt-1">Tix</p>
            </div>
          </div>
        </div>
      </section>

      <div className="container mx-auto px-4 py-8 md:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 items-start">
          {/* Side: the policies and this page's sections */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <nav className="bg-white rounded-2xl border border-gray-200 p-2">
              <p className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">{t("extras.policies")}</p>
              {PAGES.map((p) => {
                const PIcon = p.icon;
                const active = p.kind === kind;
                return (
                  <Link
                    key={p.kind}
                    href={p.href}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                      active ? "bg-black text-white font-semibold" : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    <PIcon className="w-4 h-4 shrink-0" />
                    {t(p.titleKey)}
                  </Link>
                );
              })}
            </nav>

            {toc.length > 1 && (
              <nav className="hidden lg:block bg-white rounded-2xl border border-gray-200 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400 mb-2">{t("extras.onThisPage")}</p>
                <ol className="space-y-1.5 text-sm">
                  {toc.map((s, i) => (
                    <li key={s.id}>
                      <a href={`#${s.id}`} className="flex gap-2 text-gray-600 hover:text-black">
                        <span className="text-gray-400 tabular-nums">{i + 1}.</span>
                        <span className="line-clamp-2">{s.title}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}
          </aside>

          {/* Content */}
          <article className="space-y-4 min-w-0">
            {loading ? (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="skeleton h-4 rounded" style={{ width: `${95 - i * 9}%` }} />
                ))}
              </div>
            ) : html ? (
              <div
                className="bg-white rounded-2xl border border-gray-200 p-6 md:p-10 text-gray-700 leading-8 text-[15px]
                  [&_h1]:text-xl [&_h1]:font-bold [&_h1]:text-black [&_h1]:mt-8 [&_h1]:mb-3 [&_h1]:scroll-mt-24
                  [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-black [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:scroll-mt-24
                  [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-black [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:scroll-mt-24
                  [&_p]:mb-3 [&_ul]:list-disc [&_ul]:ps-6 [&_ul]:mb-4 [&_ol]:list-decimal [&_ol]:ps-6 [&_ol]:mb-4 [&_li]:mb-1.5 [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: html.body }}
              />
            ) : (
              <>
                {doc.intro && (
                  <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8">
                    {doc.intro.split("\n").map((p, i) => (
                      <p key={i} className="text-gray-700 leading-8 text-[15px]">{p}</p>
                    ))}
                  </div>
                )}
                {doc.sections.map((s, i) => (
                  <section key={i} id={slug(i)} className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 scroll-mt-24">
                    {s.title && (
                      <h2 className="flex items-center gap-3 text-lg md:text-xl font-bold text-black mb-4">
                        <span className="w-8 h-8 rounded-full bg-black text-white text-sm flex items-center justify-center shrink-0 tabular-nums">
                          {i + 1}
                        </span>
                        {s.title}
                      </h2>
                    )}
                    {s.body?.map((p, j) => (
                      <p key={j} className="text-gray-700 leading-8 text-[15px] mb-3 last:mb-0">{p}</p>
                    ))}
                    {s.bullets && s.bullets.length > 0 && (
                      <ul className="space-y-2.5 mt-2">
                        {s.bullets.map((b, j) => (
                          <li key={j} className="flex gap-3 text-gray-700 leading-7 text-[15px]">
                            <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-black shrink-0" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </>
            )}

            {/* Help */}
            <div className="rounded-2xl bg-black text-white p-6 md:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                  <Headphones className="w-6 h-6" />
                </span>
                <div>
                  <p className="font-bold text-lg">{t("extras.needHelp")}</p>
                  <p className="text-sm text-gray-400">{t("extras.needHelpText")}</p>
                </div>
              </div>
              <Link href="/contact" className="inline-flex items-center h-11 px-6 rounded-full bg-white text-black font-bold hover:bg-gray-200">
                {t("extras.contactUs")}
              </Link>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
