"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PowerOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { labelOf, nameOf, reasonFor, setOn, useModulesOff } from "@/lib/modules";
import { useShell } from "./ShellContext";

/** A page of a module or feature that is switched off, or that needs something switched off, is replaced by this explanation. Nothing is deleted. */
export function ModuleGate({ children }: { children: ReactNode }) {
  const off = useModulesOff();
  const { role } = useShell();
  const path = usePathname();
  const r = reasonFor(off, path);
  if (!r) return <>{children}</>;
  const operator = role === "operator";
  const own = off.has(r.id) || r.blockedBy.length === 0;
  return (
    <div className="max-w-xl mx-auto mt-16 text-center" data-testid="module-off">
      <span className="h-12 w-12 rounded-full bg-surface-muted grid place-items-center mx-auto text-text-secondary"><PowerOff size={22} /></span>
      <h1 className="mt-4 text-xl font-semibold tracking-tight text-text-primary">{operator ? `${r.title} is ${own ? "switched off" : "unavailable"}` : `${r.title} is not available yet`}</h1>
      <p className="mt-2 text-sm text-text-secondary leading-relaxed">
        {!operator
          ? "This part of the platform is not open to you yet. Nothing is wrong with your account."
          : own
            ? "It is switched off in Feature Flags, so its pages are hidden from everyone."
            : `${r.title} needs ${r.blockedBy.map(labelOf).join(" and ")}, which ${r.blockedBy.length > 1 ? "are" : "is"} switched off.`}
        {operator && " Nothing was deleted: switch it back on and everything returns as it was."}
      </p>
      {operator && (
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Button variant="primary" onClick={() => void setOn(r.id, true, true)}>Switch {nameOf(r.id)} on{!own || r.blockedBy.length ? " with what it needs" : ""}</Button>
          <Link href="/feature-flags" className="inline-flex items-center h-9 px-3.5 rounded-md border border-border text-sm font-medium text-text-primary hover:bg-surface-muted">Open Feature Flags</Link>
        </div>
      )}
    </div>
  );
}
