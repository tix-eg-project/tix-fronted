"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Crown, Truck, Zap, Star, Sparkles, Check, Gift, Clock } from "lucide-react";
import { toast } from "react-toastify";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency } from "@/utils/helpers";

type Benefit = { key: string; title: string; title_en: string; text?: string };
type Prime = {
  is_active: boolean;
  name: string;
  tagline: string;
  monthly_price: number;
  yearly_price: number;
  payment_instructions: string;
  benefits: Benefit[];
  me: { active: boolean; plan: string | null; ends_at: string | null; lifetime: boolean; pending: boolean } | null;
};

const ICONS: Record<string, typeof Truck> = {
  free_shipping: Truck,
  fast_shipping: Zap,
  orders_points: Star,
  tasks_points: Gift,
  ai_images: Sparkles,
};

export default function PrimePage() {
  const { t, lang } = useLanguage();
  const { state: authState } = useAuth();
  const [prime, setPrime] = useState<Prime | null>(null);
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<"monthly" | "yearly">("yearly");
  const [sending, setSending] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get("/prime")
      .then((res) => setPrime(res.data?.data ?? null))
      .catch(() => setPrime(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (authState.isLoading) return;
    load();
  }, [authState.isLoading, authState.isAuthenticated, load]);

  const subscribe = async () => {
    if (!authState.isAuthenticated) {
      toast.info(t("extras.primeLoginFirst"));
      window.location.href = `/login?redirect=${encodeURIComponent("/prime")}`;
      return;
    }
    setSending(true);
    try {
      const res = await api.post("/prime/subscribe", { plan });
      toast.success(res.data?.message || t("extras.primePending"));
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t("common.error"));
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-12 space-y-4">
        <div className="skeleton h-64 rounded-3xl" />
        <div className="skeleton h-40 rounded-3xl" />
      </div>
    );
  }

  if (!prime || !prime.is_active) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <Crown className="w-14 h-14 mx-auto text-amber-400 mb-4" />
        <h1 className="text-3xl font-bold mb-2">Tix Prime</h1>
        <p className="text-gray-500">{t("extras.primeNotAvailable")}</p>
      </div>
    );
  }

  const me = prime.me;
  const yearlySaving = Math.max(0, prime.monthly_price * 12 - prime.yearly_price);
  const endsAt = me?.ends_at
    ? new Date(me.ends_at).toLocaleDateString(lang === "en" ? "en-GB" : "ar-EG", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden bg-black text-white">
        <div className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_20%_20%,#f59e0b_0,transparent_40%),radial-gradient(circle_at_80%_60%,#dc2626_0,transparent_35%)]" />
        <div className="relative container mx-auto px-4 py-14 md:py-20 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-amber-300">
            <Crown className="w-4 h-4" />
            {prime.name}
          </span>
          <h1 className="mt-5 text-3xl md:text-5xl font-black leading-tight">{prime.tagline}</h1>
          {me?.active ? (
            <div className="mt-8 inline-flex flex-col items-center gap-1 rounded-2xl bg-white/10 px-6 py-4">
              <p className="font-bold text-lg flex items-center gap-2">
                <Check className="w-5 h-5 text-green-400" />
                {t("extras.primeActive")}
              </p>
              <p className="text-sm text-gray-300">
                {me.lifetime ? t("extras.primeLifetime") : endsAt ? t("extras.primeActiveUntil", { date: endsAt }) : ""}
              </p>
            </div>
          ) : me?.pending ? (
            <div className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-white/10 px-6 py-4 text-amber-200">
              <Clock className="w-5 h-5" />
              {t("extras.primePending")}
            </div>
          ) : null}
        </div>
      </section>

      <div className="container mx-auto px-4 -mt-8 pb-16 relative">
        {/* Benefits */}
        <section className="bg-white rounded-3xl border border-gray-200 shadow-sm p-6 md:p-10">
          <h2 className="text-xl font-bold mb-6">{t("extras.primeBenefits")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {prime.benefits.map((b, i) => {
              const Icon = ICONS[b.key] ?? Check;
              return (
                <div key={`${b.key}-${i}`} className="flex gap-4 rounded-2xl border border-gray-100 bg-gray-50 p-5">
                  <span className="w-11 h-11 rounded-xl bg-black text-amber-300 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="font-bold text-gray-900">{lang === "en" ? b.title_en : b.title}</p>
                    {b.text && <p className="text-sm text-gray-500 mt-1">{b.text}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Plans */}
        {!me?.active && !me?.pending && (
          <section className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
            {(["monthly", "yearly"] as const).map((p) => {
              const price = p === "yearly" ? prime.yearly_price : prime.monthly_price;
              const selected = plan === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlan(p)}
                  className={`relative text-start rounded-3xl border-2 p-6 transition-all bg-white ${
                    selected ? "border-black shadow-lg" : "border-gray-200 hover:border-gray-400"
                  }`}
                >
                  {p === "yearly" && yearlySaving > 0 && (
                    <span className="absolute -top-3 start-6 bg-amber-400 text-black text-xs font-black px-3 py-1 rounded-full">
                      {t("extras.primeBestValue")} · {formatCurrency(yearlySaving)}
                    </span>
                  )}
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-lg">{p === "yearly" ? t("extras.primeYearly") : t("extras.primeMonthly")}</p>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${selected ? "border-black" : "border-gray-300"}`}
                    >
                      {selected && <span className="w-2.5 h-2.5 rounded-full bg-black" />}
                    </span>
                  </div>
                  <p className="mt-3">
                    <span className="text-3xl font-black">{formatCurrency(price)}</span>{" "}
                    <span className="text-gray-500 text-sm">{p === "yearly" ? t("extras.primePerYear") : t("extras.primePerMonth")}</span>
                  </p>
                </button>
              );
            })}
            <div className="md:col-span-2">
              <button
                type="button"
                onClick={subscribe}
                disabled={sending}
                className="w-full h-14 rounded-2xl bg-black text-white font-bold text-lg flex items-center justify-center gap-2 hover:bg-gray-900 disabled:opacity-60"
              >
                <Crown className="w-5 h-5 text-amber-300" />
                {authState.isAuthenticated ? t("extras.primeSendRequest") : t("extras.primeJoin")}
              </button>
              {prime.payment_instructions && (
                <p className="text-center text-sm text-gray-500 mt-3">{prime.payment_instructions}</p>
              )}
            </div>
          </section>
        )}

        {/* How it works */}
        <section className="mt-10 max-w-3xl mx-auto">
          <h2 className="text-xl font-bold mb-4 text-center">{t("extras.primeHowItWorks")}</h2>
          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {["extras.primeStep1", "extras.primeStep2", "extras.primeStep3"].map((k, i) => (
              <li key={k} className="rounded-2xl bg-white border border-gray-200 p-5 text-center">
                <span className="w-9 h-9 mx-auto rounded-full bg-black text-white font-bold flex items-center justify-center mb-3">{i + 1}</span>
                <p className="text-sm font-semibold text-gray-800">{t(k)}</p>
              </li>
            ))}
          </ol>
          <p className="text-center mt-8">
            <Link href="/products" className="text-sm font-semibold underline">
              {t("footer.products")}
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
