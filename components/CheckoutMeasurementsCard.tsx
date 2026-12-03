"use client";
import { useState } from "react";
import { Ruler } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useMeasurements } from "@/utils/useMeasurements";
import MeasurementsForm from "@/components/MeasurementsForm";

/**
 * Checkout: the customer's sizes, to review or fill in before ordering. Only
 * when the cart has clothes, and never required — the order goes through
 * either way, and carries a copy of what is saved here.
 */
export default function CheckoutMeasurementsCard() {
  const { t } = useLanguage();
  const { data, setData, loading } = useMeasurements();
  const [editing, setEditing] = useState(false);

  if (loading || !data || !data.cart_has_apparel) return null;

  const m = data.measurements;
  const cm = t("measurements.unitCm");
  const summary = m
    ? [
        m.size,
        m.height_cm != null ? `${m.height_cm} ${cm}` : null,
        m.weight_kg != null ? `${m.weight_kg} ${t("measurements.unitKg")}` : null,
        m.top_fit ? t("measurements.summaryTop", { fit: m.top_fit }) : null,
        m.bottom_fit ? t("measurements.summaryBottom", { fit: m.bottom_fit }) : null,
      ].filter(Boolean)
    : [];

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="font-bold flex items-center gap-2">
          <Ruler className="w-5 h-5 text-black" />
          {t("measurements.checkoutTitle")}
        </h3>
        {!editing && summary.length > 0 && (
          <button type="button" onClick={() => setEditing(true)} className="text-sm font-medium underline">
            {t("measurements.checkoutEdit")}
          </button>
        )}
      </div>

      {editing ? (
        <MeasurementsForm
          data={data}
          onSaved={(next) => {
            setData(next);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : summary.length > 0 ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            {summary.map((item) => (
              <span key={item} className="text-xs font-medium rounded-full bg-surface-2 px-2.5 py-1" dir="auto">
                {item}
              </span>
            ))}
          </div>
          <p className="text-xs text-text-faint mt-2">{t("measurements.checkoutNote")}</p>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-sm text-text-muted flex-1 min-w-[12rem]">{t("measurements.checkoutReminder")}</p>
          <button type="button" onClick={() => setEditing(true)} className="btn-primary px-4 py-2 text-sm">
            {t("measurements.checkoutAdd")}
          </button>
        </div>
      )}
    </div>
  );
}
