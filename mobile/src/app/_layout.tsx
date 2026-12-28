import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { VastraSplash } from "@/components/vastra/VastraSplash";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { queryClient } from "@/lib/queryClient";

function RootNavigator() {
  const { status } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [introDone, setIntroDone] = useState(false);

  const handleIntroFinish = useCallback(() => {
    setIntroDone(true);
  }, []);

  useEffect(() => {
    const firstSegment = segments[0];

    if (status === "loading" || status === "unreachable") {
      if (firstSegment !== undefined) {
        router.replace("/");
      }
      return;
    }

    const inAuthGroup = firstSegment === "(auth)";
    const inAppGroup = firstSegment === "(app)";

    if (status === "authenticated" && !inAppGroup) {
      router.replace("/(app)/(tabs)");
    } else if (status === "unauthenticated" && !inAuthGroup) {
      router.replace("/(auth)/login");
    }
  }, [status, segments, router]);

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={introDone ? "dark" : "light"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(app)" />
      </Stack>
      {!introDone ? <VastraSplash onFinish={handleIntroFinish} /> : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
