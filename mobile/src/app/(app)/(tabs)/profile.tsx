import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, getBadgeIconName } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { DonationReceiptModal } from "@/components/vastra/DonationReceiptModal";
import { ShareImpactModal } from "@/components/vastra/ShareImpactCard";
import { SkeletonCard, SkeletonStatRow } from "@/components/vastra/Skeleton";
import { StatCard } from "@/components/vastra/StatCard";
import { StateCard } from "@/components/vastra/StateCard";
import { radius, type ThemeColors, type ThemeMode } from "@/constants/vastraTheme";
import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTheme } from "@/context/ThemeContext";
import type { Donation } from "@/schemas/api";
import { ApiError, fetchBinsRequest, fetchMeRequest } from "@/services/api";
import { getToken } from "@/services/token";
import { formatMemberSince } from "@/utils/account";
import { formatKg, getBadgeRemainingKg, getInitials, getNextBadgeProgress } from "@/utils/badges";
import {
  HISTORY_PREVIEW_LIMIT,
  filterAndGroupDonations,
  formatDonationTimestamp,
  getAvailableMonths,
} from "@/utils/history";
import { getFirstName } from "@/utils/shareImpact";

type ProfileTab = "history" | "badges" | "settings";

const PROFILE_TABS: readonly { key: ProfileTab; label: string }[] = [
  { key: "history", label: "History" },
  { key: "badges", label: "Badges" },
  { key: "settings", label: "Settings" },
];

const THEME_OPTIONS: readonly { mode: ThemeMode; label: string }[] = [
  { mode: "system", label: "Auto" },
  { mode: "light", label: "Light" },
  { mode: "dark", label: "Dark" },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const { user, logout, updateUser } = useAuth();
  const { replayOnboarding } = useOnboarding();
  const { colors, mode: themeMode, setMode: setThemeMode } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [selectedMonth, setSelectedMonth] = useState("all");
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [selectedDonation, setSelectedDonation] = useState<Donation | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>(
    tabParam === "badges" || tabParam === "settings" ? tabParam : "history"
  );

  useEffect(() => {
    if (tabParam === "badges" || tabParam === "settings" || tabParam === "history") {
      Promise.resolve().then(() => setActiveTab(tabParam));
    }
  }, [tabParam]);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) {
        throw new ApiError("Authentication required", { status: 401 });
      }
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

  const history = useMemo(() => meQuery.data?.history ?? [], [meQuery.data?.history]);
  const badges = useMemo(() => meQuery.data?.badges ?? [], [meQuery.data?.badges]);
  const totalKg = Number(meQuery.data?.totalKg ?? 0);
  const familiesHelped = meQuery.data?.familiesHelped ?? 0;

  const availableMonths = useMemo(() => getAvailableMonths(history), [history]);
  const { groups, hasMore, totalCount } = useMemo(
    () =>
      filterAndGroupDonations(history, {
        selectedMonth,
        showAll: showAllHistory,
        limit: HISTORY_PREVIEW_LIMIT,
      }),
    [history, selectedMonth, showAllHistory]
  );

  const badgeProgress = useMemo(() => getNextBadgeProgress(badges, totalKg), [badges, totalKg]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  function handleSelectMonth(month: string) {
    setSelectedMonth(month);
    setShowAllHistory(false);
  }

  if (meQuery.isLoading && !meQuery.data) {
    return (
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <SkeletonCard lines={2} />
          <SkeletonStatRow />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={3} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (meQuery.error && !meQuery.data) {
    const message =
      meQuery.error instanceof Error
        ? meQuery.error.message
        : "Can't reach server. Check your Wi-Fi connection and try again.";

    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <StateCard
          icon="wifiOff"
          tone="error"
          title="Couldn't load profile"
          message={message}
          actionLabel="Retry"
          onAction={() => void meQuery.refetch()}
          secondaryAction={
            <Button
              label="Log Out"
              variant="danger"
              loading={loggingOut}
              onPress={() => void handleLogout()}
              style={styles.mt10}
            />
          }
        />
      </SafeAreaView>
    );
  }

  const profile = meQuery.data?.profile ?? user;
  const memberSince = formatMemberSince(meQuery.data?.profile?.created_at);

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
        {meQuery.error ? (
          <View style={styles.inlineErrorBar}>
            <Text style={styles.inlineErrorText}>
              {meQuery.error instanceof Error ? meQuery.error.message : "Failed to refresh."}
            </Text>
            <Pressable onPress={() => void meQuery.refetch()}>
              <Text style={styles.inlineRetryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <Card>
          <View style={styles.headerRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(profile?.name ?? "U")}</Text>
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.name}>{profile?.name ?? "Donor"}</Text>
              <Text style={styles.email}>{profile?.email ?? ""}</Text>
              {memberSince ? <Text style={styles.memberSince}>{memberSince}</Text> : null}
            </View>
          </View>

          <View style={styles.statsRow}>
            <StatCard value={String(profile?.points ?? 0)} label="Points" accent />
            <StatCard value={formatKg(totalKg)} label="kg donated" />
            <StatCard value={String(familiesHelped)} label="Families (est.)" />
          </View>

          <Button
            label="Share My Impact"
            icon="share"
            variant="primary"
            onPress={() => setShareModalVisible(true)}
          />
        </Card>

        <View style={styles.segmentBar} accessibilityRole="tablist">
          {PROFILE_TABS.map((tab) => {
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
          <Card>
            <Text style={styles.sectionTitle}>Badges</Text>
            {badges.length === 0 ? (
              <StateCard
                bare
                icon="award"
                title="No badges available"
                message="Badges will appear here once configured on the server."
              />
            ) : (
              <>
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
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${badgeProgress.progressPercent}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.progressHint}>
                      {formatKg(badgeProgress.remainingKg)} kg to go ({badgeProgress.earnedCount}/
                      {badges.length} unlocked)
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.allUnlockedText}>All {badges.length} badges unlocked!</Text>
                )}

                {badgeProgress.earnedCount === 0 ? (
                  <Text style={styles.noEarnedHint}>
                    No badges earned yet — donate at least {formatKg(badges[0]?.min_kg ?? 1)} kg to
                    unlock your first badge.
                  </Text>
                ) : null}

                <View style={styles.badgesGrid}>
                  {badges.map((badge) => {
                    const neededKg = getBadgeRemainingKg(badge.min_kg, totalKg);
                    return (
                      <View
                        key={badge.key}
                        style={[
                          styles.badgeChip,
                          badge.earned ? styles.badgeChipEarned : styles.badgeChipLocked,
                        ]}
                      >
                        <View
                          style={[
                            styles.badgeIconCircle,
                            badge.earned ? styles.badgeIconEarned : styles.badgeIconLocked,
                          ]}
                        >
                          <AppIcon
                            name={badge.earned ? getBadgeIconName(badge.key) : "lock"}
                            size={20}
                            color={badge.earned ? colors.primaryText : colors.textMuted}
                          />
                        </View>
                        <Text
                          style={[
                            styles.badgeName,
                            badge.earned ? styles.badgeNameEarned : styles.badgeNameLocked,
                          ]}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {badge.name}
                        </Text>
                        <Text style={styles.badgeMinKg}>
                          {badge.earned
                            ? `${formatKg(badge.min_kg)} kg`
                            : `${formatKg(neededKg)} kg to go`}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </Card>
        ) : null}

        {activeTab === "history" ? (
          <Card>
            <Text style={styles.sectionTitle}>Donation History</Text>

            {history.length === 0 ? (
              <StateCard
                bare
                icon="inbox"
                title="No donations yet"
                message="Scan a Vastra bin QR code to record your first donation."
                actionLabel="Scan Bin QR Code"
                actionIcon="scan"
                onAction={() => router.push("/(app)/(tabs)/scan")}
              />
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterRow}
                >
                  <Pressable
                    style={[styles.filterChip, selectedMonth === "all" && styles.filterChipActive]}
                    onPress={() => handleSelectMonth("all")}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selectedMonth === "all" && styles.filterChipTextActive,
                      ]}
                    >
                      All ({totalCount})
                    </Text>
                  </Pressable>
                  {availableMonths.map((month) => {
                    const active = selectedMonth === month;
                    return (
                      <Pressable
                        key={month}
                        style={[styles.filterChip, active && styles.filterChipActive]}
                        onPress={() => handleSelectMonth(month)}
                      >
                        <Text
                          style={[styles.filterChipText, active && styles.filterChipTextActive]}
                        >
                          {month}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {groups.map((group) => (
                  <View key={group.month} style={styles.monthGroup}>
                    <Text style={styles.monthHeader}>{group.month}</Text>
                    {group.items.map((item) => (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        accessibilityLabel={`View receipt for donation of ${item.items} items`}
                        style={({ pressed }) => [styles.historyItem, pressed && styles.itemPressed]}
                        onPress={() => setSelectedDonation(item)}
                      >
                        <View style={styles.historyCompactRow}>
                          <View style={styles.historyLeft}>
                            <Text style={styles.historyMain} numberOfLines={1}>
                              {item.items} {item.items === 1 ? "item" : "items"} ·{" "}
                              {formatKg(Number(item.weight_kg))} kg
                            </Text>
                            <Text style={styles.historyMeta} numberOfLines={1}>
                              {binLabelMap.get(item.bin_id) ?? `Bin #${item.bin_id}`} ·{" "}
                              {formatDonationTimestamp(item.created_at)}
                            </Text>
                          </View>
                          <View style={styles.historyRight}>
                            <Text style={styles.historyPoints}>+{item.points_earned} pts</Text>
                            <AppIcon name="chevronRight" size={18} color={colors.textMuted} />
                          </View>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                ))}

                {selectedMonth === "all" && totalCount > HISTORY_PREVIEW_LIMIT ? (
                  <Button
                    label={showAllHistory || !hasMore ? "Show Less" : "See More"}
                    variant="outline"
                    onPress={() => setShowAllHistory((prev) => !prev)}
                    style={styles.toggleButton}
                  />
                ) : null}
              </>
            )}
          </Card>
        ) : null}

        {activeTab === "settings" ? (
          <Card>
            <Text style={styles.sectionTitle}>Account & Settings</Text>

            <View style={styles.menuList}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit profile"
                style={({ pressed }) => [styles.menuRow, pressed && styles.itemPressed]}
                onPress={() => router.push("/(app)/edit-profile")}
              >
                <View style={styles.menuIconWrap}>
                  <AppIcon name="profile" size={18} color={colors.primaryText} />
                </View>
                <Text style={styles.menuLabel}>Edit Profile</Text>
                <AppIcon name="chevronRight" size={20} color={colors.textMuted} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change password"
                style={({ pressed }) => [styles.menuRow, pressed && styles.itemPressed]}
                onPress={() => router.push("/(app)/change-password")}
              >
                <View style={styles.menuIconWrap}>
                  <AppIcon name="lock" size={18} color={colors.primaryText} />
                </View>
                <Text style={styles.menuLabel}>Change Password</Text>
                <AppIcon name="chevronRight" size={20} color={colors.textMuted} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="My pickup requests"
                style={({ pressed }) => [styles.menuRow, pressed && styles.itemPressed]}
                onPress={() => router.push("/(app)/pickups")}
              >
                <View style={styles.menuIconWrap}>
                  <AppIcon name="shipping" size={18} color={colors.primaryText} />
                </View>
                <Text style={styles.menuLabel}>My Pickup Requests</Text>
                <AppIcon name="chevronRight" size={20} color={colors.textMuted} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clothing guide"
                style={({ pressed }) => [
                  styles.menuRow,
                  styles.menuRowLast,
                  pressed && styles.itemPressed,
                ]}
                onPress={() => router.push("/(app)/clothing-guide")}
              >
                <View style={styles.menuIconWrap}>
                  <AppIcon name="guide" size={18} color={colors.primaryText} />
                </View>
                <Text style={styles.menuLabel}>Clothing Guide</Text>
                <AppIcon name="chevronRight" size={20} color={colors.textMuted} />
              </Pressable>
            </View>

            <Text style={styles.subSettingLabel}>Appearance</Text>
            <View style={styles.themeRow} accessibilityRole="radiogroup">
              {THEME_OPTIONS.map((opt) => {
                const selected = themeMode === opt.mode;
                return (
                  <Pressable
                    key={opt.mode}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${opt.label} theme`}
                    style={[styles.themeOption, selected && styles.themeOptionActive]}
                    onPress={() => void setThemeMode(opt.mode)}
                  >
                    <Text
                      style={[styles.themeOptionText, selected && styles.themeOptionTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        ) : null}

        {__DEV__ ? (
          <Button
            label="Replay onboarding (Dev)"
            variant="outline"
            icon="scan"
            onPress={() => void replayOnboarding()}
          />
        ) : null}

        <Button
          label="Log Out"
          variant="danger"
          size="lg"
          loading={loggingOut}
          onPress={() => void handleLogout()}
        />
      </ScrollView>

      <ShareImpactModal
        visible={shareModalVisible}
        onClose={() => setShareModalVisible(false)}
        firstName={getFirstName(profile?.name)}
        totalKg={totalKg}
      />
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
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginBottom: 16,
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      color: colors.white,
      fontSize: 20,
      fontWeight: "700",
    },
    headerInfo: {
      flex: 1,
    },
    name: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.text,
    },
    email: {
      fontSize: 14,
      color: colors.textSecondary,
      marginTop: 2,
    },
    memberSince: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.primaryText,
      marginTop: 3,
    },
    statsRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 14,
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
      paddingVertical: 9,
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
    menuList: {
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      marginBottom: 14,
    },
    menuRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 12,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    menuRowLast: {
      borderBottomWidth: 0,
    },
    menuIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    menuLabel: {
      flex: 1,
      fontSize: 15,
      fontWeight: "600",
      color: colors.text,
    },
    subSettingLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textSecondary,
      marginBottom: 8,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 12,
    },
    progressCard: {
      backgroundColor: colors.primarySoft,
      borderRadius: radius.md,
      padding: 12,
      marginBottom: 12,
    },
    progressHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 6,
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
    progressTrack: {
      height: 8,
      backgroundColor: colors.primarySoftBorder,
      borderRadius: 4,
      overflow: "hidden",
    },
    progressFill: {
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
      marginBottom: 12,
    },
    noEarnedHint: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 10,
      lineHeight: 19,
    },
    badgesGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    badgeChip: {
      width: "48%",
      borderRadius: radius.md,
      padding: 12,
      alignItems: "center",
      borderWidth: 1,
    },
    badgeChipEarned: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primaryText,
    },
    badgeChipLocked: {
      backgroundColor: colors.surfaceMuted,
      borderColor: colors.border,
      opacity: 0.78,
    },
    mt10: {
      marginTop: 10,
    },
    progressTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    badgeIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 6,
    },
    badgeIconEarned: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
    },
    badgeIconLocked: {
      backgroundColor: colors.skeleton,
    },
    badgeName: {
      fontSize: 14,
      fontWeight: "700",
      textAlign: "center",
    },
    badgeNameEarned: {
      color: colors.text,
    },
    badgeNameLocked: {
      color: colors.textSecondary,
    },
    badgeMinKg: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 2,
    },
    filterRow: {
      gap: 8,
      paddingBottom: 12,
    },
    filterChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterChipText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
    },
    filterChipTextActive: {
      color: colors.white,
    },
    monthGroup: {
      marginBottom: 12,
    },
    monthHeader: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primaryText,
      marginBottom: 8,
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    historyItem: {
      backgroundColor: colors.background,
      borderRadius: radius.md,
      padding: 12,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    historyCompactRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    historyLeft: {
      flex: 1,
      minWidth: 0,
    },
    historyRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
    },
    historyMain: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    historyPoints: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.accentText,
    },
    historyMeta: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    itemPressed: {
      opacity: 0.85,
    },
    toggleButton: {
      marginTop: 4,
    },
    themeRow: {
      flexDirection: "row",
      gap: 8,
    },
    themeOption: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
    },
    themeOptionActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    themeOptionText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    themeOptionTextActive: {
      color: colors.white,
    },
  });
}
