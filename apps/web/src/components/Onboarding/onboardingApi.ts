import { apiFetch } from "@/lib/apiFetch";
import { getHttpApiBase } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/auth";
import { getAuthSessionSnapshot, subscribeAuthSession } from "@/lib/authSession";
import { useSyncExternalStore } from "react";

export type OnboardingView = {
  state: { kind: "new" | "legacy"; welcomeDone: boolean; skipped: boolean; tourStep: number; updateStep: number; tourDone: boolean; hintsSeen: string[]; version: number; rewardClaimed: boolean };
  flags: { showWelcome: boolean; showTour: boolean; showLegacyOffer: boolean; showUpdates: boolean; hintsEnabled: boolean; rewardAvailable: boolean };
  config: { rewardRubies: number; tutorialVersion: number; tourSteps: number; updates: string[] };
};

export type OnboardingAction =
  | { type: "position" | "update_position"; step: number; version: number }
  | { type: "updates_seen"; version: number }
  | { type: "skip" }
  | { type: "tour_step"; step: number }
  | { type: "tour_done" }
  | { type: "hint_seen"; id: string }
  | { type: "legacy_offer_shown" }
  | { type: "replay" }
  | { type: "hints_reset" };

export function useOnboardingUserId() {
  const session = useSyncExternalStore(subscribeAuthSession, getAuthSessionSnapshot, getAuthSessionSnapshot);
  return session.user?.id;
}

export const onboardingKey = (userId?: string) => ["onboarding", userId] as const;

function headers(): Record<string, string> {
  const token = getAuthToken();
  return { Authorization: `Bearer ${token ?? ""}`, "Content-Type": "application/json" };
}

export async function fetchOnboarding(): Promise<OnboardingView> {
  const res = await apiFetch(`${getHttpApiBase()}/onboarding`, { headers: headers() });
  if (!res.ok) throw new Error(`onboarding ${res.status}`);
  return (await res.json()) as OnboardingView;
}

export async function sendOnboarding(action: OnboardingAction): Promise<OnboardingView> {
  const res = await apiFetch(`${getHttpApiBase()}/onboarding`, { method: "PATCH", headers: headers(), body: JSON.stringify(action) });
  if (!res.ok) throw new Error(`onboarding ${res.status}`);
  return (await res.json()) as OnboardingView;
}

export async function claimOnboardingReward(): Promise<{ granted: boolean; amount: number; balance: number | null }> {
  const res = await apiFetch(`${getHttpApiBase()}/onboarding/claim-reward`, { method: "POST", headers: headers() });
  if (!res.ok) throw new Error(`onboarding ${res.status}`);
  return (await res.json()) as { granted: boolean; amount: number; balance: number | null };
}
