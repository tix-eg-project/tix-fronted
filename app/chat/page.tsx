"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-toastify";
import { Bell, BellOff, Image as ImageIcon, Loader2, MessageCircle, ShoppingBag, UserPlus, Users } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useChat } from "@/context/ChatContext";
import { useLanguage } from "@/context/LanguageContext";
import ChatAvatar from "@/components/chat/ChatAvatar";
import ChatThread from "@/components/chat/ChatThread";
import type { Conversation } from "@/utils/Types/chat";
import { isChatSoundOn, setChatSoundOn } from "@/lib/chatSound";

const LIST_POLL_MS = 15_000;

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
        </div>
      }
    >
      <ChatPageInner />
    </Suspense>
  );
}

function ChatPageInner() {
  const { t, lang } = useLanguage();
  const { state: authState } = useAuth();
  const me = Number(authState.user?.id);
  const { subscribe, realtimeConnected, summary } = useChat();
  const params = useSearchParams();
  const router = useRouter();

  const active = Number(params.get("c")) || null;
  const withUser = Number(params.get("with")) || null;

  const [list, setList] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const listTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadList = useCallback(async () => {
    try {
      const res = await api.get("/chat/conversations");
      if (res.data?.status) setList(res.data.data);
    } catch {
      /* keep the list we have */
    } finally {
      setLoading(false);
    }
  }, []);

  const reloadListSoon = useCallback(() => {
    if (listTimer.current) clearTimeout(listTimer.current);
    listTimer.current = setTimeout(loadList, 300);
  }, [loadList]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  // "Message" from the friends page: open (or create) the conversation.
  useEffect(() => {
    if (!withUser) return;
    api
      .post("/chat/conversations", { user_id: withUser })
      .then((res) => {
        router.replace(`/chat?c=${res.data.data.id}`);
        reloadListSoon();
      })
      .catch((err) => {
        toast.error(err?.response?.data?.message || t("common.error"));
        router.replace("/chat");
      });
  }, [withUser, router, reloadListSoon, t]);

  useEffect(
    () =>
      subscribe((e) => {
        if (e.type === "message.sent" || e.type === "reconnected") reloadListSoon();
      }),
    [subscribe, reloadListSoon],
  );

  useEffect(() => {
    if (realtimeConnected) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadList();
    }, LIST_POLL_MS);
    return () => clearInterval(timer);
  }, [realtimeConnected, loadList]);

  const open = (id: number) => {
    setList((l) => l.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c)));
    router.push(`/chat?c=${id}`);
  };

  const when = (iso: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    const now = new Date();
    const locale = lang === "ar" ? "ar-EG" : "en-GB";
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
    }
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return t("chat.yesterday");
    return d.toLocaleDateString(locale, { day: "numeric", month: "short" });
  };

  const preview = (c: Conversation) => {
    const m = c.last_message;
    if (!m) return null;
    const prefix = m.sender_id === me ? `${t("chat.you")}: ` : "";
    if (m.type === "image") {
      return (
        <span className="flex items-center gap-1">
          {prefix}
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
          {t("chat.image")}
        </span>
      );
    }
    if (m.type === "product") {
      return (
        <span className="flex items-center gap-1 min-w-0">
          {prefix}
          <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{m.product?.name || t("chat.sharedProduct")}</span>
        </span>
      );
    }
    return (
      <span className="truncate" dir="auto">
        {prefix}
        {m.body}
      </span>
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-0 md:px-4 py-0 md:py-6">
      <div className="bg-white md:rounded-2xl md:border md:border-gray-200 overflow-hidden grid grid-cols-1 md:grid-cols-[320px_1fr] h-[calc(100dvh-140px)] md:h-[calc(100dvh-200px)] min-h-[460px]">
        {/* Conversation list */}
        <aside className={`${active ? "hidden md:flex" : "flex"} flex-col min-h-0 md:border-e md:border-gray-200`}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
            <h1 className="font-bold text-lg flex items-center gap-2">
              <MessageCircle className="w-5 h-5" />
              {t("chat.chatTitle")}
            </h1>
            <div className="flex items-center">
            <SoundToggle />
            <Link href="/account/friends" className="relative p-2 text-gray-600 hover:text-black" title={t("chat.friendsNav")}>
              <Users className="w-5 h-5" />
              {summary.friend_requests > 0 && (
                <span className="absolute -top-0.5 -end-0.5 bg-red-600 text-white text-[10px] font-bold rounded-full h-4 min-w-4 px-1 flex items-center justify-center">
                  {summary.friend_requests}
                </span>
              )}
            </Link>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            {loading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
              </div>
            ) : list.length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-500 space-y-3">
                <p>{t("chat.noConversations")}</p>
                <Link
                  href="/account/friends"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-black text-white px-4 py-2 font-semibold"
                >
                  <UserPlus className="w-4 h-4" />
                  {t("chat.goToFriends")}
                </Link>
              </div>
            ) : (
              list.map((c) => (
                <button
                  key={c.id}
                  onClick={() => open(c.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-start border-b border-gray-100 hover:bg-gray-50 ${
                    c.id === active ? "bg-gray-100" : ""
                  }`}
                >
                  <ChatAvatar person={c.user} size={44} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`truncate ${c.unread_count ? "font-bold" : "font-semibold"}`}>{c.user?.name}</span>
                      <span className="text-[11px] text-gray-400 shrink-0">{when(c.last_message_at)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <div className={`text-xs min-w-0 flex ${c.unread_count ? "text-gray-900 font-medium" : "text-gray-500"}`}>
                        {preview(c)}
                      </div>
                      {!!c.unread_count && c.id !== active && (
                        <span className="bg-red-600 text-white text-[10px] font-bold rounded-full h-5 min-w-5 px-1.5 flex items-center justify-center shrink-0">
                          {c.unread_count > 99 ? "99+" : c.unread_count}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Thread */}
        <section className={`${active ? "flex" : "hidden md:flex"} flex-col min-h-0`}>
          {active ? (
            <ChatThread key={active} conversationId={active} onBack={() => router.push("/chat")} onChanged={reloadListSoon} />
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-gray-400">{t("chat.pickConversation")}</div>
          )}
        </section>
      </div>
    </div>
  );
}

/** Sound on/off for new messages, kept in this browser. Switching it on plays it once. */
function SoundToggle() {
  const { t } = useLanguage();
  // Read after mount: the server render can't see localStorage.
  const [on, setOn] = useState(true);
  useEffect(() => setOn(isChatSoundOn()), []);

  const label = on ? t("chat.soundIsOn") : t("chat.soundIsOff");
  return (
    <button
      type="button"
      onClick={() => {
        setChatSoundOn(!on);
        setOn(!on);
      }}
      className="p-2 text-gray-600 hover:text-black"
      title={label}
      aria-label={label}
      aria-pressed={on}
    >
      {on ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
    </button>
  );
}
