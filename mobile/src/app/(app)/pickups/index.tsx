import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { queryClient } from "@/lib/queryClient";
import type { PickupRequest, PickupStatus } from "@/schemas/api";
import { ApiError, cancelPickupRequest, fetchMyPickupsRequest } from "@/services/api";
import { getToken } from "@/services/token";

const STATUS_STYLE: Record<PickupStatus, { bg: string; border: string; text: string }> = {
  pending: { bg: "#fff8e6", border: "#f0dfa8", text: "#7a5b0f" },
  scheduled: { bg: "#e8f3ff", border: "#b9d7fa", text: "#1a5699" },
  completed: { bg: "#e8f7f1", border: "#bfe5d5", text: "#187a59" },
  cancelled: { bg: "#f4f6f5", border: "#dce2df", text: "#556860" },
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
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <ActivityIndicator size="large" color="#1f9d73" />
        <Text style={styles.mutedText}>Loading pickup requests...</Text>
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
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Couldn&apos;t load requests</Text>
          <Text style={styles.errorMessage}>{message}</Text>
          <Pressable style={styles.primaryButton} onPress={() => void pickupsQuery.refetch()}>
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>
        </View>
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
      <View style={styles.card}>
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
          <Pressable
            style={[styles.cancelButton, isCancelling && styles.buttonDisabled]}
            disabled={isCancelling}
            onPress={() => confirmCancel(item)}
          >
            {isCancelling ? (
              <ActivityIndicator size="small" color="#a52828" />
            ) : (
              <Text style={styles.cancelButtonText}>Cancel Request</Text>
            )}
          </Pressable>
        ) : null}
      </View>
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
            tintColor="#1f9d73"
            colors={["#1f9d73"]}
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

            <Pressable
              style={[styles.primaryButton, atLimit && styles.buttonDisabled]}
              disabled={atLimit}
              onPress={() => router.push("/(app)/pickups/new")}
            >
              <Text style={styles.primaryButtonText}>
                {atLimit ? `Open limit reached (${maxOpen}/${maxOpen})` : "New Pickup Request"}
              </Text>
            </Pressable>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No pickup requests yet</Text>
            <Text style={styles.emptySubtitle}>
              Have {minKg} kg or more to donate? Tap New Pickup Request above.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3faf7",
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f3faf7",
    padding: 24,
  },
  mutedText: {
    marginTop: 12,
    fontSize: 15,
    color: "#4a5d55",
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  header: {
    marginBottom: 14,
    gap: 10,
  },
  infoNote: {
    fontSize: 13,
    color: "#4a5d55",
    lineHeight: 19,
  },
  errorCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#dceae4",
    gap: 10,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#11221b",
  },
  errorMessage: {
    fontSize: 14,
    color: "#556860",
    textAlign: "center",
    lineHeight: 20,
  },
  errorBox: {
    backgroundColor: "#fdecec",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#f5c2c2",
  },
  errorBoxText: {
    color: "#a52828",
    fontSize: 13,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#dceae4",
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
    color: "#11221b",
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  address: {
    fontSize: 14,
    color: "#1e332b",
    lineHeight: 20,
  },
  meta: {
    fontSize: 12,
    color: "#556860",
    marginTop: 6,
  },
  notes: {
    fontSize: 12,
    color: "#4a5d55",
    marginTop: 4,
    fontStyle: "italic",
  },
  cancelButton: {
    marginTop: 12,
    backgroundColor: "#fdecec",
    borderWidth: 1,
    borderColor: "#f5c2c2",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#a52828",
    fontSize: 14,
    fontWeight: "700",
  },
  primaryButton: {
    width: "100%",
    backgroundColor: "#1f9d73",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  emptyBox: {
    paddingVertical: 32,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#11221b",
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#556860",
    marginTop: 4,
    textAlign: "center",
  },
});
