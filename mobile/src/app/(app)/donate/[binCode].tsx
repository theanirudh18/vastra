import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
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
import { AppIcon, getBadgeIconName } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { SkeletonCard } from "@/components/vastra/Skeleton";
import { StatCard } from "@/components/vastra/StatCard";
import { StateCard } from "@/components/vastra/StateCard";
import { colors, radius } from "@/constants/vastraTheme";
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

  if (loadingBin && !bin) {
    return (
      <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
        <View style={styles.content}>
          <SkeletonCard lines={4} />
        </View>
      </SafeAreaView>
    );
  }

  if (binQueryError || !bin) {
    const message = !binCode
      ? "Missing bin code."
      : binQueryError instanceof ApiError && binQueryError.status === 404
        ? `No Vastra bin matches code "${binCode}".`
        : binQueryError instanceof Error
          ? binQueryError.message
          : "Can't reach server. Check your Wi-Fi connection and try again.";

    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <StateCard
          icon="error"
          tone="error"
          title="Bin verification failed"
          message={message}
          actionLabel="Retry"
          onAction={() => void refetchBin()}
          secondaryAction={
            <Pressable style={styles.secondaryLink} onPress={() => router.back()}>
              <Text style={styles.secondaryLinkText}>Back to Scanner</Text>
            </Pressable>
          }
        />
      </SafeAreaView>
    );
  }

  if (result) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <Card style={styles.centeredCard}>
          <View style={styles.successIconWrap}>
            <AppIcon name="checkCircle" size={44} color={colors.primary} />
          </View>
          <Text style={styles.titleCenter}>Donation recorded!</Text>
          <Text style={styles.subtitleCenter}>
            Thank you for donating at {bin.name} ({bin.bin_code}).
          </Text>

          <View style={styles.statsRow}>
            <StatCard value={`+${result.awardedPoints}`} label="Points earned" accent />
            <StatCard value={Number(result.totalKg).toFixed(2)} label="Total kg" />
          </View>

          {result.newBadges.length > 0 ? (
            <View style={styles.badgesBox}>
              <Text style={styles.badgesTitle}>New badge(s) unlocked!</Text>
              {result.newBadges.map((badge) => (
                <View key={badge.key} style={styles.badgeRow}>
                  <AppIcon name={getBadgeIconName(badge.key)} size={16} color={colors.accentText} />
                  <Text style={styles.badgeItem}>
                    {badge.name} ({badge.min_kg} kg)
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <Button label="Back to Home" size="lg" onPress={() => router.replace("/(app)/(tabs)")} />
          <Pressable style={styles.secondaryLink} onPress={() => router.back()}>
            <Text style={styles.secondaryLinkText}>Scan Another Bin</Text>
          </Pressable>
        </Card>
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
          <Card>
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
              placeholderTextColor={colors.textMuted}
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
              placeholderTextColor={colors.textMuted}
              editable={!scanMutation.isPending}
            />

            <Button
              label="Submit Donation"
              size="lg"
              loading={scanMutation.isPending}
              onPress={handleSubmit}
              style={styles.submitButton}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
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
    backgroundColor: colors.background,
    padding: 20,
  },
  centeredCard: {
    width: "100%",
    maxWidth: 400,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: colors.textSecondary,
  },
  codeBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.primarySoft,
    color: colors.primary,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    marginBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  titleCenter: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  address: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 18,
    lineHeight: 20,
  },
  subtitleCenter: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 20,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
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
  submitButton: {
    marginTop: 6,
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
  successIconWrap: {
    alignItems: "center",
    marginBottom: 8,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  badgesBox: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: "#FCD34D",
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 16,
  },
  badgesTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.accentText,
    marginBottom: 6,
  },
  badgeItem: {
    fontSize: 14,
    color: colors.text,
    marginTop: 2,
  },
});
