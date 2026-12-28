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
import { colors, radius } from "@/constants/vastraTheme";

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
  const isDisabled = disabled || loading;

  const contentColor =
    variant === "primary"
      ? colors.white
      : variant === "accent"
        ? colors.text
        : variant === "danger"
          ? colors.danger
          : colors.primary;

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
        variantStyles[variant],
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
          <Text style={[styles.textBase, variantTextStyles[variant], textStyle]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
});

const variantStyles = StyleSheet.create({
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  accent: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  secondary: {
    backgroundColor: colors.primarySoft,
    borderColor: "#C6DEC9",
  },
  outline: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
  },
  danger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
});

const variantTextStyles = StyleSheet.create({
  primary: {
    color: colors.white,
  },
  accent: {
    color: colors.text,
  },
  secondary: {
    color: colors.primary,
  },
  outline: {
    color: colors.primary,
  },
  danger: {
    color: colors.danger,
  },
});
