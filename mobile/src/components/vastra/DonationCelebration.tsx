import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon, getBadgeIconName } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { StatCard } from "@/components/vastra/StatCard";
import { colors as brandColors, radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
import type { ScanBadge, ScanResponse } from "@/schemas/api";
import { formatKg } from "@/utils/badges";

interface ConfettiPieceSpec {
  id: number;
  leftPercent: number;
  color: string;
  size: number;
  driftX: number;
  fallDistance: number;
  delay: number;
  spinDeg: number;
}

const CONFETTI_COLORS = [
  brandColors.primary,
  brandColors.accent,
  brandColors.accentBright,
  "#22A35A",
  brandColors.primaryMint,
];

const CONFETTI_PIECES: readonly ConfettiPieceSpec[] = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  leftPercent: 4 + ((i * 19) % 92),
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  size: i % 3 === 0 ? 10 : 7,
  driftX: (i % 2 === 0 ? 1 : -1) * (16 + (i % 5) * 10),
  fallDistance: 240 + (i % 4) * 55,
  delay: (i % 6) * 60,
  spinDeg: (i % 2 === 0 ? 1 : -1) * (240 + (i % 3) * 120),
}));

function ConfettiLayer({ active }: { active: boolean }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!active) return;
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 1450,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [active, progress]);

  if (!active) return null;

  return (
    <View style={styles.confettiOverlay} pointerEvents="none">
      {CONFETTI_PIECES.map((piece) => {
        const startRatio = piece.delay / 1450;
        const translateY = progress.interpolate({
          inputRange: [0, startRatio, 1],
          outputRange: [-24, -24, piece.fallDistance],
          extrapolate: "clamp",
        });
        const translateX = progress.interpolate({
          inputRange: [0, startRatio, 1],
          outputRange: [0, 0, piece.driftX],
          extrapolate: "clamp",
        });
        const opacity = progress.interpolate({
          inputRange: [0, startRatio, 0.72, 1],
          outputRange: [0, 1, 1, 0],
          extrapolate: "clamp",
        });
        const rotate = progress.interpolate({
          inputRange: [0, 1],
          outputRange: ["0deg", `${piece.spinDeg}deg`],
        });

        return (
          <Animated.View
            key={piece.id}
            style={[
              styles.confettiPiece,
              {
                left: `${piece.leftPercent}%`,
                width: piece.size,
                height: piece.size * 1.35,
                backgroundColor: piece.color,
                opacity,
                transform: [{ translateX }, { translateY }, { rotate }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

function PopInBadge({
  badge,
  index,
  reduceMotion,
}: {
  badge: ScanBadge;
  index: number;
  reduceMotion: boolean;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [scale] = useState(() => new Animated.Value(reduceMotion ? 1 : 0.45));
  const [opacity] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) {
      scale.setValue(1);
      opacity.setValue(1);
      return;
    }

    const anim = Animated.sequence([
      Animated.delay(260 + index * 140),
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          friction: 5,
          tension: 120,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [index, opacity, reduceMotion, scale]);

  return (
    <Animated.View style={[styles.badgeRow, { opacity, transform: [{ scale }] }]}>
      <View style={styles.badgeIconCircle}>
        <AppIcon name={getBadgeIconName(badge.key)} size={18} color={colors.primaryText} />
      </View>
      <View style={styles.badgeTextWrap}>
        <Text style={styles.badgeName}>{badge.name}</Text>
        <Text style={styles.badgeMeta}>{formatKg(badge.min_kg)} kg milestone</Text>
      </View>
    </Animated.View>
  );
}

interface DonationCelebrationProps {
  binName: string;
  binCode: string;
  result: ScanResponse;
  onGoHome: () => void;
  onScanAnother: () => void;
}

function DonationCelebrationContent({
  binName,
  binCode,
  result,
  reduceMotion,
  onGoHome,
  onScanAnother,
}: DonationCelebrationProps & { reduceMotion: boolean }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const targetPoints = Math.max(0, Math.round(result.awardedPoints));
  const [displayPoints, setDisplayPoints] = useState(reduceMotion ? targetPoints : 0);
  const [checkScale] = useState(() => new Animated.Value(reduceMotion ? 1 : 0.6));

  useEffect(() => {
    if (reduceMotion) return;

    const spring = Animated.spring(checkScale, {
      toValue: 1,
      friction: 5,
      tension: 110,
      useNativeDriver: true,
    });
    spring.start();

    const durationMs = 700;
    const steps = 20;
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      const ratio = Math.min(1, step / steps);
      const eased = 1 - Math.pow(1 - ratio, 3);
      setDisplayPoints(Math.round(targetPoints * eased));
      if (ratio >= 1) {
        clearInterval(timer);
      }
    }, durationMs / steps);

    return () => {
      spring.stop();
      clearInterval(timer);
    };
  }, [checkScale, reduceMotion, targetPoints]);

  return (
    <View style={styles.wrapper}>
      <ConfettiLayer active={!reduceMotion} />

      <Card style={styles.card}>
        <Animated.View style={[styles.successIconWrap, { transform: [{ scale: checkScale }] }]}>
          <View style={styles.successCircle}>
            <AppIcon name="checkCircle" size={44} color={colors.primaryText} />
          </View>
        </Animated.View>

        <Text style={styles.title}>Donation recorded!</Text>
        <Text style={styles.subtitle}>
          Confirmed at {binName} ({binCode}).
        </Text>

        <View style={styles.statsRow}>
          <StatCard value={`+${displayPoints}`} label="Points earned" accent />
          <StatCard value={formatKg(Number(result.totalKg))} label="Total kg" />
        </View>

        {result.newBadges.length > 0 ? (
          <View style={styles.badgesBox}>
            <Text style={styles.badgesTitle}>
              {result.newBadges.length === 1 ? "New badge unlocked!" : "New badges unlocked!"}
            </Text>
            {result.newBadges.map((badge, idx) => (
              <PopInBadge key={badge.key} badge={badge} index={idx} reduceMotion={reduceMotion} />
            ))}
          </View>
        ) : null}

        <Button label="Back to Home" size="lg" onPress={onGoHome} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan another bin"
          style={styles.secondaryLink}
          onPress={onScanAnother}
        >
          <Text style={styles.secondaryLinkText}>Scan Another Bin</Text>
        </Pressable>
      </Card>
    </View>
  );
}

export function DonationCelebration(props: DonationCelebrationProps) {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (active) setReduceMotion(reduced);
      })
      .catch(() => {
        if (active) setReduceMotion(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (reduceMotion === null) {
    return null;
  }

  return <DonationCelebrationContent {...props} reduceMotion={reduceMotion} />;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrapper: {
      width: "100%",
      maxWidth: 400,
      position: "relative",
    },
    confettiOverlay: {
      position: "absolute",
      top: -40,
      left: 0,
      right: 0,
      height: 360,
      zIndex: 10,
      overflow: "visible",
    },
    confettiPiece: {
      position: "absolute",
      top: 0,
      borderRadius: 2,
    },
    card: {
      width: "100%",
      zIndex: 1,
    },
    successIconWrap: {
      alignItems: "center",
      marginBottom: 10,
    },
    successCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
    },
    subtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      marginTop: 6,
      marginBottom: 18,
      lineHeight: 20,
    },
    statsRow: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 16,
    },
    badgesBox: {
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accentBorder,
      borderRadius: radius.md,
      padding: 12,
      marginBottom: 16,
      gap: 8,
    },
    badgesTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.accentText,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    badgeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: radius.sm,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.accentBorder,
    },
    badgeIconCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeTextWrap: {
      flex: 1,
    },
    badgeName: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    badgeMeta: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    secondaryLink: {
      marginTop: 14,
      paddingVertical: 8,
      alignItems: "center",
    },
    secondaryLinkText: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: "600",
    },
  });
}
