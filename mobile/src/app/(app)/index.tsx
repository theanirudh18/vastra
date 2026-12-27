import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";

export default function HomeScreen() {
  const { user, totalKg, familiesHelped, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.logo}>♻️</Text>
        <Text style={styles.title}>ClothCycle</Text>
        <Text style={styles.subtitle}>Signed in as {user?.name ?? "Donor"}</Text>
        <Text style={styles.email}>{user?.email ?? ""}</Text>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{user?.points ?? 0}</Text>
            <Text style={styles.statLabel}>Points</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{Number(totalKg).toFixed(1)}</Text>
            <Text style={styles.statLabel}>kg donated</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{familiesHelped}</Text>
            <Text style={styles.statLabel}>Families</Text>
          </View>
        </View>

        <Text style={styles.note}>
          Phase 1 shell — JWT stored securely in Android Keystore via expo-secure-store.
        </Text>

        <Pressable
          style={[styles.logoutButton, loggingOut && styles.buttonDisabled]}
          disabled={loggingOut}
          onPress={() => void handleLogout()}
        >
          {loggingOut ? (
            <ActivityIndicator color="#a52828" />
          ) : (
            <Text style={styles.logoutText}>Log Out</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "#f3faf7",
    padding: 20,
  },
  card: {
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
    fontSize: 40,
    marginBottom: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#11221b",
  },
  subtitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e332b",
    marginTop: 6,
  },
  email: {
    fontSize: 14,
    color: "#556860",
    marginTop: 2,
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: "row",
    width: "100%",
    gap: 10,
    marginBottom: 20,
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
  note: {
    fontSize: 13,
    color: "#6b7d75",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 19,
  },
  logoutButton: {
    width: "100%",
    backgroundColor: "#fdecec",
    borderWidth: 1,
    borderColor: "#f5c2c2",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  logoutText: {
    color: "#a52828",
    fontSize: 16,
    fontWeight: "700",
  },
});
