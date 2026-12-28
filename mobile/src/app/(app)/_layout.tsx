import { Stack } from "expo-router";
import { colors } from "@/constants/vastraTheme";

const headerOptions = {
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.primary,
  headerTitleStyle: { fontWeight: "700" as const, color: colors.text },
  headerShadowVisible: false,
};

export default function AppLayout() {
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
    </Stack>
  );
}
