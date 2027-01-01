"use client";

import { useEffect, useState } from "react";
import { Loader2, MapPin, X } from "lucide-react";
import { toast } from "react-toastify";
import { useLanguage } from "@/context/LanguageContext";
import { AREA_ENABLED, AREA_EVENT, type Area, type AreaData, areaAt, saveArea, savedArea } from "@/lib/area";

/**
 * "حدد منطقتي": المتصفح بيسأل العميل الأول، ومابيسألش غير لما يدوس هنا.
 * الإحداثيات بتتحول لاسم منطقة على جهازه، والاسم بس هو اللي بيتحفظ.
 */

const TEXT = {
  ar: {
    set: "حدد منطقتي",
    hint: "هنعرف اسم منطقتك بس علشان نحسّن الخدمة، مش مكانك بالضبط",
    clear: "امسح منطقتي",
    done: "منطقتك:",
    denied: "مفيش مشكلة. لو غيّرت رأيك، اسمح بالموقع من إعدادات المتصفح.",
    failed: "مقدرناش نحدد منطقتك دلوقتي. جرب تاني.",
    outside: "تحديد المنطقة شغال جوه مصر بس.",
  },
  en: {
    set: "Set my area",
    hint: "We only learn the name of your area to improve our service, not your exact location",
    clear: "Clear my area",
    done: "Your area:",
    denied: "No problem. If you change your mind, allow location in your browser settings.",
    failed: "We could not find your area right now. Please try again.",
    outside: "Areas work inside Egypt only.",
  },
};

/** موقع تقريبي أوي (من الشبكة مثلاً) ممكن يطلّع منطقة غلط. */
const MAX_ERROR_METERS = 10_000;

const label = (area: Area) => area.area ?? area.governorate;

export default function AreaButton({ className = "" }: { className?: string }) {
  const { lang } = useLanguage();
  const text = TEXT[lang === "en" ? "en" : "ar"];
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setArea(savedArea());
    const onArea = (e: Event) => setArea((e as CustomEvent<Area | null>).detail);
    window.addEventListener(AREA_EVENT, onArea);
    return () => window.removeEventListener(AREA_EVENT, onArea);
  }, []);

  const locate = () => {
    if (!("geolocation" in navigator)) {
      toast.info(text.failed);
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          if (coords.accuracy > MAX_ERROR_METERS) {
            toast.info(text.failed);
            return;
          }
          const data = (await import("@/lib/egyptAreas.json")).default as unknown as AreaData;
          const found = areaAt(coords.latitude, coords.longitude, data);
          if (!found) {
            toast.info(text.outside);
            return;
          }
          saveArea(found);
          toast.success(`${text.done} ${label(found)}`);
        } catch {
          toast.info(text.failed);
        } finally {
          setBusy(false);
        }
      },
      (error) => {
        setBusy(false);
        toast.info(error.code === error.PERMISSION_DENIED ? text.denied : text.failed);
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 10 * 60 * 1000 },
    );
  };

  if (!AREA_ENABLED) return null;

  return (
    <div className={`items-center gap-1 text-xs text-gray-600 ${className}`}>
      <button
        type="button"
        onClick={locate}
        disabled={busy}
        title={text.hint}
        className="flex items-center gap-1 rounded-md py-1 hover:text-black transition-colors disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <MapPin className="h-4 w-4 shrink-0" />}
        <span className="max-w-32 truncate underline-offset-2 hover:underline">{area ? label(area) : text.set}</span>
      </button>
      {area && (
        <button type="button" onClick={() => saveArea(null)} aria-label={text.clear} title={text.clear} className="p-1 hover:text-black">
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
