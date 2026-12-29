import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ThemeMode } from "@/constants/vastraTheme";
import {
  DEFAULT_MONTHLY_GOAL_KG,
  MONTHLY_GOAL_MAX_KG,
  MONTHLY_GOAL_MIN_KG,
} from "@/utils/monthlyGoal";

const ONBOARDING_SEEN_KEY = "vastra_onboarding_seen";
const MONTHLY_GOAL_KEY_PREFIX = "vastra_monthly_goal_user_";
const READ_NOTIFICATIONS_KEY_PREFIX = "vastra_read_notifications_user_";
const THEME_MODE_KEY = "vastra_theme_mode";
const MAX_STORED_READ_IDS = 200;

export async function getOnboardingSeen(): Promise<boolean> {
  const value = await AsyncStorage.getItem(ONBOARDING_SEEN_KEY);
  return value === "true";
}

export async function setOnboardingSeen(seen: boolean): Promise<void> {
  if (seen) {
    await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, "true");
  } else {
    await AsyncStorage.removeItem(ONBOARDING_SEEN_KEY);
  }
}

export async function getMonthlyGoalKg(userId: number): Promise<number> {
  const raw = await AsyncStorage.getItem(`${MONTHLY_GOAL_KEY_PREFIX}${userId}`);
  if (!raw) return DEFAULT_MONTHLY_GOAL_KG;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < MONTHLY_GOAL_MIN_KG || parsed > MONTHLY_GOAL_MAX_KG) {
    return DEFAULT_MONTHLY_GOAL_KG;
  }
  return Number(parsed.toFixed(2));
}

export async function setMonthlyGoalKg(userId: number, kg: number): Promise<void> {
  const normalized = Number(kg.toFixed(2));
  await AsyncStorage.setItem(`${MONTHLY_GOAL_KEY_PREFIX}${userId}`, String(normalized));
}

export async function getReadNotificationIds(userId: number): Promise<string[]> {
  const raw = await AsyncStorage.getItem(`${READ_NOTIFICATIONS_KEY_PREFIX}${userId}`);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string")
      .slice(-MAX_STORED_READ_IDS);
  } catch {
    return [];
  }
}

export async function setReadNotificationIds(
  userId: number,
  ids: readonly string[]
): Promise<void> {
  const trimmed = ids.slice(-MAX_STORED_READ_IDS);
  await AsyncStorage.setItem(`${READ_NOTIFICATIONS_KEY_PREFIX}${userId}`, JSON.stringify(trimmed));
}

export async function getThemeMode(): Promise<ThemeMode> {
  const raw = await AsyncStorage.getItem(THEME_MODE_KEY);
  if (raw === "light" || raw === "dark" || raw === "system") return raw;
  return "system";
}

export async function setThemeMode(mode: ThemeMode): Promise<void> {
  await AsyncStorage.setItem(THEME_MODE_KEY, mode);
}
