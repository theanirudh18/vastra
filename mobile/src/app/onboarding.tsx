import { useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, type AppIconName } from "@/components/vastra/AppIcon";
import { Button } from "@/components/vastra/Button";
import { radius, type ThemeColors } from "@/constants/vastraTheme";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTheme } from "@/context/ThemeContext";

interface OnboardingSlide {
  key: string;
  icon: AppIconName;
  title: string;
  description: string;
  accentBg: string;
  accentColor: string;
}

function getSlides(colors: ThemeColors): readonly OnboardingSlide[] {
  return [
    {
      key: "find",
      icon: "map",
      title: "Find",
      description:
        "Locate nearby Vastra donation bins on the map, filter by clothing type, and open directions in one tap.",
      accentBg: colors.primarySoft,
      accentColor: colors.primaryText,
    },
    {
      key: "scan",
      icon: "scan",
      title: "Scan",
      description:
        "Drop off your clothes and scan the QR code on the bin to verify and record your donation securely.",
      accentBg: colors.accentSoft,
      accentColor: colors.accentText,
    },
    {
      key: "earn",
      icon: "trophy",
      title: "Earn",
      description:
        "Collect points for every item donated, unlock weight-based badges, and track your community impact.",
      accentBg: colors.primarySoft,
      accentColor: colors.primaryText,
    },
  ];
}

export default function OnboardingScreen() {
  const { width } = useWindowDimensions();
  const { completeOnboarding } = useOnboarding();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const slides = useMemo(() => getSlides(colors), [colors]);
  const listRef = useRef<FlatList<OnboardingSlide> | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const isLastSlide = activeIndex === slides.length - 1;

  async function handleFinish() {
    if (finishing) return;
    setFinishing(true);
    try {
      await completeOnboarding();
    } finally {
      setFinishing(false);
    }
  }

  function handleNext() {
    if (isLastSlide) {
      void handleFinish();
      return;
    }
    const nextIndex = activeIndex + 1;
    listRef.current?.scrollToIndex({ index: nextIndex, animated: true });
    setActiveIndex(nextIndex);
  }

  function handleScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offsetX = event.nativeEvent.contentOffset.x;
    if (width <= 0) return;
    const index = Math.round(offsetX / width);
    if (index >= 0 && index < slides.length) {
      setActiveIndex(index);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.stepLabel}>
          {activeIndex + 1} / {slides.length}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Skip onboarding"
          disabled={finishing}
          onPress={() => void handleFinish()}
          style={styles.skipButton}
        >
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      <FlatList
        ref={listRef}
        data={slides}
        keyExtractor={(item) => item.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={handleScrollEnd}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={[styles.iconCircle, { backgroundColor: item.accentBg }]}>
              <AppIcon name={item.icon} size={56} color={item.accentColor} />
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        )}
      />

      <View style={styles.footer}>
        <View style={styles.dotsRow} accessibilityLabel={`Slide ${activeIndex + 1} of 3`}>
          {slides.map((slide, idx) => (
            <View
              key={slide.key}
              style={[styles.dot, idx === activeIndex ? styles.dotActive : styles.dotInactive]}
            />
          ))}
        </View>

        <Button
          label={isLastSlide ? "Get Started" : "Next"}
          size="lg"
          loading={finishing}
          onPress={handleNext}
        />
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 4,
    },
    stepLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textMuted,
    },
    skipButton: {
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    skipText: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.primaryText,
    },
    slide: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 32,
    },
    iconCircle: {
      width: 128,
      height: 128,
      borderRadius: 64,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 28,
      borderWidth: 2,
      borderColor: colors.border,
    },
    title: {
      fontSize: 32,
      fontWeight: "800",
      color: colors.primaryText,
      marginBottom: 12,
      textAlign: "center",
    },
    description: {
      fontSize: 16,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 24,
      maxWidth: 320,
    },
    footer: {
      paddingHorizontal: 24,
      paddingBottom: 24,
      gap: 20,
    },
    dotsRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    dot: {
      height: 8,
      borderRadius: radius.pill,
    },
    dotActive: {
      width: 26,
      backgroundColor: colors.accent,
    },
    dotInactive: {
      width: 8,
      backgroundColor: colors.borderStrong,
    },
  });
}
