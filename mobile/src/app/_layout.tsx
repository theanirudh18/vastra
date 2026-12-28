import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { VastraSplash } from "@/components/vastra/VastraSplash";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { OnboardingProvider, useOnboarding } from "@/context/OnboardingContext";
import { ThemeProvider, useTheme } from "@/context/ThemeContext";
import { queryClient } from "@/lib/queryClient";

function RootNavigator() {
  const { status: authStatus } = useAuth();
  const { status: onboardingStatus } = useOnboarding();
  const { isDark } = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const [introDone, setIntroDone] = useState(false);

  const handleIntroFinish = useCallback(() => {
    setIntroDone(true);
  }, []);

  useEffect(() => {
    const firstSegment = segments[0];

    if (onboardingStatus === "loading") {
      if (firstSegment !== undefined) {
        router.replace("/");
      }
      return;
    }

    if (onboardingStatus === "needed") {
      if (firstSegment !== "onboarding") {
        router.replace("/onboarding");
      }
      return;
    }

    if (authStatus === "loading" || authStatus === "unreachable") {
      if (firstSegment !== undefined) {
        router.replace("/");
      }
      return;
    }

    const inAuthGroup = firstSegment === "(auth)";
    const inAppGroup = firstSegment === "(app)";

    if (authStatus === "authenticated" && !inAppGroup) {
      router.replace("/(app)/(tabs)");
    } else if (authStatus === "unauthenticated" && !inAuthGroup) {
      router.replace("/(auth)/login");
    }
  }, [authStatus, onboardingStatus, segments, router]);

  const useLightStatusBar =
    !introDone || isDark || (onboardingStatus !== "needed" && authStatus === "authenticated");

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={useLightStatusBar ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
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
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <OnboardingProvider>
            <AuthProvider>
              <RootNavigator />
            </AuthProvider>
          </OnboardingProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
