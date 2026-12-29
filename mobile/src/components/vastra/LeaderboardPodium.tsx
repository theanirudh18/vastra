import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AppIcon } from "@/components/vastra/AppIcon";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
import { formatKg, getInitials } from "@/utils/badges";
import type { RankedDonor } from "@/utils/leaderboard";

interface LeaderboardPodiumProps {
  items: readonly RankedDonor[];
  currentUserId: number | null;
}

function getPedestalHeight(rank: number): number {
  if (rank === 1) return 84;
  if (rank === 2) return 60;
  return 44;
}

export function LeaderboardPodium({ items, currentUserId }: LeaderboardPodiumProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (items.length === 0) return null;

  const isSingle = items.length === 1;

  return (
    <View style={[styles.row, isSingle && styles.rowSingle]}>
      {items.map(({ entry, rank }) => {
        const isFirst = rank === 1;
        const isMe = currentUserId !== null && entry.id === currentUserId;
        const height = getPedestalHeight(rank);

        return (
          <View key={entry.id} style={[styles.slot, isSingle && styles.slotSingle]}>
            {isFirst ? (
              <View style={styles.crownWrap}>
                <AppIcon name="trophy" size={24} color={colors.accent} />
              </View>
            ) : (
              <View style={styles.crownWrap}>
                <AppIcon name="medal" size={20} color={rank === 2 ? "#9CA3AF" : "#D97706"} />
              </View>
            )}

            <View style={[styles.avatar, isFirst && styles.avatarFirst, isMe && styles.avatarMe]}>
              <Text style={[styles.avatarText, (isFirst || isMe) && styles.avatarTextLight]}>
                {getInitials(entry.name)}
              </Text>
            </View>

            <Text
              style={[styles.name, isMe && styles.nameMe]}
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {entry.name}
            </Text>

            {isMe ? (
              <View style={styles.youPill}>
                <Text style={styles.youPillText}>You</Text>
              </View>
            ) : (
              <View style={styles.youPlaceholder} />
            )}

            <Text style={styles.kg}>{formatKg(Number(entry.total_kg))} kg</Text>

            <View
              style={[
                styles.pedestal,
                { height },
                isFirst ? styles.pedestalFirst : styles.pedestalOther,
                isMe && styles.pedestalMe,
              ]}
            >
              <Text style={[styles.rankLabel, isFirst && styles.rankLabelFirst]}>#{rank}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "center",
      gap: 8,
      marginBottom: 16,
      paddingTop: 4,
    },
    rowSingle: {
      justifyContent: "center",
    },
    slot: {
      flex: 1,
      alignItems: "center",
      minWidth: 0,
    },
    slotSingle: {
      flex: 0,
      width: 148,
    },
    crownWrap: {
      height: 28,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 4,
    },
    avatar: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 2,
      borderColor: colors.borderStrong,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 6,
    },
    avatarFirst: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primary,
      borderColor: colors.accent,
      borderWidth: 3,
    },
    avatarMe: {
      borderColor: colors.accent,
      borderWidth: 3,
      backgroundColor: colors.primary,
    },
    avatarText: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.text,
    },
    avatarTextLight: {
      color: colors.white,
    },
    name: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
      textAlign: "center",
      minHeight: 34,
      paddingHorizontal: 2,
    },
    nameMe: {
      fontWeight: "800",
      color: colors.primaryText,
    },
    youPill: {
      backgroundColor: colors.accent,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.pill,
      marginTop: 2,
      marginBottom: 4,
    },
    youPillText: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.onAccent,
    },
    youPlaceholder: {
      height: 20,
      marginTop: 2,
      marginBottom: 4,
    },
    kg: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
      marginBottom: 6,
    },
    pedestal: {
      width: "100%",
      borderTopLeftRadius: radius.md,
      borderTopRightRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderBottomWidth: 0,
    },
    pedestalFirst: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    pedestalOther: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primarySoftBorder,
    },
    pedestalMe: {
      borderColor: colors.accent,
      borderWidth: 2,
      borderBottomWidth: 0,
    },
    rankLabel: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.primaryText,
    },
    rankLabelFirst: {
      fontSize: 22,
      color: colors.accentBright,
    },
  });
}
