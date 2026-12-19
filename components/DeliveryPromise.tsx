"use client";

import { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";

type DeliveryInfo = {
  is_active: boolean;
  cutoff_at: string | null;
  deliver_from: string | null;
  deliver_to: string | null;
  deliver_from_label: { ar: string; en: string } | null;
  deliver_to_label: { ar: string; en: string } | null;
  custom_text: string;
};

// One request per page load, shared by every product page the visitor opens.
let cached: { at: number; data: DeliveryInfo | null } | null = null;

async function loadPromise(): Promise<DeliveryInfo | null> {
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.data;
  try {
    const res = await api.get("/delivery-promise");
    const data = (res.data?.data ?? null) as DeliveryInfo | null;
    cached = { at: Date.now(), data };
    return data;
  } catch {
    return null;
  }
}

/**
 * "Order within 2 h 15 min and get it on Tuesday" — like noon. The dates and
 * the cut-off come from the dashboard settings (or a fixed sentence the admin
 * wrote), and the countdown runs live; at the cut-off it asks again.
 */
export default function DeliveryPromise({ className = "" }: { className?: string }) {
  const { t, lang } = useLanguage();
  const [data, setData] = useState<DeliveryInfo | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;
    loadPromise().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Past the cut-off: the next day's promise.
  useEffect(() => {
    if (!data?.cutoff_at) return;
    if (now >= new Date(data.cutoff_at).getTime()) {
      cached = null;
      loadPromise().then(setData);
    }
  }, [now, data?.cutoff_at]);

  if (!data || !data.is_active) return null;

  const custom = (data.custom_text || "").trim();
  if (custom) {
    return (
      <div className={`flex items-start gap-2.5 rounded-xl bg-emerald-50 border border-emerald-100 px-3.5 py-3 text-sm text-emerald-900 ${className}`}>
        <Truck className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
        <span className="leading-relaxed">{custom}</span>
      </div>
    );
  }

  const from = data.deliver_from_label?.[lang] ?? "";
  const to = data.deliver_to_label?.[lang] ?? "";
  if (!from) return null;

  const left = data.cutoff_at ? Math.max(0, new Date(data.cutoff_at).getTime() - now) : 0;
  const hours = Math.floor(left / 3_600_000);
  const minutes = Math.floor((left % 3_600_000) / 60_000);
  const countdown =
    left > 0
      ? [hours > 0 ? `${hours} ${t("extras.hours")}` : "", `${minutes} ${t("extras.minutes")}`].filter(Boolean).join(` ${t("extras.andWord")} `)
      : "";

  return (
    <div className={`flex items-start gap-2.5 rounded-xl bg-emerald-50 border border-emerald-100 px-3.5 py-3 text-sm text-emerald-900 ${className}`}>
      <Truck className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
      <p className="leading-relaxed">
        {countdown && (
          <>
            {t("extras.orderWithin")} <span className="font-bold text-emerald-700">{countdown}</span>{" "}
          </>
        )}
        {from === to || !to ? (
          <>
            {t("extras.deliveredOn")} <span className="font-bold">{from}</span>
          </>
        ) : (
          <>
            {t("extras.deliveredBetween")} <span className="font-bold">{from}</span> {t("extras.and")}{" "}
            <span className="font-bold">{to}</span>
          </>
        )}
      </p>
    </div>
  );
}
