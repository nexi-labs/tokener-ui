"use client";

import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import { RackScene } from "@/components/site/hw/RackScene";

export type AsideKind = "login" | "signup" | "recovery" | "invite" | "access";

const ASIDES: Record<AsideKind, { eyebrow: string; line: string }> = {
  login: { eyebrow: "Sign in", line: "Welcome back to your organization's AI control plane." },
  signup: { eyebrow: "Get started free", line: "Create your organization and send your first request today." },
  recovery: { eyebrow: "Account recovery", line: "Resetting a password signs you out everywhere else." },
  invite: { eyebrow: "You are invited", line: "Choose a password to join your team." },
  access: { eyebrow: "Request access", line: "An administrator reviews each request." },
};

/** What the brand panel shows beside a form: one line and the server rack, drawn straight on the panel, with a unit sliding out every few seconds. No carousel, no lists. */
export function AuthAside({ kind }: { kind: AsideKind }) {
  const a = ASIDES[kind];
  return (
    <div className="tok-keep relative flex-1 flex flex-col min-h-0">
      <div className="mt-[clamp(4px,3vh,32px)]">
        <p className="font-code text-accent-500 text-[11px] font-medium tracking-[0.2em] uppercase mb-3">{a.eyebrow}</p>
        <h2 className="font-editorial text-text-inverse text-[2.3rem] xl:text-[2.8rem] leading-[1.05]"><span className="block">Every model. Every agent.</span><span className="block">Under control.</span></h2>
        <p className="text-text-tertiary text-[15px] mt-4 max-w-[480px] [@media(max-height:780px)]:hidden">{a.line}</p>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center pb-2">
        <RackScene interactive={false} auto tone="dark" className="h-full w-full max-w-[680px] [&_div]:h-full [&_svg]:!h-full [&_svg]:!w-full" />
      </div>
    </div>
  );
}
