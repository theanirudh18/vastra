import { useMemo } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
import type { Donation } from "@/schemas/api";
import { formatKg } from "@/utils/badges";
import { calculateDonationEstimates, formatDonationTimestamp } from "@/utils/history";

interface DonationReceiptModalProps {
  visible: boolean;
  donation: Donation | null;
  binLabel: string;
  onClose: () => void;
}

export function DonationReceiptModal({
  visible,
  donation,
  binLabel,
  onClose,
}: DonationReceiptModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const estimates = donation
    ? calculateDonationEstimates(donation.items, Number(donation.weight_kg))
    : null;

  return (
    <Modal
      visible={visible && donation !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        {donation && estimates ? (
          <View style={styles.receiptCard}>
            <View style={styles.header}>
              <View style={styles.checkCircle}>
                <AppIcon name="verified" size={30} color={colors.primaryText} />
              </View>
              <Text style={styles.title}>Donation Receipt</Text>
              <Text style={styles.receiptId}>Receipt #{donation.id}</Text>
            </View>

            <View style={styles.dashedDivider} />

            <View style={styles.rows}>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Bin</Text>
                <Text style={styles.rowValue} numberOfLines={2}>
                  {binLabel}
                </Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>Date (IST)</Text>
                <Text style={styles.rowValue}>{formatDonationTimestamp(donation.created_at)}</Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>Items donated</Text>
                <Text style={styles.rowValue}>
                  {donation.items} {donation.items === 1 ? "item" : "items"}
                </Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>Verified weight</Text>
                <Text style={styles.rowValue}>{formatKg(Number(donation.weight_kg))} kg</Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>Points earned</Text>
                <Text style={styles.pointsValue}>+{donation.points_earned} pts</Text>
              </View>
            </View>

            <View style={styles.estimatesBox}>
              <Text style={styles.estimatesTitle}>Estimated Impact</Text>
              <View style={styles.estimateRow}>
                <Text style={styles.estimateLabel}>CO₂ saved (estimated)</Text>
                <Text style={styles.estimateValue}>{formatKg(estimates.estimatedCo2Kg)} kg</Text>
              </View>
              <View style={styles.estimateRow}>
                <Text style={styles.estimateLabel}>Families helped (estimated)</Text>
                <Text style={styles.estimateValue}>{estimates.estimatedFamiliesHelped}</Text>
              </View>
              <Text style={styles.footnote}>
                Estimates calculated at 20 kg CO₂ per kg and floor(items ÷ 2).
              </Text>
            </View>

            <Button label="Close" size="lg" onPress={onClose} />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.58)",
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    receiptCard: {
      width: "100%",
      maxWidth: 390,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      gap: 16,
    },
    header: {
      alignItems: "center",
      gap: 4,
    },
    checkCircle: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },
    title: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
    },
    receiptId: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textMuted,
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    dashedDivider: {
      borderTopWidth: 1.5,
      borderStyle: "dashed",
      borderColor: colors.borderStrong,
    },
    rows: {
      gap: 10,
    },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 12,
    },
    rowLabel: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    rowValue: {
      flex: 1,
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
      textAlign: "right",
    },
    pointsValue: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.accentText,
      textAlign: "right",
    },
    estimatesBox: {
      backgroundColor: colors.accentSoft,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.accentBorder,
      padding: 12,
      gap: 6,
    },
    estimatesTitle: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.accentText,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    estimateRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
    },
    estimateLabel: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    estimateValue: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },
    footnote: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 2,
      lineHeight: 15,
    },
  });
}
