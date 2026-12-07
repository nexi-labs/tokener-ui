import { useCallback, useEffect, useState } from "react";
import { liveOrgId, useMlopsStatus } from "@/lib/mlops/store";
import { emptyStatement, usageApi, type Statement } from "./usage";

/** The statement to show for a month. Sample workspace: empty. Signed in: what the service computes. */
export function useUsage(month: string): { statement: Statement; ready: boolean; live: boolean; error: string | null; reload: () => void } {
  const { mode } = useMlopsStatus();
  const live = mode === "live"; const org = live ? liveOrgId() : null;
  const [statement, setStatement] = useState<Statement>(emptyStatement(month));
  const [ready, setReady] = useState(!live); const [error, setError] = useState<string | null>(null); const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    if (!live || !org) { setStatement(emptyStatement(month)); setReady(true); setError(null); return; }
    let off = false; setReady(false);
    usageApi.statement(org, month).then((s) => { if (!off) { setStatement(s); setError(null); setReady(true); } }).catch((e: Error) => { if (!off) { setError(e.message); setReady(true); } });
    return () => { off = true; };
  }, [live, org, month, tick]);
  return { statement, ready, live, error, reload };
}
