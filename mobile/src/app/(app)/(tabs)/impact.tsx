import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { fetchImpactRequest, fetchLeaderboardRequest } from "@/services/api";
import { getInitials } from "@/utils/badges";

const LEADERBOARD_PREVIEW_LIMIT = 5;

export default function ImpactScreen() {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(false);

  const impactQuery = useQuery({
    queryKey: ["impact"],
    queryFn: fetchImpactRequest,
  });

  const leaderboardQuery = useQuery({
    queryKey: ["leaderboard"],
    queryFn: fetchLeaderboardRequest,
  });

  const isLoading =
    (impactQuery.isLoading && !impactQuery.data) ||
    (leaderboardQuery.isLoading && !leaderboardQuery.data);
  const isRefreshing = impactQuery.isRefetching || leaderboardQuery.isRefetching;
  const combinedError = impactQuery.error ?? leaderboardQuery.error;

  function handleRefresh() {
    void Promise.all([impactQuery.refetch(), leaderboardQuery.refetch()]);
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <ActivityIndicator size="large" color="#1f9d73" />
        <Text style={styles.mutedText}>Loading impact & leaderboard...</Text>
      </SafeAreaView>
    );
  }

  if (combinedError && !impactQuery.data && !leaderboardQuery.data) {
    const message =
      combinedError instanceof Error
        ? combinedError.message
        : "Can't reach server. Check your Wi-Fi connection and try again.";

    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Couldn&apos;t load impact</Text>
          <Text style={styles.errorMessage}>{message}</Text>
          <Pressable style={styles.retryButton} onPress={handleRefresh}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const impact = impactQuery.data;
  const leaders = leaderboardQuery.data ?? [];
  const topDonor = leaders.length > 0 ? leaders[0] : null;
  const visibleLeaders = expanded ? leaders : leaders.slice(0, LEADERBOARD_PREVIEW_LIMIT);
  const hasMoreLeaders = leaders.length > LEADERBOARD_PREVIEW_LIMIT;
  const maxKg = topDonor ? Math.max(Number(topDonor.total_kg), 1) : 1;

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#1f9d73"
            colors={["#1f9d73"]}
          />
        }
      >
        {combinedError ? (
          <View style={styles.inlineErrorBar}>
            <Text style={styles.inlineErrorText}>
              {combinedError instanceof Error ? combinedError.message : "Failed to refresh."}
            </Text>
            <Pressable onPress={handleRefresh}>
              <Text style={styles.inlineRetryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Global Impact</Text>
          <Text style={styles.sectionSubtitle}>
            Combined community contributions across all ClothCycle bins
          </Text>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{Number(impact?.kg ?? 0).toFixed(1)}</Text>
              <Text style={styles.statLabel}>kg recycled</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{impact?.families ?? 0}</Text>
              <Text style={styles.statLabel}>Families helped (est.)</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{Number(impact?.co2 ?? 0).toFixed(0)}</Text>
              <Text style={styles.statLabel}>CO₂ saved (estimated kg)</Text>
            </View>
          </View>

          <Text style={styles.footnote}>
            CO₂ saved is estimated at 20 kg per kg of clothing recycled; families helped is
            estimated at floor(items ÷ 2) per donation.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Community Leaderboard</Text>
          <Text style={styles.sectionSubtitle}>Ranked by total verified weight donated</Text>

          {leaders.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No donors yet</Text>
              <Text style={styles.emptySubtitle}>
                Scan a bin QR code to record the first donation.
              </Text>
            </View>
          ) : (
            <>
              {topDonor ? (
                <View style={styles.topDonorCard}>
                  <Text style={styles.trophy}>🏆</Text>
                  <Text style={styles.topDonorLabel}>Top Donor</Text>
                  <Text style={styles.topDonorName}>
                    {topDonor.name}
                    {user && topDonor.id === user.id ? " (You)" : ""}
                  </Text>
                  <Text style={styles.topDonorKg}>
                    {Number(topDonor.total_kg).toFixed(2)} kg donated
                  </Text>
                </View>
              ) : null}

              {visibleLeaders.map((entry, idx) => {
                const isMe = user !== null && entry.id === user.id;
                const kg = Number(entry.total_kg);
                const widthPercent = Math.min(100, Math.max(0, (kg / maxKg) * 100));

                return (
                  <View key={entry.id} style={[styles.leaderRow, isMe && styles.leaderRowMe]}>
                    <View style={styles.rankBadge}>
                      <Text style={[styles.rankText, isMe && styles.rankTextMe]}>{idx + 1}</Text>
                    </View>
                    <View style={[styles.avatar, isMe && styles.avatarMe]}>
                      <Text style={styles.avatarText}>{getInitials(entry.name)}</Text>
                    </View>
                    <View style={styles.leaderInfo}>
                      <View style={styles.nameRow}>
                        <Text style={[styles.leaderName, isMe && styles.leaderNameMe]}>
                          {entry.name}
                        </Text>
                        {isMe ? (
                          <View style={styles.youPill}>
                            <Text style={styles.youPillText}>You</Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${widthPercent}%` }]} />
                      </View>
                    </View>
                    <Text style={[styles.leaderKg, isMe && styles.leaderKgMe]}>
                      {kg.toFixed(1)} kg
                    </Text>
                  </View>
                );
              })}

              {hasMoreLeaders ? (
                <Pressable style={styles.toggleButton} onPress={() => setExpanded((prev) => !prev)}>
                  <Text style={styles.toggleButtonText}>{expanded ? "See Less" : "See More"}</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3faf7",
  },
  content: {
    padding: 16,
    gap: 14,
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
  errorCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#dceae4",
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#11221b",
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: "#556860",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 18,
  },
  retryButton: {
    width: "100%",
    backgroundColor: "#1f9d73",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  retryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  inlineErrorBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fdecec",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f5c2c2",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inlineErrorText: {
    flex: 1,
    color: "#a52828",
    fontSize: 13,
  },
  inlineRetryText: {
    color: "#a52828",
    fontSize: 13,
    fontWeight: "700",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "#dceae4",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#11221b",
  },
  sectionSubtitle: {
    fontSize: 13,
    color: "#556860",
    marginTop: 2,
    marginBottom: 14,
  },
  statsGrid: {
    flexDirection: "row",
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#f3faf7",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1f9d73",
  },
  statLabel: {
    fontSize: 11,
    color: "#4a5d55",
    marginTop: 4,
    textAlign: "center",
    lineHeight: 14,
  },
  footnote: {
    fontSize: 11,
    color: "#6b7d75",
    marginTop: 10,
    lineHeight: 16,
  },
  topDonorCard: {
    backgroundColor: "#e8f7f1",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#bfe5d5",
  },
  trophy: {
    fontSize: 28,
    marginBottom: 4,
  },
  topDonorLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#187a59",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  topDonorName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#11221b",
    marginTop: 2,
  },
  topDonorKg: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1f9d73",
    marginTop: 2,
  },
  leaderRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: "#fbfefd",
    borderWidth: 1,
    borderColor: "#e6f0ec",
    gap: 10,
  },
  leaderRowMe: {
    backgroundColor: "#e8f7f1",
    borderColor: "#1f9d73",
    borderWidth: 1.5,
  },
  rankBadge: {
    width: 24,
    alignItems: "center",
  },
  rankText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#4a5d55",
  },
  rankTextMe: {
    color: "#187a59",
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#d3e5dd",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarMe: {
    backgroundColor: "#1f9d73",
  },
  avatarText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ffffff",
  },
  leaderInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  leaderName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#11221b",
    flexShrink: 1,
  },
  leaderNameMe: {
    fontWeight: "700",
    color: "#11221b",
  },
  youPill: {
    backgroundColor: "#1f9d73",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  youPillText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "700",
  },
  progressTrack: {
    height: 6,
    backgroundColor: "#dceae4",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    backgroundColor: "#1f9d73",
    borderRadius: 3,
  },
  leaderKg: {
    fontSize: 13,
    fontWeight: "700",
    color: "#2b4339",
    minWidth: 58,
    textAlign: "right",
  },
  leaderKgMe: {
    color: "#187a59",
  },
  toggleButton: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#1f9d73",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  toggleButtonText: {
    color: "#1f9d73",
    fontSize: 14,
    fontWeight: "700",
  },
  emptyBox: {
    paddingVertical: 24,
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
