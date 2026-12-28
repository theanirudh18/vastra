import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Image, StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/vastraTheme";

const iconSource = require("../../../assets/icon-v2.png");

interface VastraSplashProps {
  onFinish: () => void;
}

export function VastraSplash({ onFinish }: VastraSplashProps) {
  const [iconOpacity] = useState(() => new Animated.Value(0));
  const [iconScale] = useState(() => new Animated.Value(0.88));
  const [taglineOpacity] = useState(() => new Animated.Value(0));
  const [taglineTranslateY] = useState(() => new Animated.Value(10));
  const [containerOpacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function runIntro() {
      let reduceMotion = false;
      try {
        reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();
      } catch {
        reduceMotion = false;
      }

      if (!active) return;

      if (reduceMotion) {
        iconOpacity.setValue(1);
        iconScale.setValue(1);
        taglineOpacity.setValue(1);
        taglineTranslateY.setValue(0);

        timer = setTimeout(() => {
          if (active) onFinish();
        }, 700);
        return;
      }

      // Total duration ~1.6s (strictly under 2 seconds).
      Animated.sequence([
        Animated.parallel([
          Animated.timing(iconOpacity, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.spring(iconScale, {
            toValue: 1,
            friction: 7,
            tension: 90,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(taglineOpacity, {
            toValue: 1,
            duration: 340,
            useNativeDriver: true,
          }),
          Animated.timing(taglineTranslateY, {
            toValue: 0,
            duration: 340,
            useNativeDriver: true,
          }),
        ]),
        Animated.delay(520),
        Animated.timing(containerOpacity, {
          toValue: 0,
          duration: 280,
          useNativeDriver: true,
        }),
      ]).start(() => {
        if (active) onFinish();
      });
    }

    void runIntro();

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [iconOpacity, iconScale, taglineOpacity, taglineTranslateY, containerOpacity, onFinish]);

  return (
    <Animated.View style={[styles.container, { opacity: containerOpacity }]} pointerEvents="none">
      <Animated.View
        style={[
          styles.iconFrame,
          {
            opacity: iconOpacity,
            transform: [{ scale: iconScale }],
          },
        ]}
      >
        <Image source={iconSource} style={styles.icon} resizeMode="contain" />
      </Animated.View>

      <Animated.View
        style={{
          opacity: taglineOpacity,
          transform: [{ translateY: taglineTranslateY }],
        }}
      >
        <Text style={styles.tagline}>Donate with purpose</Text>
      </Animated.View>

      <View style={styles.bottomSpacer} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    inset: 0,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    paddingHorizontal: 32,
  },
  iconFrame: {
    width: 196,
    height: 196,
    borderRadius: 42,
    overflow: "hidden",
    backgroundColor: colors.primary,
    marginBottom: 24,
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  icon: {
    width: "100%",
    height: "100%",
  },
  tagline: {
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 1.4,
    color: colors.primaryMint,
    textAlign: "center",
  },
  bottomSpacer: {
    height: 36,
  },
});
