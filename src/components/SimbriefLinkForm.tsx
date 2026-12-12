"use client";

import { useState } from "react";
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const id = value.trim();
    setError(null);
    setNotice(null);
    if (!isPlausibleSimbriefId(id)) {
      setError("Enter your SimBrief Pilot ID (numbers) or your SimBrief alias.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/simbrief/validate?id=${encodeURIComponent(id)}`);
      const data = (await res.json()) as { valid: boolean | null; reason?: string };
      if (data.valid === false) {
        setError(data.reason ?? "SimBrief doesn't know that ID or alias.");
        return;
      }
      if (data.valid === null) setNotice("Couldn't reach SimBrief to verify this ID, so it was saved without checking.");
      onSave(id);
    } catch {
      setNotice("Couldn't verify the ID right now, so it was saved without checking.");
      onSave(id);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <p className="muted">
        Link your SimBrief account so flights can be sent straight to SimBrief. Your Pilot ID or alias is found on{" "}
        <a href="https://dispatch.simbrief.com/home" target="_blank" rel="noopener noreferrer">
          SimBrief
        </a>{" "}
        under Account Settings. It is stored only in this browser.
      </p>
      <label className="field">
        <span>SimBrief Pilot ID or alias</span>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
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
          {busy ? "Checking…" : current ? "Update" : "Link account"}
        </button>
      </div>
    </form>
  );
}
