import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { queryClient } from "@/lib/queryClient";
import { ApiError, createPickupRequest, fetchMyPickupsRequest } from "@/services/api";
import { getToken } from "@/services/token";
import {
  DEFAULT_PICKUP_LIMITS,
  getKolkataDateChipOptions,
  getKolkataToday,
  validatePickupInput,
} from "@/utils/pickup";

export default function NewPickupScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { logout } = useAuth();

  const limitsQuery = useQuery({
    queryKey: ["pickups"],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return fetchMyPickupsRequest(token);
    },
  });

  const minKg = limitsQuery.data?.minKg ?? DEFAULT_PICKUP_LIMITS.minKg;
  const maxKg = limitsQuery.data?.maxKg ?? DEFAULT_PICKUP_LIMITS.maxKg;

  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [estimatedKgRaw, setEstimatedKgRaw] = useState(String(minKg));
  const [preferredDate, setPreferredDate] = useState(() => getKolkataToday());
  const dateChips = useMemo(() => getKolkataDateChipOptions(), []);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (payload: {
      address: string;
      phone: string;
      estimatedKg: number;
      preferredDate: string;
      notes: string;
    }) => {
      const token = await getToken();
      if (!token) throw new ApiError("Authentication required", { status: 401 });
      return createPickupRequest(token, payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pickups"] });
      router.back();
    },
    onError: async (err) => {
      if (err instanceof ApiError && err.status === 401) {
        await logout();
        return;
      }
      setError(
        err instanceof Error ? err.message : "Could not submit pickup request. Please try again."
      );
    },
  });

  function handleSubmit() {
    if (mutation.isPending) return;
    setError(null);

    const check = validatePickupInput(
      { address, phone, estimatedKgRaw, preferredDate, notes },
      { minKg, maxKg }
    );
    if (!check.ok) {
      setError(check.error);
      return;
    }

    mutation.mutate({
      address: check.address,
      phone: check.phone,
      estimatedKg: check.estimatedKg,
      preferredDate: check.preferredDate,
      notes: check.notes,
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card>
            <Text style={styles.title}>Schedule a pickup</Text>
            <Text style={styles.subtitle}>
              For large donations ({minKg}–{maxKg} kg). Pickup requests do not award eco-points or
              badges.
            </Text>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Pickup address</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={address}
              onChangeText={setAddress}
              placeholder="Street, area, landmark"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={255}
              editable={!mutation.isPending}
            />

            <Text style={styles.label}>Phone number</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98765 43210"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              maxLength={30}
              editable={!mutation.isPending}
            />

            <Text style={styles.label}>
              Estimated weight in kg ({minKg}–{maxKg})
            </Text>
            <TextInput
              style={styles.input}
              value={estimatedKgRaw}
              onChangeText={setEstimatedKgRaw}
              placeholder={String(minKg)}
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              editable={!mutation.isPending}
            />

            <Text style={styles.label}>Preferred date (YYYY-MM-DD, IST)</Text>
            <View style={styles.dateChipsRow}>
              {dateChips.map((chip) => {
                const selected = preferredDate.trim() === chip.dateStr;
                return (
                  <Pressable
                    key={chip.dateStr}
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${chip.label} (${chip.dateStr})`}
                    disabled={mutation.isPending}
                    onPress={() => setPreferredDate(chip.dateStr)}
                    style={[styles.dateChip, selected && styles.dateChipActive]}
                  >
                    <Text style={[styles.dateChipText, selected && styles.dateChipTextActive]}>
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              style={styles.input}
              value={preferredDate}
              onChangeText={setPreferredDate}
              placeholder={getKolkataToday()}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              maxLength={10}
              editable={!mutation.isPending}
            />

            <Text style={styles.label}>Notes (optional)</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Gate instructions, landmark, timing"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={500}
              editable={!mutation.isPending}
            />

            <Button
              label="Submit Request"
              size="lg"
              loading={mutation.isPending}
              onPress={handleSubmit}
              style={styles.submitButton}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flex: {
      flex: 1,
    },
    content: {
      padding: 16,
      paddingBottom: 28,
    },
    title: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.text,
    },
    subtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 4,
      marginBottom: 16,
      lineHeight: 19,
    },
    errorBox: {
      backgroundColor: colors.dangerSoft,
      borderRadius: radius.sm,
      padding: 12,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
    },
    errorText: {
      color: colors.danger,
      fontSize: 14,
      lineHeight: 20,
    },
    label: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
      marginBottom: 6,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.text,
      backgroundColor: colors.background,
      marginBottom: 14,
    },
    multiline: {
      minHeight: 74,
      textAlignVertical: "top",
    },
    dateChipsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 10,
    },
    dateChip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
    },
    dateChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    dateChipText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.text,
    },
    dateChipTextActive: {
      color: colors.white,
    },
    submitButton: {
      marginTop: 6,
    },
  });
}
