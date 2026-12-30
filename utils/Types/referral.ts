export interface ReferralStats {
  total: number;
  pending: number;
  rewarded: number;
  points_earned: number;
}

export interface ReferralInfo {
  is_active: boolean;
  code: string | null;
  needs_username: boolean;
  points_per_invite: number;
  stats: ReferralStats;
  /** What a friend's code takes off their first order's shipping: "50%" or "30 جنيه". */
  shipping_discount?: { type: "percent" | "fixed"; value: number; label: string };
}

export interface ReferralCheckResult {
  valid: boolean;
  reason: string | null;
  /** What the code takes off this cart's shipping, so the summary shows it before ordering. */
  shipping_discount?: number | null;
}

export type ReferralInviteStatus = "pending" | "rewarded" | "cancelled";

export interface ReferralInvite {
  id: number;
  customer: string;
  status: ReferralInviteStatus;
  points_awarded: number;
  shipping_saved: number;
  created_at: string;
  rewarded_at: string | null;
}

export interface ReferralInvitesResponse {
  items: ReferralInvite[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}
