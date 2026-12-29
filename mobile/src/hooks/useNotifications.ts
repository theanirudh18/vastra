import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError, fetchBinsRequest, fetchMeRequest, fetchMyPickupsRequest } from "@/services/api";
import {
  getMonthlyGoalKg,
  getReadNotificationIds,
  setReadNotificationIds,
} from "@/services/preferences";
import { getToken } from "@/services/token";
import { DEFAULT_MONTHLY_GOAL_KG } from "@/utils/monthlyGoal";
import {
  buildNotifications,
  countUnreadNotifications,
  mergeReadNotificationIds,
} from "@/utils/notifications";

export function useNotifications() {
  const { user, status } = useAuth();
  const queryClient = useQueryClient();
  const userId = status === "authenticated" ? (user?.id ?? null) : null;

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return fetchMeRequest(token);
    },
    enabled: userId !== null,
    staleTime: 60_000,
  });

  const pickupsQuery = useQuery({
    queryKey: ["pickups"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return fetchMyPickupsRequest(token);
    },
    enabled: userId !== null,
    staleTime: 60_000,
  });

  const binsQuery = useQuery({
    queryKey: ["bins"],
    queryFn: fetchBinsRequest,
    staleTime: 5 * 60_000,
  });

  const monthlyGoalQuery = useQuery({
    queryKey: ["monthlyGoal", userId],
    queryFn: () => getMonthlyGoalKg(userId!),
    enabled: userId !== null,
    staleTime: Infinity,
  });

  const readIdsQuery = useQuery({
    queryKey: ["readNotifications", userId],
    queryFn: () => getReadNotificationIds(userId!),
    enabled: userId !== null,
    staleTime: Infinity,
  });

  const binLabels = useMemo(() => {
    const map = new Map<number, string>();
    for (const bin of binsQuery.data ?? []) {
      map.set(bin.id, `${bin.name} (${bin.bin_code})`);
    }
    return map;
  }, [binsQuery.data]);

  const notifications = useMemo(
    () =>
      buildNotifications({
        history: meQuery.data?.history ?? [],
        badges: meQuery.data?.badges ?? [],
        pickups: pickupsQuery.data?.requests ?? [],
        binLabels,
        monthlyGoalKg: monthlyGoalQuery.data ?? DEFAULT_MONTHLY_GOAL_KG,
      }),
    [
      meQuery.data?.history,
      meQuery.data?.badges,
      pickupsQuery.data?.requests,
      binLabels,
      monthlyGoalQuery.data,
    ]
  );

  const readIds = useMemo(() => readIdsQuery.data ?? [], [readIdsQuery.data]);
  const readIdSet = useMemo(() => new Set(readIds), [readIds]);

  const unreadCount = useMemo(
    () => (readIdsQuery.data ? countUnreadNotifications(notifications, readIds) : 0),
    [notifications, readIds, readIdsQuery.data]
  );

  const markRead = useCallback(
    async (ids: readonly string[]) => {
      if (userId === null || ids.length === 0) return;
      const merged = mergeReadNotificationIds(readIds, ids);
      queryClient.setQueryData(["readNotifications", userId], merged);
      await setReadNotificationIds(userId, merged);
    },
    [queryClient, readIds, userId]
  );

  const markAllRead = useCallback(async () => {
    if (notifications.length === 0) return;
    await markRead(notifications.map((item) => item.id));
  }, [markRead, notifications]);

  const refresh = useCallback(async () => {
    await Promise.all([meQuery.refetch(), pickupsQuery.refetch()]);
  }, [meQuery, pickupsQuery]);

  const isLoading =
    (meQuery.isLoading && !meQuery.data) || (pickupsQuery.isLoading && !pickupsQuery.data);
  const isRefetching = meQuery.isRefetching || pickupsQuery.isRefetching;
  const error =
    !meQuery.data && !pickupsQuery.data ? (meQuery.error ?? pickupsQuery.error ?? null) : null;

  return {
    notifications,
    unreadCount,
    readIdSet,
    isLoading,
    isRefetching,
    error,
    markRead,
    markAllRead,
    refresh,
  };
}
