import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { SimbriefProvider } from "@/components/SimbriefProvider";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Simple Flights",
  description: "Find real-world flights by aircraft, duration and departure airport, then send them to SimBrief.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={geist.variable}>
      <body>
        <SimbriefProvider>
          <SiteHeader />
          <main>{children}</main>
        </SimbriefProvider>
      </body>
    </html>
  );
}
