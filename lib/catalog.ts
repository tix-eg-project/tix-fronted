// بيانات الأقسام والمنتجات من السيرفر، علشان صفحات الأقسام توصل لجوجل كاملة من أول مرة.
import { cache } from "react";
import { cookies } from "next/headers";
import type { ProductCardProps } from "@/utils/Types/products";
import { getProductImage, t as tApi } from "@/utils/helpers";
import { catalogHref, type CatalogKind } from "@/lib/catalogPath";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://admin.tix-eg.com";

export type Lang = "ar" | "en";
export type ListingKind = CatalogKind | "brand";
export type Pagination = { current_page: number; last_page: number; total: number };

export type CatalogNode = {
  kind: CatalogKind;
  id: string;
  name: string;
  /** الرابط الأساسي (بالاسم العربي) */
  path: string;
  image?: string;
  parent?: CatalogNode;
  children: CatalogNode[];
};

export type Catalog = Record<CatalogKind, Map<string, CatalogNode>>;

export type Listing = { products: ProductCardProps[]; brands: string[]; pagination: Pagination | null };

export async function getLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "en" ? "en" : "ar";
}

/** undefined = الطلب فشل (غير "مش موجود"). */
export async function apiGet(path: string, lang: Lang, revalidate: number): Promise<any | undefined> {
  try {
    const res = await fetch(`${API_URL}/api${path}`, {
      headers: { "Accept-Language": lang, lang, Accept: "application/json" },
      next: { revalidate },
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined;
  }
}

function rows(json: any): any[] {
  if (Array.isArray(json?.data)) return json.data;
  return Array.isArray(json?.data?.data) ? json.data.data : [];
}

/** شجرة الأقسام: رئيسي ← فرعي ← ثانوي. null = الـ API مردش. */
export const getCatalog = cache(async (lang: Lang): Promise<Catalog | null> => {
  const [cats, subs, arCats, arSubs] = await Promise.all([
    apiGet("/categories", lang, 600),
    apiGet("/subcategories", lang, 600),
    lang === "ar" ? null : apiGet("/categories", "ar", 600),
    lang === "ar" ? null : apiGet("/subcategories", "ar", 600),
  ]);
  if (!cats || !subs) return null;

  // الاسم العربي لكل قسم، علشان الرابط يفضل واحد في اللغتين
  const arabic = new Map<string, string>();
  for (const c of rows(arCats ?? cats)) arabic.set(`category:${c.id}`, tApi(c.name, "ar"));
  for (const s of rows(arSubs ?? subs)) {
    arabic.set(`subcategory:${s.id}`, tApi(s.name, "ar"));
    for (const x of s.subsubcategories ?? []) arabic.set(`subsubcategory:${x.id}`, tApi(x.name, "ar"));
  }

  const node = (kind: CatalogKind, raw: any, parent?: CatalogNode): CatalogNode => ({
    kind,
    id: String(raw.id),
    name: tApi(raw.name, lang),
    path: catalogHref(kind, raw.id, arabic.get(`${kind}:${raw.id}`)),
    image: raw.image || undefined,
    parent,
    children: [],
  });

  const catalog: Catalog = { category: new Map(), subcategory: new Map(), subsubcategory: new Map() };
  for (const c of rows(cats)) catalog.category.set(String(c.id), node("category", c));
  for (const s of rows(subs)) {
    const parent = catalog.category.get(String(s.category_id));
    const sub = node("subcategory", s, parent);
    parent?.children.push(sub);
    catalog.subcategory.set(sub.id, sub);
    for (const x of s.subsubcategories ?? []) {
      const leaf = node("subsubcategory", x, sub);
      sub.children.push(leaf);
      catalog.subsubcategory.set(leaf.id, leaf);
    }
  }
  return catalog;
});

/** من الرئيسية لحد القسم نفسه. */
export function trail(node: CatalogNode): CatalogNode[] {
  return node.parent ? [...trail(node.parent), node] : [node];
}

export function toCard(p: any): ProductCardProps {
  return {
    id: String(p.id),
    name: p.name,
    price: p.price_after || p.price,
    originalPrice: p.price_before,
    image: getProductImage(p),
    images: p.images,
    discount: p.discount || 0,
    rating: p.avg_rating || p.reviews?.average_rating || 0,
    reviewsCount: p.reviews?.count || 0,
    colors: p.colors,
  };
}

/** رابط الـ API لمنتجات القسم (من غير رقم الصفحة). */
export function listingEndpoint(kind: ListingKind, id: string): string {
  return kind === "brand" ? `/brands/${id}/products?` : `/products?${kind}_id=${id}&`;
}

export const PER_PAGE = 40;

/** أول صفحة منتجات. undefined = الـ API مردش (المتصفح هيجرب تاني). */
export const getListing = cache(async (endpoint: string, lang: Lang): Promise<Listing | undefined> => {
  const json = await apiGet(`${endpoint}page=1&per_page=${PER_PAGE}`, lang, 120);
  if (!json?.status) return undefined;
  const list = rows(json);
  const counts = new Map<string, number>();
  for (const p of list) {
    const name = tApi(p.brand?.name ?? p.brand, lang).trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return {
    products: list.map(toCard),
    brands: [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name),
    pagination: json.pagination ?? null,
  };
});

/** أقل سعر في القسم كله، مش في أول صفحة بس. */
export const getMinPrice = cache(async (kind: CatalogKind, id: string, lang: Lang): Promise<number | undefined> => {
  const json = await apiGet(`/products?${kind}_id=${id}&sort=price&direction=asc&page=1&per_page=1`, lang, 600);
  const price = Number(rows(json)[0]?.price_after);
  return price > 0 ? price : undefined;
});
