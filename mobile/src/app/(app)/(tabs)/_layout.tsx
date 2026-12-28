import { Tabs } from "expo-router";
import { NotificationBellButton } from "@/components/vastra/NotificationBellButton";
import { VastraTabBar } from "@/components/vastra/VastraTabBar";
import { colors } from "@/constants/vastraTheme";

export default function AppTabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <VastraTabBar {...props} />}
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.primary,
          borderBottomWidth: 3,
          borderBottomColor: colors.accent,
        },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: "800", fontSize: 19, color: colors.white },
        headerShadowVisible: true,
        headerRight: () => <NotificationBellButton />,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          headerTitle: "Vastra",
        }}
      />
      <Tabs.Screen
        name="bins"
        options={{
          title: "Bins",
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: "Scan",
        }}
      />
      <Tabs.Screen
        name="impact"
        options={{
          title: "Impact",
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
        }}
      />
    </Tabs>
  );
}
