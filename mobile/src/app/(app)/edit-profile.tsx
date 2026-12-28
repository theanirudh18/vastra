import { useMutation } from "@tanstack/react-query";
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
import { ApiError, updateProfileRequest } from "@/services/api";
import { getToken } from "@/services/token";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, updateUser, logout } = useAuth();

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (payload: { name: string; email: string }) => {
      const token = await getToken();
      if (!token) {
        throw new ApiError("Authentication required", { status: 401 });
      }
      return updateProfileRequest(token, payload);
    },
    onSuccess: async (res) => {
      updateUser(res.profile);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["me"] }),
        queryClient.invalidateQueries({ queryKey: ["leaderboard"] }),
      ]);
      router.back();
    },
    onError: async (err) => {
      if (err instanceof ApiError && err.status === 401) {
        await logout();
        return;
      }
      setError(err instanceof Error ? err.message : "Could not update profile. Please try again.");
    },
  });

  function handleSave() {
    if (mutation.isPending) return;
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName || !trimmedEmail) {
      setError("Name and email are required.");
      return;
    }
    if (trimmedName.length > 100) {
      setError("Name must be 100 characters or fewer.");
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail) || trimmedEmail.length > 120) {
      setError("Please enter a valid email address.");
      return;
    }

    mutation.mutate({ name: trimmedName, email: trimmedEmail });
  }

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.title}>Update your details</Text>
            <Text style={styles.subtitle}>Changes appear on your profile and leaderboard.</Text>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Full name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor="#8ea098"
              autoComplete="name"
              editable={!mutation.isPending}
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor="#8ea098"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              editable={!mutation.isPending}
            />

            <Pressable
              style={[styles.primaryButton, mutation.isPending && styles.buttonDisabled]}
              disabled={mutation.isPending}
              onPress={handleSave}
            >
              {mutation.isPending ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryButtonText}>Save Changes</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              disabled={mutation.isPending}
              onPress={() => router.back()}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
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
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 22,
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
    marginBottom: 18,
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
  cancelButton: {
    marginTop: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#4a5d55",
    fontSize: 14,
    fontWeight: "600",
  },
});
