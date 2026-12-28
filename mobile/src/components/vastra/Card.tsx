import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { cardShadow, colors, radius, spacing } from "@/constants/vastraTheme";

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}

export function Card({ children, style, padded = true }: CardProps) {
  return <View style={[styles.card, padded && styles.padded, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...cardShadow,
  },
  padded: {
    padding: spacing.lg,
  },
});
