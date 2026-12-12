"use client";

import Link from "next/link";
import { useSimbrief } from "./SimbriefProvider";

export function SiteHeader() {
  const { simbriefId, openAccount } = useSimbrief();
  return (
    <header className="site-header">
      <Link href="/" className="brand">
        <span aria-hidden>✈</span> Simple Flights
      </Link>
      <button
        className={`account-btn ${simbriefId ? "linked" : ""}`}
        onClick={openAccount}
        aria-label={simbriefId ? `SimBrief account: ${simbriefId}` : "Link SimBrief account"}
        title={simbriefId ? `SimBrief: ${simbriefId}` : "Link your SimBrief account"}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" strokeLinecap="round" />
        </svg>
        {simbriefId && <span className="account-dot" />}
      </button>
    </header>
  );
}
