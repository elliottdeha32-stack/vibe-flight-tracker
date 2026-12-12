"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Modal } from "./Modal";
import { SimbriefLinkForm } from "./SimbriefLinkForm";
import { useHydrated, useLocalStorage } from "./useLocalStorage";

interface SimbriefContextValue {
  simbriefId: string | null;
  openAccount: () => void;
}

const SimbriefContext = createContext<SimbriefContextValue | null>(null);

export function useSimbrief(): SimbriefContextValue {
  const ctx = useContext(SimbriefContext);
  if (!ctx) throw new Error("useSimbrief must be used inside SimbriefProvider");
  return ctx;
}

const ID_KEY = "sf.simbrief.id";
const PROMPTED_KEY = "sf.simbrief.prompted";
const FALSE = false;

export function SimbriefProvider({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const [simbriefId, setSimbriefId] = useLocalStorage<string | null>(ID_KEY, null);
  const [prompted, setPrompted] = useLocalStorage<boolean>(PROMPTED_KEY, FALSE);
  const [manualOpen, setManualOpen] = useState(false);

  // First visit: ask once. Dismissing it (or linking) means we don't nag again; the account button stays available.
  const showPrompt = hydrated && !simbriefId && !prompted;
  const open = manualOpen || showPrompt;

  const close = useCallback(() => {
    setManualOpen(false);
    setPrompted(true);
  }, [setPrompted]);

  const value = useMemo(() => ({ simbriefId, openAccount: () => setManualOpen(true) }), [simbriefId]);

  return (
    <SimbriefContext.Provider value={value}>
      {children}
      {open && (
        <Modal title={simbriefId ? "SimBrief account" : "Link your SimBrief account"} onClose={close}>
          <SimbriefLinkForm
            current={simbriefId}
            onSave={(id) => {
              setSimbriefId(id);
              close();
            }}
            onRemove={simbriefId ? () => { setSimbriefId(null); close(); } : undefined}
            onSkip={close}
            skipLabel={simbriefId ? "Cancel" : "Skip for now"}
          />
        </Modal>
      )}
    </SimbriefContext.Provider>
  );
}
