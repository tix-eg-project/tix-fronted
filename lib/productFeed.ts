// كل المنتجات من الـ API، لخريطة الموقع وملف المنتجات (Google Merchant Center).
// بتتحفظ ساعة، فالمنتج الجديد من لوحة التحكم يوصل لجوجل خلال ساعة من غير ما نستنى نشر جديد.
import { generateSlug } from "@/utils/helpers";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://admin.tix-eg.com";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://tix-eg.com";
const PER_PAGE = 500;
export const FEED_REVALIDATE = 3600;

export type FeedProduct = {
  id: string;
  name: string;
  slug: string;
  url: string;
  description: string;
  priceBefore: number;
  priceAfter: number;
  brand: string;
  images: string[];
  productType: string[];
};

const text = (v: unknown): string =>
  typeof v === "string" ? v : v && typeof v === "object" ? String((v as any).ar || (v as any).en || "") : "";

export const plain = (html: unknown): string =>
  text(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// fresh: من غير أي كاش (ملف Merchant Center فيه أسعار، فلازم تكون الحالية).
async function fetchPage(page: number, fresh: boolean): Promise<any | null> {
  try {
    const bust = fresh ? `&t=${Math.floor(Date.now() / 60_000)}` : "";
    const res = await fetch(`${API_URL}/api/products?per_page=${PER_PAGE}&page=${page}${bust}`, {
      headers: { Accept: "application/json", lang: "ar", "Accept-Language": "ar" },
      ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: FEED_REVALIDATE } }),
      signal: AbortSignal.timeout(20000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** كل المنتجات، أو null لو أي صفحة فشلت (علشان مانطلعش قايمة ناقصة). */
export async function getAllProducts({ fresh = false } = {}): Promise<FeedProduct[] | null> {
  const first = await fetchPage(1, fresh);
  if (!first || !Array.isArray(first.data)) return null;
  const last = Number(first.pagination?.last_page) || 1;
  const rest = await Promise.all(Array.from({ length: last - 1 }, (_, i) => fetchPage(i + 2, fresh)));
  if (rest.some((p) => !p || !Array.isArray(p.data))) return null;

  const seen = new Set<string>();
  const out: FeedProduct[] = [];
  for (const p of [first, ...rest].flatMap((page) => page.data)) {
    const id = String(p?.id ?? "");
    const name = text(p?.name).trim();
    const slug = generateSlug(name);
    if (!id || !slug || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name,
      slug,
      url: `${SITE_URL}/product/${id}/${slug}`,
      description: plain(p.short_description) || name,
      priceBefore: Number(p.price_before) || 0,
      priceAfter: Number(p.price_after || p.price) || 0,
      brand: text(p.brand?.name ?? p.brand).trim(),
      images: (Array.isArray(p.images) ? p.images : [p.image]).filter(
        (img: unknown): img is string => typeof img === "string" && /^https?:\/\//.test(img),
      ),
      productType: [text(p.category), text(p.subcategory), text(p.subsubcategories?.[0]?.name)]
        .map((s) => s.trim())
        .filter(Boolean),
    });
  }
  return out;
}
