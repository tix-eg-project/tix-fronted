"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type { ChatConfig, ChatEvent, ChatSummary } from "@/utils/Types/chat";
import { bindChatSoundUnlock, playChatDing } from "@/lib/chatSound";

/**
 * The customer's live link to chat: the unread badge in the header and the
 * events the chat page listens to.
 *
 * Real-time goes over Reverb (Pusher protocol, one private channel per
 * customer). When the server has no realtime configured, or the socket is
 * down, nothing breaks: the badge polls, and the chat page polls for new
 * messages (it reads `realtimeConnected` to decide).
 */

type Listener = (event: ChatEvent | { type: "reconnected" }) => void;

interface ChatContextValue {
  config: ChatConfig | null;
  summary: ChatSummary;
  refreshSummary: () => void;
  realtimeConnected: boolean;
  subscribe: (listener: Listener) => () => void;
  /** The conversation open on screen: its messages don't count as unread. */
  setActiveConversation: (id: number | null) => void;
}

const EMPTY: ChatSummary = { unread_messages: 0, friend_requests: 0, shared_carts: 0 };
const SUMMARY_POLL_MS = 15_000;

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const { state: authState } = useAuth();
  const userId = authState.isAuthenticated ? Number(authState.user?.id) || null : null;

  const [config, setConfig] = useState<ChatConfig | null>(null);
  const [summary, setSummary] = useState<ChatSummary>(EMPTY);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const listeners = useRef(new Set<Listener>());
  const activeConversation = useRef<number | null>(null);
  const summaryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const configInFlight = useRef(false);

  const emit = useCallback((event: Parameters<Listener>[0]) => {
    listeners.current.forEach((l) => {
      try {
        l(event);
      } catch {
        /* one broken listener must not stop the rest */
      }
    });
  }, []);

  // The last counts seen, to ring when they go up. null: nothing seen yet
  // (the first load after sign-in never rings).
  const lastSummary = useRef<ChatSummary | null>(null);
  const liveRef = useRef(false);
  useEffect(() => {
    liveRef.current = realtimeConnected;
  }, [realtimeConnected]);

  const loadSummary = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await api.get("/chat/summary");
      if (res.data?.status) {
        const next: ChatSummary = res.data.data;
        const prev = lastSummary.current;
        // With a live socket the event itself rang. Without one, a count
        // that went up is the only sign something new arrived.
        if (
          prev &&
          !liveRef.current &&
          (next.unread_messages > prev.unread_messages ||
            next.friend_requests > prev.friend_requests ||
            (next.shared_carts ?? 0) > (prev.shared_carts ?? 0))
        ) {
          playChatDing();
        }
        lastSummary.current = next;
        setSummary(next);
      }
    } catch {
      /* the badge just keeps its last value */
    }
  }, [userId]);

  // Browsers allow sound only after a first click or key press on the page.
  useEffect(() => {
    bindChatSoundUnlock();
  }, []);

  // Several events can land together (a burst of messages): one request.
  const refreshSummary = useCallback(() => {
    if (summaryTimer.current) clearTimeout(summaryTimer.current);
    summaryTimer.current = setTimeout(loadSummary, 300);
  }, [loadSummary]);

  // Config + first summary whenever the signed-in customer changes.
  useEffect(() => {
    if (!userId) {
      setConfig(null);
      setSummary(EMPTY);
      return;
    }
    let cancelled = false;
    lastSummary.current = null;
    api
      .get("/chat/config")
      .then((res) => {
        if (!cancelled && res.data?.status) setConfig(res.data.data);
      })
      .catch(() => {
        /* chat endpoints refuse vendors and guests: no chat UI then */
      });
    loadSummary();
    return () => {
      cancelled = true;
    };
  }, [userId, loadSummary]);

  // Real-time socket.
  useEffect(() => {
    const rt = config?.realtime;
    if (!userId || !rt) {
      setRealtimeConnected(false);
      return;
    }

    let pusher: import("pusher-js").default | null = null;
    // "Live" means the socket is up AND our private channel is subscribed. A
    // socket whose channel auth failed delivers nothing, and calling it live
    // would switch polling off with no events coming in.
    let connected = false;
    let subscribed = false;
    let everSubscribed = false;
    let disposed = false;
    const update = () => setRealtimeConnected(connected && subscribed);

    (async () => {
      const { default: Pusher } = await import("pusher-js");
      if (disposed) return;

      pusher = new Pusher(rt.key, {
        cluster: "",
        wsHost: rt.host,
        wsPort: rt.port,
        wssPort: rt.port,
        forceTLS: rt.scheme === "https",
        enabledTransports: ["ws", "wss"],
        disableStats: true,
        channelAuthorization: {
          customHandler: ({ socketId, channelName }, callback) => {
            api
              .post("/broadcasting/auth", { socket_id: socketId, channel_name: channelName })
              .then((res) => callback(null, res.data))
              .catch((err) => callback(err instanceof Error ? err : new Error("auth failed"), null));
          },
        },
      });

      pusher.connection.bind("state_change", ({ current }: { current: string }) => {
        connected = current === "connected";
        // pusher-js subscribes again on its own after a reconnect.
        if (!connected) subscribed = false;
        update();
      });

      const channel = pusher.subscribe(`private-chat.user.${userId}`);
      channel.bind("pusher:subscription_succeeded", () => {
        subscribed = true;
        update();
        if (everSubscribed) {
          // Back after a drop: anything sent meanwhile was missed.
          emit({ type: "reconnected" });
          loadSummary();
        }
        everSubscribed = true;
      });
      channel.bind("pusher:subscription_error", () => {
        subscribed = false;
        update();
      });
      const forward = (type: ChatEvent["type"]) => (data: any) => {
        emit({ type, ...data } as ChatEvent);
        if (type === "message.sent") {
          const mine = Number(data?.message?.sender_id) === userId;
          const open = Number(data?.conversation_id) === activeConversation.current;
          const visible = document.visibilityState === "visible";
          // Open on screen: the thread marks it read, so it isn't unread.
          if (!mine && !(open && visible)) refreshSummary();
          // Ring unless they are looking right at it (open, on screen, and
          // this window has focus: a second window side by side still rings).
          if (!mine && !(open && visible && document.hasFocus())) playChatDing();
        } else {
          if (type === "friend.request" || type === "friend.accepted" || type === "cart.shared") playChatDing();
          refreshSummary();
        }
      };
      channel.bind("message.sent", forward("message.sent"));
      channel.bind("conversation.read", forward("conversation.read"));
      channel.bind("friend.request", forward("friend.request"));
      channel.bind("friend.accepted", forward("friend.accepted"));
      channel.bind("friends.changed", forward("friends.changed"));
      channel.bind("cart.shared", forward("cart.shared"));
      channel.bind("cart.updated", forward("cart.updated"));
    })();

    return () => {
      disposed = true;
      setRealtimeConnected(false);
      pusher?.disconnect();
    };
  }, [userId, config?.realtime, emit, loadSummary, refreshSummary]);

  // Badge polling when there is no live socket, only while the tab is on
  // screen (hidden tabs would just load the server).
  useEffect(() => {
    if (!userId || realtimeConnected) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadSummary();
    }, SUMMARY_POLL_MS);
    return () => clearInterval(timer);
  }, [userId, realtimeConnected, loadSummary]);

  // Back to the tab: catch up at once instead of waiting for the next tick.
  // A tab opened while the server had no realtime (or whose config request
  // failed) also asks again, so it goes live without a manual refresh.
  const hasRealtime = !!config?.realtime;
  useEffect(() => {
    if (!userId) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      // focus and visibilitychange often fire together: the debounce makes it one request.
      refreshSummary();
      if (!hasRealtime && !configInFlight.current) {
        configInFlight.current = true;
        api
          .get("/chat/config")
          .then((res) => {
            if (res.data?.status && res.data.data?.realtime) setConfig(res.data.data);
          })
          .catch(() => {})
          .finally(() => {
            configInFlight.current = false;
          });
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [userId, refreshSummary, hasRealtime]);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const setActiveConversation = useCallback((id: number | null) => {
    activeConversation.current = id;
  }, []);

  const value = useMemo<ChatContextValue>(
    () => ({ config, summary, refreshSummary, realtimeConnected, subscribe, setActiveConversation }),
    [config, summary, refreshSummary, realtimeConnected, subscribe, setActiveConversation],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used inside ChatProvider");
  return ctx;
}
