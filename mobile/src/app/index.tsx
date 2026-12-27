import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";

export default function SessionGateScreen() {
  const { status, bootstrapError, retrySession, logout } = useAuth();

  if (status === "unreachable") {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.logo}>♻️</Text>
          <Text style={styles.title}>Can&apos;t reach server</Text>
          <Text style={styles.message}>
            {bootstrapError ?? "Check your Wi-Fi connection and that the backend is running."}
          </Text>
          <Text style={styles.hint}>Your saved sign-in session has been kept.</Text>

          <Pressable style={styles.primaryButton} onPress={() => void retrySession()}>
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>

          <Pressable style={styles.secondaryButton} onPress={() => void logout()}>
            <Text style={styles.secondaryButtonText}>Sign out instead</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ActivityIndicator size="large" color="#1f9d73" />
      <Text style={styles.loadingText}>Checking session...</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f3faf7",
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: "#4a5d55",
  },
  card: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    shadowColor: "#0f1724",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  logo: {
    fontSize: 38,
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#11221b",
    marginBottom: 8,
    textAlign: "center",
  },
  message: {
    fontSize: 15,
    color: "#4a5d55",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 8,
  },
  hint: {
    fontSize: 13,
    color: "#6b7d75",
    textAlign: "center",
    marginBottom: 20,
  },
  primaryButton: {
    width: "100%",
    backgroundColor: "#1f9d73",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    color: "#4a5d55",
    fontSize: 14,
    fontWeight: "600",
  },
});
