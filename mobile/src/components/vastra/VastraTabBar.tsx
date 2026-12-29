import { useMemo, type ComponentProps } from "react";
import type { Tabs } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon, type AppIconName } from "@/components/vastra/AppIcon";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const TAB_CONFIG: Record<string, { label: string; icon: AppIconName }> = {
  index: { label: "Home", icon: "home" },
  bins: { label: "Bins", icon: "map" },
  scan: { label: "Scan", icon: "scan" },
  impact: { label: "Impact", icon: "trophy" },
  profile: { label: "Profile", icon: "profile" },
};

export function VastraTabBar({ state, descriptors, emitter, navigateToTab, insets }: TabBarProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  return (
    <View style={styles.outerWrap}>
      <View
        style={[
          styles.bar,
          {
            paddingBottom: Math.max(insets.bottom, 8),
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const config = TAB_CONFIG[route.name] ?? {
            label: options.title ?? route.name,
            icon: "home" as const,
          };
          const isScan = route.name === "scan";

          function onPress() {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          }

          function onLongPress() {
            emitter.emit({
              type: "tabLongPress",
              target: route.key,
            });
          }

          if (isScan) {
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel="Scan bin QR code"
                onPress={onPress}
                onLongPress={onLongPress}
                style={({ pressed }) => [styles.scanSlot, pressed && styles.pressed]}
              >
                <View style={[styles.scanHalo, isFocused && styles.scanHaloActive]}>
                  <View style={[styles.scanCircle, isFocused && styles.scanCircleActive]}>
                    <AppIcon name={config.icon} size={27} color={colors.white} />
                  </View>
                </View>
                <Text style={[styles.label, styles.scanLabel, isFocused && styles.labelActive]}>
                  {config.label}
                </Text>
              </Pressable>
            );
          }

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? config.label}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [styles.tabSlot, pressed && styles.pressed]}
            >
              <View style={[styles.iconPill, isFocused && styles.iconPillActive]}>
                <AppIcon
                  name={config.icon}
                  size={21}
                  color={isFocused ? colors.primaryText : colors.textMuted}
                />
              </View>
              <Text style={[styles.label, isFocused && styles.labelActive]}>{config.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  const barBorderColor = isDark ? "#2E6A46" : "#5E8B6E";

  return StyleSheet.create({
    outerWrap: {
      backgroundColor: colors.background,
      paddingTop: 20,
    },
    bar: {
      flexDirection: "row",
      alignItems: "flex-end",
      backgroundColor: colors.surface,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      borderTopWidth: 2,
      borderLeftWidth: 1.5,
      borderRightWidth: 1.5,
      borderColor: barBorderColor,
      paddingTop: 8,
      paddingHorizontal: 6,
      shadowColor: "#000000",
      shadowOpacity: 0.14,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: -4 },
      elevation: 12,
    },
    tabSlot: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
      paddingVertical: 2,
    },
    iconPill: {
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    iconPillActive: {
      backgroundColor: colors.primarySoft,
    },
    label: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.textMuted,
    },
    labelActive: {
      fontWeight: "800",
      color: colors.primaryText,
    },
    scanSlot: {
      flex: 1,
      alignItems: "center",
      justifyContent: "flex-end",
      paddingBottom: 2,
    },
    scanHalo: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.surface,
      borderWidth: 2,
      borderColor: barBorderColor,
      alignItems: "center",
      justifyContent: "center",
      marginTop: -28,
      marginBottom: 2,
      shadowColor: "#000000",
      shadowOpacity: 0.28,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 10,
    },
    scanHaloActive: {
      borderColor: colors.accent,
      borderWidth: 2.5,
    },
    scanCircle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    scanCircleActive: {
      backgroundColor: colors.primaryPressed,
    },
    scanLabel: {
      color: colors.text,
      fontWeight: "700",
    },
    pressed: {
      opacity: 0.85,
    },
  });
}
