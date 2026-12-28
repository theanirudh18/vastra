import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { SkeletonCard } from "@/components/vastra/Skeleton";
import { StateCard } from "@/components/vastra/StateCard";
import { colors, radius } from "@/constants/vastraTheme";
import { useAuth } from "@/context/AuthContext";
import { queryClient } from "@/lib/queryClient";
import type { PickupRequest, PickupStatus } from "@/schemas/api";
import { ApiError, cancelPickupRequest, fetchMyPickupsRequest } from "@/services/api";
import { getToken } from "@/services/token";

const STATUS_STYLE: Record<PickupStatus, { bg: string; border: string; text: string }> = {
  pending: { bg: colors.accentSoft, border: "#FCD34D", text: colors.accentText },
  scheduled: { bg: colors.infoSoft, border: colors.infoBorder, text: colors.info },
  completed: { bg: colors.primarySoft, border: "#C6DEC9", text: colors.primary },
  cancelled: { bg: colors.surfaceMuted, border: colors.border, text: colors.textSecondary },
};

export default function PickupsListScreen() {
  const router = useRouter();
  const { logout } = useAuth();
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const pickupsQuery = useQuery({
    queryKey: ["pickups"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return fetchMyPickupsRequest(token);
    },
  });

  useEffect(() => {
    if (pickupsQuery.error instanceof ApiError && pickupsQuery.error.status === 401) {
      void logout();
    }
  }, [pickupsQuery.error, logout]);

  const cancelMutation = useMutation({
    mutationFn: async (id: number) => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return cancelPickupRequest(token, id);
    },
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ["pickups"] });
    },
    onError: async (err) => {
      if (err instanceof ApiError && err.status === 401) {
        await logout();
        return;
      }
      setActionError(err instanceof Error ? err.message : "Could not cancel pickup request.");
    },
    onSettled: () => {
      setCancellingId(null);
    },
  });

  function confirmCancel(item: PickupRequest) {
    Alert.alert(
      "Cancel pickup request?",
      `Cancel your ${item.estimated_kg} kg pickup scheduled for ${item.preferred_date}?`,
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Cancel Request",
          style: "destructive",
          onPress: () => {
            setActionError(null);
            setCancellingId(item.id);
            cancelMutation.mutate(item.id);
          },
        },
      ]
    );
  }

  if (pickupsQuery.isLoading && !pickupsQuery.data) {
    return (
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <View style={styles.skeletonWrap}>
          <SkeletonCard lines={2} />
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </View>
      </SafeAreaView>
    );
  }

  if (pickupsQuery.error && !pickupsQuery.data) {
    const message =
      pickupsQuery.error instanceof Error
        ? pickupsQuery.error.message
        : "Can't reach server. Check your Wi-Fi connection and try again.";

    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <StateCard
          icon="wifiOff"
          tone="error"
          title="Couldn't load requests"
          message={message}
          actionLabel="Retry"
          onAction={() => void pickupsQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  const requests = pickupsQuery.data?.requests ?? [];
  const minKg = pickupsQuery.data?.minKg ?? 10;
  const maxOpen = pickupsQuery.data?.maxOpen ?? 3;
  const openCount = requests.filter(
    (r) => r.status === "pending" || r.status === "scheduled"
  ).length;
  const atLimit = openCount >= maxOpen;

  function renderItem({ item }: { item: PickupRequest }) {
    const palette = STATUS_STYLE[item.status];
    const canCancel = item.status === "pending" || item.status === "scheduled";
    const isCancelling = cancellingId === item.id;

    return (
      <Card style={styles.itemCard}>
        <View style={styles.cardTop}>
          <Text style={styles.kgText}>{Number(item.estimated_kg).toFixed(2)} kg</Text>
          <View
            style={[
              styles.statusPill,
              { backgroundColor: palette.bg, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.statusText, { color: palette.text }]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>
        <Text style={styles.address}>{item.address}</Text>
        <Text style={styles.meta}>
          Preferred date: {item.preferred_date} · Phone: {item.phone}
        </Text>
        {item.notes ? <Text style={styles.notes}>Notes: {item.notes}</Text> : null}

        {canCancel ? (
          <Button
            label="Cancel Request"
            variant="danger"
            loading={isCancelling}
            onPress={() => confirmCancel(item)}
            style={styles.cancelButton}
          />
        ) : null}
      </Card>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <FlatList
        data={requests}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={pickupsQuery.isRefetching}
            onRefresh={() => void pickupsQuery.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.infoNote}>
              For large donations (min {minKg} kg). Pickup requests do not award eco-points or
              badges. Open: {openCount}/{maxOpen}.
            </Text>

            {actionError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorBoxText}>{actionError}</Text>
              </View>
            ) : null}

            <Button
              label={atLimit ? `Open limit reached (${maxOpen}/${maxOpen})` : "New Pickup Request"}
              size="lg"
              disabled={atLimit}
              onPress={() => router.push("/(app)/pickups/new")}
            />
          </View>
        }
        ListEmptyComponent={
          <StateCard
            icon="shipping"
            title="No pickup requests yet"
            message={`Have ${minKg} kg or more to donate? Schedule a pickup for large donations.`}
            actionLabel="New Pickup Request"
            actionIcon="add"
            onAction={() => router.push("/(app)/pickups/new")}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
    padding: 24,
  },
  mutedText: {
    marginTop: 12,
    fontSize: 15,
    color: colors.textSecondary,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  skeletonWrap: {
    padding: 16,
    gap: 12,
  },
  header: {
    marginBottom: 14,
    gap: 10,
  },
  infoNote: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  errorCard: {
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
    gap: 10,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: colors.text,
  },
  errorMessage: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  errorBoxText: {
    color: colors.danger,
    fontSize: 13,
  },
  itemCard: {
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  kgText: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  address: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
  },
  meta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 6,
  },
  notes: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
    fontStyle: "italic",
  },
  cancelButton: {
    marginTop: 12,
  },
  emptyBox: {
    paddingVertical: 32,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    textAlign: "center",
  },
});
