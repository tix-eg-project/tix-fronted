// "Pay for my cart": a customer sends their cart to a friend, who gets it as a
// separate cart, can drop items or decline, and pays it from checkout with
// the X-Shared-Cart header. Backend: /api/shared-carts.

import type { ChatPerson } from "./chat";

export type SharedCartStatus = "pending" | "paid" | "declined" | "cancelled";
export type SharedCartShipTo = "sender" | "payer";

export interface SharedCartItem {
  id: number;
  product: {
    id: number;
    name: string;
    price_before: number;
    price_after: number;
    images: string[];
    variant_item: { id: number; selections: { variant: string; value: string }[]; image: string | null } | null;
    points_price: number | null;
  };
  quantity: number;
}

export interface SharedCart {
  id: number;
  status: SharedCartStatus;
  /** incoming: someone sent it to me to pay. outgoing: I sent it. */
  direction: "incoming" | "outgoing";
  /** The other side: the sender for incoming, the payer for outgoing. */
  user: ChatPerson;
  ship_to: SharedCartShipTo;
  /** The sender's address, only when it ships to the sender. */
  ship: {
    name: string | null;
    phone: string | null;
    city_id: number | null;
    city_name: string | null;
    address: string | null;
  } | null;
  note: string | null;
  items_count: number;
  /** Only while pending. */
  items: SharedCartItem[];
  total: number;
  order_id: number | null;
  paid_at: string | null;
  created_at: string | null;
}

export interface SharedCartsResponse {
  incoming: SharedCart[];
  outgoing: SharedCart[];
}

/** Sent on /summary, /checkout and /loyalty/checkout-preview to pay a shared cart. */
export const SHARED_CART_HEADER = "X-Shared-Cart";
export const SHARED_CART_UNAVAILABLE = "shared_cart_not_available";
