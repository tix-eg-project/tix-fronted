"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Crown, Truck } from "lucide-react";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";

type Perks = {
  free_shipping: boolean;
  free_shipping_reason: "granted" | "prime" | null;
  free_shipping_until: string | null;
  free_shipping_lifetime: boolean;
  prime: { active: boolean; plan: string | null; ends_at: string | null; lifetime: boolean; pending: boolean };
  prime_offered?: boolean;
};

/**
 * On "My account": Tix Prime and free shipping the customer has, with until
 * when; or an invitation to Prime when they have neither.
 */
export default function PerksCard() {
  const { t, lang } = useLanguage();
  const [perks, setPerks] = useState<Perks | null>(null);

  useEffect(() => {
    api
      .get("/perks")
      .then((res) => setPerks(res.data?.data ?? null))
      .catch(() => setPerks(null));
  }, []);

  if (!perks) return null;

  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(lang === "en" ? "en-GB" : "ar-EG", { day: "numeric", month: "long", year: "numeric" }) : "";

  if (perks.prime.active) {
    return (
      <Link href="/prime" className="card p-5 flex items-center gap-4 bg-black text-white hover:opacity-95">
        <span className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
          <Crown className="w-6 h-6 text-amber-300" />
        </span>
        <div>
          <p className="font-bold">{t("extras.primeActive")}</p>
          <p className="text-sm text-gray-300">
            {perks.prime.lifetime ? t("extras.primeLifetime") : t("extras.primeActiveUntil", { date: fmt(perks.prime.ends_at) })}
          </p>
        </div>
      </Link>
    );
  }

  if (perks.free_shipping) {
    return (
      <div className="card p-5 flex items-center gap-4 border-green-200 bg-green-50">
        <span className="w-11 h-11 rounded-xl bg-green-600 text-white flex items-center justify-center shrink-0">
          <Truck className="w-6 h-6" />
        </span>
        <div>
          <p className="font-bold text-green-900">{t("extras.freeShippingGranted")}</p>
          <p className="text-sm text-green-800">
            {perks.free_shipping_lifetime ? t("extras.primeLifetime") : t("extras.primeActiveUntil", { date: fmt(perks.free_shipping_until) })}
          </p>
        </div>
      </div>
    );
  }

  if (!perks.prime_offered && !perks.prime.pending) return null;

  return (
    <Link href="/prime" className="card p-5 flex items-center justify-between gap-4 hover:border-black transition-colors">
      <div className="flex items-center gap-4">
        <span className="w-11 h-11 rounded-xl bg-black text-amber-300 flex items-center justify-center shrink-0">
          <Crown className="w-6 h-6" />
        </span>
        <div>
          <p className="font-bold">Tix Prime</p>
          <p className="text-sm text-gray-500">{perks.prime.pending ? t("extras.primePending") : t("extras.freeShipping")}</p>
        </div>
      </div>
      {!perks.prime.pending && <span className="text-sm font-bold underline shrink-0">{t("extras.primeJoin")}</span>}
    </Link>
  );
}
