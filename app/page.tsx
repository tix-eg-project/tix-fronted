import type { Metadata } from "next";
import { cookies } from "next/headers";
import HeroBanner, { type Banner } from "@/components/HeroBanner";
import FlashDeals from "@/components/FlashDeals";
import OffersSection, { type Offer } from "@/components/OffersSection";
import LatestProducts from "@/components/LatestProducts";
import ProductCard from "@/components/ProductCard";
import ShopByCategory from "@/components/ShopByCategory";
import ForYouSection from "@/components/ForYouSection";
import { BestSellersHome } from "@/components/BestSellersSection";

import Link from "next/link";
import type { CategoryNavItem } from "@/utils/Types/navigation";
import type { ProductCardProps } from "@/utils/Types/products";
import { generateSlug, getProductImage, t as tApi } from "@/utils/helpers";
import { catalogHref } from "@/lib/catalogPath";
import { jsonLd, pageMeta, SITE_URL } from "@/lib/seo";
import productSlugs from "@/lib/product-slug-map.json";

export const metadata: Metadata = pageMeta({
  path: "/",
  title: "تيكس Tix | تسوق أونلاين في مصر - ملابس وإلكترونيات وتجميل",
  description:
    "تيكس Tix منصة تسوق أونلاين في مصر: ملابس، مستحضرات تجميل، إلكترونيات وأجهزة منزلية بأسعار منافسة. توصيل لكل المحافظات خلال 1-3 أيام ودفع عند الاستلام.",
});

const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://admin.tix-eg.com";

async function fetchCategoryProducts(
  categoryId: string | number,
  limit: number = 5,
  lang: string = "ar",
): Promise<ProductCardProps[]> {
  try {
    const res = await fetch(`${API_URL}/api/products?category_id=${categoryId}&limit=${limit}`, {
      cache: "no-store",
      headers: { "Accept-Language": lang, lang, Accept: "application/json" },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const products = Array.isArray(data.data) ? data.data : data.data?.data || [];
    return products.map(
      (p: any): ProductCardProps => ({
        id: String(p.id),
        name: p.name,
        price: p.price_after || p.price,
        originalPrice: p.price_before,
        image: getProductImage(p),
        images: p.images,
        rating: p.reviews?.average_rating || 0,
        reviewsCount: p.reviews?.count || 0,
        discount: p.discount || 0,
        colors: p.colors,
      }),
    );
  } catch {
    return [];
  }
}

async function fetchCategories(lang: string = "ar"): Promise<CategoryNavItem[]> {
  try {
    // الأقسام نادرًا ما بتتغير: نحفظها 5 دقايق بدل ما نسأل الـAPI في كل زيارة (رد أسرع للصفحة).
    const res = await fetch(`${API_URL}/api/categories`, {
      next: { revalidate: 300 },
      headers: { "Accept-Language": lang, lang, Accept: "application/json" },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.data)
      ? data.data.map((cat: any) => ({
          id: String(cat.id),
          name: tApi(cat.name, lang as "ar" | "en"),
          slug: String(cat.id),
          image: cat.image,
        }))
      : [];
  } catch {
    return [];
  }
}

// مقاس صورة البانر (عرض ÷ ارتفاع) من أول بايتات الملف بس، من غير تحميل الصورة كلها.
// بيتحفظ في الذاكرة عشان كل زيارة ماتطلبوش تاني.
const bannerRatioCache = new Map<string, number>();

function readImageSize(b: Uint8Array): { w: number; h: number } | null {
  const u16be = (i: number) => (b[i] << 8) | b[i + 1];
  const u16le = (i: number) => b[i] | (b[i + 1] << 8);
  // PNG
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b.length >= 24) {
    const w = ((b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19]) >>> 0;
    const h = ((b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23]) >>> 0;
    return { w, h };
  }
  // JPEG: ندوّر على أول SOF
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker === 0xff) { i++; continue; }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) { i += 2; continue; }
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { h: u16be(i + 5), w: u16be(i + 7) };
      }
      i += 2 + u16be(i + 2);
    }
    return null;
  }
  // WebP
  if (b.length >= 30 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") {
    const chunk = String.fromCharCode(...b.slice(12, 16));
    if (chunk === "VP8X") return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (chunk === "VP8 ") return { w: u16le(26) & 0x3fff, h: u16le(28) & 0x3fff };
    if (chunk === "VP8L") {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return { w: 1 + (bits & 0x3fff), h: 1 + ((bits >> 14) & 0x3fff) };
    }
  }
  return null;
}

async function getBannerRatio(url: string): Promise<number | undefined> {
  const cached = bannerRatioCache.get(url);
  if (cached) return cached;
  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: { Range: "bytes=0-65535" },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return undefined;
    const size = readImageSize(new Uint8Array(await res.arrayBuffer()));
    if (!size || !size.w || !size.h) return undefined;
    const ratio = size.w / size.h;
    bannerRatioCache.set(url, ratio);
    return ratio;
  } catch {
    return undefined;
  }
}

// البانرات بتتجاب من السيرفر عشان صورة البانر تبقى في الـHTML من أول لحظة (أسرع LCP وبدون قفز).
// null = فشل الطلب (المتصفح هيجرب تاني)، [] = مفيش بانرات.
async function fetchBanners(lang: string = "ar"): Promise<Banner[] | null> {
  try {
    // البانرات كمان بتتحفظ 5 دقايق (أي تعديل من لوحة التحكم يظهر خلال 5 دقايق بالكتير).
    const res = await fetch(`${API_URL}/api/banners`, {
      next: { revalidate: 300 },
      headers: { "Accept-Language": lang, lang, Accept: "application/json" },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const data = json?.data || json;
    if (!Array.isArray(data)) return null;
    const banners: Banner[] = data
      .filter((b: any) => b.title && b.title.trim().length > 0)
      .map((b: any) => ({
        id: b.id,
        title: b.title || "",
        subtitle: b.description || b.subtitle || "",
        image: b.image || undefined,
      }));
    return Promise.all(
      banners.map(async (b) => (b.image ? { ...b, ratio: await getBannerRatio(b.image) } : b)),
    );
  } catch {
    return null;
  }
}

// العروض وعرض الفلاش من السيرفر، عشان أقسامهم تظهر بشكلها النهائي من أول لحظة.
// undefined = الطلب فشل (المكوّن هيجرب من المتصفح).
async function fetchOffers(lang: string = "ar"): Promise<Offer[] | undefined> {
  try {
    const res = await fetch(`${API_URL}/api/offers`, {
      cache: "no-store",
      headers: { "Accept-Language": lang, lang, Accept: "application/json" },
    });
    if (!res.ok) return undefined;
    const json = await res.json();
    if (!json?.status) return undefined;
    const raw = json.data;
    return Array.isArray(raw) ? raw : raw?.data || [];
  } catch {
    return undefined;
  }
}

async function fetchFlashSale(lang: string = "ar"): Promise<any> {
  try {
    const res = await fetch(`${API_URL}/api/flash-sale`, {
      cache: "no-store",
      headers: { "Accept-Language": lang, lang, Accept: "application/json" },
    });
    if (!res.ok) return undefined;
    const json = await res.json();
    return json?.status ? json.data ?? null : null;
  } catch {
    return undefined;
  }
}

export default async function HomePage() {
  const cookieStore = await cookies();
  const lang = cookieStore.get("lang")?.value === "en" ? "en" : "ar";

  const [categories, banners, offers, flashOffer] = await Promise.all([
    fetchCategories(lang),
    fetchBanners(lang),
    fetchOffers(lang),
    fetchFlashSale(lang),
  ]);

  // Fetch products for each category showcase
  const categoryShowcases = await Promise.all(
    categories.slice(0, 4).map(async (cat) => ({
      id: cat.id,
      name: cat.name,
      products: await fetchCategoryProducts(cat.id, 10, lang),
    })),
  );

  // قايمة بالمنتجات اللي ظاهرة في الصفحة، علشان جوجل والذكاء الاصطناعي يعرفوا إن الرئيسية فيها منتجات
  const listed = categoryShowcases.flatMap((c) => c.products);
  const itemList = listed.length > 0 && {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: lang === "en" ? "Featured products at Tix" : "منتجات مختارة من تيكس",
    numberOfItems: listed.length,
    itemListElement: listed.map((p, i) => {
      // الرابط العربي الأساسي (اللي في خريطة الموقع) حتى لو الصفحة معروضة بالإنجليزي
      const slug = (productSlugs as Record<string, string>)[p.id] ?? (lang === "ar" ? generateSlug(tApi(p.name, lang)) : "");
      return {
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}/product/${p.id}${slug ? `/${slug}` : ""}`,
      };
    }),
  };

  return (
    <div className="min-h-screen bg-white">
      {itemList && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(itemList) }} />
      )}
      {/* العنوان الرئيسي للصفحة (H1) — لجوجل وقارئات الشاشة */}
      <h1 className="sr-only">
        {lang === "en" ? "Tix — Online Shopping in Egypt" : "تيكس Tix — منصة تسوق أونلاين في مصر"}
      </h1>

      {/* 1) Hero */}
      <HeroBanner initialBanners={banners} />

      {/* 2) Flash Deals */}
      <FlashDeals initialOffer={flashOffer} />

      {/* 3) Offers */}
      <OffersSection initialOffers={offers} />

      {/* 3.5) Shop by Category — circular icons */}
      <ShopByCategory categories={categories} />

      {/* 3.75) Picked for you — the AI model's picks */}
      <ForYouSection />

      {/* 3.9) Best sellers in each sub-category */}
      <BestSellersHome />

      {/* 4) Latest Products */}
      <LatestProducts />

      {/* 5) Category Showcases */}
      {categoryShowcases
        .filter((c) => c.products.length > 0)
        .map((cat) => (
          <section
            key={cat.id}
            className="container mx-auto px-4 py-8"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">{cat.name}</h2>
              <Link
                href={catalogHref("category", cat.id, cat.name, lang)}
                className="text-red-600 font-bold hover:underline"
              >
                {lang === "en" ? "View all →" : "عرض الكل ←"}
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
              {cat.products.map((product) => (
                <ProductCard key={product.id} {...product} />
              ))}
            </div>
          </section>
        ))}

    </div>
  );
}
