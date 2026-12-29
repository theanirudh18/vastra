import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, getBadgeIconName } from "@/components/vastra/AppIcon";
import { Card } from "@/components/vastra/Card";
import { DonationReceiptModal } from "@/components/vastra/DonationReceiptModal";
import { MonthlyGoalCard } from "@/components/vastra/MonthlyGoalCard";
import { SkeletonCard } from "@/components/vastra/Skeleton";
import { StateCard } from "@/components/vastra/StateCard";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import type { Donation } from "@/schemas/api";
import { ApiError, fetchBinsRequest, fetchMeRequest } from "@/services/api";
import { getMonthlyGoalKg, setMonthlyGoalKg } from "@/services/preferences";
import { getToken } from "@/services/token";
import { formatKg, getNextBadgeProgress } from "@/utils/badges";
import { formatDonationTimestamp, sortDonationsNewestFirst } from "@/utils/history";
import { DEFAULT_MONTHLY_GOAL_KG, getCurrentMonthDonatedKg } from "@/utils/monthlyGoal";

export default function HomeScreen() {
  const { user, totalKg: ctxTotalKg, familiesHelped: ctxFamilies, logout, updateUser } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const queryClient = useQueryClient();
  const [selectedDonation, setSelectedDonation] = useState<Donation | null>(null);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return fetchMeRequest(token);
    },
  });

  const binsQuery = useQuery({
    queryKey: ["bins"],
    queryFn: fetchBinsRequest,
    staleTime: 5 * 60_000,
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

  const binLabelMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const bin of binsQuery.data ?? []) {
      map.set(bin.id, `${bin.name} (${bin.bin_code})`);
    }
    return map;
  }, [binsQuery.data]);

  const profile = meQuery.data?.profile ?? user;
  const userId = profile?.id ?? null;

  const monthlyGoalQuery = useQuery({
    queryKey: ["monthlyGoal", userId],
    queryFn: () => getMonthlyGoalKg(userId!),
    enabled: userId !== null,
    staleTime: Infinity,
  });

  const points = profile?.points ?? 0;
  const totalKg = meQuery.data ? Number(meQuery.data.totalKg) : Number(ctxTotalKg);
  const familiesHelped = meQuery.data?.familiesHelped ?? ctxFamilies;
  const badges = useMemo(() => meQuery.data?.badges ?? [], [meQuery.data?.badges]);
  const badgeProgress = useMemo(() => getNextBadgeProgress(badges, totalKg), [badges, totalKg]);

  const currentMonthKg = useMemo(
    () => getCurrentMonthDonatedKg(meQuery.data?.history ?? []),
    [meQuery.data?.history]
  );

  const monthlyGoalKg = monthlyGoalQuery.data ?? DEFAULT_MONTHLY_GOAL_KG;

  async function handleSaveMonthlyGoal(kg: number): Promise<void> {
    if (userId === null) {
      throw new Error("No active user");
    }
    await setMonthlyGoalKg(userId, kg);
    queryClient.setQueryData(["monthlyGoal", userId], kg);
  }

  const recentDonations = useMemo(
    () => sortDonationsNewestFirst(meQuery.data?.history ?? []).slice(0, 3),
    [meQuery.data?.history]
  );

  const firstName = (profile?.name ?? "Donor").trim().split(/\s+/)[0] || "Donor";

  const showInitialSkeleton = meQuery.isLoading && !meQuery.data;

  if (showInitialSkeleton) {
    return (
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <SkeletonCard lines={4} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={3} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={meQuery.isRefetching}
            onRefresh={() => void meQuery.refetch()}
            tintColor={colors.primaryText}
            colors={[colors.primary]}
          />
        }
      >
        {meQuery.error && !meQuery.data ? (
          <View style={styles.inlineError}>
            <Text style={styles.inlineErrorText}>
              {meQuery.error instanceof Error
                ? meQuery.error.message
                : "Can't reach server right now."}
            </Text>
            <Pressable onPress={() => void meQuery.refetch()}>
              <Text style={styles.inlineRetry}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {/* 1. Hero Card: greeting, points, badge progress (tappable), flat 3-stat strip */}
        <Card style={styles.heroCard}>
          <View style={styles.greetingRow}>
            <View style={styles.greetingCopy}>
              <Text style={styles.greeting}>Hi, {firstName}</Text>
              <Text style={styles.tagline}>Donate with purpose</Text>
            </View>
            <View style={styles.pointsPill}>
              <Text style={styles.pointsValue}>{points}</Text>
              <Text style={styles.pointsLabel}>pts</Text>
            </View>
          </View>

          {badges.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View all badges in Impact"
              onPress={() =>
                router.push({ pathname: "/(app)/(tabs)/impact", params: { tab: "badges" } })
              }
              style={({ pressed }) => [styles.badgeBlock, pressed && styles.pressed]}
            >
              {badgeProgress.nextBadge ? (
                <>
                  <View style={styles.badgeHeader}>
                    <View style={styles.badgeTitleRow}>
                      <AppIcon
                        name={getBadgeIconName(badgeProgress.nextBadge.key)}
                        size={15}
                        color={colors.accentBright}
                      />
                      <Text style={styles.badgeTitle}>
                        Next: {badgeProgress.nextBadge.name} ({formatKg(badgeProgress.remainingKg)}{" "}
                        kg to go)
                      </Text>
                    </View>
                    <AppIcon name="chevronRight" size={16} color={colors.primaryMint} />
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[styles.progressFill, { width: `${badgeProgress.progressPercent}%` }]}
                    />
                  </View>
                </>
              ) : (
                <View style={styles.badgeHeader}>
                  <Text style={styles.allUnlocked}>All {badges.length} badges unlocked!</Text>
                  <AppIcon name="chevronRight" size={16} color={colors.primaryMint} />
                </View>
              )}
            </Pressable>
          ) : null}

          <View style={styles.summaryStrip}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>
                {badges.length > 0 ? `${badgeProgress.earnedCount}/${badges.length}` : "0"}
              </Text>
              <Text style={styles.summaryLabel}>Badges</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{formatKg(totalKg)}</Text>
              <Text style={styles.summaryLabel}>kg donated</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{familiesHelped}</Text>
              <Text style={styles.summaryLabel}>Families (est.)</Text>
            </View>
          </View>
        </Card>

        {/* 2. Monthly Goal Ring */}
        <MonthlyGoalCard
          donatedKg={currentMonthKg}
          goalKg={monthlyGoalKg}
          onSaveGoal={handleSaveMonthlyGoal}
        />

        {/* 3. Compact 2-Tile Shortcut Row */}
        <View style={styles.shortcutRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Request pickup for large donations"
            onPress={() => router.push("/(app)/pickups")}
            style={({ pressed }) => [styles.shortcutTile, pressed && styles.pressed]}
          >
            <View style={styles.shortcutTopRow}>
              <View style={styles.shortcutIcon}>
                <AppIcon name="shipping" size={20} color={colors.primaryText} />
              </View>
              <AppIcon name="chevronRight" size={18} color={colors.textMuted} />
            </View>
            <Text style={styles.shortcutTitle}>Request Pickup</Text>
            <Text style={styles.shortcutSubtitle}>10 kg or more</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open clothing donation guide"
            onPress={() => router.push("/(app)/clothing-guide")}
            style={({ pressed }) => [styles.shortcutTile, pressed && styles.pressed]}
          >
            <View style={styles.shortcutTopRow}>
              <View style={styles.shortcutIcon}>
                <AppIcon name="guide" size={20} color={colors.primaryText} />
              </View>
              <AppIcon name="chevronRight" size={18} color={colors.textMuted} />
            </View>
            <Text style={styles.shortcutTitle}>Clothing Guide</Text>
            <Text style={styles.shortcutSubtitle}>What to donate</Text>
          </Pressable>
        </View>

        {/* 4. Flat Recent Donations List (hairline dividers, no nested boxes) */}
        <Card padded={false}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Donations</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See all donations in profile"
              onPress={() =>
                router.push({ pathname: "/(app)/(tabs)/profile", params: { tab: "history" } })
              }
            >
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>

          {recentDonations.length === 0 ? (
            <View style={styles.emptyWrap}>
              <StateCard
                bare
                icon="inbox"
                title="No donations yet"
                message="Tap Scan in the bottom bar to record your first donation."
              />
            </View>
          ) : (
            recentDonations.map((item, idx) => {
              const isLast = idx === recentDonations.length - 1;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`View receipt for donation of ${item.items} items`}
                  style={({ pressed }) => [
                    styles.donationRow,
                    !isLast && styles.donationRowBorder,
                    pressed && styles.donationRowPressed,
                  ]}
                  onPress={() => setSelectedDonation(item)}
                >
                  <View style={styles.donationLeft}>
                    <Text style={styles.donationMain} numberOfLines={1}>
                      {item.items} {item.items === 1 ? "item" : "items"} ·{" "}
                      {formatKg(Number(item.weight_kg))} kg
                    </Text>
                    <Text style={styles.donationMeta} numberOfLines={1}>
                      {binLabelMap.get(item.bin_id) ?? `Bin #${item.bin_id}`} ·{" "}
                      {formatDonationTimestamp(item.created_at)}
                    </Text>
                  </View>
                  <View style={styles.donationRight}>
                    <Text style={styles.donationPts}>+{item.points_earned} pts</Text>
                    <AppIcon name="chevronRight" size={18} color={colors.textMuted} />
                  </View>
                </Pressable>
              );
            })
          )}
        </Card>
      </ScrollView>

      <DonationReceiptModal
        visible={selectedDonation !== null}
        donation={selectedDonation}
        binLabel={
          selectedDonation
            ? (binLabelMap.get(selectedDonation.bin_id) ?? `Bin #${selectedDonation.bin_id}`)
            : ""
        }
        onClose={() => setSelectedDonation(null)}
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
    inlineError: {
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
    inlineRetry: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: "700",
    },
    heroCard: {
      backgroundColor: colors.heroBg,
      borderColor: colors.heroBorder,
    },
    greetingRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
    },
    greetingCopy: {
      flex: 1,
    },
    greeting: {
      fontSize: 24,
      fontWeight: "800",
      color: colors.white,
    },
    tagline: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.primaryMint,
      marginTop: 2,
    },
    pointsPill: {
      alignItems: "flex-end",
      minWidth: 64,
    },
    pointsValue: {
      fontSize: 26,
      fontWeight: "800",
      color: colors.accentBright,
      lineHeight: 28,
    },
    pointsLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.primaryMint,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    badgeBlock: {
      marginTop: 16,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: "rgba(255,255,255,0.16)",
    },
    badgeHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
      gap: 6,
    },
    badgeTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flex: 1,
    },
    badgeTitle: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.white,
      flexShrink: 1,
    },
    progressTrack: {
      height: 6,
      backgroundColor: "rgba(255,255,255,0.2)",
      borderRadius: 3,
      overflow: "hidden",
    },
    progressFill: {
      height: 6,
      backgroundColor: colors.accent,
      borderRadius: 3,
    },
    allUnlocked: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.accentBright,
    },
    summaryStrip: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 16,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: "rgba(255,255,255,0.16)",
    },
    summaryItem: {
      flex: 1,
      alignItems: "center",
    },
    summaryValue: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.white,
    },
    summaryLabel: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.primaryMint,
      marginTop: 2,
    },
    summaryDivider: {
      width: 1,
      height: 28,
      backgroundColor: "rgba(255,255,255,0.2)",
    },
    shortcutRow: {
      flexDirection: "row",
      gap: 12,
    },
    shortcutTile: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 4,
    },
    shortcutTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    shortcutIcon: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    shortcutTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    shortcutSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.text,
    },
    seeAll: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primaryText,
    },
    emptyWrap: {
      padding: 18,
    },
    donationRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      paddingHorizontal: 18,
      paddingVertical: 14,
    },
    donationRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    donationRowPressed: {
      backgroundColor: colors.surfaceMuted,
    },
    donationLeft: {
      flex: 1,
      minWidth: 0,
    },
    donationRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
    },
    donationMain: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    donationPts: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.accentText,
    },
    donationMeta: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    pressed: {
      opacity: 0.82,
    },
  });
}
