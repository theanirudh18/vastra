import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import { SkeletonCard } from "@/components/vastra/Skeleton";
import { StateCard } from "@/components/vastra/StateCard";
import { colors, radius } from "@/constants/vastraTheme";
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

  if (loading && !bin) {
    return (
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <View style={styles.content}>
          <SkeletonCard lines={5} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !bin) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <StateCard
          icon="wifiOff"
          tone="error"
          title="Couldn't load bin"
          message={error ?? "Bin not found."}
          actionLabel="Retry"
          onAction={loadBin}
        />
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
        <Card>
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

          <Button
            label="Get Directions"
            size="lg"
            disabled={!hasCoords}
            onPress={() => void handleGetDirections()}
            style={styles.directionsButton}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
  },
  centered: {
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
  errorCard: {
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
    gap: 10,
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
  address: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 6,
    lineHeight: 20,
  },
  distance: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
    marginTop: 8,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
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
    color: colors.textSecondary,
  },
  infoValue: {
    flex: 1,
    textAlign: "right",
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  directionsButton: {
    marginTop: 14,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  errorMessage: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 8,
  },
});
