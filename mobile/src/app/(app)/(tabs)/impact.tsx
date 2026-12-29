import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, getBadgeIconName } from "@/components/vastra/AppIcon";
import { BadgeCarousel } from "@/components/vastra/BadgeCarousel";
import { BadgeDetailModal } from "@/components/vastra/BadgeDetailModal";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { LeaderboardPodium } from "@/components/vastra/LeaderboardPodium";
import { SkeletonCard, SkeletonStatRow } from "@/components/vastra/Skeleton";
import { StatCard } from "@/components/vastra/StatCard";
import { StateCard } from "@/components/vastra/StateCard";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { queryClient } from "@/lib/queryClient";
import {
  ApiError,
  claimRewardRequest,
  fetchImpactRequest,
  fetchLeaderboardRequest,
  fetchMeRequest,
} from "@/services/api";
import { getToken } from "@/services/token";
import { formatKg, getInitials, getNextBadgeProgress } from "@/utils/badges";
import { splitLeaderboard } from "@/utils/leaderboard";

type ImpactTab = "badges" | "community";

const IMPACT_TABS: readonly { key: ImpactTab; label: string }[] = [
  { key: "badges", label: "My Badges" },
  { key: "community", label: "Community" },
];

const REST_PREVIEW_LIMIT = 5;

export default function ImpactScreen() {
  const { user, logout, updateUser } = useAuth();
  const router = useRouter();
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [activeTab, setActiveTab] = useState<ImpactTab>(
    tabParam === "community" ? "community" : "badges"
  );
  const [expanded, setExpanded] = useState(false);
  const [selectedBadgeKey, setSelectedBadgeKey] = useState<string | null>(null);
  const [rewardError, setRewardError] = useState<string | null>(null);

  useEffect(() => {
    if (tabParam === "badges" || tabParam === "community") {
      Promise.resolve().then(() => setActiveTab(tabParam));
    }
  }, [tabParam]);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return fetchMeRequest(token);
    },
  });

  const impactQuery = useQuery({
    queryKey: ["impact"],
    queryFn: fetchImpactRequest,
  });

  const leaderboardQuery = useQuery({
    queryKey: ["leaderboard"],
    queryFn: fetchLeaderboardRequest,
  });

  useEffect(() => {
    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      void logout();
    }
  }, [meQuery.error, logout]);

  useEffect(() => {
    if (meQuery.data?.profile) {
      updateUser(meQuery.data.profile);
    }
  }, [meQuery.data?.profile, updateUser]);

  const claimRewardMutation = useMutation({
    mutationFn: async (badgeKey: string) => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return claimRewardRequest(token, badgeKey);
    },
    onSuccess: async () => {
      setRewardError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["me"] }),
        queryClient.invalidateQueries({ queryKey: ["rewards"] }),
      ]);
    },
    onError: async (err) => {
      if (err instanceof ApiError && err.status === 401) {
        await logout();
        return;
      }
      setRewardError(err instanceof Error ? err.message : "Could not claim reward.");
    },
  });

  const badges = useMemo(() => meQuery.data?.badges ?? [], [meQuery.data?.badges]);
  const totalKg = Number(meQuery.data?.totalKg ?? 0);
  const badgeProgress = useMemo(() => getNextBadgeProgress(badges, totalKg), [badges, totalKg]);
  const selectedBadge = useMemo(
    () => (selectedBadgeKey ? (badges.find((b) => b.key === selectedBadgeKey) ?? null) : null),
    [badges, selectedBadgeKey]
  );

  const leaders = useMemo(() => leaderboardQuery.data ?? [], [leaderboardQuery.data]);
  const { podiumOrder, rest } = useMemo(() => splitLeaderboard(leaders), [leaders]);
  const maxKg = leaders.length > 0 ? Math.max(Number(leaders[0].total_kg), 1) : 1;
  const visibleRest = expanded ? rest : rest.slice(0, REST_PREVIEW_LIMIT);
  const hasMoreRest = rest.length > REST_PREVIEW_LIMIT;

  const badgesLoading = meQuery.isLoading && !meQuery.data;
  const communityLoading =
    (impactQuery.isLoading && !impactQuery.data) ||
    (leaderboardQuery.isLoading && !leaderboardQuery.data);
  const isRefreshing =
    meQuery.isRefetching || impactQuery.isRefetching || leaderboardQuery.isRefetching;
  const communityError = impactQuery.error ?? leaderboardQuery.error;

  function handleRefresh() {
    void Promise.all([meQuery.refetch(), impactQuery.refetch(), leaderboardQuery.refetch()]);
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
        <View style={styles.segmentBar} accessibilityRole="tablist">
          {IMPACT_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.segmentTab, active && styles.segmentTabActive]}
                onPress={() => setActiveTab(tab.key)}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {activeTab === "badges" ? (
          badgesLoading ? (
            <SkeletonCard lines={4} />
          ) : meQuery.error && !meQuery.data ? (
            <StateCard
              icon="wifiOff"
              tone="error"
              title="Couldn't load badges"
              message={
                meQuery.error instanceof Error
                  ? meQuery.error.message
                  : "Can't reach server. Check your Wi-Fi connection and try again."
              }
              actionLabel="Retry"
              onAction={() => void meQuery.refetch()}
            />
          ) : (
            <Card padded={false} style={styles.badgesCard}>
              <View style={styles.badgesHeader}>
                <Text style={styles.sectionTitle}>My Badges</Text>
                {badges.length > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open my rewards"
                    onPress={() => router.push("/(app)/rewards")}
                  >
                    <Text style={styles.myRewardsLink}>My Rewards</Text>
                  </Pressable>
                ) : null}
              </View>

              {badges.length === 0 ? (
                <View style={styles.badgesPad}>
                  <StateCard
                    bare
                    icon="award"
                    title="No badges available"
                    message="Badges will appear here once configured on the server."
                  />
                </View>
              ) : (
                <>
                  <View style={styles.badgesPad}>
                    {badgeProgress.nextBadge ? (
                      <View style={styles.progressCard}>
                        <View style={styles.progressHeader}>
                          <View style={styles.progressTitleRow}>
                            <AppIcon
                              name={getBadgeIconName(badgeProgress.nextBadge.key)}
                              size={16}
                              color={colors.primaryText}
                            />
                            <Text style={styles.progressTitle}>
                              Next: {badgeProgress.nextBadge.name}
                            </Text>
                          </View>
                          <Text style={styles.progressPct}>{badgeProgress.progressPercent}%</Text>
                        </View>
                        <View style={styles.badgeProgressTrack}>
                          <View
                            style={[
                              styles.badgeProgressFill,
                              { width: `${badgeProgress.progressPercent}%` },
                            ]}
                          />
                        </View>
                        <Text style={styles.progressHint}>
                          {formatKg(badgeProgress.remainingKg)} kg to go (
                          {badgeProgress.earnedCount}/{badges.length} unlocked)
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.allUnlockedText}>
                        All {badges.length} badges unlocked!
                      </Text>
                    )}

                    {badgeProgress.earnedCount === 0 ? (
                      <Text style={styles.noEarnedHint}>
                        No badges earned yet — donate at least {formatKg(badges[0]?.min_kg ?? 1)} kg
                        to unlock your first badge.
                      </Text>
                    ) : null}
                  </View>

                  <BadgeCarousel
                    badges={badges}
                    onSelectBadge={(badge) => {
                      setRewardError(null);
                      setSelectedBadgeKey(badge.key);
                    }}
                  />
                </>
              )}
            </Card>
          )
        ) : communityLoading ? (
          <>
            <SkeletonStatRow />
            <SkeletonCard lines={4} />
          </>
        ) : communityError && !impactQuery.data && !leaderboardQuery.data ? (
          <StateCard
            icon="wifiOff"
            tone="error"
            title="Couldn't load impact"
            message={
              communityError instanceof Error
                ? communityError.message
                : "Can't reach server. Check your Wi-Fi connection and try again."
            }
            actionLabel="Retry"
            onAction={handleRefresh}
          />
        ) : (
          <>
            {communityError ? (
              <View style={styles.inlineErrorBar}>
                <Text style={styles.inlineErrorText}>
                  {communityError instanceof Error ? communityError.message : "Failed to refresh."}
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
                <View style={styles.statDivider} />
                <StatCard value={String(impact?.families ?? 0)} label="Families helped (est.)" />
                <View style={styles.statDivider} />
                <StatCard
                  value={Number(impact?.co2 ?? 0).toFixed(0)}
                  label="CO₂ saved (estimated kg)"
                  accent
                />
              </View>

              <Text style={styles.footnote}>CO₂ saved and families helped are estimates.</Text>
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

                  {rest.length > 0 ? (
                    <Text style={styles.restHeading}>More Contributors</Text>
                  ) : null}

                  {visibleRest.map(({ entry, rank }, idx) => {
                    const isMe = user !== null && entry.id === user.id;
                    const isLast = idx === visibleRest.length - 1;
                    const kg = Number(entry.total_kg);
                    const widthPercent = Math.min(100, Math.max(0, (kg / maxKg) * 100));

                    return (
                      <View
                        key={entry.id}
                        style={[
                          styles.leaderRow,
                          !isLast && styles.leaderRowBorder,
                          isMe && styles.leaderRowMe,
                        ]}
                      >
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
                              {isMe ? <Text style={styles.youInline}> (You)</Text> : null}
                            </Text>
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
          </>
        )}
      </ScrollView>

      <BadgeDetailModal
        visible={selectedBadge !== null}
        badge={selectedBadge}
        totalKg={totalKg}
        claiming={claimRewardMutation.isPending}
        error={rewardError}
        onClaim={(badgeKey) => claimRewardMutation.mutate(badgeKey)}
        onViewRewards={() => {
          setSelectedBadgeKey(null);
          setRewardError(null);
          router.push("/(app)/rewards");
        }}
        onClose={() => {
          if (claimRewardMutation.isPending) return;
          setSelectedBadgeKey(null);
          setRewardError(null);
        }}
      />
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
    segmentBar: {
      flexDirection: "row",
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 4,
      gap: 4,
    },
    segmentTab: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: radius.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    segmentTabActive: {
      backgroundColor: colors.primary,
    },
    segmentText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    segmentTextActive: {
      color: colors.white,
    },
    badgesCard: {
      paddingVertical: 18,
    },
    badgesHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 18,
      marginBottom: 10,
    },
    myRewardsLink: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primaryText,
    },
    badgesPad: {
      paddingHorizontal: 18,
    },
    progressCard: {
      paddingBottom: 14,
      marginBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    progressHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 6,
    },
    progressTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    progressTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    progressPct: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.primaryText,
    },
    badgeProgressTrack: {
      height: 8,
      backgroundColor: colors.primarySoftBorder,
      borderRadius: 4,
      overflow: "hidden",
    },
    badgeProgressFill: {
      height: 8,
      backgroundColor: colors.accent,
      borderRadius: 4,
    },
    progressHint: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 6,
    },
    allUnlockedText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.primaryText,
      marginBottom: 8,
    },
    noEarnedHint: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 8,
      lineHeight: 19,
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
      alignItems: "center",
      paddingVertical: 6,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: colors.border,
    },
    statDivider: {
      width: 1,
      height: 34,
      backgroundColor: colors.border,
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
      paddingVertical: 11,
      paddingHorizontal: 6,
      gap: 10,
    },
    leaderRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    leaderRowMe: {
      borderLeftWidth: 3,
      borderLeftColor: colors.accent,
      paddingLeft: 9,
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
    youInline: {
      color: colors.accentText,
      fontSize: 12,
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
