import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "@/components/vastra/AppIcon";
import { colors } from "@/constants/vastraTheme";
import { useNotifications } from "@/hooks/useNotifications";

export function NotificationBellButton() {
  const router = useRouter();
  const { unreadCount } = useNotifications();

  const badgeText = unreadCount > 9 ? "9+" : String(unreadCount);
  const accessibilityLabel =
    unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      onPress={() => router.push("/(app)/notifications")}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <AppIcon name="bell" size={22} color={colors.white} />
      {unreadCount > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badgeText}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    marginRight: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  pressed: {
    opacity: 0.78,
  },
  badge: {
    position: "absolute",
    top: -3,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent,
    borderWidth: 1.5,
    borderColor: colors.primary,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.text,
    lineHeight: 12,
  },
});
