import { useMemo } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import type { ThemeColors } from "@/constants/vastraTheme";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";

const iconSource = require("../../assets/icon-v2.png");

export default function SessionGateScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { status, bootstrapError, retrySession, logout } = useAuth();

  if (status === "unreachable") {
    return (
      <SafeAreaView style={styles.container}>
        <Card style={styles.card}>
          <Image source={iconSource} style={styles.logo} resizeMode="contain" />
          <Text style={styles.title}>Can&apos;t reach server</Text>
          <Text style={styles.message}>
            {bootstrapError ?? "Check your Wi-Fi connection and that the backend is running."}
          </Text>
          <Text style={styles.hint}>Your saved sign-in session has been kept.</Text>

          <Button label="Retry" onPress={() => void retrySession()} />

          <Pressable style={styles.secondaryButton} onPress={() => void logout()}>
            <Text style={styles.secondaryButtonText}>Sign out instead</Text>
          </Pressable>
        </Card>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ActivityIndicator size="large" color={colors.primaryText} />
      <Text style={styles.loadingText}>Checking session...</Text>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      padding: 24,
    },
    loadingText: {
      marginTop: 12,
      fontSize: 15,
      color: colors.textSecondary,
    },
    card: {
      width: "100%",
      maxWidth: 400,
      alignItems: "center",
    },
    logo: {
      width: 68,
      height: 68,
      borderRadius: 16,
      marginBottom: 12,
    },
    title: {
      fontSize: 22,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 8,
      textAlign: "center",
    },
    message: {
      fontSize: 15,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 22,
      marginBottom: 8,
    },
    hint: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: "center",
      marginBottom: 20,
    },
    secondaryButton: {
      marginTop: 12,
      paddingVertical: 10,
      paddingHorizontal: 16,
    },
    secondaryButtonText: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: "600",
    },
  });
}
