"use client";
import { createContext, useContext, useReducer, useEffect, useRef, ReactNode, useCallback } from "react";
import api from "@/lib/api";
import { getCookie } from "cookies-next";
import type { AddToCartOptions, AddToCartResult, CartAction, CartContextType, CartItem, CartState } from "@/utils/Types/cart";

function toCartItem(item: any): CartItem {
  return {
    id: item.id,
    productId: item.product?.id,
    name: item.product?.name || "",
    price: item.product?.variant_item?.price_after || item.product?.price_after || 0,
    originalPrice: item.product?.variant_item?.price_before || item.product?.price_before,
    quantity: item.quantity,
    image: item.product?.variant_item?.image || item.product?.images?.[0] || item.product?.image || "",
    variant_item_id: item.product?.variant_item?.id,
    selections: item.product?.variant_item?.selections || [],
    pointsPrice: item.product?.points_price ?? null,
  };
}

/** Same product and same size/colour (or both without one). */
function sameLine(item: CartItem, productId: number, variantItemId: number | null) {
  return Number(item.productId) === productId && (item.variant_item_id ? Number(item.variant_item_id) : null) === variantItemId;
}

function recalculate(items: CartItem[]) {
  return {
    items,
    total: items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    count: items.reduce((sum, i) => sum + i.quantity, 0),
  };
}

const MAX_QTY = 10;

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "SET_ITEMS":
      return { ...recalculate(action.payload), isLoading: false };
    case "ADD_ITEM": {
      const existing = state.items.find((i) => i.id === action.payload.id);
      const items = existing
        ? state.items.map((i) =>
            i.id === action.payload.id
              ? { ...i, quantity: Math.min(MAX_QTY, i.quantity + (action.payload.quantity || 1)) }
              : i,
          )
        : [...state.items, { ...action.payload, quantity: Math.min(MAX_QTY, action.payload.quantity || 1) }];
      return { ...recalculate(items), isLoading: false };
    }
    case "REMOVE_ITEM": {
      const items = state.items.filter((i) => i.id !== action.payload);
      return { ...recalculate(items), isLoading: false };
    }
    case "UPDATE_QTY": {
      const items = state.items
        .map((i) =>
          i.id === action.payload.id ? { ...i, quantity: Math.min(MAX_QTY, Math.max(0, action.payload.qty)) } : i,
        )
        .filter((i) => i.quantity > 0);
      return { ...recalculate(items), isLoading: false };
    }
    case "CLEAR_CART":
      return { items: [], total: 0, count: 0, isLoading: false };
    case "SET_LOADING":
      return { ...state, isLoading: action.payload };
    default:
      return state;
  }
}

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, {
    items: [],
    total: 0,
    count: 0,
    isLoading: false,
  });

  // The lines as last loaded, readable from callbacks without going stale.
  // loaded: false until the first /cart answer (or after the cart is cleared).
  const itemsRef = useRef<CartItem[]>([]);
  const loadedRef = useRef(false);

  const loadItems = useCallback(async (): Promise<CartItem[] | null> => {
    const token = (typeof window !== "undefined" ? localStorage.getItem("token") : null) || getCookie("auth_token");
    if (!token) return null;

    const response = await api.get("/cart");
    if (response.data.status && Array.isArray(response.data.data)) {
      const items: CartItem[] = response.data.data.map(toCartItem);
      itemsRef.current = items;
      loadedRef.current = true;
      dispatch({ type: "SET_ITEMS", payload: items });
      return items;
    }
    return null;
  }, []);

  const refreshCart = useCallback(async () => {
    const token = (typeof window !== "undefined" ? localStorage.getItem("token") : null) || getCookie("auth_token");
    if (!token) return;

    dispatch({ type: "SET_LOADING", payload: true });
    try {
      const items = await loadItems();
      if (!items) dispatch({ type: "SET_LOADING", payload: false });
    } catch {
      dispatch({ type: "SET_LOADING", payload: false });
    }
  }, [loadItems]);

  // Fetch cart on mount (if logged in)
  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  /**
   * The backend's /cart/add REPLACES a line that is already there with the
   * quantity sent. So a second "add" from a product card (quantity 1) used to
   * drop a line of 3 back to 1 and still say "added". Now:
   * - already there, from a card: nothing changes, outcome "already";
   * - already there, from the product page (setQuantity: the customer picked
   *   a quantity): the line takes that quantity, outcome "updated", or
   *   "already" when it is the same.
   */
  const addToCart = useCallback(
    async (
      productId: number | string,
      quantity: number = 1,
      variantItemId?: number | null,
      offerId?: number | string | null,
      options?: AddToCartOptions,
    ): Promise<AddToCartResult> => {
      if (!offerId) {
        let items: CartItem[] | null = loadedRef.current ? itemsRef.current : null;
        if (!items) {
          try {
            items = await loadItems();
          } catch {
            items = null;
          }
        }
        const existing = items?.find((i) => sameLine(i, Number(productId), variantItemId ? Number(variantItemId) : null));
        if (existing) {
          const wanted = Math.min(MAX_QTY, Math.max(1, Math.floor(quantity) || 1));
          if (!options?.setQuantity || wanted === existing.quantity) {
            return { outcome: "already", quantity: existing.quantity };
          }
          await api.put(`/cart/${existing.id}`, { quantity: wanted });
          await refreshCart();
          return { outcome: "updated", quantity: wanted };
        }
      }

      const formData = new FormData();
      formData.append("product_id", String(productId));
      formData.append("quantity", String(quantity));
      if (variantItemId) {
        formData.append("product_variant_item_id", String(variantItemId));
      }
      if (offerId) {
        formData.append("offer_id", String(offerId));
      }

      const response = await api.post("/cart/add", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (!response.data.status) {
        // Never report a refused add as added.
        throw Object.assign(new Error(response.data.message || "add to cart failed"), { response: { data: response.data } });
      }
      await refreshCart();

      return { outcome: "added", quantity };
    },
    [refreshCart, loadItems],
  );

  const removeFromCart = useCallback(
    async (cartId: number | string) => {
      dispatch({ type: "REMOVE_ITEM", payload: cartId });
      try {
        await api.delete(`/cart/${cartId}`);
        await refreshCart();
      } catch {
        await refreshCart(); // Revert on error
      }
    },
    [refreshCart],
  );

  const updateQuantity = useCallback(
    async (cartId: number | string, qty: number) => {
      if (qty < 1) return;
      const clampedQty = Math.min(MAX_QTY, qty);
      dispatch({ type: "UPDATE_QTY", payload: { id: cartId, qty: clampedQty } });
      try {
        await api.put(`/cart/${cartId}`, { quantity: clampedQty });
      } catch {
        await refreshCart(); // Revert on error
      }
    },
    [refreshCart],
  );

  const clearCart = useCallback(() => {
    // Signed out (or the cart emptied): the next add asks the server again.
    loadedRef.current = false;
    itemsRef.current = [];
    dispatch({ type: "CLEAR_CART" });
  }, []);

  // Quantity changes and removals update the state first: keep the ref on it.
  useEffect(() => {
    itemsRef.current = state.items;
  }, [state.items]);

  return (
    <CartContext.Provider
      value={{ state, dispatch, addToCart, removeFromCart, updateQuantity, clearCart, refreshCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
