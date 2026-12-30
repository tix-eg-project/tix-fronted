import type { Dispatch } from "react";
import type { VariantItem, VariantSelection } from "./common";

export interface CartItem {
  id: number | string;
  productId: number | string;
  name: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  image: string;
  variant_item_id?: number | null;
  variant_item?: VariantItem | null;
  selections?: VariantSelection[];
  /** Set for loyalty-points products — price is legitimately 0, show points_price instead. */
  pointsPrice?: number | null;
  /** The most this line can hold: what is on the shelf, capped by the product's per-order limit. */
  maxQuantity?: number | null;
}

export interface CartState {
  items: CartItem[];
  total: number;
  count: number;
  isLoading: boolean;
}

export type CartAction =
  | { type: "SET_ITEMS"; payload: CartItem[] }
  | { type: "ADD_ITEM"; payload: CartItem }
  | { type: "REMOVE_ITEM"; payload: string | number }
  | { type: "UPDATE_QTY"; payload: { id: string | number; qty: number } }
  | { type: "CLEAR_CART" }
  | { type: "SET_LOADING"; payload: boolean };

/**
 * added: a new line. already: the same product (and size/colour) was in the
 * cart, nothing changed. updated: it was there, its quantity was set.
 */
export type AddToCartOutcome = "added" | "already" | "updated";

export interface AddToCartResult {
  outcome: AddToCartOutcome;
  /** The line's quantity afterwards. */
  quantity: number;
}

export interface AddToCartOptions {
  /** The customer picked this quantity (product page): an existing line takes it. */
  setQuantity?: boolean;
}

export interface CartContextType {
  state: CartState;
  dispatch: Dispatch<CartAction>;
  addToCart: (
    productId: number | string,
    quantity?: number,
    variantItemId?: number | null,
    offerId?: number | string | null,
    options?: AddToCartOptions,
  ) => Promise<AddToCartResult>;
  removeFromCart: (cartId: number | string) => Promise<void>;
  updateQuantity: (cartId: number | string, qty: number) => Promise<void>;
  clearCart: () => void;
  refreshCart: () => Promise<void>;
}
