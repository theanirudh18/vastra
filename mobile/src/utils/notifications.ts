import type { Donation, PickupRequest } from "@/schemas/api";
import type { Badge } from "@/types/auth";
import { formatKg } from "@/utils/badges";
import {
  getCurrentMonthDonatedKg,
  getKolkataMonthLabel,
  getKolkataYearMonth,
} from "@/utils/monthlyGoal";

export type NotificationKind = "badge" | "pickup" | "donation" | "goal";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  timestamp: string | null;
  sortTimeMs: number;
  badgeKey?: string;
}

const MAX_DONATION_ITEMS = 15;
const MAX_READ_IDS = 200;

function toTimeMs(dateStr: string | null | undefined): number {
  if (!dateStr) return 0;
  const ms = new Date(dateStr).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function getPickupCopy(pickup: PickupRequest): { title: string; message: string } {
  const kgLabel = formatKg(pickup.estimated_kg);
  switch (pickup.status) {
    case "scheduled":
      return {
        title: "Pickup scheduled",
        message: `Your ${kgLabel} kg pickup is scheduled for ${pickup.preferred_date}.`,
      };
    case "completed":
      return {
        title: "Pickup completed",
        message: `Thank you! Your ${kgLabel} kg pickup request is marked completed.`,
      };
    case "cancelled":
      return {
        title: "Pickup cancelled",
        message: `Your ${kgLabel} kg pickup request for ${pickup.preferred_date} was cancelled.`,
      };
    case "pending":
    default:
      return {
        title: "Pickup request received",
        message: `Your ${kgLabel} kg pickup for ${pickup.preferred_date} is pending confirmation.`,
      };
  }
}

export interface BuildNotificationsInput {
  history: readonly Donation[];
  badges: readonly Badge[];
  pickups: readonly PickupRequest[];
  binLabels: ReadonlyMap<number, string>;
  monthlyGoalKg: number;
  now?: Date;
}

export function buildNotifications({
  history,
  badges,
  pickups,
  binLabels,
  monthlyGoalKg,
  now = new Date(),
}: BuildNotificationsInput): AppNotification[] {
  const items: AppNotification[] = [];

  // 1. Unlocked badges (server data only)
  for (const badge of badges) {
    if (!badge.earned) continue;
    items.push({
      id: `badge:${badge.key}`,
      kind: "badge",
      title: `Badge unlocked: ${badge.name}`,
      message: `Reached the ${formatKg(badge.min_kg)} kg donation milestone.`,
      timestamp: badge.earned_at ?? null,
      sortTimeMs: toTimeMs(badge.earned_at),
      badgeKey: badge.key,
    });
  }

  // 2. Pickup request statuses (keyed by id + status so status updates surface as unread)
  for (const pickup of pickups) {
    const copy = getPickupCopy(pickup);
    const ts = pickup.updated_at || pickup.created_at;
    items.push({
      id: `pickup:${pickup.id}:${pickup.status}`,
      kind: "pickup",
      title: copy.title,
      message: copy.message,
      timestamp: ts,
      sortTimeMs: toTimeMs(ts),
    });
  }

  // 3. Recent confirmed donations (capped to keep feed readable)
  const recentDonations = [...history]
    .sort((a, b) => toTimeMs(b.created_at) - toTimeMs(a.created_at) || b.id - a.id)
    .slice(0, MAX_DONATION_ITEMS);

  for (const donation of recentDonations) {
    const binName = binLabels.get(donation.bin_id) ?? `Bin #${donation.bin_id}`;
    const itemWord = donation.items === 1 ? "item" : "items";
    items.push({
      id: `donation:${donation.id}`,
      kind: "donation",
      title: `Donation recorded (+${donation.points_earned} pts)`,
      message: `${donation.items} ${itemWord} (${formatKg(donation.weight_kg)} kg) at ${binName}.`,
      timestamp: donation.created_at,
      sortTimeMs: toTimeMs(donation.created_at),
    });
  }

  // 4. Current Asia/Kolkata monthly goal reached
  const currentMonthKg = getCurrentMonthDonatedKg(history, now);
  if (monthlyGoalKg > 0 && currentMonthKg >= monthlyGoalKg) {
    const yearMonth = getKolkataYearMonth(now);
    const monthLabel = getKolkataMonthLabel(now);
    items.push({
      id: `goal:${yearMonth}:${formatKg(monthlyGoalKg)}`,
      kind: "goal",
      title: `${monthLabel} goal reached!`,
      message: `You've donated ${formatKg(currentMonthKg)} kg of your ${formatKg(monthlyGoalKg)} kg monthly goal.`,
      timestamp: now.toISOString(),
      sortTimeMs: now.getTime(),
    });
  }

  return items.sort((a, b) => b.sortTimeMs - a.sortTimeMs || a.id.localeCompare(b.id));
}

export function countUnreadNotifications(
  notifications: readonly AppNotification[],
  readIds: readonly string[]
): number {
  const readSet = new Set(readIds);
  let count = 0;
  for (const item of notifications) {
    if (!readSet.has(item.id)) count += 1;
  }
  return count;
}

export function mergeReadNotificationIds(
  existing: readonly string[],
  toAdd: readonly string[],
  maxIds: number = MAX_READ_IDS
): string[] {
  const merged = [...existing];
  const seen = new Set(existing);
  for (const id of toAdd) {
    if (!seen.has(id)) {
      seen.add(id);
      merged.push(id);
    }
  }
  return merged.slice(-maxIds);
}
