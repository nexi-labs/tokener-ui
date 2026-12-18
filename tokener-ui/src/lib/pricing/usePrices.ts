import { useCallback, useEffect, useState } from "react";
import { liveOrgId, useMlopsStatus } from "@/lib/mlops/store";
import { pricingApi, shipped, type PriceView } from "./pricing";

/** The price list to show. Sample workspace: the shipped meters, unpriced. Signed in: what the service holds, as at `at` when given. */
export function usePrices(at?: string): { prices: PriceView[]; ready: boolean; live: boolean; error: string | null; reload: () => void } {
  const { mode } = useMlopsStatus();
  const live = mode === "live"; const org = live ? liveOrgId() : null;
  const [prices, setPrices] = useState<PriceView[]>(live ? [] : shipped());
  const [ready, setReady] = useState(!live); const [error, setError] = useState<string | null>(null); const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    if (!live || !org) { setPrices(shipped()); setReady(true); setError(null); return; }
    let off = false;
    pricingApi.list(org, at).then((l) => { if (!off) { setPrices(l); setError(null); setReady(true); } }).catch((e: Error) => { if (!off) { setError(e.message); setReady(true); } });
    return () => { off = true; };
  }, [live, org, at, tick]);
  return { prices, ready, live, error, reload };
}
