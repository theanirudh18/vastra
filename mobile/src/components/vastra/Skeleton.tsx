import { useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Card } from "@/components/vastra/Card";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";

interface SkeletonBlockProps {
  width?: DimensionValue;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonBlock({
  width = "100%",
  height,
  borderRadius = radius.sm,
  style,
}: SkeletonBlockProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [opacity] = useState(() => new Animated.Value(0.6));

  useEffect(() => {
    let active = true;
    let loop: Animated.CompositeAnimation | null = null;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!active || reduced) {
          opacity.setValue(0.75);
          return;
        }
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0.45, duration: 650, useNativeDriver: true }),
          ])
        );
        loop.start();
      })
      .catch(() => {
        opacity.setValue(0.75);
      });

    return () => {
      active = false;
      loop?.stop();
    };
  }, [opacity]);

  return (
    <Animated.View
      accessibilityRole="none"
      style={[styles.block, { width, height, borderRadius, opacity }, style]}
    />
  );
}

export function SkeletonStatRow() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.statRow}>
      <Card style={styles.statCard}>
        <SkeletonBlock width="55%" height={22} />
        <SkeletonBlock width="75%" height={12} style={styles.mt8} />
      </Card>
      <Card style={styles.statCard}>
        <SkeletonBlock width="55%" height={22} />
        <SkeletonBlock width="75%" height={12} style={styles.mt8} />
      </Card>
      <Card style={styles.statCard}>
        <SkeletonBlock width="55%" height={22} />
        <SkeletonBlock width="75%" height={12} style={styles.mt8} />
      </Card>
    </View>
  );
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Card>
      <SkeletonBlock width="45%" height={18} />
      {Array.from({ length: lines }).map((_, idx) => (
        <SkeletonBlock
          key={idx}
          width={idx === lines - 1 ? "65%" : "100%"}
          height={13}
          style={styles.mt10}
        />
      ))}
    </Card>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    block: {
      backgroundColor: colors.skeleton,
    },
    statRow: {
      flexDirection: "row",
      gap: 8,
    },
    statCard: {
      flex: 1,
      paddingVertical: 14,
      paddingHorizontal: 10,
      alignItems: "center",
      backgroundColor: colors.surfaceMuted,
    },
    mt8: {
      marginTop: 8,
    },
    mt10: {
      marginTop: 10,
    },
  });
}
