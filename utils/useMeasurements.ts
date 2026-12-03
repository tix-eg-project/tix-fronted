"use client";
import { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { MeasurementsResponse } from "@/utils/Types/measurements";

/**
 * The customer's saved measurements, the fit list to pick from, and whether
 * the open cart has clothes. Shared by "My Sizes", the checkout card and the
 * account reminder.
 */
export function useMeasurements() {
  const { state: authState } = useAuth();
  const { lang } = useLanguage();
  const [data, setData] = useState<MeasurementsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    if (!authState.isAuthenticated) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get("/measurements");
      setData(res.data.status ? res.data.data : null);
      setError(!res.data.status);
    } catch {
      setData(null);
      setError(true);
    } finally {
      setLoading(false);
    }
    // lang: fit names come back in the request's language.
  }, [authState.isAuthenticated, lang]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { data, setData, loading, error, refresh };
}
