import * as Sharing from "expo-sharing";
import { useRef, useState } from "react";
import { Image, Modal, StyleSheet, Text, View } from "react-native";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
import { Button } from "@/components/vastra/Button";
import { colors, radius } from "@/constants/vastraTheme";
import { formatKg } from "@/utils/badges";
import { getFirstName } from "@/utils/shareImpact";

const VASTRA_LOGO = require("../../../assets/icon-v2.png");

interface ShareImpactModalProps {
  visible: boolean;
  onClose: () => void;
  firstName: string;
  totalKg: number;
}

interface ShareImpactCardProps {
  firstName: string;
  totalKg: number;
}

export function ShareImpactCard({ firstName, totalKg }: ShareImpactCardProps) {
  const safeFirstName = getFirstName(firstName);

  return (
    <View style={styles.impactCard} collapsable={false}>
      <View style={styles.decorativeCircleTop} />
      <View style={styles.decorativeCircleBottom} />

      <Image source={VASTRA_LOGO} style={styles.logo} resizeMode="cover" fadeDuration={0} />

      <View style={styles.metricBlock}>
        <Text style={styles.firstName} numberOfLines={1} ellipsizeMode="tail">
          {safeFirstName}
        </Text>
        <Text style={styles.subLabel}>has donated</Text>
        <Text style={styles.kgValue}>{formatKg(totalKg)} kg</Text>
        <Text style={styles.kgCaption}>of clothes</Text>
      </View>

      <View style={styles.divider} />
      <Text style={styles.tagline}>Donate with purpose</Text>
    </View>
  );
}

export function ShareImpactModal({ visible, onClose, firstName, totalKg }: ShareImpactModalProps) {
  const viewShotRef = useRef<ViewShotRef | null>(null);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleClose() {
    if (sharing) return;
    setError(null);
    onClose();
  }

  async function handleShare() {
    if (sharing) return;
    setError(null);
    setSharing(true);

    try {
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        setError("Sharing is not available on this device.");
        return;
      }

      const shot = viewShotRef.current;
      if (!shot) {
        setError("Could not prepare the image. Please try again.");
        return;
      }

      const uri = await shot.capture();
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: "Share my impact",
      });
    } catch {
      setError("Could not share the impact card. Please try again.");
    } finally {
      setSharing(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Share My Impact</Text>
          <Text style={styles.privacyNote}>
            Only your first name and total kg are included. No email, address, or photo.
          </Text>

          <ViewShot
            ref={viewShotRef}
            options={{
              format: "png",
              quality: 1,
              result: "tmpfile",
              fileName: "vastra-impact",
            }}
            style={styles.captureWrap}
          >
            <ShareImpactCard firstName={firstName} totalKg={totalKg} />
          </ViewShot>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Button
              label="Close"
              variant="outline"
              onPress={handleClose}
              disabled={sharing}
              style={styles.actionButton}
            />
            <Button
              label="Share Image"
              icon="share"
              variant="primary"
              loading={sharing}
              onPress={() => void handleShare()}
              style={styles.actionButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(17, 24, 39, 0.56)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  sheet: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheetTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  privacyNote: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 14,
    lineHeight: 17,
  },
  captureWrap: {
    borderRadius: radius.lg,
    overflow: "hidden",
    marginBottom: 14,
  },
  impactCard: {
    backgroundColor: colors.primary,
    paddingVertical: 28,
    paddingHorizontal: 22,
    alignItems: "center",
    borderRadius: radius.lg,
    overflow: "hidden",
    position: "relative",
  },
  decorativeCircleTop: {
    position: "absolute",
    top: -48,
    right: -38,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(245, 158, 11, 0.16)",
  },
  decorativeCircleBottom: {
    position: "absolute",
    bottom: -56,
    left: -46,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  logo: {
    width: 82,
    height: 82,
    borderRadius: 20,
    marginBottom: 18,
  },
  metricBlock: {
    alignItems: "center",
    gap: 2,
  },
  firstName: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.white,
    maxWidth: 260,
  },
  subLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.primaryMint,
    marginTop: 2,
  },
  kgValue: {
    fontSize: 44,
    fontWeight: "900",
    color: colors.accentBright,
    marginTop: 6,
    letterSpacing: -0.5,
  },
  kgCaption: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.white,
    marginTop: -2,
  },
  divider: {
    width: 48,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent,
    marginTop: 20,
    marginBottom: 12,
  },
  tagline: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primaryMint,
    letterSpacing: 0.4,
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    textAlign: "center",
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  actionButton: {
    flex: 1,
  },
});
