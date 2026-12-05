"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy, Loader2, Gift, CalendarDays, Info, ListChecks, Crown } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { Competition, CompetitionRow, CompetitionStatus } from "@/utils/Types/loyalty";

const STATUS_STYLE: Record<CompetitionStatus, string> = {
  scheduled: "bg-white/10 text-white/80",
  running: "bg-emerald-400/15 text-emerald-300",
  settling: "bg-amber-400/15 text-amber-300",
  ended: "bg-amber-400/15 text-amber-300",
  finalized: "bg-white text-black",
};

// Gold, silver, bronze: the ring, the badge, and the pedestal of each place.
const PLACE = {
  1: {
    ring: "ring-amber-400",
    badge: "bg-amber-400 text-black",
    score: "text-amber-300",
    block: "h-32 md:h-40 from-amber-400/25 to-transparent border-amber-400/50",
    number: "from-amber-200 to-amber-500",
    avatar: "w-20 h-20 md:w-24 md:h-24 text-2xl md:text-3xl",
  },
  2: {
    ring: "ring-slate-300",
    badge: "bg-slate-300 text-black",
    score: "text-white",
    block: "h-24 md:h-28 from-slate-300/20 to-transparent border-slate-300/40",
    number: "from-slate-100 to-slate-400",
    avatar: "w-16 h-16 md:w-20 md:h-20 text-xl md:text-2xl",
  },
  3: {
    ring: "ring-orange-400",
    badge: "bg-orange-400 text-black",
    score: "text-white",
    block: "h-20 md:h-24 from-orange-400/20 to-transparent border-orange-400/40",
    number: "from-orange-200 to-orange-500",
    avatar: "w-16 h-16 md:w-20 md:h-20 text-xl md:text-2xl",
  },
} as const;

// Names on the board are public and shortened ("أحمد م."), and so are the
// avatars: a letter on a colour, never the customer's photo.
const AVATAR_COLORS = [
  "bg-rose-100 text-rose-700",
  "bg-sky-100 text-sky-700",
  "bg-emerald-100 text-emerald-700",
  "bg-violet-100 text-violet-700",
  "bg-amber-100 text-amber-800",
  "bg-teal-100 text-teal-700",
  "bg-fuchsia-100 text-fuchsia-700",
  "bg-indigo-100 text-indigo-700",
];

function avatarColor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

function Initial({ name, className = "" }: { name: string; className?: string }) {
  const letter = Array.from(name.trim())[0] ?? "؟";
  return (
    <div
      className={`rounded-full flex items-center justify-center font-bold shrink-0 ${avatarColor(name)} ${className}`}
      aria-hidden
    >
      {letter}
    </div>
  );
}

export default function CompetitionPage() {
  const { state: authState } = useAuth();
  const { t, lang } = useLanguage();
  const [competition, setCompetition] = useState<Competition | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    // Wait for auth to settle so a signed-in customer gets `me` on the first load.
    if (authState.isLoading) return;
    setLoading(true);
    api
      .get("/competition")
      .then((res) => {
        setCompetition(res.data.status ? res.data.data?.competition ?? null : null);
        setError(!res.data.status);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [authState.isLoading, authState.isAuthenticated, lang]);

  const numberLocale = lang === "en" ? "en-US" : "ar-EG";
  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(numberLocale, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  const num = (n: number) => n.toLocaleString(numberLocale);

  const rankLabel = (from: number, to: number) =>
    from === to ? t("loyalty.compRank", { rank: from }) : t("loyalty.compRanks", { from, to });

  const board = competition?.leaderboard ?? [];
  const podium = board.slice(0, 3);
  const rest = board.slice(3);
  const topScore = board[0]?.score ?? 0;
  const me = authState.isAuthenticated ? competition?.me ?? null : null;
  const myName = (authState.user as { name?: string } | null)?.name || t("loyalty.compYou");

  // The line under your bar: how far to the next rank, or that you lead.
  const meHint = (() => {
    if (!competition || !me) return "";
    if (competition.is_final) return me.prize ?? "";
    if (me.next) {
      return me.next.gap === 0
        ? t("loyalty.compTiedWith", { rank: me.next.rank })
        : t("loyalty.compToNext", { points: num(me.next.gap), rank: me.next.rank });
    }
    return me.rank === 1 ? t("loyalty.compLeading") : "";
  })();
  const meProgress = me?.next ? Math.max(4, Math.round((me.score / (me.score + me.next.gap || 1)) * 100)) : 100;

  return (
    <div className={`max-w-4xl mx-auto px-4 py-6 md:py-10 space-y-4 ${me ? "pb-32" : ""}`}>
      {loading ? (
        <div className="card p-6 flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-black" />
        </div>
      ) : error ? (
        <div className="card p-10 flex flex-col items-center text-center text-text-muted gap-3">
          <Trophy className="w-12 h-12 text-text-faint" />
          <p className="font-medium">{t("loyalty.competitionLoadError")}</p>
        </div>
      ) : !competition ? (
        <div className="card p-10 flex flex-col items-center text-center text-text-muted gap-3">
          <Trophy className="w-12 h-12 text-text-faint" />
          <p className="font-medium">{t("loyalty.competitionNoneTitle")}</p>
          <p className="text-sm max-w-md">{t("loyalty.competitionNoneDesc")}</p>
          {authState.isAuthenticated && (
            <Link href="/account/tasks" className="btn-primary px-4 py-2 text-sm mt-2">
              {t("loyalty.compRulesTasks")}
            </Link>
          )}
        </div>
      ) : (
        <>
          {/* Hero: title, dates, and the podium */}
          <section className="relative overflow-hidden rounded-3xl bg-neutral-950 text-white">
            {/* Spotlight on the winner's spot, over a faint dot grid */}
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(251,191,36,0.22),transparent_60%)]"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.07] bg-[radial-gradient(circle,#fff_1px,transparent_1px)] [background-size:14px_14px]"
              aria-hidden
            />

            <div className="relative px-5 pt-6 md:px-8 md:pt-8 text-center">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <Trophy className="w-5 h-5 text-amber-400" />
                <h1 className="text-xl md:text-3xl font-black tracking-tight">{competition.title}</h1>
                <span className={`text-xs font-medium rounded-full px-2.5 py-1 ${STATUS_STYLE[competition.status]}`}>
                  {t(`loyalty.compStatus_${competition.status}`)}
                </span>
              </div>
              {competition.description && (
                <p className="text-sm text-white/70 mt-2 whitespace-pre-line max-w-2xl mx-auto">
                  {competition.description}
                </p>
              )}
              <div className="flex items-center justify-center gap-x-4 gap-y-1 flex-wrap mt-3 text-xs text-white/50">
                {competition.starts_at && (
                  <span className="flex items-center gap-1">
                    <CalendarDays className="w-3.5 h-3.5" />
                    {t("loyalty.compStarts", { date: formatDate(competition.starts_at) })}
                  </span>
                )}
                <span>
                  {competition.ends_at
                    ? t("loyalty.compEnds", { date: formatDate(competition.ends_at) })
                    : t("loyalty.compNoEnd")}
                </span>
                {competition.results_final_at && !competition.is_final && (
                  <span>{t("loyalty.compFinalAt", { date: formatDate(competition.results_final_at) })}</span>
                )}
                {!!competition.participants && (
                  <span>{t("loyalty.compParticipants", { count: num(competition.participants) })}</span>
                )}
              </div>
            </div>

            {podium.length > 0 ? (
              // DOM order 2-1-3 puts the winner in the middle; in Arabic (RTL)
              // second place lands on the right, where reading starts.
              <div className="relative mt-8 px-3 md:px-10 flex items-end justify-center gap-2 md:gap-4">
                {[podium[1], podium[0], podium[2]].map((row, i) =>
                  row ? (
                    <PodiumSpot key={`${row.rank}-${row.name}`} row={row} place={([2, 1, 3] as const)[i]} />
                  ) : (
                    <div key={`empty-${i}`} className="flex-1 max-w-[180px]" />
                  ),
                )}
              </div>
            ) : (
              <p className="relative text-center text-sm text-white/60 py-12">{t("loyalty.compLeaderboardEmpty")}</p>
            )}
          </section>

          {/* Everyone after the podium */}
          {rest.length > 0 && (
            <section className="card p-5 md:p-6">
              <h2 className="text-xl md:text-2xl font-black tracking-tight">
                {competition.is_final ? t("loyalty.compWinnersTitle") : t("loyalty.compBehindTitle")}
              </h2>
              {!competition.is_final && <p className="text-sm text-text-muted mt-1">{t("loyalty.compBehindSub")}</p>}

              <ol className="mt-5 divide-y divide-divider">
                {rest.map((row, i) => {
                  const above = i === 0 ? podium[podium.length - 1] : rest[i - 1];
                  const gap = above ? Math.max(0, above.score - row.score) : 0;
                  const pct = topScore > 0 ? Math.max(4, Math.round((row.score / topScore) * 100)) : 0;
                  return (
                    <li
                      key={`${row.rank}-${row.name}`}
                      className={`flex items-center gap-3 md:gap-4 py-3 ${
                        row.is_me ? "bg-surface-2 -mx-3 px-3 rounded-xl" : ""
                      }`}
                    >
                      <span className="w-8 md:w-10 text-center text-xl md:text-2xl font-black text-gray-300 tabular-nums shrink-0">
                        {row.rank}
                      </span>
                      <Initial name={row.name} className="w-10 h-10 text-base" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">
                          {row.name}
                          {row.is_me && (
                            <span className="ms-2 text-[11px] font-bold rounded-full bg-black text-white px-2 py-0.5">
                              {t("loyalty.compYou")}
                            </span>
                          )}
                        </p>
                        {row.prize && <p className="text-xs text-success truncate">{row.prize}</p>}
                      </div>
                      <div className="hidden sm:block w-40 md:w-48 shrink-0">
                        <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full bg-black" style={{ width: `${pct}%` }} />
                        </div>
                        {above && !competition.is_final && (
                          <p className="text-[11px] text-text-faint mt-1">
                            {gap === 0
                              ? t("loyalty.compTiedWith", { rank: above.rank })
                              : t("loyalty.compBehindBy", { points: num(gap), rank: above.rank })}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-end">
                        <span className="text-base md:text-lg font-black tabular-nums">{num(row.score)}</span>
                        <span className="text-xs text-text-faint ms-1">{t("loyalty.pointsUnit")}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {/* Guests, and customers not on the board yet */}
          {!authState.isAuthenticated ? (
            <div className="card p-5 flex items-center justify-between gap-3 flex-wrap">
              <p className="text-sm text-text-muted">{t("loyalty.compLoginToSee")}</p>
              <Link href="/login" className="btn-primary px-4 py-2 text-sm">
                {t("loyalty.compLogin")}
              </Link>
            </div>
          ) : (
            !competition.me && (
              <div className="card p-5">
                <h2 className="font-bold mb-1">{t("loyalty.compMeTitle")}</h2>
                <p className="text-sm text-text-muted">{t("loyalty.compMeNone")}</p>
              </div>
            )
          )}

          {/* Prizes */}
          {competition.prizes.length > 0 && (
            <div className="card p-5">
              <h2 className="font-bold flex items-center gap-2 mb-4">
                <Gift className="w-5 h-5" />
                {t("loyalty.compPrizesTitle")}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {competition.prizes.map((prize) => (
                  <div
                    key={`${prize.rank_from}-${prize.rank_to}`}
                    className="rounded-xl border border-divider overflow-hidden flex flex-col"
                  >
                    {prize.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={prize.image}
                        alt={prize.title}
                        className="w-full aspect-square object-contain bg-surface-2 p-2"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full aspect-square bg-surface-2 flex items-center justify-center">
                        <Gift className="w-10 h-10 text-text-faint" />
                      </div>
                    )}
                    <div className="p-3">
                      <p className="text-xs text-text-muted">{rankLabel(prize.rank_from, prize.rank_to)}</p>
                      <p className="text-sm font-bold mt-0.5">{prize.title}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rules */}
          <div className="card p-5">
            <h2 className="font-bold flex items-center gap-2 mb-3">
              <Info className="w-5 h-5" />
              {t("loyalty.compRulesTitle")}
            </h2>
            <ul className="list-disc ps-5 space-y-1.5 text-sm text-text-muted">
              <li>{t("loyalty.compRule1")}</li>
              <li>{t("loyalty.compRule2")}</li>
              <li>{t("loyalty.compRule3")}</li>
              <li>{t("loyalty.compRule4")}</li>
            </ul>
            {authState.isAuthenticated && (
              <Link
                href="/account/tasks"
                className="inline-flex items-center gap-1.5 mt-4 text-sm font-medium underline hover:no-underline"
              >
                <ListChecks className="w-4 h-4" />
                {t("loyalty.compRulesTasks")}
              </Link>
            )}
          </div>
        </>
      )}

      {/* Your rank, always in reach while scrolling the board */}
      {competition && me && (
        <div className="fixed bottom-3 inset-x-3 z-30 md:bottom-5">
          <div className="max-w-4xl mx-auto rounded-2xl bg-neutral-950 text-white shadow-2xl ring-1 ring-white/10 px-4 py-3 flex items-center gap-3 md:gap-4">
            <span className="text-2xl md:text-3xl font-black text-amber-300 tabular-nums w-12 text-center shrink-0">
              {me.rank}
            </span>
            <Initial name={myName} className="w-10 h-10 text-base ring-2 ring-white/20" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold truncate">
                {myName} <span className="text-white/50 font-normal">· {t("loyalty.compYou")}</span>
              </p>
              <div className="mt-1.5 h-1.5 rounded-full bg-white/10 overflow-hidden max-w-xs">
                <div className="h-full rounded-full bg-amber-300" style={{ width: `${meProgress}%` }} />
              </div>
              {meHint && <p className="text-[11px] text-white/60 mt-1 truncate">{meHint}</p>}
            </div>
            <div className="shrink-0 text-end">
              <span className="text-lg md:text-xl font-black tabular-nums">{num(me.score)}</span>
              <span className="text-xs text-white/50 ms-1">{t("loyalty.pointsUnit")}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** One place on the podium: crown for the winner, avatar, name, score, pedestal. */
function PodiumSpot({ row, place }: { row: CompetitionRow; place: 1 | 2 | 3 }) {
  const { t, lang } = useLanguage();
  const style = PLACE[place];
  return (
    <div className="flex-1 max-w-[180px] flex flex-col items-center min-w-0">
      {place === 1 && <Crown className="w-7 h-7 md:w-8 md:h-8 text-amber-400 fill-amber-400 mb-1" />}
      <div className="relative">
        <Initial
          name={row.name}
          className={`${style.avatar} ring-4 ${style.ring} ring-offset-2 ring-offset-neutral-950`}
        />
        <span
          className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full text-xs font-black flex items-center justify-center ${style.badge}`}
        >
          {place}
        </span>
      </div>
      <p className="mt-3 text-sm md:text-base font-bold truncate max-w-full px-1">
        {row.name}
        {row.is_me && (
          <span className="ms-1 text-[10px] font-bold rounded-full bg-white text-black px-1.5 py-0.5">
            {t("loyalty.compYou")}
          </span>
        )}
      </p>
      <p className={`text-sm md:text-base font-black tabular-nums ${style.score}`}>
        {row.score.toLocaleString(lang === "en" ? "en-US" : "ar-EG")}{" "}
        <span className="text-[10px] font-medium text-white/50">{t("loyalty.pointsUnit")}</span>
      </p>
      {row.prize && <p className="text-[11px] text-emerald-300 truncate max-w-full px-1">{row.prize}</p>}
      <div
        className={`mt-3 w-full rounded-t-2xl border border-b-0 bg-gradient-to-b ${style.block} flex items-start justify-center pt-2`}
      >
        <span className={`text-5xl md:text-6xl font-black bg-gradient-to-b ${style.number} bg-clip-text text-transparent`}>
          {place}
        </span>
      </div>
    </div>
  );
}
