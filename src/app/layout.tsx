import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import "@fontsource-variable/inter";
import { SimbriefProvider } from "@/components/SimbriefProvider";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";
import "./finder.css";

export const metadata: Metadata = {
  title: "Simple Flights · Flight finder for SimBrief",
  description: "Explore routes by aircraft, airline and flight time. Send flights to SimBrief, review your briefing and log your simulator flights.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SimbriefProvider>
          <SiteHeader />
          <main>{children}</main>
          <footer className="container site-footer">
            <span>Simple Flights · For flight simulation only</span>
            <a href="https://dispatch.simbrief.com/" target="_blank" rel="noopener noreferrer">SimBrief Dispatch <ArrowUpRight size={14} /></a>
          </footer>
        </SimbriefProvider>
      </body>
    </html>
  );
}
