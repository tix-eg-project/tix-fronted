"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { Check, Gift, Loader2, MapPin, Search, UserPlus, Users, X } from "lucide-react";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import ChatAvatar from "@/components/chat/ChatAvatar";
import type { Friend } from "@/utils/Types/chat";
import type { SharedCartShipTo } from "@/utils/Types/sharedCart";

interface Address {
  id: number;
  label: string;
  name: string;
  phone: string;
  city_id?: number | null;
  city_name?: string | null;
  address: string;
  is_default: boolean;
}

/**
 * "ابعت السلة لصاحب يدفعها": يختار صاحب واحد، الشحن ليه ولا لصاحبه، ورسالة.
 * صاحبه بتوصله سلة لوحدها؛ سلته هو بتفضل زي ما هي لحد ما تتدفع.
 */
export default function ShareCartModal({
  open,
  onClose,
  onSent,
  hasPointsItems,
}: {
  open: boolean;
  onClose: () => void;
  onSent: () => void;
  hasPointsItems: boolean;
}) {
  const { t } = useLanguage();
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [query, setQuery] = useState("");
  const [friendId, setFriendId] = useState<number | null>(null);
  const [shipTo, setShipTo] = useState<SharedCartShipTo>("payer");
  const [addressId, setAddressId] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFriends(null);
    setAddresses(null);
    setQuery("");
    setFriendId(null);
    setShipTo("payer");
    setNote("");
    api
      .get("/friends")
      .then((res) => setFriends(res.data?.data?.friends ?? []))
      .catch(() => {
        setFriends([]);
        toast.error(t("sharedCart.error"));
      });
    api
      .get("/addresses")
      .then((res) => {
        const list: Address[] = Array.isArray(res.data?.data) ? res.data.data : [];
        setAddresses(list);
        setAddressId((list.find((a) => a.is_default) || list[0])?.id ?? null);
      })
      .catch(() => setAddresses([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Escape closes, like the other dialogs.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, "");
    if (!friends || !q) return friends ?? [];
    return friends.filter(
      (f) => f.name.toLowerCase().includes(q) || (f.username ?? "").toLowerCase().includes(q),
    );
  }, [friends, query]);

  const picked = friends?.find((f) => f.id === friendId) ?? null;
  const canSend = !!friendId && (shipTo === "payer" || !!addressId) && !sending;

  const send = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      await api.post("/shared-carts", {
        friend_id: friendId,
        ship_to: shipTo,
        address_id: shipTo === "sender" ? addressId : null,
        note: note.trim() || null,
      });
      toast.success(t("sharedCart.sent", { name: picked?.name ?? "" }));
      onSent();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("sharedCart.error"));
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-cart-title"
      >
        <div className="flex items-start justify-between gap-3 p-5 pb-3">
          <div>
            <h3 id="share-cart-title" className="font-bold flex items-center gap-2">
              <Gift className="w-5 h-5" />
              {t("sharedCart.shareTitle")}
            </h3>
            <p className="text-xs text-gray-500 mt-1">{t("sharedCart.shareIntro")}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("sharedCart.close")} className="p-1 text-gray-400 hover:text-black">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 space-y-5 pb-2">
          {/* Friend */}
          <section>
            <p className="text-sm font-semibold mb-2 flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              {t("sharedCart.pickFriend")}
            </p>
            {friends === null ? (
              <div className="flex justify-center py-6">
                <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
              </div>
            ) : friends.length === 0 ? (
              <div className="text-center text-sm text-gray-500 py-4 space-y-3">
                <p>{t("sharedCart.noFriends")}</p>
                <Link
                  href="/account/friends"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-black text-white px-4 py-2 font-semibold"
                >
                  <UserPlus className="w-4 h-4" />
                  {t("sharedCart.addFriends")}
                </Link>
              </div>
            ) : (
              <>
                {friends.length > 6 && (
                  <div className="relative mb-2">
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t("sharedCart.searchFriends")}
                      dir="auto"
                      className="w-full rounded-lg border border-gray-300 ps-3 pe-9 py-2 text-sm focus:border-black focus:outline-none"
                    />
                    <Search className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  </div>
                )}
                <div className="max-h-56 overflow-y-auto -mx-1 px-1 space-y-1">
                  {shown.length === 0 && <p className="text-center text-sm text-gray-500 py-3">{t("sharedCart.noMatch")}</p>}
                  {shown.map((f) => {
                    const on = f.id === friendId;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFriendId(f.id)}
                        className={`w-full flex items-center gap-3 rounded-lg px-2 py-2 text-start border ${
                          on ? "border-black bg-gray-50" : "border-transparent hover:bg-gray-50"
                        }`}
                      >
                        <ChatAvatar person={f} size={36} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold truncate">{f.name}</div>
                          <div className="text-xs text-gray-500 truncate" dir="ltr">
                            @{f.username}
                          </div>
                        </div>
                        <span
                          className={`h-5 w-5 rounded-full border flex items-center justify-center ${
                            on ? "bg-black border-black text-white" : "border-gray-300"
                          }`}
                        >
                          {on && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {friends && friends.length > 0 && (
            <>
              {/* Shipping */}
              <section>
                <p className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4" />
                  {t("sharedCart.shipToLabel")}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(["sender", "payer"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setShipTo(v)}
                      className={`rounded-xl border-2 p-3 text-start transition-colors ${
                        shipTo === v ? "border-black bg-black/5" : "border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      <div className="text-sm font-semibold">
                        {t(v === "sender" ? "sharedCart.shipToMe" : "sharedCart.shipToPayer")}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        {t(v === "sender" ? "sharedCart.shipToMeHint" : "sharedCart.shipToPayerHint")}
                      </div>
                    </button>
                  ))}
                </div>

                {shipTo === "sender" && (
                  <div className="mt-3">
                    {addresses === null ? (
                      <div className="flex justify-center py-3">
                        <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                      </div>
                    ) : addresses.length === 0 ? (
                      <div className="text-sm text-gray-500 flex items-center justify-between gap-2 rounded-lg bg-gray-50 p-3">
                        <span>{t("sharedCart.noAddresses")}</span>
                        <Link href="/account/addresses" className="font-semibold text-black underline">
                          {t("sharedCart.addAddress")}
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {addresses.map((a) => {
                          const on = a.id === addressId;
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => setAddressId(a.id)}
                              className={`w-full text-start rounded-lg border p-2.5 text-xs flex items-start gap-2 ${
                                on ? "border-black bg-gray-50" : "border-gray-200 hover:border-gray-400"
                              }`}
                            >
                              <span
                                className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border flex items-center justify-center ${
                                  on ? "bg-black border-black text-white" : "border-gray-300"
                                }`}
                              >
                                {on && <Check className="w-3 h-3" />}
                              </span>
                              <span className="min-w-0">
                                <span className="font-semibold">{a.label}</span>
                                <span className="block text-gray-500 truncate">
                                  {a.address}
                                  {a.city_name && ` — ${a.city_name}`}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Note */}
              <section>
                <label className="text-sm font-semibold mb-2 block" htmlFor="share-cart-note">
                  {t("sharedCart.noteLabel")}
                </label>
                <textarea
                  id="share-cart-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("sharedCart.notePlaceholder")}
                  maxLength={300}
                  rows={2}
                  dir="auto"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-black focus:outline-none resize-none"
                />
              </section>

              {hasPointsItems && <p className="text-xs text-amber-700 bg-amber-50 rounded-lg p-2.5">{t("sharedCart.pointsSkipped")}</p>}
            </>
          )}
        </div>

        {friends && friends.length > 0 && (
          <div className="p-5 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={send}
              disabled={!canSend}
              className="w-full h-11 rounded-xl bg-black text-white font-bold disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
              {sending ? t("sharedCart.sending") : t("sharedCart.send")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
