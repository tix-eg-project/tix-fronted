"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { Loader2, MessageCircle, Search, UserMinus, UserPlus, Ban, Check, X } from "lucide-react";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { useChat } from "@/context/ChatContext";
import ChatAvatar from "@/components/chat/ChatAvatar";
import type { ChatPerson, FriendStatus, FriendsResponse, LookupResult } from "@/utils/Types/chat";

function errorMessage(err: any, fallback: string): string {
  const data = err?.response?.data;
  const fieldErrors = data?.errors && typeof data.errors === "object" ? Object.values(data.errors).flat() : [];
  const first = fieldErrors.find((v) => typeof v === "string") as string | undefined;
  return first || data?.message || fallback;
}

const FRIENDS_POLL_MS = 20_000;
const SEARCH_MIN_LENGTH = 3;

export default function FriendsPage() {
  const { t } = useLanguage();
  const { subscribe, refreshSummary, summary, realtimeConnected } = useChat();
  const [data, setData] = useState<FriendsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  // null: nothing searched yet. []: searched, no one matched.
  const [results, setResults] = useState<LookupResult[] | null>(null);
  const [searchedFor, setSearchedFor] = useState("");
  const searchSeq = useRef(0);

  const [username, setUsername] = useState("");

  // Background reloads stay quiet on failure: the next one will try again.
  const load = useCallback(async (silent = false) => {
    try {
      const res = await api.get("/friends");
      if (res.data?.status) setData(res.data.data);
    } catch {
      if (!silent) toast.error(t("chat.loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  // A request or an acceptance from someone else shows up without a reload.
  useEffect(
    () =>
      subscribe((e) => {
        if (
          e.type === "friend.request" ||
          e.type === "friend.accepted" ||
          e.type === "friends.changed" ||
          e.type === "reconnected"
        )
          load(true);
      }),
    [subscribe, load],
  );

  // The header badge polls even with a live socket down: when its request
  // count moves, a request arrived (or was withdrawn), so reload the lists.
  const requestCount = summary.friend_requests;
  const seenCount = useRef(requestCount);
  useEffect(() => {
    if (seenCount.current !== requestCount) {
      seenCount.current = requestCount;
      load(true);
    }
  }, [requestCount, load]);

  // No live socket: an acceptance or an unfriend doesn't move that count, so
  // the page also asks on its own while it is on screen, and on coming back.
  useEffect(() => {
    if (realtimeConnected) return;
    const tick = () => {
      if (document.visibilityState === "visible") load(true);
    };
    const timer = setInterval(tick, FRIENDS_POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [realtimeConnected, load]);

  const run = async (key: string, action: () => Promise<any>, after?: (res: any) => void) => {
    setBusy(key);
    try {
      const res = await action();
      if (res?.data?.message) toast.success(res.data.message);
      await load();
      refreshSummary();
      after?.(res);
    } catch (err) {
      toast.error(errorMessage(err, t("common.error")));
    } finally {
      setBusy(null);
    }
  };

  // Part of a username is enough: "boda" finds boda_07 and boda_17.
  const search = useCallback(
    async (raw: string) => {
      const q = raw.trim().replace(/^@/, "");
      const seq = ++searchSeq.current;
      if (q.length < SEARCH_MIN_LENGTH) {
        setResults(null);
        setSearching(false);
        return;
      }
      setSearching(true);
      try {
        const res = await api.get("/friends/search", { params: { q } });
        // A slower, older search must not overwrite a newer one.
        if (seq !== searchSeq.current) return;
        setResults(res.data?.data ?? []);
        setSearchedFor(q);
      } catch (err) {
        if (seq === searchSeq.current) toast.error(errorMessage(err, t("common.error")));
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    },
    [t],
  );

  // Results follow the typing, after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => search(query), 400);
    return () => clearTimeout(timer);
  }, [query, search]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    search(query);
  };

  const sendRequest = (person: ChatPerson) =>
    run(`req-${person.id}`, () => api.post("/friends/requests", { username: person.username }));

  const saveUsername = (e: React.FormEvent) => {
    e.preventDefault();
    run("username", () => api.post("/friends/username", { username: username.trim() }));
  };

  if (loading) {
    return (
      <div className="card p-10 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!data) {
    return <div className="card p-6 text-center text-gray-500">{t("chat.loadError")}</div>;
  }

  const { me, friends, requests, blocked } = data;

  // The lists on this page are the truth, so a search result's status follows
  // them: it can't go stale after an accept, an unfriend or a block.
  const statusOf = (id: number): FriendStatus | null => {
    if (blocked.some((b) => b.id === id)) return null;
    if (friends.some((f) => f.id === id)) return "friends";
    if (requests.outgoing.some((r) => r.user.id === id)) return "request_sent";
    if (requests.incoming.some((r) => r.user.id === id)) return "request_received";
    return "none";
  };
  const shownResults = (results ?? []).flatMap((r) => {
    const status = statusOf(r.id);
    return status ? [{ ...r, status }] : [];
  });

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-lg font-bold mb-1">{t("chat.friendsTitle")}</h2>
        <p className="text-sm text-gray-600">{t("chat.friendsIntro")}</p>
        {me.has_username && (
          <p className="text-sm text-gray-500 mt-2" dir="auto">
            {t("chat.myUsername", { username: `@${me.username}` })}
          </p>
        )}
        {me.chat_banned && (
          <div className="mt-3 rounded-lg bg-red-50 text-red-700 text-sm p-3">{t("chat.bannedNotice")}</div>
        )}
      </div>

      {!me.has_username ? (
        <form onSubmit={saveUsername} className="card p-5 space-y-3">
          <h3 className="font-bold">{t("chat.pickUsernameTitle")}</h3>
          <p className="text-sm text-gray-600">{t("chat.pickUsernameHint")}</p>
          <div className="flex gap-2">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t("chat.pickUsernamePlaceholder")}
              dir="ltr"
              maxLength={30}
              className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy === "username" || username.trim().length < 3}
              className="rounded-lg bg-black text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {t("chat.pickUsernameSave")}
            </button>
          </div>
        </form>
      ) : (
        <div className="card p-5 space-y-3">
          <h3 className="font-bold flex items-center gap-2">
            <UserPlus className="w-4 h-4" />
            {t("chat.addFriend")}
          </h3>
          <form onSubmit={submitSearch} className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("chat.addFriendPlaceholder")}
              dir="ltr"
              className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching || query.trim().replace(/^@/, "").length < SEARCH_MIN_LENGTH}
              className="rounded-lg bg-black text-white px-4 py-2 text-sm font-semibold disabled:opacity-50 flex items-center gap-1.5"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              {searching ? t("chat.searching") : t("chat.search")}
            </button>
          </form>

          {(() => {
            const typed = query.trim().replace(/^@/, "");
            if (typed.length > 0 && typed.length < SEARCH_MIN_LENGTH) {
              return <p className="text-sm text-gray-500">{t("chat.searchMinChars", { n: String(SEARCH_MIN_LENGTH) })}</p>;
            }
            if (results && results.length === 0 && !searching) {
              return <p className="text-sm text-gray-500">{t("chat.noSearchResults", { q: searchedFor })}</p>;
            }
            return null;
          })()}

          {shownResults.length > 0 && (
            <div className="space-y-2">
              {shownResults.map((result) => (
                <div key={result.id} className="flex items-center gap-3 rounded-lg border border-gray-200 p-3">
                  <ChatAvatar person={result} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{result.name}</div>
                    <div className="text-xs text-gray-500 truncate" dir="ltr">@{result.username}</div>
                  </div>
                  {result.status === "none" && (
                    <button
                      onClick={() => sendRequest(result)}
                      disabled={busy === `req-${result.id}`}
                      className="rounded-lg bg-black text-white px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
                    >
                      {t("chat.sendRequest")}
                    </button>
                  )}
                  {result.status === "request_sent" && (
                    <span className="text-sm text-gray-500">{t("chat.requestSentLabel")}</span>
                  )}
                  {result.status === "request_received" && (
                    <button
                      onClick={() => sendRequest(result)}
                      disabled={busy === `req-${result.id}`}
                      className="rounded-lg bg-black text-white px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
                    >
                      {t("chat.acceptTheirRequest")}
                    </button>
                  )}
                  {result.status === "friends" && (
                    <Link
                      href={`/chat?with=${result.id}`}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold"
                    >
                      {t("chat.message")}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {requests.incoming.length > 0 && (
        <div className="card p-5 space-y-3">
          <h3 className="font-bold">{t("chat.incomingTitle")}</h3>
          {requests.incoming.map((r) => (
            <div key={r.id} className="flex items-center gap-3">
              <ChatAvatar person={r.user} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{r.user.name}</div>
                <div className="text-xs text-gray-500 truncate" dir="ltr">@{r.user.username}</div>
              </div>
              <button
                onClick={() => run(`acc-${r.id}`, () => api.post(`/friends/requests/${r.id}/accept`))}
                disabled={busy !== null}
                className="rounded-lg bg-black text-white px-3 py-1.5 text-sm font-semibold disabled:opacity-50 flex items-center gap-1"
              >
                <Check className="w-4 h-4" />
                {t("chat.accept")}
              </button>
              <button
                onClick={() => run(`dec-${r.id}`, () => api.post(`/friends/requests/${r.id}/decline`))}
                disabled={busy !== null}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50 flex items-center gap-1"
              >
                <X className="w-4 h-4" />
                {t("chat.decline")}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="card p-5 space-y-3">
        <h3 className="font-bold">{t("chat.friendsListTitle")}</h3>
        {friends.length === 0 ? (
          <p className="text-sm text-gray-500">{t("chat.noFriends")}</p>
        ) : (
          friends.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center gap-3">
              <ChatAvatar person={f} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{f.name}</div>
                <div className="text-xs text-gray-500 truncate" dir="ltr">@{f.username}</div>
              </div>
              <Link
                href={`/chat?with=${f.id}`}
                className="rounded-lg bg-black text-white px-3 py-1.5 text-sm font-semibold flex items-center gap-1"
              >
                <MessageCircle className="w-4 h-4" />
                {t("chat.message")}
              </Link>
              <button
                onClick={() => {
                  if (confirm(t("chat.unfriendConfirm", { name: f.name }))) {
                    run(`unf-${f.id}`, () => api.delete(`/friends/${f.id}`));
                  }
                }}
                disabled={busy !== null}
                title={t("chat.unfriend")}
                aria-label={t("chat.unfriend")}
                className="rounded-lg border border-gray-300 p-1.5 text-gray-600 disabled:opacity-50"
              >
                <UserMinus className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  if (confirm(t("chat.blockConfirm", { name: f.name }))) {
                    run(`blk-${f.id}`, () => api.post(`/friends/${f.id}/block`));
                  }
                }}
                disabled={busy !== null}
                title={t("chat.block")}
                aria-label={t("chat.block")}
                className="rounded-lg border border-red-200 p-1.5 text-red-600 disabled:opacity-50"
              >
                <Ban className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>

      {requests.outgoing.length > 0 && (
        <div className="card p-5 space-y-3">
          <h3 className="font-bold">{t("chat.outgoingTitle")}</h3>
          {requests.outgoing.map((r) => (
            <div key={r.id} className="flex items-center gap-3">
              <ChatAvatar person={r.user} size={32} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold truncate">{r.user.name}</div>
                <div className="text-xs text-gray-500 truncate" dir="ltr">@{r.user.username}</div>
              </div>
              <button
                onClick={() => run(`can-${r.id}`, () => api.delete(`/friends/requests/${r.id}`))}
                disabled={busy !== null}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50"
              >
                {t("chat.cancelRequest")}
              </button>
            </div>
          ))}
        </div>
      )}

      {blocked.length > 0 && (
        <div className="card p-5 space-y-3">
          <h3 className="font-bold">{t("chat.blockedTitle")}</h3>
          {blocked.map((b) => (
            <div key={b.id} className="flex items-center gap-3">
              <ChatAvatar person={b} size={32} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold truncate">{b.name}</div>
                <div className="text-xs text-gray-500 truncate" dir="ltr">@{b.username}</div>
              </div>
              <button
                onClick={() => run(`unb-${b.id}`, () => api.delete(`/friends/${b.id}/block`))}
                disabled={busy !== null}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50"
              >
                {t("chat.unblock")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
