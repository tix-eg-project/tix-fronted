"use client";
import { Loader2, Ruler } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useMeasurements } from "@/utils/useMeasurements";
import MeasurementsForm from "@/components/MeasurementsForm";

export default function MeasurementsPage() {
  const { t } = useLanguage();
  const { data, setData, loading, error } = useMeasurements();

  if (loading) {
    return (
      <div className="card p-6 flex justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-black" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card p-10 flex flex-col items-center text-center text-text-muted gap-3">
        <Ruler className="w-12 h-12 text-text-faint" />
        <p className="font-medium">{t("measurements.loadError")}</p>
      </div>
    );
  }

  return (
    <div className="card p-6">
      <div className="flex items-start gap-4 mb-6">
        <div className="w-12 h-12 rounded-xl bg-black text-white flex items-center justify-center shrink-0">
          <Ruler className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold">{t("measurements.pageTitle")}</h2>
          <p className="text-sm text-text-muted mt-1">{t("measurements.intro")}</p>
        </div>
      </div>
      {/* key: a fresh form after a save, holding exactly what the server kept. */}
      <MeasurementsForm key={data.measurements?.updated_at ?? "new"} data={data} onSaved={setData} />
    </div>
  );
}
