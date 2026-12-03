export interface LoyaltySummary {
  is_active: boolean;
  /** Every point the customer holds, including ones still on hold. */
  balance: number;
  /** What can be spent right now: show this as the usable balance. */
  available_balance: number;
  /** Earned but still inside the return period. */
  pending_points: number;
  /** When the soonest held points unlock (ISO 8601), or null. */
  next_release_at: string | null;
  hold_days: number;
  earn_rate_amount: number;
  max_points_per_order: number;
  products_count: number;
}

export type LoyaltyHistoryType =
  | "earned"
  | "redeemed"
  | "refunded"
  | "reverted"
  | "manual_add"
  | "manual_deduct"
  | "referral"
  | "referral_revoked"
  | "task"
  | "task_revoked";

export interface LoyaltyHistoryItem {
  id: number;
  order_id: number | null;
  type: LoyaltyHistoryType;
  points: number;
  direction: "in" | "out";
  note: string | null;
  created_at: string;
  /** When these points become spendable (ISO 8601), or null if never held. */
  available_at: string | null;
  is_locked: boolean;
}

export interface LoyaltyHistoryResponse {
  items: LoyaltyHistoryItem[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export interface LoyaltyCheckoutPreview {
  balance: number;
  available_balance: number;
  points_required: number;
  points_after: number;
  enough_points: boolean;
  reason: string | null;
  cash_products: number;
  will_earn: number;
}

export interface LoyaltyProduct {
  id: number | string;
  name: string;
  images: string[];
  points_price: number;
  affordable: boolean;
  points_short: number;
}

export interface LoyaltyProductsResponse {
  balance: number;
  available_balance: number;
  items: LoyaltyProduct[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export type LoyaltyTaskProofType = "link" | "image" | "link_or_image";
export type LoyaltyTaskSubmissionStatus = "pending" | "approved" | "rejected" | "revoked";

export interface LoyaltyTask {
  id: number;
  title: string;
  description: string | null;
  points: number;
  proof_type: LoyaltyTaskProofType;
  /** null = no limit */
  max_per_user: number | null;
  /** null = no limit */
  remaining: number | null;
  can_submit: boolean;
  ends_at: string | null;
  last_status: LoyaltyTaskSubmissionStatus | null;
}

export interface LoyaltyTaskSubmission {
  id: number;
  task_id: number;
  task_title: string | null;
  link: string | null;
  has_image: boolean;
  status: LoyaltyTaskSubmissionStatus;
  points: number;
  /** The admin's reason, only on rejected / revoked. */
  note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface LoyaltyTaskSubmissionsResponse {
  items: LoyaltyTaskSubmission[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export type CompetitionStatus = "scheduled" | "running" | "settling" | "ended" | "finalized";

export interface CompetitionPrize {
  rank_from: number;
  rank_to: number;
  title: string;
  image: string | null;
}

export interface CompetitionRow {
  rank: number;
  name: string;
  score: number;
  prize: string | null;
  is_me: boolean;
}

export interface Competition {
  id: number;
  title: string;
  description: string | null;
  status: CompetitionStatus;
  starts_at: string | null;
  ends_at: string | null;
  results_final_at: string | null;
  is_final: boolean;
  prizes: CompetitionPrize[];
  leaderboard: CompetitionRow[];
  /** How many customers are on the board (everyone who earned points). */
  participants?: number;
  me: {
    rank: number;
    score: number;
    prize: string | null;
    /** The rank right above and the points to reach it (0 = tied). null when first or final. */
    next?: { rank: number; gap: number } | null;
  } | null;
}
