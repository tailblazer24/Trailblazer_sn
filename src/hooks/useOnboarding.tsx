import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

export type OnboardingData = {
  ageGroup: string;
  profession: string;
  goals: string[];
};

export function useOnboarding() {
  const { user } = useAuth();
  const [onboarded, setOnboarded] = useState<boolean>(false);
  const [onboardingData, setOnboardingData] = useState<OnboardingData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      const data = user.user_metadata?.onboarding as OnboardingData | undefined;
      if (data) {
        setOnboarded(true);
        setOnboardingData(data);
      } else {
        setOnboarded(false);
      }
    } else {
      setOnboarded(false);
      setOnboardingData(null);
    }
    setLoading(false);
  }, [user]);

  const saveOnboarding = async (data: OnboardingData) => {
    if (!user) return { error: new Error("Not logged in") };
    
    // Update Supabase user metadata
    const { data: updatedUser, error } = await supabase.auth.updateUser({
      data: { onboarding: data },
    });

    if (error) return { error };

    setOnboarded(true);
    setOnboardingData(data);
    return { error: null, user: updatedUser.user };
  };

  return { onboarded, onboardingData, saveOnboarding, loading };
}
