import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { AppIcon } from "@/components/vastra/AppIcon";
import { HexBadge } from "@/components/vastra/HexBadge";
import type { ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
import type { Badge } from "@/types/auth";
import { formatKg } from "@/utils/badges";
import { getLatestUnlockedBadgeIndex } from "@/utils/rewards";

const SLOT_WIDTH = 104;
const FEATURED_SLOT_WIDTH = 128;
const SLOT_GAP = 10;

interface BadgeCarouselProps {
  badges: readonly Badge[];
  onSelectBadge: (badge: Badge) => void;
}

function FeaturedBadgeSlot({
  badge,
  onPress,
  styles,
  colors,
}: {
  badge: Badge;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
  colors: ThemeColors;
}) {
  const [scale] = useState(() => new Animated.Value(badge.earned ? 0.84 : 1));
  const [glowOpacity] = useState(() => new Animated.Value(badge.earned ? 0.45 : 0));

  useEffect(() => {
    if (!badge.earned) {
      scale.setValue(1);
      glowOpacity.setValue(0);
      return;
    }

    let active = true;
    let anim: Animated.CompositeAnimation | null = null;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!active) return;
        if (reduced) {
          scale.setValue(1);
          glowOpacity.setValue(0);
          return;
        }

        anim = Animated.parallel([
          Animated.spring(scale, {
            toValue: 1,
            friction: 5,
            tension: 110,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(glowOpacity, {
              toValue: 0.9,
              duration: 380,
              useNativeDriver: true,
            }),
            Animated.timing(glowOpacity, {
              toValue: 0,
              duration: 520,
              useNativeDriver: true,
            }),
          ]),
        ]);
        anim.start();
      })
      .catch(() => {
        scale.setValue(1);
        glowOpacity.setValue(0);
      });

    return () => {
      active = false;
      anim?.stop();
    };
  }, [badge.earned, badge.key, glowOpacity, scale]);

  const unclaimed = badge.earned && !badge.rewardClaimed;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${badge.name} badge, ${formatKg(badge.min_kg)} kg${
        badge.earned
          ? unclaimed
            ? ", unlocked, reward available to claim"
            : ", unlocked, reward claimed"
          : ", locked"
      }`}
      onPress={onPress}
      style={({ pressed }) => [styles.featuredSlot, pressed && styles.pressed]}
    >
      <Animated.View style={[styles.hexBox, { transform: [{ scale }] }]}>
        {badge.earned ? (
          <Animated.View
            style={[styles.pulseRing, { opacity: glowOpacity }]}
            pointerEvents="none"
          />
        ) : null}
        <HexBadge
          badgeKey={badge.key}
          earned={badge.earned}
          size={110}
          highlighted={badge.earned}
        />
        {unclaimed ? (
          <View style={styles.rewardDot}>
            <AppIcon name="gift" size={12} color={colors.onAccent} />
          </View>
        ) : null}
      </Animated.View>
      <Text style={styles.featuredName} numberOfLines={1} ellipsizeMode="tail">
        {badge.name}
      </Text>
      <Text style={styles.badgeKg}>{formatKg(badge.min_kg)} kg</Text>
    </Pressable>
  );
}

export function BadgeCarousel({ badges, onSelectBadge }: BadgeCarouselProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);

  const featuredIndex = useMemo(() => getLatestUnlockedBadgeIndex(badges), [badges]);
  const hasUnlocked = badges.some((b) => b.earned);

  const sidePadding = Math.max(
    12,
    viewportWidth > 0 ? (viewportWidth - FEATURED_SLOT_WIDTH) / 2 : 16
  );

  useEffect(() => {
    if (viewportWidth <= 0 || badges.length === 0) return;

    let offsetX = 0;
    for (let i = 0; i < featuredIndex; i++) {
      offsetX += (i === featuredIndex ? FEATURED_SLOT_WIDTH : SLOT_WIDTH) + SLOT_GAP;
    }

    const id = setTimeout(() => {
      scrollRef.current?.scrollTo({ x: Math.max(0, offsetX), animated: false });
    }, 0);
    return () => clearTimeout(id);
  }, [badges.length, featuredIndex, viewportWidth]);

  function handleLayout(event: LayoutChangeEvent) {
    setViewportWidth(event.nativeEvent.layout.width);
  }

  return (
    <View onLayout={handleLayout}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingHorizontal: sidePadding }]}
      >
        {badges.map((badge, index) => {
          const isFeatured = hasUnlocked && index === featuredIndex;
          if (isFeatured) {
            return (
              <FeaturedBadgeSlot
                key={badge.key}
                badge={badge}
                onPress={() => onSelectBadge(badge)}
                styles={styles}
                colors={colors}
              />
            );
          }

          const unclaimed = badge.earned && !badge.rewardClaimed;
          return (
            <Pressable
              key={badge.key}
              accessibilityRole="button"
              accessibilityLabel={`${badge.name} badge, ${formatKg(badge.min_kg)} kg${
                badge.earned
                  ? unclaimed
                    ? ", unlocked, reward available to claim"
                    : ", unlocked, reward claimed"
                  : ", locked"
              }`}
              onPress={() => onSelectBadge(badge)}
              style={({ pressed }) => [styles.slot, pressed && styles.pressed]}
            >
              <View style={styles.hexBoxSmall}>
                <HexBadge badgeKey={badge.key} earned={badge.earned} size={80} />
                {unclaimed ? (
                  <View style={styles.rewardDotSmall}>
                    <AppIcon name="gift" size={11} color={colors.onAccent} />
                  </View>
                ) : null}
              </View>
              <Text
                style={[styles.slotName, !badge.earned && styles.slotNameLocked]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {badge.name}
              </Text>
              <Text style={styles.badgeKg}>{formatKg(badge.min_kg)} kg</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={styles.hintText}>Tap a badge to view progress or claim its demo reward</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    scrollContent: {
      alignItems: "center",
      gap: SLOT_GAP,
      paddingVertical: 10,
    },
    slot: {
      width: SLOT_WIDTH,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 6,
    },
    featuredSlot: {
      width: FEATURED_SLOT_WIDTH,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 2,
    },
    hexBox: {
      width: 110,
      height: 110,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      marginBottom: 8,
    },
    hexBoxSmall: {
      width: 80,
      height: 80,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      marginBottom: 8,
    },
    pulseRing: {
      position: "absolute",
      width: 114,
      height: 114,
      borderRadius: 57,
      borderWidth: 2,
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    rewardDot: {
      position: "absolute",
      top: 2,
      right: 4,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.accent,
      borderWidth: 2,
      borderColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    rewardDotSmall: {
      position: "absolute",
      top: 0,
      right: 2,
      width: 21,
      height: 21,
      borderRadius: 11,
      backgroundColor: colors.accent,
      borderWidth: 2,
      borderColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    featuredName: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
    },
    slotName: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
      textAlign: "center",
    },
    slotNameLocked: {
      color: colors.textSecondary,
    },
    badgeKg: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 2,
    },
    hintText: {
      fontSize: 12,
      color: colors.textMuted,
      textAlign: "center",
      marginTop: 4,
    },
    pressed: {
      opacity: 0.82,
    },
  });
}
