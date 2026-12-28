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
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { StatCard } from "@/components/vastra/StatCard";
import { colors, radius } from "@/constants/vastraTheme";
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
        <ActivityIndicator size="large" color={colors.primary} />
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
        <Card style={styles.errorCard}>
          <Text style={styles.errorTitle}>Couldn&apos;t load impact</Text>
          <Text style={styles.errorMessage}>{message}</Text>
          <Button label="Retry" onPress={handleRefresh} />
        </Card>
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
            tintColor={colors.primary}
            colors={[colors.primary]}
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

        <Card>
          <Text style={styles.sectionTitle}>Global Impact</Text>
          <Text style={styles.sectionSubtitle}>
            Combined community contributions across all Vastra bins
          </Text>

          <View style={styles.statsGrid}>
            <StatCard value={Number(impact?.kg ?? 0).toFixed(1)} label="kg recycled" />
            <StatCard value={String(impact?.families ?? 0)} label="Families helped (est.)" />
            <StatCard
              value={Number(impact?.co2 ?? 0).toFixed(0)}
              label="CO₂ saved (estimated kg)"
              accent
            />
          </View>

          <Text style={styles.footnote}>
            CO₂ saved is estimated at 20 kg per kg of clothing recycled; families helped is
            estimated at floor(items ÷ 2) per donation.
          </Text>
        </Card>

        <Card>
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
                      <Text style={[styles.avatarText, isMe && styles.avatarTextMe]}>
                        {getInitials(entry.name)}
                      </Text>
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
                        <View
                          style={[
                            styles.progressFill,
                            isMe && styles.progressFillMe,
                            { width: `${widthPercent}%` },
                          ]}
                        />
                      </View>
                    </View>
                    <Text style={[styles.leaderKg, isMe && styles.leaderKgMe]}>
                      {kg.toFixed(1)} kg
                    </Text>
                  </View>
                );
              })}

              {hasMoreLeaders ? (
                <Button
                  label={expanded ? "See Less" : "See More"}
                  variant="outline"
                  onPress={() => setExpanded((prev) => !prev)}
                  style={styles.toggleButton}
                />
              ) : null}
            </>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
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
  errorCard: {
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 18,
  },
  inlineErrorBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inlineErrorText: {
    flex: 1,
    color: colors.danger,
    fontSize: 13,
  },
  inlineRetryText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: "700",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  statsGrid: {
    flexDirection: "row",
    gap: 8,
  },
  footnote: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 10,
    lineHeight: 16,
  },
  topDonorCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: 16,
    alignItems: "center",
    marginBottom: 14,
  },
  trophy: {
    fontSize: 28,
    marginBottom: 4,
  },
  topDonorLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.accentBright,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  topDonorName: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.white,
    marginTop: 2,
  },
  topDonorKg: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.primaryMint,
    marginTop: 2,
  },
  leaderRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    marginBottom: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  leaderRowMe: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  rankBadge: {
    width: 24,
    alignItems: "center",
  },
  rankText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  rankTextMe: {
    color: colors.primary,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarMe: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  avatarText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
  },
  avatarTextMe: {
    color: colors.white,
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
    color: colors.text,
    flexShrink: 1,
  },
  leaderNameMe: {
    fontWeight: "700",
  },
  youPill: {
    backgroundColor: colors.accent,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  youPillText: {
    color: colors.text,
    fontSize: 10,
    fontWeight: "800",
  },
  progressTrack: {
    height: 6,
    backgroundColor: colors.border,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  progressFillMe: {
    backgroundColor: colors.accent,
  },
  leaderKg: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textSecondary,
    minWidth: 58,
    textAlign: "right",
  },
  leaderKgMe: {
    color: colors.primary,
  },
  toggleButton: {
    marginTop: 6,
  },
  emptyBox: {
    paddingVertical: 24,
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
