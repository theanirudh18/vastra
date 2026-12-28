import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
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
import { ApiError, createPickupRequest, fetchMyPickupsRequest } from "@/services/api";
import { getToken } from "@/services/token";
import { DEFAULT_PICKUP_LIMITS, getKolkataToday, validatePickupInput } from "@/utils/pickup";

export default function NewPickupScreen() {
  const router = useRouter();
  const { logout } = useAuth();

  // Read configured minKg / maxKg from server cache (falls back to defaults before fetch finishes).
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
          <View style={styles.card}>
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
              placeholderTextColor="#8ea098"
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
              placeholderTextColor="#8ea098"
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
              placeholderTextColor="#8ea098"
              keyboardType="decimal-pad"
              editable={!mutation.isPending}
            />

            <Text style={styles.label}>Preferred date (YYYY-MM-DD, IST)</Text>
            <TextInput
              style={styles.input}
              value={preferredDate}
              onChangeText={setPreferredDate}
              placeholder={getKolkataToday()}
              placeholderTextColor="#8ea098"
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
              placeholderTextColor="#8ea098"
              multiline
              maxLength={500}
              editable={!mutation.isPending}
            />

            <Pressable
              style={[styles.primaryButton, mutation.isPending && styles.buttonDisabled]}
              disabled={mutation.isPending}
              onPress={handleSubmit}
            >
              {mutation.isPending ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryButtonText}>Submit Request</Text>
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
    paddingBottom: 28,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: "#dceae4",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#11221b",
  },
  subtitle: {
    fontSize: 13,
    color: "#556860",
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 19,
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
  multiline: {
    minHeight: 74,
    textAlignVertical: "top",
  },
  primaryButton: {
    marginTop: 6,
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
});
