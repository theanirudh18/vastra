import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getOnboardingSeen, setOnboardingSeen } from "@/services/preferences";

export type OnboardingStatus = "loading" | "needed" | "done";

interface OnboardingContextValue {
  status: OnboardingStatus;
  completeOnboarding: () => Promise<void>;
  replayOnboarding: () => Promise<void>;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<OnboardingStatus>("loading");

  useEffect(() => {
    let active = true;
    getOnboardingSeen()
      .then((seen) => {
        if (active) setStatus(seen ? "done" : "needed");
      })
      .catch(() => {
        // Fail open to avoid blocking users if local storage fails to read.
        if (active) setStatus("done");
      });
    return () => {
      active = false;
    };
  }, []);

  const completeOnboarding = useCallback(async () => {
    try {
      await setOnboardingSeen(true);
    } finally {
      setStatus("done");
    }
  }, []);

  const replayOnboarding = useCallback(async () => {
    await setOnboardingSeen(false);
    setStatus("needed");
  }, []);

  return (
    <OnboardingContext.Provider value={{ status, completeOnboarding, replayOnboarding }}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error("useOnboarding must be used inside OnboardingProvider");
  }
  return ctx;
}
