import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useMemo } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card } from "@/components/vastra/Card";
import { HexBadge } from "@/components/vastra/HexBadge";
import { SkeletonCard } from "@/components/vastra/Skeleton";
import { StateCard } from "@/components/vastra/StateCard";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import type { UserReward } from "@/schemas/api";
import { ApiError, fetchMyRewardsRequest } from "@/services/api";
import { getToken } from "@/services/token";
import { formatDonationTimestamp } from "@/utils/history";
import { DEMO_REWARD_NOTICE } from "@/utils/rewards";

export default function MyRewardsScreen() {
  const router = useRouter();
  const { logout } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const rewardsQuery = useQuery({
    queryKey: ["rewards"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return fetchMyRewardsRequest(token);
    },
  });

  useEffect(() => {
    if (rewardsQuery.error instanceof ApiError && rewardsQuery.error.status === 401) {
      void logout();
    }
  }, [rewardsQuery.error, logout]);

  if (rewardsQuery.isLoading && !rewardsQuery.data) {
    return (
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <View style={styles.skeletonWrap}>
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </View>
      </SafeAreaView>
    );
  }

  if (rewardsQuery.error && !rewardsQuery.data) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <StateCard
          icon="wifiOff"
          tone="error"
          title="Couldn't load rewards"
          message={
            rewardsQuery.error instanceof Error
              ? rewardsQuery.error.message
              : "Can't reach server. Check your Wi-Fi connection and try again."
          }
          actionLabel="Retry"
          onAction={() => void rewardsQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  const rewards = rewardsQuery.data?.rewards ?? [];

  function renderItem({ item }: { item: UserReward }) {
    return (
      <Card style={styles.rewardCard}>
        <View style={styles.topRow}>
          <HexBadge badgeKey={item.badgeKey} earned size={56} />
          <View style={styles.topCopy}>
            <Text style={styles.badgeLabel}>{item.badgeName} Badge</Text>
            <Text style={styles.brandName}>{item.brandName}</Text>
            <Text style={styles.offerTitle}>{item.offerTitle}</Text>
          </View>
        </View>

        <View style={styles.codeBox}>
          <Text style={styles.codeText} selectable>
            {item.couponCode}
          </Text>
          <View style={styles.demoPill}>
            <Text style={styles.demoPillText}>{DEMO_REWARD_NOTICE}</Text>
          </View>
        </View>

        <Text style={styles.metaText}>
          Claimed {formatDonationTimestamp(item.claimedAt)} · No points deducted
        </Text>
      </Card>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <FlatList
        data={rewards}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={rewardsQuery.isRefetching}
            onRefresh={() => void rewardsQuery.refetch()}
            tintColor={colors.primaryText}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          rewards.length > 0 ? (
            <View style={styles.noticeBar}>
              <Text style={styles.noticeText}>
                All coupons below use fictional brands and are {DEMO_REWARD_NOTICE.toLowerCase()}.
              </Text>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <StateCard
            icon="gift"
            title="No rewards claimed yet"
            message="Unlock a badge by donating clothes, then tap it in Impact → My Badges to claim its demo coupon."
            actionLabel="Go to My Badges"
            onAction={() =>
              router.replace({ pathname: "/(app)/(tabs)/impact", params: { tab: "badges" } })
            }
          />
        }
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
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      padding: 24,
    },
    skeletonWrap: {
      padding: 16,
      gap: 12,
    },
    listContent: {
      padding: 16,
      gap: 12,
      paddingBottom: 28,
    },
    noticeBar: {
      backgroundColor: colors.accentSoft,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.accentBorder,
      paddingHorizontal: 12,
      paddingVertical: 9,
      marginBottom: 4,
    },
    noticeText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.accentText,
      textAlign: "center",
    },
    rewardCard: {
      gap: 12,
    },
    topRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    topCopy: {
      flex: 1,
      gap: 2,
    },
    badgeLabel: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.primaryText,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    brandName: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
    },
    offerTitle: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    codeBox: {
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: colors.primaryText,
      backgroundColor: colors.background,
      paddingVertical: 12,
      paddingHorizontal: 14,
      alignItems: "center",
      gap: 6,
    },
    codeText: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
      letterSpacing: 1.5,
    },
    demoPill: {
      backgroundColor: colors.accentSoft,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.accentBorder,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    demoPillText: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.accentText,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    metaText: {
      fontSize: 12,
      color: colors.textMuted,
      textAlign: "center",
    },
  });
}
