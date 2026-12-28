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
import { AppIcon } from "@/components/vastra/AppIcon";
import { SkeletonCard } from "@/components/vastra/Skeleton";
import { StateCard } from "@/components/vastra/StateCard";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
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
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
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
      <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
        <View style={styles.skeletonWrap}>
          <SkeletonCard lines={4} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </View>
      </SafeAreaView>
    );
  }

  if (error && bins.length === 0) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <StateCard
          icon="wifiOff"
          tone="error"
          title="Couldn't load bins"
          message={error}
          actionLabel="Retry"
          onAction={() => void loadBins()}
        />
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
              pinColor={colors.primary}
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
          accessibilityRole="button"
          accessibilityLabel="Center map on my location"
          style={[styles.locationButton, locating && styles.buttonDisabled]}
          disabled={locating}
          onPress={() => void handleMyLocation()}
        >
          {locating ? (
            <ActivityIndicator size="small" color={colors.primaryText} />
          ) : (
            <View style={styles.locationBtnContent}>
              <AppIcon name="myLocation" size={16} color={colors.primaryText} />
              <Text style={styles.locationButtonText}>My Location</Text>
            </View>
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
            tintColor={colors.primaryText}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <Text style={styles.countText}>
            {filteredBins.length} {filteredBins.length === 1 ? "bin" : "bins"} shown
          </Text>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <StateCard
              bare
              icon="pin"
              title="No bins match this filter"
              message="Try viewing all donation bins to see every nearby location."
              actionLabel="Show All Bins"
              actionVariant="secondary"
              onAction={() => setFilter("all")}
            />
          </View>
        }
      />
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      padding: 24,
    },
    mapWrapper: {
      height: "44%",
      minHeight: 220,
      width: "100%",
      position: "relative",
      backgroundColor: colors.surfaceMuted,
    },
    map: {
      flex: 1,
    },
    locationButton: {
      position: "absolute",
      right: 12,
      bottom: 12,
      backgroundColor: colors.surface,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderStrong,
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
    locationBtnContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    skeletonWrap: {
      padding: 16,
      gap: 12,
    },
    locationButtonText: {
      color: colors.text,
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
      color: "#14261B",
    },
    calloutAddress: {
      fontSize: 12,
      color: "#4A5A50",
      marginTop: 2,
    },
    calloutAction: {
      fontSize: 12,
      fontWeight: "700",
      color: "#14532D",
      marginTop: 4,
    },
    noticeBar: {
      backgroundColor: colors.accentSoft,
      borderBottomWidth: 1,
      borderBottomColor: colors.accentBorder,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    noticeText: {
      color: colors.accentText,
      fontSize: 13,
    },
    inlineErrorBar: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.dangerSoft,
      borderBottomWidth: 1,
      borderBottomColor: colors.dangerBorder,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    inlineErrorText: {
      flex: 1,
      color: colors.danger,
      fontSize: 13,
    },
    inlineRetryText: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: "700",
    },
    filterContainer: {
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    filterRow: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterChipText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "600",
    },
    filterChipTextActive: {
      color: colors.white,
    },
    listContent: {
      padding: 14,
      paddingBottom: 24,
    },
    countText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 8,
    },
    binCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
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
      color: colors.text,
    },
    typePill: {
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
    },
    typePillText: {
      color: colors.primaryText,
      fontSize: 12,
      fontWeight: "700",
    },
    binAddress: {
      fontSize: 13,
      color: colors.textSecondary,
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
      color: colors.textSecondary,
      fontWeight: "600",
    },
    binDistance: {
      fontSize: 12,
      color: colors.primaryText,
      fontWeight: "700",
    },
    emptyBox: {
      paddingVertical: 32,
      alignItems: "center",
    },
  });
}
