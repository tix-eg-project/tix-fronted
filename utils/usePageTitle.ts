"use client";
import { useEffect } from "react";

const SUFFIX = " | Tix تيكس";

/**
 * The tab title for a page whose name is only known after it loads (a brand,
 * a category, a vendor, a search). Before that the route's own title stays.
 */
export function usePageTitle(title?: unknown) {
  useEffect(() => {
    const clean = typeof title === "string" ? title.trim() : "";
    if (!clean || typeof document === "undefined") return;
    const previous = document.title;
    document.title = `${clean}${SUFFIX}`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
