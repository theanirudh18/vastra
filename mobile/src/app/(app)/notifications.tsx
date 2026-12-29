import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, getBadgeIconName, type AppIconName } from "@/components/vastra/AppIcon";
import { Card } from "@/components/vastra/Card";
import { SkeletonCard } from "@/components/vastra/Skeleton";
import { StateCard } from "@/components/vastra/StateCard";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
import { useNotifications } from "@/hooks/useNotifications";
import { formatDonationTimestamp } from "@/utils/history";
import type { AppNotification } from "@/utils/notifications";

function getNotificationVisual(
  item: AppNotification,
  colors: ThemeColors
): {
  icon: AppIconName;
  iconBg: string;
  iconColor: string;
} {
  switch (item.kind) {
    case "badge":
      return {
        icon: item.badgeKey ? getBadgeIconName(item.badgeKey) : "award",
        iconBg: colors.accentSoft,
        iconColor: colors.accentText,
      };
    case "pickup":
      return {
        icon: "shipping",
        iconBg: colors.infoSoft,
        iconColor: colors.info,
      };
    case "goal":
      return {
        icon: "trophy",
        iconBg: colors.accentSoft,
        iconColor: colors.accentText,
      };
    case "donation":
    default:
      return {
        icon: "checkCircle",
        iconBg: colors.primarySoft,
        iconColor: colors.primaryText,
      };
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const {
    notifications,
    unreadCount,
    readIdSet,
    isLoading,
    isRefetching,
    error,
    markRead,
    markAllRead,
    refresh,
  } = useNotifications();

  async function handlePress(item: AppNotification) {
    await markRead([item.id]);
    if (item.kind === "pickup") {
      router.push("/(app)/pickups");
    } else if (item.kind === "goal") {
      router.push("/(app)/(tabs)");
    } else {
      router.push("/(app)/(tabs)/profile");
    }
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <ScrollView contentContainerStyle={styles.content}>
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <StateCard
          icon="wifiOff"
          tone="error"
          title="Couldn't load notifications"
          message={
            error instanceof Error
              ? error.message
              : "Can't reach server. Check your Wi-Fi connection and try again."
          }
          actionLabel="Retry"
          onAction={() => void refresh()}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refresh()}
            tintColor={colors.primaryText}
            colors={[colors.primary]}
          />
        }
      >
        {notifications.length === 0 ? (
          <StateCard
            icon="bell"
            title="You're all caught up"
            message="Updates about your donations, unlocked badges, monthly goals, and pickup requests will appear here."
            actionLabel="Scan Bin QR Code"
            actionIcon="scan"
            onAction={() => router.push("/(app)/(tabs)/scan")}
          />
        ) : (
          <>
            <View style={styles.toolbar}>
              <Text style={styles.summary}>
                {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
              </Text>
              {unreadCount > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mark all notifications as read"
                  style={({ pressed }) => [styles.markAllBtn, pressed && styles.pressed]}
                  onPress={() => void markAllRead()}
                >
                  <AppIcon name="doneAll" size={16} color={colors.primaryText} />
                  <Text style={styles.markAllText}>Mark all read</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.list}>
              {notifications.map((item) => {
                const unread = !readIdSet.has(item.id);
                const visual = getNotificationVisual(item, colors);
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${unread ? "Unread: " : ""}${item.title}. ${item.message}`}
                    onPress={() => void handlePress(item)}
                    style={({ pressed }) => pressed && styles.pressed}
                  >
                    <Card style={[styles.itemCard, unread && styles.itemCardUnread]}>
                      <View style={styles.itemRow}>
                        <View style={[styles.iconCircle, { backgroundColor: visual.iconBg }]}>
                          <AppIcon name={visual.icon} size={20} color={visual.iconColor} />
                        </View>
                        <View style={styles.itemCopy}>
                          <View style={styles.titleRow}>
                            <Text style={[styles.itemTitle, unread && styles.itemTitleUnread]}>
                              {item.title}
                            </Text>
                            {unread ? <View style={styles.unreadDot} /> : null}
                          </View>
                          <Text style={styles.itemMessage}>{item.message}</Text>
                          {item.timestamp ? (
                            <Text style={styles.itemTime}>
                              {formatDonationTimestamp(item.timestamp)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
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
      gap: 12,
      paddingBottom: 28,
    },
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      padding: 20,
    },
    toolbar: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 2,
    },
    summary: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    markAllBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.pill,
    },
    markAllText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primaryText,
    },
    list: {
      gap: 10,
    },
    itemCard: {
      paddingVertical: 14,
    },
    itemCardUnread: {
      borderColor: colors.accent,
      borderWidth: 1.5,
    },
    itemRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
    },
    iconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 1,
    },
    itemCopy: {
      flex: 1,
      gap: 3,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    itemTitle: {
      flex: 1,
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    itemTitleUnread: {
      fontWeight: "800",
    },
    unreadDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: colors.accent,
    },
    itemMessage: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 19,
    },
    itemTime: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 2,
    },
    pressed: {
      opacity: 0.85,
    },
  });
}
