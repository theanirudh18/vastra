import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Polygon, Stop } from "react-native-svg";
import { AppIcon, getBadgeIconName } from "@/components/vastra/AppIcon";
import { useTheme } from "@/context/ThemeContext";
import { getHexBadgePalette } from "@/utils/rewards";

interface HexBadgeProps {
  badgeKey: string;
  earned: boolean;
  size?: number;
  highlighted?: boolean;
}

// Pointy-top regular hexagon vertices for a 100x100 viewBox
const OUTER_HEX = "50,3 92,27 92,73 50,97 8,73 8,27";
const RING_HEX = "50,9 87,30 87,70 50,91 13,70 13,30";
const INNER_HEX = "50,14 82,32.5 82,67.5 50,86 18,67.5 18,32.5";
const SHEEN_FACET = "50,14 82,32.5 50,48 18,32.5";

export function HexBadge({ badgeKey, earned, size = 80, highlighted = false }: HexBadgeProps) {
  const { isDark } = useTheme();
  const palette = getHexBadgePalette(badgeKey, earned, isDark);
  const gradId = `hex-grad-${badgeKey}-${earned ? "on" : "off"}-${isDark ? "d" : "l"}`;
  const iconSize = Math.round(size * 0.34);

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={palette.innerTop} />
            <Stop offset="1" stopColor={palette.innerBottom} />
          </LinearGradient>
        </Defs>

        {highlighted ? (
          <Polygon
            points="50,0 96,25.5 96,74.5 50,100 4,74.5 4,25.5"
            fill="none"
            stroke={earned ? palette.ring : palette.outer}
            strokeWidth={2.5}
            strokeOpacity={0.75}
          />
        ) : null}

        <Polygon points={OUTER_HEX} fill={palette.outer} />
        <Polygon points={RING_HEX} fill={palette.ring} fillOpacity={earned ? 0.92 : 0.7} />
        <Polygon points={INNER_HEX} fill={`url(#${gradId})`} />
        <Polygon
          points={SHEEN_FACET}
          fill="#FFFFFF"
          fillOpacity={earned ? 0.2 : isDark ? 0.06 : 0.22}
        />
      </Svg>

      <View style={styles.iconOverlay} pointerEvents="none">
        <AppIcon
          name={earned ? getBadgeIconName(badgeKey) : "lock"}
          size={iconSize}
          color={palette.iconColor}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  iconOverlay: {
    position: "absolute",
    inset: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
