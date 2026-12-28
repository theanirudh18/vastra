import { Stack } from "expo-router";

export default function AppLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="bin/[binCode]"
        options={{
          title: "Bin Details",
          headerStyle: { backgroundColor: "#ffffff" },
          headerTintColor: "#11221b",
          headerTitleStyle: { fontWeight: "700" },
          headerBackTitle: "Bins",
        }}
      />
      <Stack.Screen
        name="donate/[binCode]"
        options={{
          title: "Log Donation",
          headerStyle: { backgroundColor: "#ffffff" },
          headerTintColor: "#11221b",
          headerTitleStyle: { fontWeight: "700" },
          headerBackTitle: "Scan",
        }}
      />
      <Stack.Screen
        name="edit-profile"
        options={{
          title: "Edit Profile",
          headerStyle: { backgroundColor: "#ffffff" },
          headerTintColor: "#11221b",
          headerTitleStyle: { fontWeight: "700" },
          headerBackTitle: "Profile",
        }}
      />
      <Stack.Screen
        name="pickups/index"
        options={{
          title: "Pickup Requests",
          headerStyle: { backgroundColor: "#ffffff" },
          headerTintColor: "#11221b",
          headerTitleStyle: { fontWeight: "700" },
        }}
      />
      <Stack.Screen
        name="pickups/new"
        options={{
          title: "Request Pickup",
          headerStyle: { backgroundColor: "#ffffff" },
          headerTintColor: "#11221b",
          headerTitleStyle: { fontWeight: "700" },
          headerBackTitle: "Pickups",
        }}
      />
    </Stack>
  );
}
