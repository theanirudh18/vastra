import { useQuery } from "@tanstack/react-query";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { Callout, Marker, type Region } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchBinsRequest } from "@/services/api";
import type { Bin, BinType } from "@/types/bin";
import { distanceKm, formatDistance, type Coordinates } from "@/utils/geo";

type FilterOption = "all" | BinType;

const FILTERS: { key: FilterOption; label: string }[] = [
  { key: "all", label: "All" },
  { key: "men", label: "Men" },
  { key: "women", label: "Women" },
  { key: "kids", label: "Kids" },
  { key: "mixed", label: "Mixed" },
];

const DEFAULT_REGION: Region = {
  latitude: 13.036,
  longitude: 77.6,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

const TYPE_LABELS: Record<BinType, string> = {
  men: "Men",
  women: "Women",
  kids: "Kids",
  mixed: "Mixed",
};

export default function BinsScreen() {
  const router = useRouter();
  const mapRef = useRef<MapView | null>(null);

  const {
    data: bins = [],
    isLoading: loading,
    isRefetching: refreshing,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ["bins"],
    queryFn: fetchBinsRequest,
  });

  const error = queryError
    ? queryError instanceof Error
      ? queryError.message
      : "Can't reach server. Check your Wi-Fi connection and try again."
    : null;

  const [filter, setFilter] = useState<FilterOption>("all");

  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const loadBins = useCallback(() => {
    void refetch();
  }, [refetch]);

  const filteredBins = useMemo(() => {
    if (filter === "all") return bins;
    return bins.filter((b) => b.type === filter);
  }, [bins, filter]);

  const mappableBins = useMemo(
    () =>
      filteredBins.filter(
        (b): b is Bin & { latitude: number; longitude: number } =>
          b.latitude !== null && b.longitude !== null
      ),
    [filteredBins]
  );

  // Fit map bounds whenever visible bins change.
  useEffect(() => {
    if (!mapRef.current || mappableBins.length === 0) return;

    if (mappableBins.length === 1) {
      const only = mappableBins[0];
      mapRef.current.animateToRegion(
        {
          latitude: only.latitude,
          longitude: only.longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        350
      );
      return;
    }

    mapRef.current.fitToCoordinates(
      mappableBins.map((b) => ({ latitude: b.latitude, longitude: b.longitude })),
      {
        edgePadding: { top: 48, right: 48, bottom: 48, left: 48 },
        animated: true,
      }
    );
  }, [mappableBins]);

  const handleMyLocation = useCallback(async () => {
    if (locating) return;
    setLocating(true);
    setLocationNotice(null);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLocationNotice("Location permission denied. Showing all bins.");
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords: Coordinates = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setUserCoords(coords);

      mapRef.current?.animateToRegion(
        {
          ...coords,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        },
        450
      );
    } catch {
      setLocationNotice("Couldn't get your location right now. Showing all bins.");
    } finally {
      setLocating(false);
    }
  }, [locating]);

  function openBinDetails(binCode: string) {
    router.push({
      pathname: "/(app)/bin/[binCode]",
      params: {
        binCode,
        ...(userCoords
          ? {
              userLat: String(userCoords.latitude),
              userLng: String(userCoords.longitude),
            }
          : {}),
      },
    });
  }

  function renderBinCard({ item }: { item: Bin }) {
    const distance =
      userCoords && item.latitude !== null && item.longitude !== null
        ? formatDistance(
            distanceKm(userCoords, { latitude: item.latitude, longitude: item.longitude })
          )
        : null;

    return (
      <Pressable
        style={({ pressed }) => [styles.binCard, pressed && styles.binCardPressed]}
        onPress={() => openBinDetails(item.bin_code)}
      >
        <View style={styles.binCardTop}>
          <Text style={styles.binName}>{item.name}</Text>
          <View style={styles.typePill}>
            <Text style={styles.typePillText}>{TYPE_LABELS[item.type]}</Text>
          </View>
        </View>
        <Text style={styles.binAddress}>{item.address}</Text>
        <View style={styles.binMetaRow}>
          <Text style={styles.binMeta}>Code: {item.bin_code}</Text>
          <Text style={styles.binMeta}>Capacity: {item.capacity}</Text>
          {distance ? <Text style={styles.binDistance}>{distance}</Text> : null}
        </View>
      </Pressable>
    );
  }

  if (loading && bins.length === 0) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <ActivityIndicator size="large" color="#1f9d73" />
        <Text style={styles.loadingText}>Loading donation bins...</Text>
      </SafeAreaView>
    );
  }

  if (error && bins.length === 0) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Couldn&apos;t load bins</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={() => void loadBins()}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <View style={styles.mapWrapper}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={DEFAULT_REGION}
          showsUserLocation={userCoords !== null}
          showsMyLocationButton={false}
        >
          {mappableBins.map((bin) => (
            <Marker
              key={bin.id}
              coordinate={{ latitude: bin.latitude, longitude: bin.longitude }}
              pinColor="#1f9d73"
            >
              <Callout onPress={() => openBinDetails(bin.bin_code)}>
                <View style={styles.callout}>
                  <Text style={styles.calloutTitle}>{bin.name}</Text>
                  <Text style={styles.calloutAddress}>{bin.address}</Text>
                  <Text style={styles.calloutAction}>Tap for details</Text>
                </View>
              </Callout>
            </Marker>
          ))}
        </MapView>

        <Pressable
          style={[styles.locationButton, locating && styles.buttonDisabled]}
          disabled={locating}
          onPress={() => void handleMyLocation()}
        >
          {locating ? (
            <ActivityIndicator size="small" color="#1f9d73" />
          ) : (
            <Text style={styles.locationButtonText}>📍 My Location</Text>
          )}
        </Pressable>
      </View>

      {locationNotice ? (
        <View style={styles.noticeBar}>
          <Text style={styles.noticeText}>{locationNotice}</Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.inlineErrorBar}>
          <Text style={styles.inlineErrorText}>{error}</Text>
          <Pressable onPress={() => loadBins()}>
            <Text style={styles.inlineRetryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((opt) => {
            const active = filter === opt.key;
            return (
              <Pressable
                key={opt.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilter(opt.key)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredBins}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderBinCard}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadBins()}
            tintColor="#1f9d73"
            colors={["#1f9d73"]}
          />
        }
        ListHeaderComponent={
          <Text style={styles.countText}>
            {filteredBins.length} {filteredBins.length === 1 ? "bin" : "bins"} shown
          </Text>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No bins match this filter</Text>
            <Text style={styles.emptySubtitle}>Try selecting All to view every donation bin.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3faf7",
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
  errorCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    shadowColor: "#0f1724",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#11221b",
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: "#556860",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 18,
  },
  retryButton: {
    width: "100%",
    backgroundColor: "#1f9d73",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  retryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  mapWrapper: {
    height: "44%",
    minHeight: 220,
    width: "100%",
    position: "relative",
    backgroundColor: "#e2eee8",
  },
  map: {
    flex: 1,
  },
  locationButton: {
    position: "absolute",
    right: 12,
    bottom: 12,
    backgroundColor: "#ffffff",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#cde0d8",
    minWidth: 112,
    alignItems: "center",
    ...Platform.select({
      android: { elevation: 3 },
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.14,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
      },
    }),
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  locationButtonText: {
    color: "#11221b",
    fontSize: 13,
    fontWeight: "700",
  },
  callout: {
    width: 190,
    padding: 4,
  },
  calloutTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#11221b",
  },
  calloutAddress: {
    fontSize: 12,
    color: "#556860",
    marginTop: 2,
  },
  calloutAction: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1f9d73",
    marginTop: 4,
  },
  noticeBar: {
    backgroundColor: "#fff8e6",
    borderBottomWidth: 1,
    borderBottomColor: "#f0dfa8",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  noticeText: {
    color: "#6b5416",
    fontSize: 13,
  },
  inlineErrorBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fdecec",
    borderBottomWidth: 1,
    borderBottomColor: "#f5c2c2",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  inlineErrorText: {
    flex: 1,
    color: "#a52828",
    fontSize: 13,
  },
  inlineRetryText: {
    color: "#a52828",
    fontSize: 13,
    fontWeight: "700",
  },
  filterContainer: {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#dceae4",
  },
  filterRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: "#eef6f2",
    borderWidth: 1,
    borderColor: "#d3e5dd",
  },
  filterChipActive: {
    backgroundColor: "#1f9d73",
    borderColor: "#1f9d73",
  },
  filterChipText: {
    color: "#2b4339",
    fontSize: 13,
    fontWeight: "600",
  },
  filterChipTextActive: {
    color: "#ffffff",
  },
  listContent: {
    padding: 14,
    paddingBottom: 24,
  },
  countText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#556860",
    marginBottom: 8,
  },
  binCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#dceae4",
  },
  binCardPressed: {
    opacity: 0.85,
  },
  binCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  binName: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: "#11221b",
  },
  typePill: {
    backgroundColor: "#e6f5ee",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typePillText: {
    color: "#187a59",
    fontSize: 12,
    fontWeight: "700",
  },
  binAddress: {
    fontSize: 13,
    color: "#556860",
    marginTop: 4,
  },
  binMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 10,
  },
  binMeta: {
    fontSize: 12,
    color: "#4a5d55",
    fontWeight: "600",
  },
  binDistance: {
    fontSize: 12,
    color: "#1f9d73",
    fontWeight: "700",
  },
  emptyBox: {
    paddingVertical: 32,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#11221b",
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#556860",
    marginTop: 4,
  },
});
