import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { parseBinQrPayload } from "@/utils/qr";

export default function ScanScreen() {
  const router = useRouter();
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
        <ActivityIndicator size="large" color="#1f9d73" />
        <Text style={styles.mutedText}>Checking camera permission...</Text>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom", "left", "right"]}>
        <View style={styles.card}>
          <Text style={styles.icon}>📷</Text>
          <Text style={styles.title}>Camera access required</Text>
          <Text style={styles.description}>
            Donations are verified by scanning the QR code on a ClothCycle bin. Please allow camera
            access to continue.
          </Text>

          {permission.canAskAgain ? (
            <Pressable style={styles.primaryButton} onPress={() => void requestPermission()}>
              <Text style={styles.primaryButtonText}>Allow Camera</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.primaryButton} onPress={() => void Linking.openSettings()}>
              <Text style={styles.primaryButtonText}>Open Settings</Text>
            </Pressable>
          )}
        </View>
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
          <Text style={styles.overlayText}>Point your camera at a ClothCycle bin QR code</Text>
        </View>
      </View>

      {scanError ? (
        <View style={styles.errorPanel}>
          <Text style={styles.errorTitle}>Invalid QR code</Text>
          <Text style={styles.errorMessage}>{scanError}</Text>
          <Pressable style={styles.primaryButton} onPress={handleScanAgain}>
            <Text style={styles.primaryButtonText}>Scan Again</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.hintPanel}>
          <Text style={styles.hintText}>
            Hold steady with good lighting. Scanning automatically verifies the bin and opens the
            donation form.
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0e1a15",
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f3faf7",
    padding: 24,
  },
  mutedText: {
    marginTop: 12,
    fontSize: 15,
    color: "#4a5d55",
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#dceae4",
  },
  icon: {
    fontSize: 38,
    marginBottom: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#11221b",
    marginBottom: 8,
    textAlign: "center",
  },
  description: {
    fontSize: 14,
    color: "#556860",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 20,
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
    borderRadius: 20,
    borderWidth: 3,
    borderColor: "#38d39f",
    backgroundColor: "transparent",
  },
  overlayText: {
    marginTop: 20,
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  hintPanel: {
    backgroundColor: "#ffffff",
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: "#dceae4",
  },
  hintText: {
    fontSize: 14,
    color: "#4a5d55",
    textAlign: "center",
    lineHeight: 20,
  },
  errorPanel: {
    backgroundColor: "#ffffff",
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "#f5c2c2",
    alignItems: "center",
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#a52828",
    marginBottom: 6,
  },
  errorMessage: {
    fontSize: 14,
    color: "#4a5d55",
    textAlign: "center",
    marginBottom: 14,
    lineHeight: 20,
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
});
