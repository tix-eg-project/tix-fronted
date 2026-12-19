import api from "@/lib/api";
import { getCookie } from "cookies-next";

/* ─── Guest cart ───
 * A visitor without an account keeps their lines in this browser. The API
 * prices them (POST /cart/guest) so the cart page shows real prices and
 * pictures, and the moment they sign in the lines join their account's cart
 * (POST /cart/merge). Checkout itself still needs an account. */
const GUEST_KEY = "tix_guest_cart";
const GUEST_MAX_QTY = 10;

export type GuestLine = {
  product_id: number;
  quantity: number;
  product_variant_item_id: number | null;
  offer_id?: number | null;
};

export function hasToken(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(localStorage.getItem("token") || getCookie("auth_token"));
}

export function readGuest(): GuestLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(GUEST_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .map((l: any) => ({
        product_id: Number(l?.product_id) || 0,
        quantity: Math.min(GUEST_MAX_QTY, Math.max(1, Number(l?.quantity) || 1)),
        product_variant_item_id: l?.product_variant_item_id ? Number(l.product_variant_item_id) : null,
        offer_id: l?.offer_id ? Number(l.offer_id) : null,
      }))
      .filter((l) => l.product_id > 0)
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function writeGuest(lines: GuestLine[]) {
  try {
    if (lines.length) localStorage.setItem(GUEST_KEY, JSON.stringify(lines.slice(0, 50)));
    else localStorage.removeItem(GUEST_KEY);
  } catch {
    // storage full or blocked: the cart lives only in this tab
  }
}

/** The line key the API gives a guest row: g:{product}:{variant|0}. */
export function guestKey(productId: number, variantItemId: number | null) {
  return `g:${productId}:${variantItemId ?? 0}`;
}

export function parseGuestKey(id: number | string): { productId: number; variantItemId: number | null } | null {
  const m = /^g:(\d+):(\d+)$/.exec(String(id));
  if (!m) return null;
  return { productId: Number(m[1]), variantItemId: Number(m[2]) || null };
}


/**
 * Moves the browser's guest lines into the signed-in account's cart. Called
 * right after sign-in, before any redirect, so the checkout finds them there.
 * Never throws: a failed merge keeps the lines for the next try.
 */
export async function mergeGuestCart(): Promise<void> {
  const lines = readGuest();
  if (!lines.length || !hasToken()) return;
  try {
    await api.post("/cart/merge", { items: lines });
    writeGuest([]);
  } catch {
    // kept for the next sign-in or page load
  }
}
