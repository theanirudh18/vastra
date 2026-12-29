import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { StateCard } from "@/components/vastra/StateCard";
import type { ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";
import { parseBinQrPayload } from "@/utils/qr";

export default function ScanScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [permission, requestPermission] = useCameraPermissions();
  const [isFocused, setIsFocused] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const scanLockedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      scanLockedRef.current = false;
      setScanError(null);

      return () => {
        setIsFocused(false);
      };
    }, [])
  );

  function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (scanLockedRef.current) return;
    scanLockedRef.current = true;

    const parsed = parseBinQrPayload(result.data ?? "");
    if (!parsed.ok) {
      setScanError(parsed.error);
      return;
    }

    setScanError(null);
    router.push({
      pathname: "/(app)/donate/[binCode]",
      params: { binCode: parsed.binCode },
    });
  }

  function handleScanAgain() {
    setScanError(null);
    scanLockedRef.current = false;
  }

  if (!permission) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <ActivityIndicator size="large" color={colors.primaryText} />
        <Text style={styles.mutedText}>Checking camera permission...</Text>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <StateCard
          icon="camera"
          title="Camera access required"
          message="Donations are verified by scanning the QR code on a Vastra bin. Please allow camera access to continue."
          actionLabel={permission.canAskAgain ? "Allow Camera" : "Open Settings"}
          actionIcon={permission.canAskAgain ? "camera" : undefined}
          onAction={() =>
            permission.canAskAgain ? void requestPermission() : void Linking.openSettings()
          }
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <View style={styles.cameraContainer}>
        {isFocused ? (
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={scanError ? undefined : handleBarcodeScanned}
          />
        ) : null}

        <View style={styles.overlay} pointerEvents="none">
          <View style={styles.frame} />
          <Text style={styles.overlayText}>Point your camera at a Vastra bin QR code</Text>
        </View>
      </View>

      {scanError ? (
        <View style={styles.errorPanel}>
          <View style={styles.errorTitleRow}>
            <AppIcon name="error" size={18} color={colors.danger} />
            <Text style={styles.errorTitle}>Invalid QR code</Text>
          </View>
          <Text style={styles.errorMessage}>{scanError}</Text>
          <Button label="Scan Again" icon="scan" onPress={handleScanAgain} />
        </View>
      ) : (
        <View style={styles.hintPanel}>
          <Text style={styles.hintText}>
            Hold steady with good lighting. Scanning automatically verifies the bin and opens the
            donation form.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open clothing guide"
            style={styles.guideLink}
            onPress={() => router.push("/(app)/clothing-guide")}
          >
            <AppIcon name="guide" size={16} color={colors.primaryText} />
            <Text style={styles.guideLinkText}>What can I donate? View Clothing Guide</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#0B2014",
    },
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      padding: 24,
    },
    mutedText: {
      marginTop: 12,
      fontSize: 15,
      color: colors.textSecondary,
    },
    cameraContainer: {
      flex: 1,
      position: "relative",
      overflow: "hidden",
      backgroundColor: "#000000",
    },
    camera: {
      flex: 1,
    },
    overlay: {
      position: "absolute",
      inset: 0,
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    frame: {
      width: 240,
      height: 240,
      borderRadius: 22,
      borderWidth: 3,
      borderColor: colors.accent,
      backgroundColor: "transparent",
    },
    overlayText: {
      marginTop: 20,
      color: colors.white,
      fontSize: 15,
      fontWeight: "600",
      textAlign: "center",
      backgroundColor: "rgba(20,83,45,0.82)",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 12,
    },
    hintPanel: {
      backgroundColor: colors.surface,
      padding: 18,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    hintText: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
    },
    guideLink: {
      marginTop: 10,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 4,
    },
    guideLinkText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primaryText,
    },
    errorPanel: {
      backgroundColor: colors.surface,
      padding: 20,
      borderTopWidth: 1,
      borderTopColor: colors.dangerBorder,
      alignItems: "center",
    },
    errorTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 6,
    },
    errorTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.danger,
    },
    errorMessage: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      marginBottom: 14,
      lineHeight: 20,
    },
  });
}
