import type { BadgeRewardPreview, Donation } from "@/schemas/api";

export interface User {
  id: number;
  name: string;
  email: string;
  points: number;
  donations: number;
  created_at?: string;
}

export interface AuthResponse {
  success: boolean;
  token: string;
  user: User;
}

export interface Badge {
  id: number;
  key: string;
  name: string;
  description: string;
  icon: string;
  min_kg: number;
  earned: boolean;
  earned_at: string | null;
  rewardClaimed?: boolean;
  rewardCode?: string | null;
  reward?: BadgeRewardPreview | null;
}

export interface ProfileResponse {
  success: boolean;
  profile: User;
  totalKg: number;
  familiesHelped: number;
  history: Donation[];
  badges: Badge[];
}
