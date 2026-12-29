import { Stack } from "expo-router";
import { useTheme } from "@/context/ThemeContext";

export default function AppLayout() {
  const { colors } = useTheme();

  const headerOptions = {
    headerStyle: {
      backgroundColor: colors.headerBg,
      borderBottomWidth: 2,
      borderBottomColor: colors.accent,
    },
    headerTintColor: colors.white,
    headerTitleStyle: { fontWeight: "800" as const, fontSize: 19, color: colors.white },
    headerShadowVisible: true,
  };

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="bin/[binCode]"
        options={{
          ...headerOptions,
          title: "Bin Details",
          headerBackTitle: "Bins",
        }}
      />
      <Stack.Screen
        name="donate/[binCode]"
        options={{
          ...headerOptions,
          title: "Log Donation",
          headerBackTitle: "Scan",
        }}
      />
      <Stack.Screen
        name="edit-profile"
        options={{
          ...headerOptions,
          title: "Edit Profile",
          headerBackTitle: "Profile",
        }}
      />
      <Stack.Screen
        name="change-password"
        options={{
          ...headerOptions,
          title: "Change Password",
          headerBackTitle: "Profile",
        }}
      />
      <Stack.Screen
        name="pickups/index"
        options={{
          ...headerOptions,
          title: "Pickup Requests",
        }}
      />
      <Stack.Screen
        name="pickups/new"
        options={{
          ...headerOptions,
          title: "Request Pickup",
          headerBackTitle: "Pickups",
        }}
      />
      <Stack.Screen
        name="clothing-guide"
        options={{
          ...headerOptions,
          title: "Clothing Guide",
        }}
      />
      <Stack.Screen
        name="notifications"
        options={{
          ...headerOptions,
          title: "Notifications",
        }}
      />
      <Stack.Screen
        name="rewards"
        options={{
          ...headerOptions,
          title: "My Rewards",
        }}
      />
    </Stack>
  );
}
