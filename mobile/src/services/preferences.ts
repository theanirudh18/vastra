import AsyncStorage from "@react-native-async-storage/async-storage";

const ONBOARDING_SEEN_KEY = "vastra_onboarding_seen";

export async function getOnboardingSeen(): Promise<boolean> {
  const value = await AsyncStorage.getItem(ONBOARDING_SEEN_KEY);
  return value === "true";
}

export async function setOnboardingSeen(seen: boolean): Promise<void> {
  if (seen) {
    await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, "true");
  } else {
    await AsyncStorage.removeItem(ONBOARDING_SEEN_KEY);
  }
}
