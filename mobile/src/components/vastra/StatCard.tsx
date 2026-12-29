import { useMemo } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import type { ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";

interface StatCardProps {
  value: string;
  label: string;
  accent?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function StatCard({ value, label, accent = false, style }: StatCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[styles.container, style]}>
      <Text style={[styles.value, accent && styles.valueAccent]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    value: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.primaryText,
    },
    valueAccent: {
      color: colors.accentText,
    },
    label: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.textSecondary,
      marginTop: 3,
      textAlign: "center",
      lineHeight: 14,
    },
  });
}
