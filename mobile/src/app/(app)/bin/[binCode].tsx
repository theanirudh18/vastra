import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchBinByCodeRequest } from "@/services/api";
import type { BinType } from "@/types/bin";
import { buildGoogleMapsDirectionsUrl, distanceKm, formatDistance } from "@/utils/geo";

const TYPE_LABELS: Record<BinType, string> = {
  men: "Men's clothing",
  women: "Women's clothing",
  kids: "Kids' clothing",
  mixed: "Mixed (Men, Women & Kids)",
};

export default function BinDetailsScreen() {
  const { binCode, userLat, userLng } = useLocalSearchParams<{
    binCode?: string;
    userLat?: string;
    userLng?: string;
  }>();

  const {
    data: bin,
    isLoading: loading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ["bin", binCode],
    queryFn: () => fetchBinByCodeRequest(binCode!),
    enabled: Boolean(binCode),
  });

  const error = !binCode
    ? "Missing bin code."
    : queryError
      ? queryError instanceof Error
        ? queryError.message
        : "Can't reach server. Check your Wi-Fi connection and try again."
      : null;

  function loadBin() {
    if (!binCode) return;
    void refetch();
  }

  async function handleGetDirections() {
    if (!bin || bin.latitude === null || bin.longitude === null) {
      Alert.alert("Directions unavailable", "Coordinates are not available for this bin.");
      return;
    }

    const url = buildGoogleMapsDirectionsUrl(bin.latitude, bin.longitude);
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert("Unable to open maps", "No maps app or browser was found on this device.");
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert("Unable to open maps", "Please try opening directions again.");
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <ActivityIndicator size="large" color="#1f9d73" />
        <Text style={styles.loadingText}>Loading bin details...</Text>
      </SafeAreaView>
    );
  }

  if (error || !bin) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <View style={styles.card}>
          <Text style={styles.errorTitle}>Couldn&apos;t load bin</Text>
          <Text style={styles.errorMessage}>{error ?? "Bin not found."}</Text>
          <Pressable style={styles.primaryButton} onPress={() => void loadBin()}>
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const parsedUserLat = userLat ? Number(userLat) : NaN;
  const parsedUserLng = userLng ? Number(userLng) : NaN;
  const distanceLabel =
    Number.isFinite(parsedUserLat) &&
    Number.isFinite(parsedUserLng) &&
    bin.latitude !== null &&
    bin.longitude !== null
      ? formatDistance(
          distanceKm(
            { latitude: parsedUserLat, longitude: parsedUserLng },
            { latitude: bin.latitude, longitude: bin.longitude }
          )
        )
      : null;

  const hasCoords = bin.latitude !== null && bin.longitude !== null;

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.codeBadge}>{bin.bin_code}</Text>
          <Text style={styles.title}>{bin.name}</Text>
          <Text style={styles.address}>{bin.address}</Text>

          {distanceLabel ? <Text style={styles.distance}>{distanceLabel}</Text> : null}

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Accepted items</Text>
            <Text style={styles.infoValue}>{TYPE_LABELS[bin.type]}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Listed capacity</Text>
            <Text style={styles.infoValue}>{bin.capacity}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Coordinates</Text>
            <Text style={styles.infoValue}>
              {hasCoords
                ? `${bin.latitude!.toFixed(5)}, ${bin.longitude!.toFixed(5)}`
                : "Not listed"}
            </Text>
          </View>

          <Pressable
            style={[styles.primaryButton, !hasCoords && styles.buttonDisabled]}
            disabled={!hasCoords}
            onPress={() => void handleGetDirections()}
          >
            <Text style={styles.primaryButtonText}>Get Directions</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3faf7",
  },
  content: {
    padding: 16,
  },
  centered: {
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
  address: {
    fontSize: 14,
    color: "#556860",
    marginTop: 6,
    lineHeight: 20,
  },
  distance: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1f9d73",
    marginTop: 8,
  },
  divider: {
    height: 1,
    backgroundColor: "#e3efe9",
    marginVertical: 18,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    color: "#556860",
  },
  infoValue: {
    flex: 1,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "600",
    color: "#11221b",
  },
  primaryButton: {
    marginTop: 16,
    backgroundColor: "#1f9d73",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#11221b",
    textAlign: "center",
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: "#556860",
    textAlign: "center",
    lineHeight: 20,
  },
});
