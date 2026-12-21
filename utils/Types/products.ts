import type { RecSource } from "@/utils/recommendations";

/** One color option for a product — only colors with stock are included. */
export interface ProductColor {
  name: string;
  /** Hex for the swatch circle; null when the color has no hex set. */
  code: string | null;
  image: string;
}

export interface ProductCardProps {
  id: string | number;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
  images?: string[];
  rating?: number;
  reviewsCount?: number;
  discount?: number;
  isFlashDeal?: boolean;
  offerId?: number | string;
  colors?: ProductColor[];
  /** أول كروت في صفحة القسم: صورتها ظاهرة من غير سكرول، فبتتحمل على طول */
  eager?: boolean;
  /** Set on recommendation cards: the link carries it as ?ref= so the click is counted. */
  source?: RecSource;
}
