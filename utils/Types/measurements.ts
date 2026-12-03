export type FitSlot = "top" | "bottom";

export interface FitTypeOption {
  id: number;
  name: string;
  /** "all" fits both T-shirts and pants. */
  applies_to: "all" | FitSlot;
}

export interface CustomerMeasurements {
  size: string | null;
  pants_size: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  tshirt_length_cm: number | null;
  tshirt_width_cm: number | null;
  sleeve_width_cm: number | null;
  sleeve_length_cm: number | null;
  pants_waist_cm: number | null;
  pants_length_cm: number | null;
  top_fit_type_id: number | null;
  bottom_fit_type_id: number | null;
  /** Display names of the picked fits, in the request's language. */
  top_fit: string | null;
  bottom_fit: string | null;
  updated_at: string | null;
}

export interface MeasurementsResponse {
  /** null until the customer saves something. */
  measurements: CustomerMeasurements | null;
  /** Size, height and weight are filled. */
  is_complete: boolean;
  /** The open cart has clothes, so the checkout card is worth showing. */
  cart_has_apparel: boolean;
  fit_types: FitTypeOption[];
  ranges: Record<string, { min: number; max: number }>;
}
