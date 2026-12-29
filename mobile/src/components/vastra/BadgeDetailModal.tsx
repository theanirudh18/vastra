import { useMemo } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/vastra/Button";
import { HexBadge } from "@/components/vastra/HexBadge";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
import type { Badge } from "@/types/auth";
import { formatKg, getBadgeRemainingKg } from "@/utils/badges";
import { DEMO_REWARD_NOTICE, getBadgeModalMode } from "@/utils/rewards";

interface BadgeDetailModalProps {
  visible: boolean;
  badge: Badge | null;
  totalKg: number;
  claiming: boolean;
  error: string | null;
  onClaim: (badgeKey: string) => void;
  onViewRewards: () => void;
  onClose: () => void;
}

export function BadgeDetailModal({
  visible,
  badge,
  totalKg,
  claiming,
  error,
  onClaim,
  onViewRewards,
  onClose,
}: BadgeDetailModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (!badge) return null;

  const mode = getBadgeModalMode(badge);
  const neededKg = getBadgeRemainingKg(badge.min_kg, totalKg);
  const progressPct =
    badge.min_kg > 0 ? Math.min(100, Math.max(0, Math.round((totalKg / badge.min_kg) * 100))) : 100;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.badgeHeader}>
            <HexBadge
              badgeKey={badge.key}
              earned={badge.earned}
              size={112}
              highlighted={badge.earned}
            />
            <Text style={styles.title}>{badge.name}</Text>
            <Text style={styles.milestone}>{formatKg(badge.min_kg)} kg milestone</Text>
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {mode === "locked" ? (
            <View style={styles.lockedBox}>
              <Text style={styles.lockedTitle}>{formatKg(neededKg)} kg to go</Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
              </View>
              <Text style={styles.lockedHint}>
                Keep donating to unlock this badge and its demo reward.
              </Text>
            </View>
          ) : null}

          {mode === "claimable" ? (
            <View style={styles.rewardBox}>
              <View style={styles.demoPill}>
                <Text style={styles.demoPillText}>{DEMO_REWARD_NOTICE}</Text>
              </View>
              <Text style={styles.brandName}>{badge.reward?.brandName ?? "Demo Partner"}</Text>
              <Text style={styles.offerTitle}>
                {badge.reward?.offerTitle ?? "Badge milestone coupon"}
              </Text>
              <Text style={styles.rewardNote}>No points are deducted when you claim.</Text>
              <Button
                label="Claim reward"
                icon="gift"
                size="lg"
                loading={claiming}
                onPress={() => onClaim(badge.key)}
                style={styles.claimBtn}
              />
            </View>
          ) : null}

          {mode === "claimed" ? (
            <View style={styles.rewardBox}>
              <Text style={styles.claimedHeading}>Reward claimed</Text>
              <Text style={styles.brandName}>{badge.reward?.brandName ?? "Demo Partner"}</Text>
              <Text style={styles.offerTitle}>
                {badge.reward?.offerTitle ?? "Badge milestone coupon"}
              </Text>

              {badge.rewardCode ? (
                <View style={styles.codeBox}>
                  <Text style={styles.codeText} selectable>
                    {badge.rewardCode}
                  </Text>
                  <Text style={styles.codeDemoLabel}>{DEMO_REWARD_NOTICE}</Text>
                </View>
              ) : null}

              <Button
                label="View in My Rewards"
                variant="secondary"
                onPress={onViewRewards}
                style={styles.claimBtn}
              />
            </View>
          ) : null}

          <Button label="Close" variant="outline" disabled={claiming} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.56)",
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    sheet: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      gap: 14,
    },
    badgeHeader: {
      alignItems: "center",
      gap: 4,
    },
    title: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
      marginTop: 4,
    },
    milestone: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primaryText,
    },
    errorBox: {
      backgroundColor: colors.dangerSoft,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      padding: 10,
    },
    errorText: {
      fontSize: 13,
      color: colors.danger,
      textAlign: "center",
    },
    lockedBox: {
      backgroundColor: colors.surfaceMuted,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 8,
    },
    lockedTitle: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
    },
    progressTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.borderStrong,
      overflow: "hidden",
    },
    progressFill: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.primaryText,
    },
    lockedHint: {
      fontSize: 12,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 18,
    },
    rewardBox: {
      backgroundColor: colors.accentSoft,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.accentBorder,
      padding: 14,
      alignItems: "center",
      gap: 4,
    },
    demoPill: {
      backgroundColor: colors.surface,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.accentBorder,
      paddingHorizontal: 10,
      paddingVertical: 3,
      marginBottom: 4,
    },
    demoPillText: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.accentText,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    claimedHeading: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.primaryText,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 2,
    },
    brandName: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
    },
    offerTitle: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
    },
    rewardNote: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 4,
    },
    codeBox: {
      width: "100%",
      marginTop: 8,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radius.sm,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: colors.primaryText,
      backgroundColor: colors.surface,
      alignItems: "center",
      gap: 3,
    },
    codeText: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.text,
      letterSpacing: 1.2,
    },
    codeDemoLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.accentText,
    },
    claimBtn: {
      marginTop: 10,
    },
  });
}
