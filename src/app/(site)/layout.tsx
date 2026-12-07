import "@fontsource/fraunces/latin-300.css";
import "@fontsource/fraunces/latin-400.css";
import { AnnouncementBar } from "@/components/site/AnnouncementBar";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteWaves } from "@/components/site/SiteWaves";
import { SiteFooter } from "@/components/site/SiteFooter";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <SiteWaves />
      <div className="relative z-10"><AnnouncementBar /></div>
      <SiteHeader />
      <main className="flex-1 relative z-10">{children}</main>
      <div className="relative z-10"><SiteFooter /></div>
    </div>
  );
}
