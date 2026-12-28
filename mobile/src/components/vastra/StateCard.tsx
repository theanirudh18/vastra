import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AppIcon, type AppIconName } from "@/components/vastra/AppIcon";
import { Button, type ButtonVariant } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import type { ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";

interface StateCardProps {
  icon: AppIconName;
  title: string;
  message: string;
  actionLabel?: string;
  actionIcon?: AppIconName;
  actionVariant?: ButtonVariant;
  onAction?: () => void;
  secondaryAction?: React.ReactNode;
  tone?: "neutral" | "error";
  bare?: boolean;
}

export function StateCard({
  icon,
  title,
  message,
  actionLabel,
  actionIcon,
  actionVariant = "primary",
  onAction,
  secondaryAction,
  tone = "neutral",
  bare = false,
}: StateCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const iconBg = tone === "error" ? colors.dangerSoft : colors.primarySoft;
  const iconColor = tone === "error" ? colors.danger : colors.primaryText;

  const content = (
    <View style={styles.inner}>
      <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
        <AppIcon name={icon} size={26} color={iconColor} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          icon={actionIcon}
          variant={actionVariant}
          onPress={onAction}
          style={styles.button}
        />
      ) : null}
      {secondaryAction}
    </View>
  );

  if (bare) return content;

  return <Card style={styles.card}>{content}</Card>;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      width: "100%",
      maxWidth: 400,
    },
    inner: {
      alignItems: "center",
      paddingVertical: 6,
    },
    iconCircle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    title: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      textAlign: "center",
      marginBottom: 6,
    },
    message: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
    },
    button: {
      marginTop: 16,
    },
  });
}
