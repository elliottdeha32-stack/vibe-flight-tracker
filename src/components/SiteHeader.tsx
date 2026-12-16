"use client";

import { BookOpen, Bookmark, ClipboardList, Clock3, Compass, Link2, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import logo from "../app/icon.svg";
import { useSimbrief } from "./SimbriefProvider";
import { StorageWarning } from "./useLocalStorage";

const destinations = [
  { href: "/", name: "Explore", Icon: Compass },
  { href: "/saved", name: "Saved", Icon: Bookmark },
  { href: "/logbook", name: "Logbook", Icon: BookOpen },
  { href: "/briefing", name: "Briefing", Icon: ClipboardList },
];

function UtcClock() {
  const [utc, setUtc] = useState("--:--");
  useEffect(() => {
    const update = () => setUtc(new Date().toISOString().slice(11, 16));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="utc-clock"><Clock3 size={16} />{utc} UTC</span>;
}

export function SiteHeader() {
  const pathname = usePathname();
  const { simbriefId, openAccount } = useSimbrief();
  return (
    <>
      <header className="site-header">
        <div className="container header-content">
          <Link href="/" className="brand">
            <Image src={logo} width={39} height={34} alt="" unoptimized />
            Simple Flights
          </Link>
          <nav aria-label="Main">
            {destinations.map(({ href, name, Icon }) => (
              <Link key={href} href={href} aria-current={(pathname === "/results" ? "/" : pathname) === href ? "page" : undefined}>
                <Icon size={18} />{name}
              </Link>
            ))}
          </nav>
          <div className="header-account">
            <UtcClock />
            <button type="button" className="account-btn" onClick={openAccount} title={simbriefId ? 'SimBrief account · ' + simbriefId : undefined}>
              {simbriefId ? <UserRound size={17} /> : <Link2 size={18} />}
              <span>{simbriefId || "Link SimBrief"}</span>
            </button>
          </div>
        </div>
      </header>
      <StorageWarning />
    </>
  );
}
