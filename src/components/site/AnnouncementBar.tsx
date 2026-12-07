import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** One line above the header. Black on purpose, so it reads as news and not as part of the navigation. Change the text and link here. */
export const ANNOUNCEMENT = {
  text: "Agent OS is in preview: run agents as a governed mesh,",
  more: " with a person in charge of the decisions.",
  cta: "See Agent OS",
  href: "/product/agent-os",
};

export function AnnouncementBar() {
  return (
    <div className="bg-black text-white/80 border-b border-white/10">
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 min-h-10 py-2 flex items-center justify-center gap-x-3 gap-y-1 flex-wrap text-[13px] text-center">
        <span>{ANNOUNCEMENT.text}<span className="hidden sm:inline">{ANNOUNCEMENT.more}</span></span>
        <Link href={ANNOUNCEMENT.href} className="inline-flex items-center gap-1 font-semibold text-accent-500 hover:text-accent-300 whitespace-nowrap">
          {ANNOUNCEMENT.cta} <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}
