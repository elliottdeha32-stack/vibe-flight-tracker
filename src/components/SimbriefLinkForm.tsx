"use client";

import { useEffect, useRef, useState } from "react";
import { isPlausibleSimbriefId } from "@/lib/simbrief";

export function SimbriefLinkForm({
  current,
  onSave,
  onRemove,
  onSkip,
  skipLabel = "Not now",
}: {
  current: string | null;
  onSave: (id: string) => void;
  onRemove?: () => void;
  onSkip?: () => void;
  skipLabel?: string;
}) {
  const [value, setValue] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const validation = useRef<AbortController | null>(null);
  useEffect(() => () => validation.current?.abort(), []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const id = value.trim();
    setError(null);
    if (notice) {
      onSave(id);
      return;
    }
    if (!isPlausibleSimbriefId(id)) {
      setError("Enter your SimBrief Pilot ID (numbers) or your SimBrief alias.");
      return;
    }
    const controller = new AbortController();
    validation.current = controller;
    setBusy(true);
    try {
      const res = await fetch("/api/simbrief/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
        signal: controller.signal,
      });
      const data = (await res.json()) as { valid: boolean | null; reason?: string };
      if (controller.signal.aborted) return;
      if (data.valid === false) {
        setError(data.reason ?? "SimBrief doesn't know that ID or alias.");
        return;
      }
      if (data.valid !== true) setNotice("Couldn’t reach SimBrief to verify this ID. Save anyway?");
      else onSave(id);
    } catch {
      if (!controller.signal.aborted) setNotice("Couldn’t verify this ID right now. Save anyway?");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <p className="muted">
        Import your latest flight plan on the Briefing page. Find your Pilot ID or alias in{" "}
        <a href="https://dispatch.simbrief.com/home" target="_blank" rel="noopener noreferrer">
          SimBrief
        </a>{" "}
        Account Settings. We store it in this browser. Dispatch uses the account you’re signed into on SimBrief.
      </p>
      <label className="field">
        <span>SimBrief Pilot ID or alias</span>
        <input
          value={value}
          onChange={(e) => { setValue(e.target.value); setNotice(null); setError(null); }}
          disabled={busy}
          placeholder="e.g. 123456 or MyAlias"
          autoComplete="off"
          autoFocus
        />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="notice">{notice}</p>}
      <div className="row end">
        {onRemove && (
          <button type="button" className="btn ghost danger" onClick={onRemove}>
            Unlink
          </button>
        )}
        {onSkip && (
          <button type="button" className="btn ghost" onClick={onSkip}>
            {skipLabel}
          </button>
        )}
        <button type="submit" className="btn primary" disabled={busy || !value.trim()}>
          {busy ? "Checking…" : notice ? "Save anyway" : current ? "Update" : "Link account"}
        </button>
      </div>
    </form>
  );
}
