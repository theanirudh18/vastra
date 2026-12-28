import type { Donation } from "@/schemas/api";

export const HISTORY_PREVIEW_LIMIT = 10;

export interface DonationMonthGroup {
  month: string;
  items: Donation[];
}

export function sortDonationsNewestFirst(history: readonly Donation[]): Donation[] {
  return [...history].sort((a, b) => {
    const timeA = new Date(a.created_at).getTime();
    const timeB = new Date(b.created_at).getTime();
    if (Number.isNaN(timeA) && Number.isNaN(timeB)) return b.id - a.id;
    if (Number.isNaN(timeA)) return 1;
    if (Number.isNaN(timeB)) return -1;
    if (timeB !== timeA) return timeB - timeA;
    return b.id - a.id;
  });
}

export function formatMonthTitle(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Unknown Month";
  return d.toLocaleString("en-US", { month: "long", year: "numeric" });
}

export function formatDonationTimestamp(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Unknown date";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function calculateDonationEstimates(
  items: number,
  weightKg: number
): { estimatedCo2Kg: number; estimatedFamiliesHelped: number } {
  const safeItems = Number.isFinite(items) && items > 0 ? Math.floor(items) : 0;
  const safeKg = Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 0;
  return {
    estimatedCo2Kg: Number((safeKg * 20).toFixed(2)),
    estimatedFamiliesHelped: Math.floor(safeItems / 2),
  };
}

export function getAvailableMonths(history: readonly Donation[]): string[] {
  const sorted = sortDonationsNewestFirst(history);
  const seen = new Set<string>();
  const months: string[] = [];
  for (const item of sorted) {
    const month = formatMonthTitle(item.created_at);
    if (!seen.has(month)) {
      seen.add(month);
      months.push(month);
    }
  }
  return months;
}

export function filterAndGroupDonations(
  history: readonly Donation[],
  {
    selectedMonth = "all",
    showAll = false,
    limit = HISTORY_PREVIEW_LIMIT,
  }: { selectedMonth?: string; showAll?: boolean; limit?: number } = {}
): { groups: DonationMonthGroup[]; hasMore: boolean; totalCount: number } {
  const sorted = sortDonationsNewestFirst(history);

  let visible: Donation[];
  let hasMore = false;

  if (selectedMonth === "all") {
    hasMore = !showAll && sorted.length > limit;
    visible = showAll ? sorted : sorted.slice(0, limit);
  } else {
    visible = sorted.filter((item) => formatMonthTitle(item.created_at) === selectedMonth);
    hasMore = false;
  }

  const map = new Map<string, Donation[]>();
  for (const item of visible) {
    const key = formatMonthTitle(item.created_at);
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  }

  const groups: DonationMonthGroup[] = Array.from(map.entries()).map(([month, items]) => ({
    month,
    items,
  }));

  return { groups, hasMore, totalCount: sorted.length };
}
