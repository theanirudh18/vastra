import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo, useRef, useState, type ComponentRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { PasswordInput } from "@/components/vastra/PasswordInput";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { queryClient } from "@/lib/queryClient";
import { ApiError, updateProfileRequest } from "@/services/api";
import { getToken, setToken } from "@/services/token";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EditProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { user, updateUser, logout } = useAuth();

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput> | null>(null);

  const emailChanged = email.trim().toLowerCase() !== (user?.email ?? "").trim().toLowerCase();

  const mutation = useMutation({
    mutationFn: async (payload: { name: string; email: string; currentPassword?: string }) => {
      const token = await getToken();
      if (!token) {
        throw new ApiError("Authentication required", { status: 401 });
      }
      return updateProfileRequest(token, payload);
    },
    onSuccess: async (res) => {
      if (res.token) {
        await setToken(res.token);
      }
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
    if (emailChanged && !currentPassword) {
      setError("Enter your current password to change your email address.");
      return;
    }

    mutation.mutate({
      name: trimmedName,
      email: trimmedEmail,
      ...(emailChanged ? { currentPassword } : {}),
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
              placeholderTextColor={colors.textMuted}
              autoComplete="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailRef.current?.focus()}
              editable={!mutation.isPending}
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              ref={emailRef}
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType={emailChanged ? "next" : "done"}
              submitBehavior={emailChanged ? "submit" : "blurAndSubmit"}
              onSubmitEditing={() => {
                if (emailChanged) {
                  passwordRef.current?.focus();
                } else {
                  handleSave();
                }
              }}
              editable={!mutation.isPending}
            />

            {emailChanged ? (
              <View style={styles.passwordField}>
                <Text style={styles.label}>Current password (required to change email)</Text>
                <PasswordInput
                  ref={passwordRef}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="Enter your current password"
                  autoComplete="password"
                  returnKeyType="done"
                  onSubmitEditing={handleSave}
                  editable={!mutation.isPending}
                />
              </View>
            ) : null}

            <Button
              label="Save Changes"
              size="lg"
              loading={mutation.isPending}
              onPress={handleSave}
              style={styles.saveButton}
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
      marginBottom: 18,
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
    passwordField: {
      marginBottom: 14,
    },
    saveButton: {
      marginTop: 6,
    },
  });
}
