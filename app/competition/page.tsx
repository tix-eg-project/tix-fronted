"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy, Loader2, Medal, Gift, CalendarDays, Info, ListChecks } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { Competition, CompetitionStatus } from "@/utils/Types/loyalty";

const STATUS_STYLE: Record<CompetitionStatus, string> = {
  scheduled: "bg-surface-2 text-text-muted",
  running: "bg-success/10 text-success",
  settling: "bg-amber-50 text-amber-700",
  ended: "bg-amber-50 text-amber-700",
  finalized: "bg-black text-white",
};

const MEDAL_COLOR: Record<number, string> = {
  1: "text-yellow-500",
  2: "text-gray-400",
  3: "text-amber-700",
};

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

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "en" ? "en-US" : "ar-EG", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  const rankLabel = (from: number, to: number) =>
    from === to ? t("loyalty.compRank", { rank: from }) : t("loyalty.compRanks", { from, to });

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 md:py-10 space-y-4">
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
          {/* Title */}
          <div className="card p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
                <Trophy className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl md:text-2xl font-bold">{competition.title}</h1>
                  <span
                    className={`text-xs font-medium rounded-full px-2.5 py-1 ${STATUS_STYLE[competition.status]}`}
                  >
                    {t(`loyalty.compStatus_${competition.status}`)}
                  </span>
                </div>
                {competition.description && (
                  <p className="text-sm text-text-muted mt-2 whitespace-pre-line">{competition.description}</p>
                )}
                <div className="flex items-center gap-x-4 gap-y-1 flex-wrap mt-3 text-xs text-text-faint">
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
                </div>
              </div>
            </div>
          </div>

          {/* My standing */}
          <div className="card p-5">
            <h2 className="font-bold mb-3">{t("loyalty.compMeTitle")}</h2>
            {!authState.isAuthenticated ? (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-sm text-text-muted">{t("loyalty.compLoginToSee")}</p>
                <Link href="/login" className="btn-primary px-4 py-2 text-sm">
                  {t("loyalty.compLogin")}
                </Link>
              </div>
            ) : competition.me ? (
              <div className="flex items-center gap-4 flex-wrap">
                <div className="px-4 py-3 rounded-xl bg-black text-white text-center">
                  <p className="text-2xl font-bold leading-none">#{competition.me.rank}</p>
                </div>
                <div className="min-w-0">
                  <p className="font-bold">{t("loyalty.compMeScore", { score: competition.me.score })}</p>
                  {competition.me.prize && (
                    <p className="text-sm text-success mt-0.5">
                      {t("loyalty.compMePrize", { prize: competition.me.prize })}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-text-muted">{t("loyalty.compMeNone")}</p>
            )}
          </div>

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

          {/* Leaderboard / winners */}
          <div className="card p-5">
            <h2 className="font-bold flex items-center gap-2 mb-4">
              <Medal className="w-5 h-5" />
              {competition.is_final ? t("loyalty.compWinnersTitle") : t("loyalty.compLeaderboardTitle")}
            </h2>
            {competition.leaderboard.length === 0 ? (
              <p className="text-sm text-text-muted text-center py-6">{t("loyalty.compLeaderboardEmpty")}</p>
            ) : (
              <div className="space-y-2">
                {competition.leaderboard.map((row) => (
                  <div
                    key={row.rank}
                    className={`flex items-center gap-3 p-3 rounded-xl border ${
                      row.is_me ? "border-black bg-surface-2" : "border-divider"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 bg-surface-2 font-bold text-sm">
                      {MEDAL_COLOR[row.rank] ? (
                        <Medal className={`w-5 h-5 ${MEDAL_COLOR[row.rank]}`} />
                      ) : (
                        row.rank
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {row.name}
                        {row.is_me && (
                          <span className="ms-2 text-xs font-bold rounded-full bg-black text-white px-2 py-0.5">
                            {t("loyalty.compYou")}
                          </span>
                        )}
                      </p>
                      {row.prize && <p className="text-xs text-success truncate">{row.prize}</p>}
                    </div>
                    <div className="shrink-0 text-sm font-bold">
                      {row.score} <span className="text-xs font-normal text-text-faint">{t("loyalty.pointsUnit")}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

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
    </div>
  );
}
