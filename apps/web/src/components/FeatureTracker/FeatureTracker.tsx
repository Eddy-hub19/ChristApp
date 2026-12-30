"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";
import { featureForPath, trackFeature } from "@/lib/features";

/** Отмечает посещения страниц-функций. */
export default function FeatureTracker() {
  const feature = featureForPath(usePathname());
  useEffect(() => {
    if (feature) trackFeature(feature);
  }, [feature]);
  return null;
}
