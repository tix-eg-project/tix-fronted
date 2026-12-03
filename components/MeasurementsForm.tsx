"use client";
import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import api from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import type { CustomerMeasurements, FitSlot, MeasurementsResponse } from "@/utils/Types/measurements";

type TextField = "size" | "pants_size";
type NumberField =
  | "height_cm"
  | "weight_kg"
  | "tshirt_length_cm"
  | "tshirt_width_cm"
  | "sleeve_width_cm"
  | "sleeve_length_cm"
  | "pants_waist_cm"
  | "pants_length_cm";
type FitField = "top_fit_type_id" | "bottom_fit_type_id";
type Field = TextField | NumberField | FitField;

const FIELDS: Field[] = [
  "size", "pants_size", "height_cm", "weight_kg", "tshirt_length_cm", "tshirt_width_cm",
  "sleeve_width_cm", "sleeve_length_cm", "pants_waist_cm", "pants_length_cm",
  "top_fit_type_id", "bottom_fit_type_id",
];

function initialValues(m: CustomerMeasurements | null): Record<Field, string> {
  const values = {} as Record<Field, string>;
  for (const f of FIELDS) {
    const v = m?.[f];
    values[f] = v == null ? "" : String(v);
  }
  return values;
}

/**
 * The measurements form, used on "My Sizes" and inside the checkout card.
 * Not a <form>: the checkout page is already one, and a nested form is
 * invalid HTML. Enter is swallowed so it can't place the order by accident.
 */
export default function MeasurementsForm({
  data,
  onSaved,
  onCancel,
}: {
  data: MeasurementsResponse;
  onSaved: (data: MeasurementsResponse) => void;
  onCancel?: () => void;
}) {
  const { t } = useLanguage();
  const [values, setValues] = useState(() => initialValues(data.measurements));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [saving, setSaving] = useState(false);

  const fitsFor = useMemo(
    () => (slot: FitSlot) => data.fit_types.filter((f) => f.applies_to === "all" || f.applies_to === slot),
    [data.fit_types],
  );

  const set = (field: Field, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const payload: Record<string, string | number | null> = {};
    for (const f of FIELDS) {
      const v = values[f].trim();
      payload[f] = v === "" ? null : v;
    }
    try {
      const res = await api.put("/measurements", payload);
      if (res.data.status) {
        toast.success(res.data.message || t("measurements.saved"));
        onSaved(res.data.data);
      } else {
        toast.error(res.data.message || t("common.error"));
      }
    } catch (error: any) {
      const apiErrors = error?.response?.data?.errors;
      if (apiErrors && typeof apiErrors === "object") {
        const next: Partial<Record<Field, string>> = {};
        for (const [k, v] of Object.entries(apiErrors)) {
          next[k as Field] = Array.isArray(v) ? String(v[0]) : String(v);
        }
        setErrors(next);
      }
      toast.error(error?.response?.data?.message || t("common.error"));
    } finally {
      setSaving(false);
    }
  };

  const numberInput = (field: NumberField, unit: string) => {
    const range = data.ranges?.[field];
    return (
      <label key={field} className="block">
        <span className="text-xs font-medium text-text-muted">{t(`measurements.${field}`)}</span>
        <div className="relative mt-1">
          <input
            type="number"
            inputMode="decimal"
            step={field === "height_cm" ? 1 : 0.5}
            min={range?.min}
            max={range?.max}
            value={values[field]}
            onChange={(e) => set(field, e.target.value)}
            className={`input-field !pe-12 ${errors[field] ? "!border-error" : ""}`}
            dir="ltr"
          />
          <span className="absolute inset-y-0 end-3 flex items-center text-xs text-text-faint pointer-events-none">
            {unit}
          </span>
        </div>
        {errors[field] && <span className="text-xs text-error mt-1 block">{errors[field]}</span>}
      </label>
    );
  };

  const textInput = (field: TextField, placeholder: string) => (
    <label key={field} className="block">
      <span className="text-xs font-medium text-text-muted">{t(`measurements.${field}`)}</span>
      <input
        type="text"
        maxLength={10}
        value={values[field]}
        onChange={(e) => set(field, e.target.value)}
        placeholder={placeholder}
        className={`input-field mt-1 ${errors[field] ? "!border-error" : ""}`}
        dir="ltr"
      />
      {errors[field] && <span className="text-xs text-error mt-1 block">{errors[field]}</span>}
    </label>
  );

  const fitSelect = (field: FitField, slot: FitSlot, label: string) => (
    <label key={field} className="block">
      <span className="text-xs font-medium text-text-muted">{label}</span>
      <select
        value={values[field]}
        onChange={(e) => set(field, e.target.value)}
        className={`input-field mt-1 ${errors[field] ? "!border-error" : ""}`}
      >
        <option value="">{t("measurements.noFit")}</option>
        {fitsFor(slot).map((fit) => (
          <option key={fit.id} value={fit.id}>
            {fit.name}
          </option>
        ))}
      </select>
      {errors[field] && <span className="text-xs text-error mt-1 block">{errors[field]}</span>}
    </label>
  );

  const cm = t("measurements.unitCm");

  return (
    <div
      className="space-y-5"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
          e.preventDefault();
          save();
        }
      }}
    >
      <section>
        <h4 className="font-bold text-sm mb-2">{t("measurements.groupBasics")}</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {textInput("size", t("measurements.sizePlaceholder"))}
          {numberInput("height_cm", cm)}
          {numberInput("weight_kg", t("measurements.unitKg"))}
        </div>
      </section>

      <section>
        <h4 className="font-bold text-sm">{t("measurements.groupTop")}</h4>
        <p className="text-xs text-text-faint mb-2">{t("measurements.groupTopHint")}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {numberInput("tshirt_length_cm", cm)}
          {numberInput("tshirt_width_cm", cm)}
          {numberInput("sleeve_width_cm", cm)}
          {numberInput("sleeve_length_cm", cm)}
          <div className="sm:col-span-2">{fitSelect("top_fit_type_id", "top", t("measurements.topFit"))}</div>
        </div>
      </section>

      <section>
        <h4 className="font-bold text-sm">{t("measurements.groupBottom")}</h4>
        <p className="text-xs text-text-faint mb-2">{t("measurements.groupBottomHint")}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {textInput("pants_size", t("measurements.pantsSizePlaceholder"))}
          {numberInput("pants_waist_cm", cm)}
          {numberInput("pants_length_cm", cm)}
          <div className="sm:col-span-3">{fitSelect("bottom_fit_type_id", "bottom", t("measurements.bottomFit"))}</div>
        </div>
      </section>

      <div className="flex items-center gap-2">
        <button type="button" onClick={save} className="btn-primary px-5 py-2.5 text-sm" disabled={saving}>
          {saving ? t("measurements.saving") : t("measurements.save")}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="px-4 py-2.5 rounded-xl border border-divider text-sm font-medium hover:border-black transition-colors"
          >
            {t("measurements.cancel")}
          </button>
        )}
      </div>
    </div>
  );
}
