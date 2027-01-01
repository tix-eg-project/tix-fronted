"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import api from "@/lib/api";
import { AREA_EVENT, type Area, savedArea } from "@/lib/area";

/**
 * بيقيس الزيارة لقسم "قرارات المبيعات" في اللوحة: الصفحات، والوقت، ومنين جه
 * الزائر، وكلمات البحث، ووصل لفين في الدفع.
 *
 * واقف لوحده: مابيعدّلش السلة ولا الدفع ولا الدخول، وبيراقبهم من بره. مابيقراش
 * اللي مكتوب في أي خانة، ولو وقع لأي سبب الموقع بيكمّل عادي.
 */

const VISIT_KEY = "tix_visit";
const GUEST_KEY = "tix_guest_id"; // نفس الرقم العشوائي بتاع مشاهدات المنتجات
const IDLE_MS = 30 * 60 * 1000; // بعدها تتحسب زيارة جديدة
const BEAT_MS = 30 * 1000;
export const SEARCH_EVENT = "tix:search";

type Beat = Record<string, string | number | boolean>;

function randomId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "")
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function visitorId(): string {
  let id = localStorage.getItem(GUEST_KEY);
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    id = randomId();
    localStorage.setItem(GUEST_KEY, id);
  }
  return id;
}

/** رقم الزيارة الحالية، أو زيارة جديدة لو عدّى نص ساعة من غير حركة. */
function currentVisit(): { id: string; isNew: boolean } {
  const now = Date.now();
  let id = "";
  let isNew = false;
  try {
    const saved = JSON.parse(localStorage.getItem(VISIT_KEY) || "null");
    if (saved?.id && now - Number(saved.at) < IDLE_MS) id = String(saved.id);
  } catch {
    // قيمة مكسورة: زيارة جديدة
  }
  if (!id) {
    id = randomId();
    isNew = true;
  }
  localStorage.setItem(VISIT_KEY, JSON.stringify({ id, at: now }));
  return { id, isNew };
}

function arrival(): Beat {
  const out: Beat = {};
  const utm = new URLSearchParams(window.location.search).get("utm_source");
  if (utm) out.utm_source = utm.slice(0, 50);
  try {
    // اسم الموقع بس، من غير الرابط الكامل
    if (document.referrer) out.referrer = new URL(document.referrer).hostname;
  } catch {
    // مرجع مش رابط
  }
  return out;
}

function send(extra: Beat): void {
  try {
    const visit = currentVisit();
    api
      .post("/events/visit", {
        visit_id: visit.id,
        visitor_id: visitorId(),
        device: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop",
        ...(visit.isNew ? arrival() : {}),
        ...(visit.isNew || extra.new_page ? savedArea() : {}),
        ...extra,
      })
      .catch(() => {});
  } catch {
    // تخزين مقفول (تصفح خفي): مفيش تتبع، والموقع عادي
  }
}

/** 1 فتح السلة، 2 فتح الدفع، 3 زرار التأكيد بقى متاح (يعني العنوان كمل). */
function checkoutStep(path: string): number {
  if (path === "/cart") return 1;
  if (path !== "/checkout") return 0;
  const submit = document.querySelector<HTMLButtonElement>('main form button[type="submit"]');
  return submit && !submit.disabled ? 3 : 2;
}

export default function VisitTracker() {
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const visibleSince = useRef<number | null>(null);
  const lastSearch = useRef("");

  // الثواني اللي الصفحة كانت فيها قدام العميل من آخر مرة بعتنا.
  const takeSeconds = () => {
    const from = visibleSince.current;
    if (from === null) return 0;
    const now = Date.now();
    visibleSince.current = now;
    return Math.round((now - from) / 1000);
  };

  useEffect(() => {
    pathRef.current = pathname;
    if (visibleSince.current === null && document.visibilityState === "visible") visibleSince.current = Date.now();
    send({ path: pathname, new_page: true, seconds: takeSeconds(), step: checkoutStep(pathname) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    const beat = () => {
      if (document.visibilityState !== "visible") return;
      send({ seconds: takeSeconds(), step: checkoutStep(pathRef.current) });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        visibleSince.current = Date.now();
      } else {
        send({ seconds: takeSeconds(), step: checkoutStep(pathRef.current) });
        visibleSince.current = null;
      }
    };
    const onSubmit = (e: Event) => {
      // فورم الدفع بس: البحث في الهيدر فورم برضه، وهو برا <main>
      const inPage = e.target instanceof Element && e.target.closest("main") !== null;
      if (inPage && pathRef.current === "/checkout") send({ step: 4, seconds: takeSeconds() });
    };
    const onSearch = (e: Event) => {
      const { q, results } = (e as CustomEvent<{ q: string; results: number }>).detail ?? {};
      const search = String(q || "").trim().slice(0, 150);
      if (!search || search === lastSearch.current) return;
      lastSearch.current = search;
      send({ search, results: Number(results) || 0 });
    };

    const onArea = (e: Event) => {
      const area = (e as CustomEvent<Area | null>).detail;
      if (area) send({ ...area });
    };

    const timer = setInterval(beat, BEAT_MS);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener(SEARCH_EVENT, onSearch);
    window.addEventListener(AREA_EVENT, onArea);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener(SEARCH_EVENT, onSearch);
      window.removeEventListener(AREA_EVENT, onArea);
    };
  }, []);

  return null;
}
