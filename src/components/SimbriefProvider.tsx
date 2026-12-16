"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { Modal } from "./Modal";
import { SimbriefLinkForm } from "./SimbriefLinkForm";
import { useLocalStorage } from "./useLocalStorage";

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
export function SimbriefProvider({ children }: { children: ReactNode }) {
  const [simbriefId, setSimbriefId] = useLocalStorage<string | null>(ID_KEY, null);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const value = useMemo(() => ({ simbriefId, openAccount: () => setOpen(true) }), [simbriefId]);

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
            skipLabel="Cancel"
          />
        </Modal>
      )}
    </SimbriefContext.Provider>
  );
}
