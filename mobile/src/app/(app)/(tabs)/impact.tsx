import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { LeaderboardPodium } from "@/components/vastra/LeaderboardPodium";
import { SkeletonCard, SkeletonStatRow } from "@/components/vastra/Skeleton";
import { StatCard } from "@/components/vastra/StatCard";
import { StateCard } from "@/components/vastra/StateCard";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { fetchImpactRequest, fetchLeaderboardRequest } from "@/services/api";
import { formatKg, getInitials } from "@/utils/badges";
import { splitLeaderboard } from "@/utils/leaderboard";

const REST_PREVIEW_LIMIT = 5;

export default function ImpactScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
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

  const leaders = useMemo(() => leaderboardQuery.data ?? [], [leaderboardQuery.data]);
  const { podiumOrder, rest } = useMemo(() => splitLeaderboard(leaders), [leaders]);
  const maxKg = leaders.length > 0 ? Math.max(Number(leaders[0].total_kg), 1) : 1;
  const visibleRest = expanded ? rest : rest.slice(0, REST_PREVIEW_LIMIT);
  const hasMoreRest = rest.length > REST_PREVIEW_LIMIT;

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <SkeletonStatRow />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={3} />
        </ScrollView>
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
        <StateCard
          icon="wifiOff"
          tone="error"
          title="Couldn't load impact"
          message={message}
          actionLabel="Retry"
          onAction={handleRefresh}
        />
      </SafeAreaView>
    );
  }

  const impact = impactQuery.data;

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primaryText}
            colors={[colors.primary]}
          />
        }
      >
        {combinedError ? (
          <View style={styles.inlineErrorBar}>
            <Text style={styles.inlineErrorText}>
              {combinedError instanceof Error ? combinedError.message : "Failed to refresh."}
            </Text>
            <Pressable onPress={handleRefresh} accessibilityLabel="Retry loading impact data">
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
            <StatCard value={formatKg(Number(impact?.kg ?? 0))} label="kg recycled" />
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
            <StateCard
              bare
              icon="trophy"
              title="No donors yet"
              message="Scan a Vastra bin QR code to record the first donation."
              actionLabel="Scan Bin QR Code"
              actionIcon="scan"
              onAction={() => router.push("/(app)/(tabs)/scan")}
            />
          ) : (
            <>
              <LeaderboardPodium items={podiumOrder} currentUserId={user?.id ?? null} />

              {rest.length > 0 ? <Text style={styles.restHeading}>More Contributors</Text> : null}

              {visibleRest.map(({ entry, rank }) => {
                const isMe = user !== null && entry.id === user.id;
                const kg = Number(entry.total_kg);
                const widthPercent = Math.min(100, Math.max(0, (kg / maxKg) * 100));

                return (
                  <View key={entry.id} style={[styles.leaderRow, isMe && styles.leaderRowMe]}>
                    <View style={styles.rankBadge}>
                      <Text style={[styles.rankText, isMe && styles.rankTextMe]}>{rank}</Text>
                    </View>
                    <View style={[styles.avatar, isMe && styles.avatarMe]}>
                      <Text style={[styles.avatarText, isMe && styles.avatarTextMe]}>
                        {getInitials(entry.name)}
                      </Text>
                    </View>
                    <View style={styles.leaderInfo}>
                      <View style={styles.nameRow}>
                        <Text
                          style={[styles.leaderName, isMe && styles.leaderNameMe]}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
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
                      {formatKg(kg)} kg
                    </Text>
                  </View>
                );
              })}

              {hasMoreRest ? (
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

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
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
    restHeading: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.6,
      marginBottom: 8,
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
      borderColor: colors.primaryText,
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
      color: colors.primaryText,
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
      minWidth: 0,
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
      color: colors.onAccent,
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
      backgroundColor: colors.primaryText,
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
      color: colors.primaryText,
    },
    toggleButton: {
      marginTop: 6,
    },
  });
}
