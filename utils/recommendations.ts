import api from "@/lib/api";
import { getProductImage } from "@/utils/helpers";
import type { ProductCardProps } from "@/utils/Types/products";

/**
 * Where a visitor came from when they open a product. It rides on the link
 * as ?ref=… and is sent with the page view, so the AI model can learn from it
 * and we can measure which suggestions get clicked. The backend keeps only
 * these values and drops anything else.
 */
export type RecSource = "similar" | "bundle" | "outfit" | "for_you" | "cart";

const SOURCES: readonly RecSource[] = ["similar", "bundle", "outfit", "for_you", "cart"];

/** A product from any recommendation link, in the shape the product cards use. */
export function mapRecProduct(p: any): ProductCardProps {
  return {
    id: String(p.id),
    name: p.name,
    price: p.price_after ?? p.price,
    originalPrice: p.price_before,
    image: getProductImage(p),
    images: p.images,
    rating: p.reviews?.average_rating ?? p.avg_rating ?? 0,
    reviewsCount: p.reviews?.count ?? p.reviews_count ?? 0,
    discount: p.discount ?? 0,
    colors: p.colors,
  };
}

/** The product list inside a recommendation response, whatever its wrapping. */
export function recList(res: any): any[] {
  const data = res?.data?.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

/** The product page link, with where the click came from. */
export function productHref(id: string | number, slug: string, source?: RecSource): string {
  const base = `/product/${id}/${slug}`;
  return source ? `${base}?ref=${source}` : base;
}

const GUEST_KEY = "tix_guest_id";

/**
 * A random id that stays in this browser, so a visitor's views count as one
 * person before they log in. Holds no personal data.
 */
function guestId(): string | null {
  try {
    let id = localStorage.getItem(GUEST_KEY);
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID().replace(/-/g, "")
          : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(GUEST_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** The ?ref= of the current address, when it is one we know. */
export function currentRefSource(): RecSource | undefined {
  if (typeof window === "undefined") return undefined;
  const ref = new URLSearchParams(window.location.search).get("ref");
  return SOURCES.includes(ref as RecSource) ? (ref as RecSource) : undefined;
}

/**
 * Tells the model a product page was opened. Never shows an error and never
 * slows the page: a lost view only means a little less to learn from.
 */
export function trackProductView(productId: string | number, source?: RecSource): void {
  if (typeof window === "undefined") return;
  rememberViewed(productId);
  const loggedIn = Boolean(localStorage.getItem("token") || document.cookie.includes("auth_token="));
  const body: Record<string, unknown> = { product_id: Number(productId) };
  if (source) body.source = source;
  if (!loggedIn) {
    const id = guestId();
    if (!id) return;
    body.guest_id = id;
  }
  api.post("/events/view", body).catch(() => {});
}

/** العميل فتح منتج من نتايج البحث: البحث بيتعلم منها. غلطة هنا مابتعطلش حاجة. */
export function trackSearchClick(query: string, productId: string | number): void {
  const q = query.trim().slice(0, 150);
  const id = guestId();
  if (!q || !id || !Number(productId)) return;
  api.post("/search/click", { q, product_id: Number(productId), guest_id: id }).catch(() => {});
}

const VIEWED_KEY = "tix_recently_viewed";
const VIEWED_MAX = 30;

/** Keeps the last products this browser opened, newest first, for "recently viewed". */
function rememberViewed(productId: string | number): void {
  try {
    const id = Number(productId);
    if (!id) return;
    const list = recentlyViewedIds().filter((x) => x !== id);
    list.unshift(id);
    localStorage.setItem(VIEWED_KEY, JSON.stringify(list.slice(0, VIEWED_MAX)));
  } catch {
    // private mode or full storage: the section just stays empty
  }
}

/** Product ids this browser opened, newest first. */
export function recentlyViewedIds(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(VIEWED_KEY) || "[]");
    return Array.isArray(raw) ? raw.map(Number).filter((n) => Number.isFinite(n) && n > 0) : [];
  } catch {
    return [];
  }
}

/** The recently viewed products themselves, still on sale, in the order they were opened. */
export async function fetchRecentlyViewed(limit = 12, exclude: Array<string | number> = []): Promise<ProductCardProps[]> {
  const ids = recentlyViewedIds();
  const loggedIn =
    typeof window !== "undefined" &&
    Boolean(localStorage.getItem("token") || document.cookie.includes("auth_token="));
  if (!ids.length && !loggedIn) return [];
  try {
    const res = await api.get("/recommendations/recently-viewed", {
      params: { ids: ids.join(","), limit, exclude: exclude.join(",") },
    });
    return recList(res).map(mapRecProduct);
  } catch {
    return [];
  }
}
