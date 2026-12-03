"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { Check, Loader2, Send, UserPlus } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import ChatAvatar from "@/components/chat/ChatAvatar";
import type { Friend } from "@/utils/Types/chat";

const MAX_FRIENDS = 10;

/** "Send to a friend" on the product page: pick friends, add a note, send. */
export default function ShareWithFriendButton({ productId }: { productId: number }) {
  const { t } = useLanguage();
  const { state: authState } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const start = async () => {
    if (!authState.isAuthenticated) {
      toast.info(t("chat.loginToShare"));
      router.push(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setOpen(true);
    setPicked([]);
    setNote("");
    try {
      const res = await api.get("/friends");
      setFriends(res.data?.data?.friends ?? []);
    } catch {
      setFriends([]);
      toast.error(t("chat.loadError"));
    }
  };

  const toggle = (id: number) =>
    setPicked((p) => {
      if (p.includes(id)) return p.filter((x) => x !== id);
      if (p.length >= MAX_FRIENDS) {
        toast.info(t("chat.shareMax", { max: MAX_FRIENDS }));
        return p;
      }
      return [...p, id];
    });

  const send = async () => {
    if (picked.length === 0) {
      toast.info(t("chat.sharePickAtLeastOne"));
      return;
    }
    setSending(true);
    try {
      const res = await api.post("/chat/share-product", {
        product_id: productId,
        friend_ids: picked,
        body: note.trim() || null,
      });
      toast.success(res.data?.message);
      setOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("common.error"));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={start}
        className="w-full h-11 text-sm font-medium rounded-xl border bg-white text-gray-700 border-gray-200 hover:border-gray-400 hover:text-black transition-colors mt-2 flex items-center justify-center gap-2"
      >
        <Send className="w-4 h-4" />
        {t("chat.shareWithFriend")}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4" onClick={() => setOpen(false)}>
          <div
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
          >
            <h3 className="font-bold">{t("chat.shareTitle")}</h3>

            <div className="flex-1 min-h-0 overflow-y-auto -mx-1 px-1 space-y-1">
              {friends === null ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                </div>
              ) : friends.length === 0 ? (
                <div className="text-center text-sm text-gray-500 py-4 space-y-3">
                  <p>{t("chat.shareNoFriends")}</p>
                  <Link
                    href="/account/friends"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-black text-white px-4 py-2 font-semibold"
                  >
                    <UserPlus className="w-4 h-4" />
                    {t("chat.shareAddFriends")}
                  </Link>
                </div>
              ) : (
                friends.map((f) => {
                  const on = picked.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => toggle(f.id)}
                      className={`w-full flex items-center gap-3 rounded-lg px-2 py-2 text-start ${on ? "bg-gray-100" : "hover:bg-gray-50"}`}
                    >
                      <ChatAvatar person={f} size={36} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate">{f.name}</div>
                        <div className="text-xs text-gray-500 truncate" dir="ltr">@{f.username}</div>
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
                })
              )}
            </div>

            {friends && friends.length > 0 && (
              <>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("chat.shareNote")}
                  maxLength={500}
                  dir="auto"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm">
                    {t("chat.cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={send}
                    disabled={sending || picked.length === 0}
                    className="rounded-lg bg-black text-white px-4 py-2 text-sm font-semibold disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {sending && <Loader2 className="w-4 h-4 animate-spin" />}
                    {t("chat.shareSend")}
                    {picked.length > 0 && ` (${picked.length})`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
