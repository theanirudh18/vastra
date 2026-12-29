import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { AppIcon, type AppIconName } from "@/components/vastra/AppIcon";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";

export type ButtonVariant = "primary" | "accent" | "secondary" | "outline" | "danger";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: AppIconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  size?: "md" | "lg";
  accessibilityLabel?: string;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  loading = false,
  disabled = false,
  style,
  textStyle,
  size = "md",
  accessibilityLabel,
}: ButtonProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isDisabled = disabled || loading;

  const contentColor =
    variant === "primary"
      ? colors.white
      : variant === "accent"
        ? colors.onAccent
        : variant === "danger"
          ? colors.danger
          : colors.primaryText;

  const variantStyle =
    variant === "primary"
      ? styles.vPrimary
      : variant === "accent"
        ? styles.vAccent
        : variant === "secondary"
          ? styles.vSecondary
          : variant === "outline"
            ? styles.vOutline
            : styles.vDanger;

  const variantTextStyle =
    variant === "primary"
      ? styles.tPrimary
      : variant === "accent"
        ? styles.tAccent
        : variant === "danger"
          ? styles.tDanger
          : styles.tPrimaryText;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        size === "lg" ? styles.lg : styles.md,
        variantStyle,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={contentColor} />
      ) : (
        <View style={styles.contentRow}>
          {icon ? (
            <AppIcon name={icon} size={size === "lg" ? 20 : 18} color={contentColor} />
          ) : null}
          <Text style={[styles.textBase, variantTextStyle, textStyle]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    base: {
      width: "100%",
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: "transparent",
    },
    md: {
      paddingVertical: 13,
      paddingHorizontal: 16,
      minHeight: 48,
    },
    lg: {
      paddingVertical: 16,
      paddingHorizontal: 18,
      minHeight: 54,
    },
    contentRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    pressed: {
      opacity: 0.88,
    },
    disabled: {
      opacity: 0.55,
    },
    textBase: {
      fontSize: 15,
      fontWeight: "700",
      textAlign: "center",
    },
    vPrimary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    vAccent: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    vSecondary: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primarySoftBorder,
    },
    vOutline: {
      backgroundColor: colors.surface,
      borderColor: colors.primaryText,
    },
    vDanger: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.dangerBorder,
    },
    tPrimary: {
      color: colors.white,
    },
    tAccent: {
      color: colors.onAccent,
    },
    tPrimaryText: {
      color: colors.primaryText,
    },
    tDanger: {
      color: colors.danger,
    },
  });
}
