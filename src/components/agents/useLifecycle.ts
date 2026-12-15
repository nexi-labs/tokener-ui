"use client";

import { useEffect, useRef, useState } from "react";
import type { Agent, AgentState } from "@/lib/agents/types";
import type { Health } from "@/lib/agents/topology";

/** What just happened to an agent, so the Constellation can show it: it was registered, shut down, brought back, retired, or started failing. */
export type FxKind = "register" | "shutdown" | "resume" | "vanish" | "fail";
export type Fx = { kind: FxKind; at: number };

/** How long each effect plays, in milliseconds. The CSS durations in globals.css match these. */
export const FX_MS: Record<FxKind, number> = { register: 3400, shutdown: 2500, resume: 1400, vanish: 1700, fail: 2600 };

/** An agent created this recently is shown arriving when the Constellation opens. */
const RECENT_MS = 20_000;

type Seen = { state: AgentState; health: Health };

/**
 * Watches the agents and reports changes as short-lived effects. The first set of agents is only remembered, so opening the page does not
 * animate everything. After that, an agent that appears is a registration, one that goes from active to suspended or retired is a shutdown,
 * one that goes back to active is a resume, and one that becomes failing while active is a failure.
 */
export function useLifecycle(agents: Agent[], healthOf: (a: Agent) => Health): Record<string, Fx> {
  const prev = useRef<Map<string, Seen> | null>(null);
  const [fx, setFx] = useState<Record<string, Fx>>({});

  useEffect(() => {
    const now = Date.now();
    const next = new Map<string, Seen>(agents.map((a) => [a.id, { state: a.state, health: healthOf(a) }]));
    const before = prev.current; prev.current = next;
    const add: Record<string, Fx> = {};
    // On opening the page, an agent registered in the last few seconds still plays its arrival, so registering one and then switching to the Constellation shows it.
    if (!before) { for (const a of agents) if (now - Date.parse(a.createdAt) < RECENT_MS) add[a.id] = { kind: "register", at: now }; }
    else for (const [id, cur] of next) {
      const was = before.get(id);
      if (!was) { add[id] = { kind: "register", at: now }; continue; }
      if (was.state === "active" && cur.state !== "active") add[id] = { kind: cur.state === "retired" ? "vanish" : "shutdown", at: now };
      else if (was.state !== "active" && cur.state === "active") add[id] = { kind: "resume", at: now };
      else if (cur.state === "active" && was.health !== "failing" && cur.health === "failing") add[id] = { kind: "fail", at: now };
    }
    if (!Object.keys(add).length) return;
    setFx((f) => ({ ...f, ...add }));
    // These timers run to the end even if the agents change again, so a later change cannot leave an effect stuck on.
    for (const [id, e] of Object.entries(add)) setTimeout(() => setFx((f) => (f[id]?.at === e.at ? Object.fromEntries(Object.entries(f).filter(([k]) => k !== id)) : f)), FX_MS[e.kind]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents]);

  return fx;
}
