import Image from "next/image";
import Link from "next/link";
import { InfraSkyline } from "@/components/site/hw/InfraSkyline";
import { HeroField } from "@/components/site/HeroField";

/**
 * The dark panel on the left of every sign-in and sign-up screen. It matches the console's own sidebar so signing in does not feel like a
 * separate marketing site bolted onto the product. It carries the skyline pattern along its foot, with the page's own art above it.
 */
export function BrandFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative hidden lg:flex lg:w-[58%] xl:w-[60%] bg-ink-800 flex-col px-10 xl:px-14 py-8 h-screen sticky top-0 overflow-y-auto overflow-x-hidden">
      <HeroField spots={[{ x: 0.88, y: 0.14, k: 0.6 }, { x: 0.07, y: 0.62, k: 0.5 }, { x: 0.92, y: 0.7, k: 0.5 }]} />
      <div aria-hidden className="absolute inset-x-0 bottom-0 pointer-events-none opacity-60"><InfraSkyline tone="dark" seed={6} /></div>

      <div className="relative flex-1 flex flex-col w-full max-w-[752px] mx-auto min-h-0 pb-16">
        <Link href="/" className="shrink-0 w-fit">
          <Image src="/brand/logo-dark.svg" alt="tok∑ner" width={150} height={47} priority />
        </Link>
        <div className="flex-1 flex flex-col mt-6 min-h-0">{children}</div>
      </div>
    </div>
  );
}
