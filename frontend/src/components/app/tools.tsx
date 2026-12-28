import {
  createContext,
  useContext,
  useMemo,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import type { Reminder } from "@/lib/ledger";
import { CallScreen } from "./CallScreen";
import { ReceiptScanner } from "./ReceiptScanner";
import { WalletAI, type Origin } from "./WalletAI";

interface Tools {
  /** Opens the receipt scanner. */
  scan: () => void;
  /** Opens wallet.ai, growing out of the button that was pressed. */
  ask: (e: MouseEvent<HTMLElement>) => void;
  /** Has the voice agent call someone who owes money. */
  call: (reminder: Reminder) => void;
}
const ToolsContext = createContext<Tools | null>(null);

export function useTools() {
  const ctx = useContext(ToolsContext);
  if (!ctx) throw new Error("useTools must be used inside ToolsProvider");
  return ctx;
}

export function ToolsProvider({ children }: { children: ReactNode }) {
  const [scanOpen, setScanOpen] = useState(false);
  const [origin, setOrigin] = useState<Origin>({ x: 0, y: 0 });
  const [askOpen, setAskOpen] = useState(false);
  const [calling, setCalling] = useState<Reminder | null>(null);
  const value = useMemo<Tools>(
    () => ({
      scan: () => setScanOpen(true),
      ask: (e) => {
        const box = e.currentTarget.getBoundingClientRect();
        setOrigin({ x: box.left + Math.min(28, box.width / 2), y: box.top + box.height / 2 });
        setAskOpen(true);
      },
      call: setCalling,
    }),
    [],
  );
  return (
    <ToolsContext.Provider value={value}>
      {children}
      <ReceiptScanner open={scanOpen} onOpenChange={setScanOpen} />
      <WalletAI open={askOpen} origin={origin} onOpenChange={setAskOpen} />
      <CallScreen reminder={calling} onClose={() => setCalling(null)} />
    </ToolsContext.Provider>
  );
}
