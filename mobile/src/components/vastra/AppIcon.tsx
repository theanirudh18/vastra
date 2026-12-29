import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ColorValue } from "react-native";
import { useTheme } from "@/context/ThemeContext";

type IconSpec = Extract<SymbolViewProps["name"], object>;

const ICONS = {
  home: { ios: "house.fill", android: "home", web: "home" },
  map: { ios: "map.fill", android: "map", web: "map" },
  scan: { ios: "qrcode.viewfinder", android: "qr_code_scanner", web: "qr_code_scanner" },
  trophy: { ios: "trophy.fill", android: "trophy", web: "trophy" },
  profile: { ios: "person.fill", android: "person", web: "person" },
  myLocation: { ios: "location.fill", android: "my_location", web: "my_location" },
  camera: { ios: "camera.fill", android: "photo_camera", web: "photo_camera" },
  checkCircle: {
    ios: "checkmark.circle.fill",
    android: "check_circle",
    web: "check_circle",
  },
  lock: { ios: "lock.fill", android: "lock", web: "lock" },
  verified: { ios: "checkmark.seal.fill", android: "verified", web: "verified" },
  award: { ios: "rosette", android: "workspace_premium", web: "workspace_premium" },
  medal: { ios: "medal.fill", android: "military_tech", web: "military_tech" },
  shipping: { ios: "shippingbox.fill", android: "local_shipping", web: "local_shipping" },
  pin: { ios: "mappin.and.ellipse", android: "location_on", web: "location_on" },
  error: { ios: "exclamationmark.circle.fill", android: "error", web: "error" },
  inbox: { ios: "tray.fill", android: "inbox", web: "inbox" },
  star: { ios: "star.fill", android: "star", web: "star" },
  eco: { ios: "leaf.fill", android: "eco", web: "eco" },
  heart: { ios: "heart.fill", android: "volunteer_activism", web: "volunteer_activism" },
  shield: { ios: "shield.fill", android: "shield", web: "shield" },
  diamond: { ios: "diamond.fill", android: "diamond", web: "diamond" },
  flame: { ios: "flame.fill", android: "local_fire_department", web: "local_fire_department" },
  wifiOff: { ios: "wifi.slash", android: "wifi_off", web: "wifi_off" },
  add: { ios: "plus.circle.fill", android: "add", web: "add" },
  edit: { ios: "pencil", android: "edit", web: "edit" },
  share: { ios: "square.and.arrow.up", android: "share", web: "share" },
  guide: { ios: "book.fill", android: "menu_book", web: "menu_book" },
  cancel: { ios: "xmark.circle.fill", android: "cancel", web: "cancel" },
  chevronRight: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  bell: { ios: "bell.fill", android: "notifications", web: "notifications" },
  doneAll: { ios: "checkmark.circle", android: "done_all", web: "done_all" },
  directions: {
    ios: "arrow.triangle.turn.up.right.diamond.fill",
    android: "directions",
    web: "directions",
  },
  eye: { ios: "eye.fill", android: "visibility", web: "visibility" },
  eyeOff: { ios: "eye.slash.fill", android: "visibility_off", web: "visibility_off" },
  gift: { ios: "gift.fill", android: "card_giftcard", web: "card_giftcard" },
} as const satisfies Record<string, IconSpec>;

export type AppIconName = keyof typeof ICONS;

const BADGE_ICON_MAP: Record<string, AppIconName> = {
  beginner: "eco",
  helper: "heart",
  supporter: "star",
  hero: "shield",
  legend: "flame",
  super: "diamond",
};

export function getBadgeIconName(badgeKey: string): AppIconName {
  return BADGE_ICON_MAP[badgeKey] ?? "verified";
}

interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: ColorValue;
}

export function AppIcon({ name, size = 20, color }: AppIconProps) {
  const { colors } = useTheme();
  return <SymbolView name={ICONS[name]} size={size} tintColor={color ?? colors.primaryText} />;
}
