import type { Metadata } from "next";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://tix-eg.com";

/** بيقص النص عند آخر كلمة كاملة قبل الحد، من غير ما يكسر كلمة في النص. */
export function clip(text: string, max: number): string {
  const s = (text || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return cut.slice(0, at > max * 0.6 ? at : max).replace(/[\s،,.\-–—|:+]+$/u, "");
}

/** أول عنوان من القايمة طوله مناسب لنتايج جوجل (60 حرف). */
export function pickTitle(options: string[], max = 60): string {
  return options.find((o) => o.length <= max) ?? clip(options[options.length - 1], max);
}

/** بيضيف جُمل للوصف طول ما هو لسه جوه الـ160 حرف. */
export function fitDescription(base: string, extras: string[] = [], max = 160): string {
  let out = clip(base, max);
  for (const extra of extras) {
    if (`${out} ${extra}`.length <= max) out = `${out} ${extra}`;
  }
  return out;
}

export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** عنوان ووصف ورابط أساسي وبيانات مشاركة خاصة بالصفحة نفسها. */
export function pageMeta({
  title,
  description,
  path,
  image,
  index = true,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  index?: boolean;
}): Metadata {
  const url = `${SITE_URL}${path === "/" ? "" : path}`;
  const images = image ? [{ url: image, alt: title }] : [{ url: "/og.png", width: 1200, height: 630, alt: "تيكس Tix" }];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: "تيكس Tix", locale: "ar_EG", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: `${SITE_URL}${c.path === "/" ? "" : c.path}`,
    })),
  };
}
