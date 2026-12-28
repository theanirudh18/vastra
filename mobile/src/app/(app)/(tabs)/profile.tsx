import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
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
import { ApiError, fetchBinsRequest, fetchMeRequest } from "@/services/api";
import { getToken } from "@/services/token";
import { getInitials, getNextBadgeProgress } from "@/utils/badges";
import {
  HISTORY_PREVIEW_LIMIT,
  filterAndGroupDonations,
  formatDonationTimestamp,
  getAvailableMonths,
} from "@/utils/history";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, updateUser } = useAuth();

  const [selectedMonth, setSelectedMonth] = useState("all");
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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

  // Reuse cached bins list to display real bin codes/names in history rows when available.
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
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <ActivityIndicator size="large" color="#1f9d73" />
        <Text style={styles.mutedText}>Loading profile...</Text>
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
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Couldn&apos;t load profile</Text>
          <Text style={styles.errorMessage}>{message}</Text>
          <Pressable style={styles.primaryButton} onPress={() => void meQuery.refetch()}>
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>
          <Pressable
            style={[styles.logoutButton, loggingOut && styles.buttonDisabled]}
            disabled={loggingOut}
            onPress={() => void handleLogout()}
          >
            <Text style={styles.logoutText}>Log Out</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const profile = meQuery.data?.profile ?? user;

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={meQuery.isRefetching}
            onRefresh={() => void meQuery.refetch()}
            tintColor="#1f9d73"
            colors={["#1f9d73"]}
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

        {/* Profile header */}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(profile?.name ?? "U")}</Text>
            </View>
            <View style={styles.headerInfo}>
              <Text style={styles.name}>{profile?.name ?? "Donor"}</Text>
              <Text style={styles.email}>{profile?.email ?? ""}</Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{profile?.points ?? 0}</Text>
              <Text style={styles.statLabel}>Points</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{totalKg.toFixed(2)}</Text>
              <Text style={styles.statLabel}>kg donated</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{familiesHelped}</Text>
              <Text style={styles.statLabel}>Families (est.)</Text>
            </View>
          </View>

          <Pressable style={styles.editButton} onPress={() => router.push("/(app)/edit-profile")}>
            <Text style={styles.editButtonText}>Edit Profile</Text>
          </Pressable>

          <Pressable style={styles.pickupsButton} onPress={() => router.push("/(app)/pickups")}>
            <Text style={styles.editButtonText}>My Pickup Requests</Text>
          </Pressable>
        </View>

        {/* Badges */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Badges</Text>
          {badges.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No badges available</Text>
              <Text style={styles.emptySubtitle}>
                Badges will appear here once configured on the server.
              </Text>
            </View>
          ) : (
            <>
              {badgeProgress.nextBadge ? (
                <View style={styles.progressCard}>
                  <View style={styles.progressHeader}>
                    <Text style={styles.progressTitle}>
                      Next: {badgeProgress.nextBadge.icon} {badgeProgress.nextBadge.name}
                    </Text>
                    <Text style={styles.progressPct}>{badgeProgress.progressPercent}%</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[styles.progressFill, { width: `${badgeProgress.progressPercent}%` }]}
                    />
                  </View>
                  <Text style={styles.progressHint}>
                    {badgeProgress.remainingKg.toFixed(2)} kg to go ({badgeProgress.earnedCount}/
                    {badges.length} unlocked)
                  </Text>
                </View>
              ) : (
                <Text style={styles.allUnlockedText}>All {badges.length} badges unlocked!</Text>
              )}

              {badgeProgress.earnedCount === 0 ? (
                <Text style={styles.noEarnedHint}>
                  No badges earned yet — donate at least {badges[0]?.min_kg ?? 1} kg to unlock your
                  first badge.
                </Text>
              ) : null}

              <View style={styles.badgesGrid}>
                {badges.map((badge) => (
                  <View
                    key={badge.key}
                    style={[
                      styles.badgeChip,
                      badge.earned ? styles.badgeChipEarned : styles.badgeChipLocked,
                    ]}
                  >
                    <Text style={styles.badgeIcon}>{badge.earned ? badge.icon : "🔒"}</Text>
                    <Text
                      style={[
                        styles.badgeName,
                        badge.earned ? styles.badgeNameEarned : styles.badgeNameLocked,
                      ]}
                    >
                      {badge.name}
                    </Text>
                    <Text style={styles.badgeMinKg}>{badge.min_kg} kg</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>

        {/* Donation history */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Donation History</Text>

          {history.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No donations yet</Text>
              <Text style={styles.emptySubtitle}>
                Scan a ClothCycle bin QR code to record your first donation.
              </Text>
            </View>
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
                      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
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
                    <View key={item.id} style={styles.historyItem}>
                      <View style={styles.historyTop}>
                        <Text style={styles.historyMain}>
                          {item.items} {item.items === 1 ? "item" : "items"} —{" "}
                          {Number(item.weight_kg).toFixed(2)} kg
                        </Text>
                        <Text style={styles.historyPoints}>+{item.points_earned} pts</Text>
                      </View>
                      <Text style={styles.historyMeta}>
                        {binLabelMap.get(item.bin_id) ?? `Bin #${item.bin_id}`}
                      </Text>
                      <Text style={styles.historyDate}>
                        {formatDonationTimestamp(item.created_at)}
                      </Text>
                    </View>
                  ))}
                </View>
              ))}

              {selectedMonth === "all" && totalCount > HISTORY_PREVIEW_LIMIT ? (
                <Pressable
                  style={styles.toggleButton}
                  onPress={() => setShowAllHistory((prev) => !prev)}
                >
                  <Text style={styles.toggleButtonText}>
                    {showAllHistory || !hasMore ? "Show Less" : "See More"}
                  </Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>

        {/* Log Out (only on Profile) */}
        <Pressable
          style={[styles.logoutButton, loggingOut && styles.buttonDisabled]}
          disabled={loggingOut}
          onPress={() => void handleLogout()}
        >
          {loggingOut ? (
            <ActivityIndicator color="#a52828" />
          ) : (
            <Text style={styles.logoutText}>Log Out</Text>
          )}
        </Pressable>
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
    paddingBottom: 28,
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
    gap: 12,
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
    backgroundColor: "#1f9d73",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "700",
  },
  headerInfo: {
    flex: 1,
  },
  name: {
    fontSize: 20,
    fontWeight: "700",
    color: "#11221b",
  },
  email: {
    fontSize: 14,
    color: "#556860",
    marginTop: 2,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#f3faf7",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1f9d73",
  },
  statLabel: {
    fontSize: 11,
    color: "#556860",
    marginTop: 2,
    textAlign: "center",
  },
  editButton: {
    borderWidth: 1,
    borderColor: "#1f9d73",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  editButtonText: {
    color: "#1f9d73",
    fontSize: 15,
    fontWeight: "700",
  },
  pickupsButton: {
    marginTop: 10,
    backgroundColor: "#eef6f2",
    borderWidth: 1,
    borderColor: "#cde0d8",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#11221b",
    marginBottom: 12,
  },
  progressCard: {
    backgroundColor: "#f3faf7",
    borderRadius: 12,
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
    color: "#11221b",
  },
  progressPct: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1f9d73",
  },
  progressTrack: {
    height: 8,
    backgroundColor: "#d3e5dd",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: 8,
    backgroundColor: "#1f9d73",
    borderRadius: 4,
  },
  progressHint: {
    fontSize: 12,
    color: "#556860",
    marginTop: 6,
  },
  allUnlockedText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#187a59",
    marginBottom: 12,
  },
  noEarnedHint: {
    fontSize: 13,
    color: "#556860",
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
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
  },
  badgeChipEarned: {
    backgroundColor: "#e8f7f1",
    borderColor: "#1f9d73",
  },
  badgeChipLocked: {
    backgroundColor: "#f4f6f5",
    borderColor: "#dce2df",
    opacity: 0.75,
  },
  badgeIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  badgeName: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  badgeNameEarned: {
    color: "#11221b",
  },
  badgeNameLocked: {
    color: "#556860",
  },
  badgeMinKg: {
    fontSize: 12,
    color: "#6b7d75",
    marginTop: 2,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#eef6f2",
    borderWidth: 1,
    borderColor: "#d3e5dd",
  },
  filterChipActive: {
    backgroundColor: "#1f9d73",
    borderColor: "#1f9d73",
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#2b4339",
  },
  filterChipTextActive: {
    color: "#ffffff",
  },
  monthGroup: {
    marginBottom: 12,
  },
  monthHeader: {
    fontSize: 13,
    fontWeight: "700",
    color: "#187a59",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  historyItem: {
    backgroundColor: "#fbfefd",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e6f0ec",
  },
  historyTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  historyMain: {
    fontSize: 14,
    fontWeight: "700",
    color: "#11221b",
  },
  historyPoints: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1f9d73",
  },
  historyMeta: {
    fontSize: 13,
    color: "#4a5d55",
    marginTop: 3,
  },
  historyDate: {
    fontSize: 12,
    color: "#6b7d75",
    marginTop: 2,
  },
  toggleButton: {
    marginTop: 4,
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
    paddingVertical: 20,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#11221b",
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#556860",
    marginTop: 4,
    textAlign: "center",
  },
  primaryButton: {
    width: "100%",
    backgroundColor: "#1f9d73",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  logoutButton: {
    width: "100%",
    backgroundColor: "#fdecec",
    borderWidth: 1,
    borderColor: "#f5c2c2",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  logoutText: {
    color: "#a52828",
    fontSize: 16,
    fontWeight: "700",
  },
});
