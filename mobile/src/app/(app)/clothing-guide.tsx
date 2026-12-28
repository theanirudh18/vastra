import { useRouter } from "expo-router";
import { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { Card } from "@/components/vastra/Card";
import {
  CLOTHING_GUIDE_FOOTER_NOTE,
  CLOTHING_GUIDE_INTRO,
  CLOTHING_GUIDE_SECTIONS,
  type ClothingGuideTone,
} from "@/constants/clothingGuide";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useTheme } from "@/context/ThemeContext";

function getToneStyles(tone: ClothingGuideTone, colors: ThemeColors) {
  if (tone === "accepted") {
    return {
      badgeBg: colors.primarySoft,
      borderColor: colors.primarySoftBorder,
      icon: "checkCircle" as const,
      iconColor: colors.primaryText,
      titleColor: colors.primaryText,
    };
  }
  if (tone === "not_accepted") {
    return {
      badgeBg: colors.dangerSoft,
      borderColor: colors.dangerBorder,
      icon: "cancel" as const,
      iconColor: colors.danger,
      titleColor: colors.danger,
    };
  }
  return {
    badgeBg: colors.accentSoft,
    borderColor: colors.accentBorder,
    icon: "star" as const,
    iconColor: colors.accentText,
    titleColor: colors.accentText,
  };
}

export default function ClothingGuideScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.introCard}>
          <View style={styles.introRow}>
            <View style={styles.introIconWrap}>
              <AppIcon name="guide" size={24} color={colors.white} />
            </View>
            <View style={styles.introCopy}>
              <Text style={styles.introTitle}>{CLOTHING_GUIDE_INTRO.title}</Text>
              <Text style={styles.introSubtitle}>{CLOTHING_GUIDE_INTRO.subtitle}</Text>
            </View>
          </View>
        </Card>

        {CLOTHING_GUIDE_SECTIONS.map((section) => {
          const tone = getToneStyles(section.tone, colors);
          return (
            <Card key={section.id} style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionIconCircle, { backgroundColor: tone.badgeBg }]}>
                  <AppIcon name={tone.icon} size={18} color={tone.iconColor} />
                </View>
                <View style={styles.sectionHeaderCopy}>
                  <Text style={[styles.sectionTitle, { color: tone.titleColor }]}>
                    {section.title}
                  </Text>
                  <Text style={styles.sectionSubtitle}>{section.subtitle}</Text>
                </View>
              </View>

              <View style={styles.itemsList}>
                {section.items.map((item, idx) => (
                  <View
                    key={`${section.id}-${item.title}`}
                    style={[
                      styles.itemRow,
                      {
                        backgroundColor: tone.badgeBg,
                        borderColor: tone.borderColor,
                      },
                    ]}
                  >
                    {section.tone === "prepare" ? (
                      <View style={styles.stepBadge}>
                        <Text style={styles.stepBadgeText}>{idx + 1}</Text>
                      </View>
                    ) : (
                      <View style={styles.itemIcon}>
                        <AppIcon name={tone.icon} size={16} color={tone.iconColor} />
                      </View>
                    )}
                    <View style={styles.itemCopy}>
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      <Text style={styles.itemDetail}>{item.detail}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </Card>
          );
        })}

        <Card style={styles.footerCard}>
          <Text style={styles.footerNote}>{CLOTHING_GUIDE_FOOTER_NOTE}</Text>
          <View style={styles.footerActions}>
            <Button
              label="Scan Bin QR Code"
              icon="scan"
              variant="primary"
              onPress={() => router.push("/(app)/(tabs)/scan")}
            />
            <Button
              label="Request Pickup"
              icon="shipping"
              variant="outline"
              onPress={() => router.push("/(app)/pickups")}
            />
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 16,
      gap: 14,
      paddingBottom: 28,
    },
    introCard: {
      backgroundColor: colors.heroBg,
      borderColor: colors.heroBorder,
    },
    introRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    introIconWrap: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: "rgba(255,255,255,0.16)",
      alignItems: "center",
      justifyContent: "center",
    },
    introCopy: {
      flex: 1,
    },
    introTitle: {
      fontSize: 21,
      fontWeight: "800",
      color: colors.white,
    },
    introSubtitle: {
      fontSize: 13,
      color: colors.primaryMint,
      marginTop: 4,
      lineHeight: 19,
    },
    sectionCard: {
      gap: 12,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    sectionIconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    sectionHeaderCopy: {
      flex: 1,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: "800",
    },
    sectionSubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 1,
    },
    itemsList: {
      gap: 8,
    },
    itemRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      borderRadius: radius.md,
      borderWidth: 1,
      padding: 12,
    },
    itemIcon: {
      marginTop: 2,
    },
    stepBadge: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 1,
    },
    stepBadgeText: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.onAccent,
    },
    itemCopy: {
      flex: 1,
    },
    itemTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    itemDetail: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 18,
    },
    footerCard: {
      gap: 12,
    },
    footerNote: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 19,
    },
    footerActions: {
      gap: 10,
    },
  });
}
