"use client";

import { useEffect, useState } from "react";
import type { MetarInfo } from "@/lib/types";

export function useWeather(ids: string) {
  const [loaded, setLoaded] = useState<{ ids: string; metars: Record<string, MetarInfo> } | null>(null);
  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController();
    fetch(`/api/metar?ids=${encodeURIComponent(ids)}`, { signal: controller.signal })
      .then((res) => res.json())
      .then(({ metars }) => setLoaded({ ids, metars: metars ?? {} }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ ids, metars: {} });
      });
    return () => controller.abort();
  }, [ids]);
  return loaded?.ids === ids ? loaded.metars : null;
}
