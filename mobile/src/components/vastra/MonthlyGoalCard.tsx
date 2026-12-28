import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { AppIcon } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
import { formatKg } from "@/utils/badges";
import {
  getKolkataMonthLabel,
  getMonthlyGoalProgress,
  MONTHLY_GOAL_MAX_KG,
  MONTHLY_GOAL_MIN_KG,
  validateMonthlyGoalInput,
} from "@/utils/monthlyGoal";

const RING_SIZE = 96;
const STROKE_WIDTH = 10;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface MonthlyGoalCardProps {
  donatedKg: number;
  goalKg: number;
  onSaveGoal: (kg: number) => Promise<void>;
  monthLabel?: string;
}

export function MonthlyGoalCard({
  donatedKg,
  goalKg,
  onSaveGoal,
  monthLabel = getKolkataMonthLabel(),
}: MonthlyGoalCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const progress = getMonthlyGoalProgress(donatedKg, goalKg);
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress.ratio);
  const ringColor = progress.reached ? colors.accent : colors.primaryText;

  const [modalVisible, setModalVisible] = useState(false);
  const [goalInput, setGoalInput] = useState(formatKg(goalKg));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function openModal() {
    setGoalInput(formatKg(goalKg));
    setError(null);
    setModalVisible(true);
  }

  function closeModal() {
    if (saving) return;
    setModalVisible(false);
    setError(null);
  }

  async function handleSave() {
    if (saving) return;
    const check = validateMonthlyGoalInput(goalInput);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSaveGoal(check.kg);
      setModalVisible(false);
    } catch {
      setError("Could not save your monthly goal. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.row}>
          <View
            style={styles.ringWrap}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Monthly goal progress: ${formatKg(progress.donatedKg)} of ${formatKg(progress.goalKg)} kilograms donated, ${progress.percent} percent`}
            accessibilityValue={{ min: 0, max: 100, now: progress.percent }}
          >
            <Svg width={RING_SIZE} height={RING_SIZE}>
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                stroke={colors.border}
                strokeWidth={STROKE_WIDTH}
                fill="none"
              />
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                stroke={ringColor}
                strokeWidth={STROKE_WIDTH}
                fill="none"
                strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                rotation={-90}
                origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
              />
            </Svg>
            <View style={styles.ringCenter} pointerEvents="none">
              <Text style={styles.ringValue}>{formatKg(progress.donatedKg)}</Text>
              <Text style={styles.ringUnit}>of {formatKg(progress.goalKg)} kg</Text>
            </View>
          </View>

          <View style={styles.copy}>
            <Text style={styles.kicker}>{monthLabel}</Text>
            <Text style={styles.title}>Monthly Goal</Text>

            {progress.reached ? (
              <View style={styles.statusRow}>
                <AppIcon name="checkCircle" size={16} color={colors.accentText} />
                <Text style={styles.reachedText}>Goal reached!</Text>
              </View>
            ) : (
              <Text style={styles.statusText}>
                {formatKg(progress.remainingKg)} kg to go ({progress.percent}%)
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit monthly donation goal"
              style={({ pressed }) => [styles.editButton, pressed && styles.editButtonPressed]}
              onPress={openModal}
            >
              <AppIcon name="edit" size={14} color={colors.primaryText} />
              <Text style={styles.editButtonText}>Edit goal</Text>
            </Pressable>
          </View>
        </View>
      </Card>

      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={closeModal}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Set Monthly Goal</Text>
            <Text style={styles.modalSubtitle}>
              Choose how many kg you aim to donate each month (saved on this phone for your
              account).
            </Text>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>
              Goal in kg ({MONTHLY_GOAL_MIN_KG}–{MONTHLY_GOAL_MAX_KG})
            </Text>
            <TextInput
              style={styles.input}
              value={goalInput}
              onChangeText={setGoalInput}
              keyboardType="decimal-pad"
              placeholder="10"
              placeholderTextColor={colors.textMuted}
              editable={!saving}
              autoFocus
            />

            <View style={styles.modalActions}>
              <Button
                label="Cancel"
                variant="outline"
                onPress={closeModal}
                disabled={saving}
                style={styles.modalButton}
              />
              <Button
                label="Save"
                variant="primary"
                onPress={() => void handleSave()}
                loading={saving}
                style={styles.modalButton}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      paddingVertical: 16,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    ringWrap: {
      width: RING_SIZE,
      height: RING_SIZE,
      justifyContent: "center",
      alignItems: "center",
    },
    ringCenter: {
      position: "absolute",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 8,
    },
    ringValue: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
    },
    ringUnit: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.textSecondary,
      marginTop: 1,
    },
    copy: {
      flex: 1,
      gap: 3,
    },
    kicker: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primaryText,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    title: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
    },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 2,
    },
    reachedText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.accentText,
    },
    statusText: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
    },
    editButton: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.primarySoft,
    },
    editButtonPressed: {
      opacity: 0.8,
    },
    editButtonText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primaryText,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.56)",
      justifyContent: "center",
      padding: 20,
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalTitle: {
      fontSize: 19,
      fontWeight: "800",
      color: colors.text,
    },
    modalSubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 6,
      marginBottom: 14,
      lineHeight: 19,
    },
    errorBox: {
      backgroundColor: colors.dangerSoft,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      padding: 10,
      marginBottom: 12,
    },
    errorText: {
      color: colors.danger,
      fontSize: 13,
      lineHeight: 18,
    },
    inputLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 11,
      fontSize: 16,
      color: colors.text,
      backgroundColor: colors.background,
      marginBottom: 16,
    },
    modalActions: {
      flexDirection: "row",
      gap: 10,
    },
    modalButton: {
      flex: 1,
    },
  });
}
