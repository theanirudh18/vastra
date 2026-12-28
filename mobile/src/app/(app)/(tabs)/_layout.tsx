import { Tabs } from "expo-router";
import { AppIcon } from "@/components/vastra/AppIcon";
import { colors } from "@/constants/vastraTheme";

export default function AppTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontWeight: "700", fontSize: 11 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "700", color: colors.text },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          headerTitle: "Vastra",
          tabBarIcon: ({ color, size }) => <AppIcon name="home" size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="bins"
        options={{
          title: "Bins",
          tabBarIcon: ({ color, size }) => <AppIcon name="map" size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: "Scan",
          tabBarIcon: ({ color, size }) => <AppIcon name="scan" size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="impact"
        options={{
          title: "Impact",
          tabBarIcon: ({ color, size }) => <AppIcon name="trophy" size={size - 1} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => <AppIcon name="profile" size={size - 1} color={color} />,
        }}
      />
    </Tabs>
  );
}
