"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ArrowRight, Ban, ImagePlus, Loader2, Send } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useChat } from "@/context/ChatContext";
import { useLanguage } from "@/context/LanguageContext";
import ChatAvatar from "@/components/chat/ChatAvatar";
import ChatMessageBubble from "@/components/chat/ChatMessageBubble";
import ChatReportDialog from "@/components/chat/ChatReportDialog";
import type { ChatMessage, Conversation } from "@/utils/Types/chat";

type Outgoing = { type: "text"; body: string } | { type: "image"; file: File };

/** Real messages by id, then the ones still on their way (negative ids). */
function merge(prev: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map<number, ChatMessage>();
  for (const m of prev) if (m.id > 0) byId.set(m.id, m);
  for (const m of incoming) byId.set(m.id, m);
  const real = Array.from(byId.values()).sort((a, b) => a.id - b.id);
  return [...real, ...prev.filter((m) => m.id < 0)];
}

export default function ChatThread({
  conversationId,
  onBack,
  onChanged,
}: {
  conversationId: number;
  onBack: () => void;
  /** Something the conversation list shows changed (sent, read, blocked). */
  onChanged: () => void;
}) {
  const { t, lang } = useLanguage();
  const { state: authState } = useAuth();
  const me = Number(authState.user?.id);
  const { config, subscribe, realtimeConnected, refreshSummary, setActiveConversation } = useChat();

  const [conv, setConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [otherReadId, setOtherReadId] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const [reporting, setReporting] = useState<number | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stickToBottom = useRef(true);
  const keepScrollFrom = useRef<number | null>(null);
  const outgoing = useRef(new Map<number, Outgoing>());
  const nextTempId = useRef(-1);
  const imagesReloaded = useRef(false);
  const readTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const previews = useRef(new Map<number, string>());

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Local photo previews are freed when the thread closes.
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const lastRealId = useCallback(
    (list: ChatMessage[]) => list.reduce((max, m) => (m.id > max ? m.id : max), 0),
    [],
  );

  // ── reading ──────────────────────────────────────────────────────
  const markRead = useCallback(() => {
    if (readTimer.current) clearTimeout(readTimer.current);
    readTimer.current = setTimeout(async () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      try {
        await api.post(`/chat/conversations/${conversationId}/read`);
        refreshSummary();
        onChanged();
      } catch {
        /* next message will try again */
      }
    }, 400);
  }, [conversationId, refreshSummary, onChanged]);

  // ── loading ──────────────────────────────────────────────────────
  const loadLatest = useCallback(async () => {
    const [c, m] = await Promise.all([
      api.get(`/chat/conversations/${conversationId}`),
      api.get(`/chat/conversations/${conversationId}/messages`),
    ]);
    setConv(c.data.data);
    setMessages((prev) => merge(prev.filter((x) => x.id < 0), m.data.data.messages));
    setHasMore(Boolean(m.data.data.has_more));
    setOtherReadId(Number(m.data.data.other_read_id) || 0);
  }, [conversationId]);

  useEffect(() => {
    setActiveConversation(conversationId);
    let cancelled = false;
    (async () => {
      try {
        await loadLatest();
        if (!cancelled) markRead();
      } catch (err: any) {
        if (!cancelled) toast.error(err?.response?.data?.message || t("chat.loadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      setActiveConversation(null);
      if (readTimer.current) clearTimeout(readTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  /** Only what arrived after the newest message we hold. */
  const fetchNew = useCallback(async () => {
    const after = lastRealId(messagesRef.current);
    try {
      const res = await api.get(`/chat/conversations/${conversationId}/messages`, { params: { after_id: after } });
      const fresh: ChatMessage[] = res.data.data.messages;
      setOtherReadId(Number(res.data.data.other_read_id) || 0);
      if (fresh.length) {
        setMessages((prev) => merge(prev, fresh));
        if (fresh.some((m) => m.sender_id !== me)) markRead();
      }
    } catch {
      /* try again on the next tick */
    }
  }, [conversationId, lastRealId, me, markRead]);

  const loadOlder = async () => {
    const first = messages.find((m) => m.id > 0);
    if (!first) return;
    setLoadingOlder(true);
    keepScrollFrom.current = scrollRef.current?.scrollHeight ?? null;
    try {
      const res = await api.get(`/chat/conversations/${conversationId}/messages`, { params: { before_id: first.id } });
      setMessages((prev) => merge(prev, res.data.data.messages));
      setHasMore(Boolean(res.data.data.has_more));
    } catch {
      keepScrollFrom.current = null;
      toast.error(t("chat.loadError"));
    } finally {
      setLoadingOlder(false);
    }
  };

  // ── live updates ─────────────────────────────────────────────────
  useEffect(
    () =>
      subscribe((e) => {
        if (e.type === "message.sent" && e.conversation_id === conversationId) {
          setMessages((prev) => merge(prev, [e.message]));
          if (e.message.sender_id !== me) markRead();
        } else if (e.type === "conversation.read" && e.conversation_id === conversationId) {
          setOtherReadId((r) => Math.max(r, e.read_id));
        } else if (e.type === "reconnected") {
          fetchNew();
        }
      }),
    [subscribe, conversationId, me, markRead, fetchNew],
  );

  // No socket: ask every few seconds while the conversation is open.
  useEffect(() => {
    if (realtimeConnected || loading) return;
    const every = Math.max(2, config?.poll_seconds ?? 5) * 1000;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") fetchNew();
    }, every);
    return () => clearInterval(timer);
  }, [realtimeConnected, loading, config?.poll_seconds, fetchNew]);

  // Coming back to the tab: catch up and mark read.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        fetchNew();
        markRead();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [fetchNew, markRead]);

  // ── scrolling ────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (keepScrollFrom.current !== null) {
      el.scrollTop += el.scrollHeight - keepScrollFrom.current;
      keepScrollFrom.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  // ── sending ──────────────────────────────────────────────────────
  const deliver = async (tempId: number) => {
    const payload = outgoing.current.get(tempId);
    if (!payload) return;
    setFailed((f) => {
      const next = new Set(f);
      next.delete(tempId);
      return next;
    });

    let body: FormData | { type: string; body: string };
    if (payload.type === "image") {
      body = new FormData();
      body.append("type", "image");
      body.append("image", payload.file);
    } else {
      body = { type: "text", body: payload.body };
    }

    try {
      const res = await api.post(`/chat/conversations/${conversationId}/messages`, body);
      const saved: ChatMessage = res.data.data;
      outgoing.current.delete(tempId);
      setMessages((prev) => merge(prev.filter((m) => m.id !== tempId), [saved]));
      const preview = previews.current.get(tempId);
      if (preview) {
        URL.revokeObjectURL(preview);
        previews.current.delete(tempId);
      }
      onChanged();
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 403) {
        // Unfriended, blocked or chat turned off since the page opened.
        outgoing.current.delete(tempId);
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setConv((c) => (c ? { ...c, can_message: false } : c));
      } else {
        setFailed((f) => new Set(f).add(tempId));
      }
      toast.error(err?.response?.data?.message || t("common.error"));
    }
  };

  const queue = (payload: Outgoing, preview: Partial<ChatMessage>) => {
    const id = nextTempId.current--;
    outgoing.current.set(id, payload);
    if (preview.image_url) previews.current.set(id, preview.image_url);
    stickToBottom.current = true;
    setMessages((prev) => [
      ...prev,
      {
        id,
        conversation_id: conversationId,
        sender_id: me,
        type: payload.type,
        body: null,
        product: null,
        image_url: null,
        created_at: new Date().toISOString(),
        pending: true,
        ...preview,
      },
    ]);
    deliver(id);
  };

  const sendText = () => {
    const body = text.trim();
    if (!body) return;
    const max = config?.message_max_length ?? 2000;
    queue({ type: "text", body: body.slice(0, max) }, { body: body.slice(0, max) });
    setText("");
  };

  const pickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const maxKb = config?.image_max_kb ?? 8192;
    if (file.size > maxKb * 1024) {
      toast.error(t("chat.imageTooBig", { mb: Math.round(maxKb / 1024) }));
      return;
    }
    queue({ type: "image", file }, { image_url: URL.createObjectURL(file) });
  };

  const block = async () => {
    const other = conv?.user;
    if (!other || !confirm(t("chat.blockConfirm", { name: other.name }))) return;
    try {
      const res = await api.post(`/friends/${other.id}/block`);
      toast.success(res.data?.message);
      setConv((c) => (c ? { ...c, can_message: false } : c));
      onChanged();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("common.error"));
    }
  };

  // Signed photo links expire after a few hours: fetch fresh ones once.
  const onImageError = () => {
    if (imagesReloaded.current) return;
    imagesReloaded.current = true;
    loadLatest().catch(() => {});
  };

  const lastMineSeenId = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.id > 0 && m.sender_id === me) return m.id <= otherReadId ? m.id : 0;
    }
    return 0;
  })();

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  const other = conv?.user ?? null;
  const canMessage = conv?.can_message !== false;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center gap-3 border-b border-gray-200 px-3 py-2.5">
        <button onClick={onBack} className="md:hidden p-1 -ms-1" aria-label={t("chat.back")}>
          <ArrowRight className={`w-5 h-5 ${lang === "ar" ? "" : "rotate-180"}`} />
        </button>
        <ChatAvatar person={other} size={36} />
        <div className="flex-1 min-w-0">
          <div className="font-semibold truncate">{other?.name}</div>
          {other?.username && <div className="text-xs text-gray-500 truncate" dir="ltr">@{other.username}</div>}
        </div>
        {canMessage && (
          <button
            onClick={block}
            title={t("chat.blockUser")}
            aria-label={t("chat.blockUser")}
            className="p-2 text-gray-400 hover:text-red-600"
          >
            <Ban className="w-4 h-4" />
          </button>
        )}
      </div>

      <div ref={scrollRef} onScroll={onScroll} className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-2">
        {hasMore && (
          <div className="flex justify-center">
            <button
              onClick={loadOlder}
              disabled={loadingOlder}
              className="text-xs rounded-full border border-gray-300 px-3 py-1 text-gray-600 disabled:opacity-50"
            >
              {loadingOlder ? <Loader2 className="w-3 h-3 animate-spin" /> : t("chat.loadOlder")}
            </button>
          </div>
        )}
        {messages.map((m) => (
          <ChatMessageBubble
            key={m.id}
            message={m}
            mine={m.sender_id === me}
            seen={m.id === lastMineSeenId}
            failed={failed.has(m.id)}
            onRetry={() => deliver(m.id)}
            onReport={m.id > 0 && m.sender_id !== me ? () => setReporting(m.id) : undefined}
            onImageError={onImageError}
          />
        ))}
      </div>

      {canMessage ? (
        <div className="border-t border-gray-200 p-2 flex items-end gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={pickImage} />
          <button
            onClick={() => fileRef.current?.click()}
            title={t("chat.attachImage")}
            aria-label={t("chat.attachImage")}
            className="p-2 text-gray-500 hover:text-black shrink-0"
          >
            <ImagePlus className="w-5 h-5" />
          </button>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                sendText();
              }
            }}
            rows={1}
            dir="auto"
            maxLength={config?.message_max_length ?? 2000}
            placeholder={t("chat.typeMessage")}
            className="flex-1 resize-none rounded-2xl border border-gray-300 px-3 py-2 text-sm max-h-32 focus:border-black focus:outline-none"
          />
          <button
            onClick={sendText}
            disabled={!text.trim()}
            title={t("chat.send")}
            aria-label={t("chat.send")}
            className="p-2.5 rounded-full bg-black text-white disabled:opacity-40 shrink-0"
          >
            <Send className={`w-4 h-4 ${lang === "ar" ? "rotate-180" : ""}`} />
          </button>
        </div>
      ) : (
        <div className="border-t border-gray-200 p-3 text-sm text-gray-500 text-center">
          {t("chat.cantMessage")}{" "}
          <Link href="/account/friends" className="underline">
            {t("chat.goToFriends")}
          </Link>
        </div>
      )}

      {reporting !== null && <ChatReportDialog messageId={reporting} onClose={() => setReporting(null)} />}
    </div>
  );
}
