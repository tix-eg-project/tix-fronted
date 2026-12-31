"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "react-toastify";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { User } from "@/utils/Types/common";

/**
 * اللي سجّل بجوجل حسابه من غير موبايل: بنطلبه مرة، و"بعدين" بتأجلها 7 أيام.
 * بيحفظ من نفس /profile بتاع صفحة "حسابي". الموافقة على العروض اختيارية ومش
 * متعلّم عليها من الأول.
 */

const LATER_KEY = "tix_phone_later";
const LATER_MS = 7 * 24 * 60 * 60 * 1000;
// صفحات العميل مشغول فيها: مانقاطعوش
const QUIET = ["/checkout", "/cart", "/login", "/register", "/forgot-password", "/account"];

const TEXT = {
  ar: {
    title: "ضيف رقم موبايلك",
    body: "علشان نقدر نتابع معاك طلباتك وتوصيلها.",
    label: "رقم الموبايل",
    offers: "موافق توصلني عروض تيكس على الموبايل أو الإيميل",
    save: "حفظ",
    saving: "جاري الحفظ...",
    later: "بعدين",
    invalid: "اكتب رقم مصري صحيح من 11 رقم، زي 01012345678",
    saved: "رقمك اتحفظ",
    error: "الرقم متحفظش. جرب تاني.",
  },
  en: {
    title: "Add your mobile number",
    body: "So we can follow up on your orders and their delivery.",
    label: "Mobile number",
    offers: "I agree to receive Tix offers by phone or email",
    save: "Save",
    saving: "Saving...",
    later: "Later",
    invalid: "Enter a valid 11-digit Egyptian number, like 01012345678",
    saved: "Your number is saved",
    error: "Your number was not saved. Please try again.",
  },
};

/** أرقام عربي لإنجليزي، و+20 أو 0020 لصفر. فاضي لو الرقم مش موبايل مصري. */
export function egyptianMobile(raw: string): string {
  const digits = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\D/g, "")
    .replace(/^(?:00)?20(?=1)/, "0");
  return /^01[0125]\d{8}$/.test(digits) ? digits : "";
}

function postponed(): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(LATER_KEY) || 0) < LATER_MS;
  } catch {
    return true;
  }
}

export default function PhonePrompt() {
  const pathname = usePathname();
  const { state, updateUser } = useAuth();
  const { lang, dir } = useLanguage();
  const text = TEXT[lang];
  const [profile, setProfile] = useState<User | null>(null);
  const [phone, setPhone] = useState("");
  const [offers, setOffers] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const quiet = QUIET.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const mayAsk = state.isAuthenticated && !state.isLoading && !state.user?.phone && !quiet;

  useEffect(() => {
    if (!mayAsk || postponed()) {
      setProfile(null);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      // النسخة اللي في المتصفح ممكن تكون قديمة: نتأكد من السيرفر الأول
      api
        .get("/profile")
        .then((res) => {
          const user: User | undefined = res.data?.data?.user ?? res.data?.data;
          if (!alive || !user?.email) return;
          if (user.phone) updateUser({ phone: user.phone });
          else setProfile(user);
        })
        .catch(() => {});
    }, 4000);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [mayAsk, updateUser]);

  if (!profile || !mayAsk) return null;

  const later = () => {
    try {
      localStorage.setItem(LATER_KEY, String(Date.now()));
    } catch {
      // تخزين مقفول
    }
    setProfile(null);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const number = egyptianMobile(phone);
    if (!number) {
      setError(text.invalid);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await api.post("/profile", {
        name: profile.name,
        email: profile.email,
        ...(profile.username ? { username: profile.username } : {}),
        phone: number,
      });
      if (!res.data?.status) throw new Error("not saved");
      if (offers) await api.post("/marketing-consent", { agree: true }).catch(() => {});
      toast.success(text.saved);
      setProfile(null);
      updateUser({ phone: number });
    } catch {
      setError(text.error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-labelledby="phone-prompt-title"
      dir={dir}
      className="fixed inset-x-3 bottom-3 z-[1000] rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl sm:inset-x-auto sm:end-5 sm:bottom-5 sm:w-96"
    >
      <button type="button" onClick={later} aria-label={text.later} className="absolute end-3 top-3 p-2 text-gray-500 hover:text-black">
        <X className="h-5 w-5" />
      </button>
      <h2 id="phone-prompt-title" className="pe-8 text-lg font-bold">{text.title}</h2>
      <p className="mt-1 text-sm text-gray-600">{text.body}</p>
      <form onSubmit={save} className="mt-4 space-y-3" noValidate>
        <div>
          <label htmlFor="phone-prompt" className="mb-1 block text-sm font-medium">{text.label}</label>
          <input
            id="phone-prompt"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01012345678"
            aria-invalid={!!error}
            aria-describedby={error ? "phone-prompt-error" : undefined}
            className="input-field"
          />
          {error && <p id="phone-prompt-error" role="alert" className="mt-1 text-sm text-red-600">{error}</p>}
        </div>
        <label className="flex cursor-pointer items-start gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={offers} onChange={(e) => setOffers(e.target.checked)} className="mt-1 h-4 w-4 shrink-0" />
          <span>{text.offers}</span>
        </label>
        <div className="flex gap-2">
          <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? text.saving : text.save}</button>
          <button type="button" onClick={later} className="rounded-lg px-4 text-sm font-medium text-gray-600 hover:bg-gray-100">{text.later}</button>
        </div>
      </form>
    </div>
  );
}
