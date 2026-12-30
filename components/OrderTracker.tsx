"use client";

import { Check, ClipboardList, PackageCheck, Truck, Home, XCircle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

const STEPS = [
  { key: "pending", label: "extras.trackStepPlaced", icon: ClipboardList },
  { key: "confirmed", label: "extras.trackStepConfirmed", icon: PackageCheck },
  { key: "shipped", label: "extras.trackStepShipped", icon: Truck },
  { key: "delivered", label: "extras.trackStepDelivered", icon: Home },
] as const;

const MESSAGES: Record<string, string> = {
  pending: "extras.trackMsgPending",
  confirmed: "extras.trackMsgConfirmed",
  processing: "extras.trackMsgConfirmed",
  shipped: "extras.trackMsgShipped",
  delivered: "extras.trackMsgDelivered",
};

/** Where the truck stands on the road: 0 = order placed, 3 = at the door. */
function stepIndex(status: string): number {
  switch (status) {
    case "confirmed":
    case "processing":
      return 1;
    case "shipped":
      return 2;
    case "delivered":
    case "returned":
      return 3;
    default:
      return 0;
  }
}

/**
 * The Tix truck, facing the way it drives: right, or left in Arabic. Only the
 * body is mirrored; the "Tix" on the box is drawn on top so it always reads
 * the right way (mirroring the whole picture wrote it backwards).
 */
function TixTruck({ moving, facingLeft }: { moving: boolean; facingLeft: boolean }) {
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full drop-shadow-md" aria-hidden="true">
      <g transform={facingLeft ? "translate(120 0) scale(-1 1)" : undefined}>
      {/* cargo box */}
      <rect x="2" y="6" width="72" height="40" rx="6" fill="#0a0a0a" />
      {/* cab */}
      <path d="M76 18h20c3 0 5 1.5 6.5 4l9 13c1 1.4 1.5 3 1.5 4.6V46H76z" fill="#dc2626" />
      <path d="M82 22h12.5c1.2 0 2.2.6 2.8 1.6l6 9.4H82z" fill="#e0f2fe" />
      <rect x="76" y="44" width="38" height="4" rx="2" fill="#7f1d1d" />
      <rect x="2" y="44" width="74" height="4" rx="2" fill="#262626" />
      {/* wheels */}
      {[22, 94].map((cx) => (
        <g key={cx} className={moving ? "tix-wheel" : undefined} style={{ transformOrigin: `${cx}px 52px` }}>
          <circle cx={cx} cy="52" r="10" fill="#171717" />
          <circle cx={cx} cy="52" r="4.5" fill="#d4d4d4" />
          <rect x={cx - 1} y="43" width="2" height="18" fill="#525252" />
        </g>
      ))}
      </g>
      <text
        x={facingLeft ? 82 : 38}
        y="33"
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, Segoe UI, sans-serif"
        fontWeight="800"
        fontSize="19"
        fill="#fff"
        style={{ direction: "ltr" }}
      >
        Tix
      </text>
    </svg>
  );
}

/**
 * Order tracking like the app: a road from "placed" to "delivered" and the Tix
 * truck standing where the order is (confirmed, on the way...). The wheels
 * turn while it is out for delivery. A cancelled order says so instead.
 */
export default function OrderTracker({ status, deliveredAt }: { status: string; deliveredAt?: string | null }) {
  const { t, dir, lang } = useLanguage();

  if (status === "cancelled") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-4 text-red-700">
        <XCircle className="w-6 h-6 shrink-0" />
        <p className="font-semibold">{t("extras.trackCancelled")}</p>
      </div>
    );
  }

  const idx = stepIndex(status);
  const pct = (idx / (STEPS.length - 1)) * 100;
  const rtl = dir === "rtl";
  const moving = idx === 2;

  return (
    <div className="rounded-2xl border border-gray-200 bg-gradient-to-b from-white to-gray-50 p-4 sm:p-6">
      <style>{`
        @keyframes tix-spin { to { transform: rotate(360deg); } }
        .tix-wheel { animation: tix-spin .6s linear infinite; }
        @keyframes tix-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1.5px) } }
        .tix-bob { animation: tix-bob .5s ease-in-out infinite; }
      `}</style>

      <div className="flex items-center justify-between gap-3 mb-5">
        <h3 className="font-bold text-gray-900">{t("extras.trackOrder")}</h3>
        <p className="text-sm text-gray-600">{t(MESSAGES[status] ?? "extras.trackMsgPending")}</p>
      </div>

      {/* The road and the truck */}
      <div className="relative h-24 mx-6 sm:mx-10">
        <div
          className="absolute bottom-3 h-12 w-20 sm:w-24 transition-all duration-1000 ease-out"
          style={{ [rtl ? "right" : "left"]: `${pct}%`, transform: `translateX(${rtl ? "50%" : "-50%"})` }}
        >
          <div className={moving ? "tix-bob h-full w-full" : "h-full w-full"}>
            <TixTruck moving={moving} facingLeft={rtl} />
          </div>
        </div>
        {/* road */}
        <div className="absolute bottom-0 inset-x-0 h-2.5 rounded-full bg-gray-200 overflow-hidden">
          <div
            className="h-full bg-black rounded-full transition-all duration-1000 ease-out"
            style={{ width: `${pct}%`, marginInlineStart: 0 }}
          />
        </div>
        <div className="absolute bottom-[4px] inset-x-2 border-t-2 border-dashed border-white/80" />
      </div>

      {/* Checkpoints */}
      <ol className="mt-4 grid grid-cols-4 gap-1">
        {STEPS.map((step, i) => {
          const done = i < idx || (i === idx && status === "delivered");
          const current = i === idx && status !== "delivered";
          const Icon = step.icon;
          return (
            <li key={step.key} className="flex flex-col items-center text-center gap-1.5">
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors ${
                  done
                    ? "bg-black border-black text-white"
                    : current
                    ? "bg-white border-black text-black ring-4 ring-black/10"
                    : "bg-white border-gray-200 text-gray-300"
                }`}
              >
                {done ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
              </span>
              <span className={`text-[11px] sm:text-xs font-semibold ${done || current ? "text-gray-900" : "text-gray-400"}`}>
                {t(step.label)}
              </span>
              {step.key === "delivered" && deliveredAt && status === "delivered" && (
                <span className="text-[10px] text-gray-500">
                  {new Date(deliveredAt.replace(" ", "T")).toLocaleDateString(lang === "en" ? "en-US" : "ar-EG", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
