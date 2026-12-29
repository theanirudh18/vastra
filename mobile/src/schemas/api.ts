import { z } from "zod";
import type { Bin, BinType } from "@/types/bin";

const numericValue = z.union([z.number(), z.string()]);

function toFiniteNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export const userSchema = z.object({
  id: z.coerce.number().int().positive(),
  name: z.string(),
  email: z.string(),
  points: z.coerce.number().default(0),
  donations: z.coerce.number().default(0),
  created_at: z.string().optional(),
});

export const authResponseSchema = z.object({
  success: z.boolean(),
  token: z.string().min(1),
  user: userSchema,
});

export const passwordResetMessageResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});

export const changePasswordResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  token: z.string().min(1),
});

export const updateProfileResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  profile: userSchema,
  token: z.string().min(1).optional(),
});

export const donationSchema = z.object({
  id: z.coerce.number().int(),
  user_id: z.coerce.number().int(),
  bin_id: z.coerce.number().int(),
  items: z.coerce.number().int(),
  weight_kg: z.coerce.number(),
  points_earned: z.coerce.number(),
  created_at: z.string(),
});

export const badgeRewardPreviewSchema = z.object({
  brandName: z.string(),
  offerTitle: z.string(),
  description: z.string().default(""),
  terms: z.string().default("Demo, not redeemable."),
  isDemo: z.boolean().default(true),
  claimedAt: z.string().nullable().default(null),
});

export const badgeSchema = z.object({
  id: z.coerce.number().int(),
  key: z.string(),
  name: z.string(),
  description: z.string().default(""),
  icon: z.string().default(""),
  min_kg: z.coerce.number(),
  earned: z.boolean(),
  earned_at: z.string().nullable().default(null),
  rewardClaimed: z.boolean().optional().default(false),
  rewardCode: z.string().nullable().optional().default(null),
  reward: badgeRewardPreviewSchema.nullable().optional().default(null),
});

export const userRewardSchema = z.object({
  id: z.coerce.number().int(),
  badgeKey: z.string(),
  badgeName: z.string(),
  brandName: z.string(),
  offerTitle: z.string(),
  couponCode: z.string(),
  isDemo: z.boolean().default(true),
  terms: z.string().default("Demo, not redeemable."),
  claimedAt: z.string(),
});

export const rewardsListResponseSchema = z.object({
  success: z.boolean(),
  rewards: z.array(userRewardSchema).default([]),
});

export const claimRewardResponseSchema = z.object({
  success: z.boolean(),
  reward: userRewardSchema,
});

export const profileResponseSchema = z.object({
  success: z.boolean(),
  profile: userSchema,
  totalKg: z.coerce.number().default(0),
  familiesHelped: z.coerce.number().default(0),
  history: z.array(donationSchema).default([]),
  badges: z.array(badgeSchema).default([]),
});

export const rawBinSchema = z.object({
  id: numericValue,
  bin_code: z.string().min(1),
  name: z.string().min(1),
  type: z.string().optional().default("mixed"),
  address: z.string().nullable().optional().default(null),
  latitude: numericValue.nullable().optional().default(null),
  longitude: numericValue.nullable().optional().default(null),
  capacity: numericValue.nullable().optional().default(0),
  created_at: z.string().optional(),
});

const VALID_BIN_TYPES: readonly BinType[] = ["men", "women", "kids", "mixed"];

export const binSchema: z.ZodType<Bin> = rawBinSchema.transform((raw): Bin => {
  const type: BinType = VALID_BIN_TYPES.includes(raw.type as BinType)
    ? (raw.type as BinType)
    : "mixed";

  const lat = toFiniteNumber(raw.latitude);
  const lng = toFiniteNumber(raw.longitude);
  const hasValidCoords =
    lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

  return {
    id: Number(raw.id),
    bin_code: raw.bin_code,
    name: raw.name,
    type,
    address: raw.address ? raw.address : "Address not listed",
    latitude: hasValidCoords ? lat : null,
    longitude: hasValidCoords ? lng : null,
    capacity: toFiniteNumber(raw.capacity) ?? 0,
    created_at: raw.created_at,
  };
});

export const binsListSchema = z.array(binSchema);

export const scanBadgeSchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string().default(""),
  icon: z.string().default(""),
  min_kg: z.coerce.number(),
});

export const scanResponseSchema = z.object({
  success: z.boolean(),
  awardedPoints: z.coerce.number(),
  totalKg: z.coerce.number(),
  newBadges: z.array(scanBadgeSchema).default([]),
});

export const leaderboardEntrySchema = z.object({
  id: z.coerce.number().int(),
  name: z.string(),
  total_kg: z.coerce.number().default(0),
});

export const leaderboardListSchema = z.array(leaderboardEntrySchema);

export const impactSchema = z.object({
  kg: z.coerce.number().default(0),
  families: z.coerce.number().default(0),
  co2: z.coerce.number().default(0),
  volunteers: z.coerce.number().default(0),
});

export type Donation = z.infer<typeof donationSchema>;
export type ChangePasswordResponse = z.infer<typeof changePasswordResponseSchema>;
export type PasswordResetMessageResponse = z.infer<typeof passwordResetMessageResponseSchema>;
export type ScanBadge = z.infer<typeof scanBadgeSchema>;
export type ScanResponse = z.infer<typeof scanResponseSchema>;
export type UpdateProfileResponse = z.infer<typeof updateProfileResponseSchema>;
export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>;
export type ImpactSummary = z.infer<typeof impactSchema>;

export const pickupStatusSchema = z.enum(["pending", "scheduled", "completed", "cancelled"]);

export const pickupSchema = z.object({
  id: z.coerce.number().int(),
  address: z.string(),
  phone: z.string(),
  estimated_kg: z.coerce.number(),
  preferred_date: z.string(),
  notes: z.string().nullable().default(null),
  status: pickupStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
});

export const pickupsListResponseSchema = z.object({
  success: z.boolean(),
  requests: z.array(pickupSchema).default([]),
  minKg: z.coerce.number().default(10),
  maxKg: z.coerce.number().default(500),
  maxOpen: z.coerce.number().int().default(3),
});

export const pickupMutationResponseSchema = z.object({
  success: z.boolean(),
  request: pickupSchema,
});

export type PickupStatus = z.infer<typeof pickupStatusSchema>;
export type PickupRequest = z.infer<typeof pickupSchema>;
export type PickupsListResponse = z.infer<typeof pickupsListResponseSchema>;
export type PickupMutationResponse = z.infer<typeof pickupMutationResponseSchema>;
export type BadgeRewardPreview = z.infer<typeof badgeRewardPreviewSchema>;
export type UserReward = z.infer<typeof userRewardSchema>;
export type RewardsListResponse = z.infer<typeof rewardsListResponseSchema>;
export type ClaimRewardResponse = z.infer<typeof claimRewardResponseSchema>;
