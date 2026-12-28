import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import {
  getThemeColors,
  lightColors,
  resolveThemeScheme,
  type ResolvedThemeScheme,
  type ThemeColors,
  type ThemeMode,
} from "@/constants/vastraTheme";
import { getThemeMode, setThemeMode as persistThemeMode } from "@/services/preferences";

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedScheme: ResolvedThemeScheme;
  isDark: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: "system",
  resolvedScheme: "light",
  isDark: false,
  colors: lightColors,
  setMode: async () => undefined,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");

  useEffect(() => {
    let active = true;
    getThemeMode()
      .then((stored) => {
        if (active) setModeState(stored);
      })
      .catch(() => {
        // Keep system default if storage fails.
      });
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback(async (nextMode: ThemeMode) => {
    setModeState(nextMode);
    await persistThemeMode(nextMode);
  }, []);

  const resolvedScheme = resolveThemeScheme(mode, systemScheme);
  const colors = getThemeColors(resolvedScheme);
  const isDark = resolvedScheme === "dark";

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, resolvedScheme, isDark, colors, setMode }),
    [mode, resolvedScheme, isDark, colors, setMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
