"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { toast } from "react-toastify";
import { Gift, Loader2, MapPin, Send, Trash2, Truck } from "lucide-react";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { useChat } from "@/context/ChatContext";
import ChatAvatar from "@/components/chat/ChatAvatar";
import { formatCurrency, generateSlug } from "@/utils/helpers";
import type { SharedCart, SharedCartItem, SharedCartsResponse, SharedCartStatus } from "@/utils/Types/sharedCart";

const STATUS_STYLE: Record<SharedCartStatus, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  paid: "bg-green-50 text-green-700 border-green-200",
  declined: "bg-gray-100 text-gray-600 border-gray-200",
  cancelled: "bg-gray-100 text-gray-600 border-gray-200",
};

const OUTGOING_SHOWN = 5;

/**
 * على صفحة السلة: السلات اللي أصحابي بعتوهالي أدفعها، واللي أنا بعتها.
 * بيتحدث لوحده لما الطرف التاني يعمل حاجة (cart.shared / cart.updated).
 */
export default function SharedCartsPanel({
  reloadKey,
  onOwnCartChanged,
}: {
  /** Bump to reload (after sending a cart). */
  reloadKey: number;
  /** A cart I sent was paid: its products left my own cart. */
  onOwnCartChanged: () => void;
}) {
  const { t } = useLanguage();
  const { subscribe, summary, refreshSummary } = useChat();
  const [data, setData] = useState<SharedCartsResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/shared-carts");
      if (res.data?.status) setData(res.data.data);
    } catch {
      /* keep what is on screen */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  useEffect(
    () =>
      subscribe((e) => {
        if (e.type === "cart.shared" || e.type === "reconnected") load();
        if (e.type === "cart.updated") {
          load();
          if (e.status === "paid") onOwnCartChanged();
        }
      }),
    [subscribe, load, onOwnCartChanged],
  );

  // No live socket: the header badge still polls. When its count moves a cart
  // arrived or closed, so reload. And on coming back to the tab.
  const count = summary.shared_carts ?? 0;
  const seen = useRef(count);
  useEffect(() => {
    if (seen.current !== count) {
      seen.current = count;
      load();
    }
  }, [count, load]);
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  const act = async (key: string, fn: () => Promise<any>, done: string) => {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
      toast.success(t(done));
      await load();
      refreshSummary();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("sharedCart.error"));
      load();
    } finally {
      setBusy(null);
    }
  };

  const removeItem = (cart: SharedCart, item: SharedCartItem) =>
    act(`item-${item.id}`, () => api.delete(`/shared-carts/${cart.id}/items/${item.id}`), "sharedCart.itemRemoved");

  const decline = (cart: SharedCart) => {
    if (!window.confirm(t("sharedCart.declineConfirm"))) return;
    act(`decline-${cart.id}`, () => api.post(`/shared-carts/${cart.id}/decline`), "sharedCart.declined");
  };

  const cancel = (cart: SharedCart) => {
    if (!window.confirm(t("sharedCart.cancelConfirm"))) return;
    act(`cancel-${cart.id}`, () => api.delete(`/shared-carts/${cart.id}`), "sharedCart.cancelled");
  };

  if (!data) return null;
  const incoming = data.incoming;
  // Waiting ones first, then the latest few that already closed.
  const outgoing = [
    ...data.outgoing.filter((c) => c.status === "pending"),
    ...data.outgoing.filter((c) => c.status !== "pending"),
  ].slice(0, OUTGOING_SHOWN);

  if (incoming.length === 0 && outgoing.length === 0) return null;

  return (
    <div className="space-y-6 mb-8">
      {incoming.length > 0 && (
        <section>
          <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
            <Gift className="w-5 h-5" />
            {t("sharedCart.incomingTitle")}
          </h2>
          <div className="space-y-4">
            {incoming.map((cart) => (
              <div key={cart.id} className="bg-white rounded-xl shadow-sm border-2 border-amber-200 overflow-hidden">
                <div className="p-4 flex items-start gap-3 bg-amber-50/60">
                  <ChatAvatar person={cart.user} size={40} />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm">{t("sharedCart.incomingFrom", { name: cart.user.name })}</p>
                    <p className="text-xs text-gray-600 mt-0.5 flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 shrink-0" />
                      {cart.ship_to === "sender"
                        ? t("sharedCart.shipsToSender", { name: cart.user.name })
                        : t("sharedCart.shipsToPayer")}
                      {cart.ship_to === "sender" && cart.ship?.city_name && ` — ${cart.ship.city_name}`}
                    </p>
                    {cart.note && (
                      <p className="text-sm mt-2 bg-white rounded-lg px-3 py-2 border border-amber-100" dir="auto">
                        {cart.note}
                      </p>
                    )}
                  </div>
                </div>

                <ul className="divide-y divide-gray-100">
                  {cart.items.map((item) => {
                    const img = item.product.variant_item?.image || item.product.images?.[0] || "/pl1.jpg";
                    const href = `/product/${item.product.id}/${generateSlug(item.product.name)}`;
                    const discounted = item.product.price_before > item.product.price_after;
                    return (
                      <li key={item.id} className="p-3 flex gap-3 items-center">
                        <Link href={href} className="shrink-0">
                          <Image
                            src={img}
                            alt={item.product.name}
                            width={64}
                            height={64}
                            className="w-16 h-16 object-cover rounded-lg bg-gray-50"
                          />
                        </Link>
                        <div className="flex-1 min-w-0">
                          <Link href={href} className="text-sm font-semibold line-clamp-2">
                            {item.product.name}
                          </Link>
                          {!!item.product.variant_item?.selections?.length && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {item.product.variant_item.selections.map((s, i) => (
                                <span key={i} className="text-[10px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                                  {s.variant}: {s.value}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="text-xs mt-1">
                            <span className={discounted ? "text-red-600 font-bold" : "font-bold"}>
                              {formatCurrency(item.product.price_after)}
                            </span>
                            {discounted && (
                              <span className="text-gray-400 line-through ms-1.5">{formatCurrency(item.product.price_before)}</span>
                            )}
                            <span className="text-gray-500"> × {item.quantity}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(cart, item)}
                          disabled={!!busy}
                          className="p-2 text-red-600 hover:text-red-700 disabled:opacity-40"
                          aria-label={t("sharedCart.removeItem")}
                          title={t("sharedCart.removeItem")}
                        >
                          {busy === `item-${item.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <div className="p-4 border-t border-gray-100 flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[8rem]">
                    <span className="text-xs text-gray-500">{t("cart.subtotal")}</span>
                    <p className="font-bold text-lg">{formatCurrency(cart.total)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => decline(cart)}
                    disabled={!!busy}
                    className="h-10 px-4 rounded-lg border border-gray-300 text-sm font-medium hover:border-gray-500 disabled:opacity-40"
                  >
                    {busy === `decline-${cart.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : t("sharedCart.decline")}
                  </button>
                  <Link
                    href={`/checkout?shared=${cart.id}`}
                    className="h-10 px-5 rounded-lg bg-black text-white text-sm font-bold flex items-center gap-2 hover:bg-gray-800"
                  >
                    <Gift className="w-4 h-4" />
                    {t("sharedCart.payThisCart")}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {outgoing.length > 0 && (
        <section>
          <h2 className="text-sm font-bold mb-2 flex items-center gap-2 text-gray-700">
            <Send className="w-4 h-4" />
            {t("sharedCart.outgoingTitle")}
          </h2>
          <ul className="bg-white rounded-xl shadow-sm border border-gray-100 divide-y divide-gray-100">
            {outgoing.map((cart) => (
              <li key={cart.id} className="p-3 flex items-center gap-3">
                <ChatAvatar person={cart.user} size={32} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{t("sharedCart.outgoingTo", { name: cart.user.name })}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1 flex-wrap">
                    {t("sharedCart.itemsCount", { count: cart.items_count })}
                    {cart.status === "pending" && cart.total > 0 && <> · {formatCurrency(cart.total)}</>}
                    {cart.ship_to === "sender" && (
                      <span className="inline-flex items-center gap-0.5">
                        · <MapPin className="w-3 h-3" />
                        {t("sharedCart.shipToMe")}
                      </span>
                    )}
                  </p>
                </div>
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${STATUS_STYLE[cart.status]}`}>
                  {t(`sharedCart.status_${cart.status}`)}
                </span>
                {cart.status === "pending" && (
                  <button
                    type="button"
                    onClick={() => cancel(cart)}
                    disabled={!!busy}
                    className="text-xs text-red-600 hover:underline disabled:opacity-40"
                  >
                    {busy === `cancel-${cart.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : t("sharedCart.cancel")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
