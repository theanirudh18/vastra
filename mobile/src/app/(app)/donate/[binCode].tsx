import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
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
import { useAuth } from "@/context/AuthContext";
import { queryClient } from "@/lib/queryClient";
import type { ScanResponse } from "@/schemas/api";
import { ApiError, fetchBinByCodeRequest, submitScanRequest } from "@/services/api";
import { getToken } from "@/services/token";
import { DONATION_LIMITS, validateDonationInput } from "@/utils/donation";

export default function DonateScreen() {
  const router = useRouter();
  const { refreshProfile, logout } = useAuth();
  const { binCode } = useLocalSearchParams<{ binCode?: string }>();

  const [itemsInput, setItemsInput] = useState("1");
  const [kgInput, setKgInput] = useState("1");
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResponse | null>(null);

  const {
    data: bin,
    isLoading: loadingBin,
    error: binQueryError,
    refetch: refetchBin,
  } = useQuery({
    queryKey: ["bin", binCode],
    queryFn: () => fetchBinByCodeRequest(binCode!),
    enabled: Boolean(binCode),
  });

  const scanMutation = useMutation({
    mutationFn: async (payload: { binCode: string; items: number; kg: number }) => {
      const token = await getToken();
      if (!token) {
        throw new ApiError("Authentication required", { status: 401 });
      }
      return submitScanRequest(token, payload);
    },
    onSuccess: async (data) => {
      setFormError(null);
      setResult(data);
      await Promise.all([
        refreshProfile(),
        queryClient.invalidateQueries({ queryKey: ["me"] }),
        queryClient.invalidateQueries({ queryKey: ["leaderboard"] }),
        queryClient.invalidateQueries({ queryKey: ["impact"] }),
      ]);
    },
    onError: async (err) => {
      if (err instanceof ApiError && err.status === 401) {
        await logout();
        return;
      }

      if (err instanceof ApiError && err.status === 429) {
        if (err.reason === "cooldown" && err.retryAfterSeconds !== null) {
          const minutes = Math.ceil(err.retryAfterSeconds / 60);
          setFormError(
            `Cooldown active for this bin. Please wait ${minutes} minute(s) before donating here again.`
          );
          return;
        }
        if (err.reason === "daily_limit") {
          setFormError(err.message);
          return;
        }
      }

      setFormError(
        err instanceof Error ? err.message : "Donation failed. Please check your connection."
      );
    },
  });

  function handleSubmit() {
    if (scanMutation.isPending || !bin) return;
    setFormError(null);

    const check = validateDonationInput(itemsInput, kgInput);
    if (!check.ok) {
      setFormError(check.error);
      return;
    }

    scanMutation.mutate({
      binCode: bin.bin_code,
      items: check.items,
      kg: check.kg,
    });
  }

  if (loadingBin) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <ActivityIndicator size="large" color="#1f9d73" />
        <Text style={styles.loadingText}>Verifying bin...</Text>
      </SafeAreaView>
    );
  }

  if (binQueryError || !bin) {
    const message = !binCode
      ? "Missing bin code."
      : binQueryError instanceof ApiError && binQueryError.status === 404
        ? `No ClothCycle bin matches code "${binCode}".`
        : binQueryError instanceof Error
          ? binQueryError.message
          : "Can't reach server. Check your Wi-Fi connection and try again.";

    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <View style={styles.card}>
          <Text style={styles.errorTitle}>Bin verification failed</Text>
          <Text style={styles.subtitleCenter}>{message}</Text>
          <Pressable style={styles.primaryButton} onPress={() => void refetchBin()}>
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
            <Text style={styles.secondaryButtonText}>Back to Scanner</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (result) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <View style={styles.card}>
          <Text style={styles.successIcon}>✅</Text>
          <Text style={styles.titleCenter}>Donation recorded!</Text>
          <Text style={styles.subtitleCenter}>
            Thank you for donating at {bin.name} ({bin.bin_code}).
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>+{result.awardedPoints}</Text>
              <Text style={styles.statLabel}>Points earned</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{Number(result.totalKg).toFixed(2)}</Text>
              <Text style={styles.statLabel}>Total kg</Text>
            </View>
          </View>

          {result.newBadges.length > 0 ? (
            <View style={styles.badgesBox}>
              <Text style={styles.badgesTitle}>New badge(s) unlocked!</Text>
              {result.newBadges.map((badge) => (
                <Text key={badge.key} style={styles.badgeItem}>
                  {badge.icon} {badge.name} ({badge.min_kg} kg)
                </Text>
              ))}
            </View>
          ) : null}

          <Pressable style={styles.primaryButton} onPress={() => router.replace("/(app)/(tabs)")}>
            <Text style={styles.primaryButtonText}>Back to Home</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
            <Text style={styles.secondaryButtonText}>Scan Another Bin</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.codeBadge}>{bin.bin_code}</Text>
            <Text style={styles.title}>{bin.name}</Text>
            <Text style={styles.address}>{bin.address}</Text>

            {formError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>
              Items ({DONATION_LIMITS.minItems}–{DONATION_LIMITS.maxItems})
            </Text>
            <TextInput
              style={styles.input}
              value={itemsInput}
              onChangeText={setItemsInput}
              keyboardType="number-pad"
              placeholder="1"
              placeholderTextColor="#8ea098"
              editable={!scanMutation.isPending}
            />

            <Text style={styles.label}>
              Weight in kg ({DONATION_LIMITS.minKg}–{DONATION_LIMITS.maxKg})
            </Text>
            <TextInput
              style={styles.input}
              value={kgInput}
              onChangeText={setKgInput}
              keyboardType="decimal-pad"
              placeholder="1.0"
              placeholderTextColor="#8ea098"
              editable={!scanMutation.isPending}
            />

            <Pressable
              style={[styles.primaryButton, scanMutation.isPending && styles.buttonDisabled]}
              disabled={scanMutation.isPending}
              onPress={handleSubmit}
            >
              {scanMutation.isPending ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryButtonText}>Submit Donation</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#f3faf7",
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f3faf7",
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: "#4a5d55",
  },
  card: {
    width: "100%",
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: "#dceae4",
  },
  codeBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#e6f5ee",
    color: "#187a59",
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#11221b",
  },
  titleCenter: {
    fontSize: 22,
    fontWeight: "700",
    color: "#11221b",
    textAlign: "center",
  },
  address: {
    fontSize: 14,
    color: "#556860",
    marginTop: 4,
    marginBottom: 18,
    lineHeight: 20,
  },
  subtitleCenter: {
    fontSize: 14,
    color: "#556860",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 20,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#11221b",
    textAlign: "center",
  },
  errorBox: {
    backgroundColor: "#fdecec",
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#f5c2c2",
  },
  errorText: {
    color: "#a52828",
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1e332b",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#cde0d8",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#11221b",
    backgroundColor: "#fbfefd",
    marginBottom: 14,
  },
  primaryButton: {
    marginTop: 6,
    width: "100%",
    backgroundColor: "#1f9d73",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    marginTop: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#4a5d55",
    fontSize: 14,
    fontWeight: "600",
  },
  successIcon: {
    fontSize: 42,
    textAlign: "center",
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#f3faf7",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1f9d73",
  },
  statLabel: {
    fontSize: 12,
    color: "#556860",
    marginTop: 2,
  },
  badgesBox: {
    backgroundColor: "#fff8e6",
    borderWidth: 1,
    borderColor: "#f0dfa8",
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  badgesTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6b5416",
    marginBottom: 6,
  },
  badgeItem: {
    fontSize: 14,
    color: "#4f3f12",
    marginTop: 2,
  },
});
