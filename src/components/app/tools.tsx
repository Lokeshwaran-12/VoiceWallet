import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { ReceiptScanner } from "./ReceiptScanner";
import { WalletAI } from "./WalletAI";

interface Tools {
  /** Opens the receipt scanner. */
  scan: () => void;
  /** Opens wallet.ai. */
  ask: () => void;
}
const ToolsContext = createContext<Tools | null>(null);

export function useTools() {
  const ctx = useContext(ToolsContext);
  if (!ctx) throw new Error("useTools must be used inside ToolsProvider");
  return ctx;
}

export function ToolsProvider({ children }: { children: ReactNode }) {
  const [scanOpen, setScanOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const value = useMemo(() => ({ scan: () => setScanOpen(true), ask: () => setAskOpen(true) }), []);
  return (
    <ToolsContext.Provider value={value}>
      {children}
      <ReceiptScanner open={scanOpen} onOpenChange={setScanOpen} />
      <WalletAI open={askOpen} onOpenChange={setAskOpen} />
    </ToolsContext.Provider>
  );
}
