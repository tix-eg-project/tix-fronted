"use client";
import Link from "next/link";
import { Ruler } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useMeasurements } from "@/utils/useMeasurements";

/** A gentle nudge on the account page until size, height and weight are saved. */
export default function MeasurementsReminder() {
  const { t } = useLanguage();
  const { data, loading } = useMeasurements();

  if (loading || !data || data.is_complete) return null;

  return (
    <Link
      href="/account/measurements"
      className="card p-4 flex items-center gap-3 hover:border-black transition-colors"
    >
      <div className="w-10 h-10 rounded-xl bg-surface-2 flex items-center justify-center shrink-0">
        <Ruler className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-sm">{t("measurements.accountBannerTitle")}</p>
        <p className="text-xs text-text-muted">{t("measurements.accountBannerDesc")}</p>
      </div>
      <span className="text-sm font-medium underline shrink-0">{t("measurements.accountBannerCta")}</span>
    </Link>
  );
}
