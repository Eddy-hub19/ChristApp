"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { readProgress, writeProgress, type PeopleProgress } from "./progress";

export function useProgress() {
  const { user, loading } = useAuth();
  const userId = user?.id ?? "guest";
  const [progress, setProgress] = useState<PeopleProgress | null>(null);

  useEffect(() => {
    if (!loading) setProgress(readProgress(userId));
  }, [userId, loading]);

  const update = useCallback(
    (change: (all: PeopleProgress) => PeopleProgress) => {
      const next = change(readProgress(userId));
      writeProgress(userId, next);
      setProgress(next);
    },
    [userId],
  );

  return { progress: progress ?? {}, ready: progress !== null, update };
}
