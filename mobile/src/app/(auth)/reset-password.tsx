import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { AppIcon } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { PasswordInput, type TextInputRef } from "@/components/vastra/PasswordInput";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
import { forgotPasswordRequest, resetPasswordRequest } from "@/services/api";
import {
  RESET_CODE_LENGTH,
  RESET_RESEND_COOLDOWN_SECONDS,
  validateForgotPasswordEmail,
  validateResetPasswordInput,
} from "@/utils/passwordReset";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const codeRef = useRef<TextInputRef | null>(null);
  const newPasswordRef = useRef<TextInputRef | null>(null);
  const confirmPasswordRef = useRef<TextInputRef | null>(null);
  const params = useLocalSearchParams<{ email?: string; notice?: string }>();

  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(
    typeof params.notice === "string" && params.notice
      ? params.notice
      : "If an account exists for that email, we sent a 6-digit reset code."
  );
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(params.email ? RESET_RESEND_COOLDOWN_SECONDS : 0);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  async function handleReset() {
    if (submitting) return;
    setError(null);

    const check = validateResetPasswordInput({
      email,
      code,
      newPassword,
      confirmPassword,
    });
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setSubmitting(true);
    try {
      const response = await resetPasswordRequest({
        email: check.email,
        code: check.code,
        newPassword: check.newPassword,
      });
      setInfo(response.message);
      setCompleted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (resending || cooldown > 0) return;
    setError(null);

    const emailCheck = validateForgotPasswordEmail(email);
    if (!emailCheck.ok) {
      setError(emailCheck.error);
      return;
    }

    setResending(true);
    try {
      const response = await forgotPasswordRequest({ email: emailCheck.email });
      setInfo(response.message);
      setCooldown(RESET_RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to resend code right now. Please try again."
      );
    } finally {
      setResending(false);
    }
  }

  if (completed) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <Card style={styles.centeredCard}>
            <View style={styles.successIconWrap}>
              <AppIcon name="checkCircle" size={40} color={colors.primaryText} />
            </View>
            <Text style={styles.title}>Password updated</Text>
            <Text style={styles.subtitle}>
              {info ?? "Your password has been changed and previous sessions were signed out."}
            </Text>
            <Button label="Sign In" size="lg" onPress={() => router.replace("/(auth)/login")} />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Card>
            <Text style={styles.title}>Reset password</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit code from your email and choose a new password.
            </Text>

            {info ? (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>{info}</Text>
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => codeRef.current?.focus()}
              editable={!submitting && !resending}
            />

            <Text style={styles.label}>6-digit code</Text>
            <TextInput
              ref={codeRef}
              style={[styles.input, styles.codeInput]}
              value={code}
              onChangeText={(text) => setCode(text.replace(/\D/g, "").slice(0, RESET_CODE_LENGTH))}
              placeholder="123456"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              maxLength={RESET_CODE_LENGTH}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => newPasswordRef.current?.focus()}
              editable={!submitting}
            />

            <Text style={styles.label}>New password</Text>
            <PasswordInput
              ref={newPasswordRef}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="At least 6 characters"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => confirmPasswordRef.current?.focus()}
              editable={!submitting}
            />

            <Text style={styles.label}>Confirm new password</Text>
            <PasswordInput
              ref={confirmPasswordRef}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter your new password"
              returnKeyType="go"
              onSubmitEditing={() => void handleReset()}
              editable={!submitting}
            />

            <Button
              label="Reset Password"
              size="lg"
              loading={submitting}
              onPress={() => void handleReset()}
              style={styles.submitButton}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Resend password reset code"
              disabled={resending || cooldown > 0}
              style={styles.resendButton}
              onPress={() => void handleResend()}
            >
              <Text
                style={[
                  styles.resendText,
                  (resending || cooldown > 0) && styles.resendTextDisabled,
                ]}
              >
                {resending
                  ? "Sending..."
                  : cooldown > 0
                    ? `Resend code in ${cooldown}s`
                    : "Resend code"}
              </Text>
            </Pressable>

            <View style={styles.footerRow}>
              <Link href="/(auth)/login" style={styles.link}>
                Back to Sign In
              </Link>
            </View>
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
    scroll: {
      flexGrow: 1,
      justifyContent: "center",
      padding: 20,
    },
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    centeredCard: {
      width: "100%",
      maxWidth: 400,
    },
    successIconWrap: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
      marginBottom: 12,
    },
    title: {
      fontSize: 22,
      fontWeight: "700",
      color: colors.text,
      textAlign: "center",
    },
    subtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      marginTop: 6,
      marginBottom: 16,
      lineHeight: 20,
    },
    infoBox: {
      backgroundColor: colors.primarySoft,
      borderRadius: radius.sm,
      padding: 12,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: colors.primarySoftBorder,
    },
    infoText: {
      color: colors.primaryText,
      fontSize: 13,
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
    codeInput: {
      letterSpacing: 6,
      fontSize: 18,
      fontWeight: "700",
      textAlign: "center",
    },
    submitButton: {
      marginTop: 4,
    },
    resendButton: {
      marginTop: 14,
      alignItems: "center",
      paddingVertical: 6,
    },
    resendText: {
      color: colors.primaryText,
      fontSize: 14,
      fontWeight: "700",
    },
    resendTextDisabled: {
      color: colors.textMuted,
    },
    footerRow: {
      alignItems: "center",
      marginTop: 10,
    },
    link: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: "600",
    },
  });
}
