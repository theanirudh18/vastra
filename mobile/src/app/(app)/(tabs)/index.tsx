import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, getBadgeIconName } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { DonationReceiptModal } from "@/components/vastra/DonationReceiptModal";
import { MonthlyGoalCard } from "@/components/vastra/MonthlyGoalCard";
import { SkeletonCard, SkeletonStatRow } from "@/components/vastra/Skeleton";
import { StatCard } from "@/components/vastra/StatCard";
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
          <SkeletonCard lines={3} />
          <SkeletonStatRow />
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

        {/* Greeting banner with points */}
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

          {/* Next badge progress */}
          {badges.length > 0 ? (
            <View style={styles.badgeBlock}>
              {badgeProgress.nextBadge ? (
                <>
                  <View style={styles.badgeHeader}>
                    <View style={styles.badgeTitleRow}>
                      <AppIcon
                        name={getBadgeIconName(badgeProgress.nextBadge.key)}
                        size={16}
                        color={colors.accentBright}
                      />
                      <Text style={styles.badgeTitle}>
                        Next badge: {badgeProgress.nextBadge.name}
                      </Text>
                    </View>
                    <Text style={styles.badgePct}>{badgeProgress.progressPercent}%</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[styles.progressFill, { width: `${badgeProgress.progressPercent}%` }]}
                    />
                  </View>
                  <Text style={styles.badgeHint}>
                    {formatKg(badgeProgress.remainingKg)} kg to go ({badgeProgress.earnedCount}/
                    {badges.length} earned)
                  </Text>
                </>
              ) : (
                <Text style={styles.allUnlocked}>All {badges.length} badges unlocked!</Text>
              )}
            </View>
          ) : null}
        </Card>

        {/* 3 stat cards */}
        <View style={styles.statsRow}>
          <StatCard
            value={badges.length > 0 ? `${badgeProgress.earnedCount}/${badges.length}` : "0"}
            label="Badges"
            accent
          />
          <StatCard value={formatKg(totalKg)} label="kg donated" />
          <StatCard value={String(familiesHelped)} label="Families (est.)" />
        </View>

        {/* Monthly goal progress ring */}
        <MonthlyGoalCard
          donatedKg={currentMonthKg}
          goalKg={monthlyGoalKg}
          onSaveGoal={handleSaveMonthlyGoal}
        />

        {/* Large action buttons */}
        <View style={styles.actionsBlock}>
          <Button
            label="Scan Bin QR Code"
            icon="scan"
            size="lg"
            variant="primary"
            onPress={() => router.push("/(app)/(tabs)/scan")}
          />
          <Button
            label="Find Donation Bins"
            icon="map"
            size="lg"
            variant="secondary"
            onPress={() => router.push("/(app)/(tabs)/bins")}
          />
          <Button
            label="Request Pickup (Large Donations)"
            icon="shipping"
            size="lg"
            variant="outline"
            onPress={() => router.push("/(app)/pickups")}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open clothing donation guide"
            style={({ pressed }) => [styles.guideLinkCard, pressed && styles.guideLinkPressed]}
            onPress={() => router.push("/(app)/clothing-guide")}
          >
            <View style={styles.guideIconWrap}>
              <AppIcon name="guide" size={20} color={colors.primaryText} />
            </View>
            <View style={styles.guideCopy}>
              <Text style={styles.guideTitle}>Clothing Guide</Text>
              <Text style={styles.guideSubtitle}>Accepted items & how to prepare</Text>
            </View>
            <AppIcon name="chevronRight" size={20} color={colors.textMuted} />
          </Pressable>
        </View>

        {/* Recent donations */}
        <Card>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Donations</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See all donations in profile"
              onPress={() => router.push("/(app)/(tabs)/profile")}
            >
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>

          {recentDonations.length === 0 ? (
            <StateCard
              bare
              icon="inbox"
              title="No donations yet"
              message="Scan a Vastra bin QR code to record your first donation and start earning badges."
              actionLabel="Scan Bin QR Code"
              actionIcon="scan"
              onAction={() => router.push("/(app)/(tabs)/scan")}
            />
          ) : (
            recentDonations.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`View receipt for donation of ${item.items} items`}
                style={({ pressed }) => [styles.donationRow, pressed && styles.guideLinkPressed]}
                onPress={() => setSelectedDonation(item)}
              >
                <View style={styles.donationTop}>
                  <Text style={styles.donationMain}>
                    {item.items} {item.items === 1 ? "item" : "items"} —{" "}
                    {Number(item.weight_kg).toFixed(2)} kg
                  </Text>
                  <Text style={styles.donationPts}>+{item.points_earned} pts</Text>
                </View>
                <Text style={styles.donationMeta}>
                  {binLabelMap.get(item.bin_id) ?? `Bin #${item.bin_id}`}
                </Text>
                <View style={styles.donationFooter}>
                  <Text style={styles.donationDate}>
                    {formatDonationTimestamp(item.created_at)}
                  </Text>
                  <Text style={styles.receiptHint}>View receipt</Text>
                </View>
              </Pressable>
            ))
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
      backgroundColor: colors.accent,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 8,
      alignItems: "center",
      minWidth: 72,
    },
    pointsValue: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.onAccent,
    },
    pointsLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.onAccent,
    },
    badgeBlock: {
      marginTop: 18,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: "rgba(255,255,255,0.18)",
    },
    badgeHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    badgeTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flex: 1,
      marginRight: 8,
    },
    badgeTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.white,
      flexShrink: 1,
    },
    badgePct: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.accentBright,
    },
    progressTrack: {
      height: 8,
      backgroundColor: "rgba(255,255,255,0.2)",
      borderRadius: 4,
      overflow: "hidden",
    },
    progressFill: {
      height: 8,
      backgroundColor: colors.accent,
      borderRadius: 4,
    },
    badgeHint: {
      fontSize: 12,
      color: colors.primaryMint,
      marginTop: 6,
    },
    allUnlocked: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.accentBright,
    },
    statsRow: {
      flexDirection: "row",
      gap: 10,
    },
    actionsBlock: {
      gap: 10,
    },
    guideLinkCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    guideLinkPressed: {
      opacity: 0.85,
    },
    guideIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    guideCopy: {
      flex: 1,
    },
    guideTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    guideSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 1,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
    },
    seeAll: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primaryText,
    },
    donationRow: {
      backgroundColor: colors.background,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      marginBottom: 8,
    },
    donationTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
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
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 3,
    },
    donationDate: {
      fontSize: 12,
      color: colors.textMuted,
    },
    donationFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 4,
    },
    receiptHint: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primaryText,
    },
  });
}
