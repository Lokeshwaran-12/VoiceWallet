import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/app/AppShell";
import { RecorderProvider } from "@/components/app/recorder";
import { AgentOrb } from "@/components/app/AgentOrb";
import { AgentPanel } from "@/components/app/AgentPanel";
import { ReceiptScanner } from "@/components/app/ReceiptScanner";
import { ScanLine } from "lucide-react";
import { motion } from "motion/react";

export const Route = createFileRoute("/_workspace")({
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const [agentOpen, setAgentOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  return (
    <RecorderProvider>
      <AppShell>
        <Outlet />
      </AppShell>

      {/* Receipt Scanner Button */}
      <motion.button
        onClick={() => setScannerOpen(true)}
        className="fixed bottom-24 left-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-amber-500 text-white shadow-lg hover:bg-amber-600"
        whileTap={{ scale: 0.92 }}
        whileHover={{ scale: 1.05 }}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.1 }}
        aria-label="Scan receipt"
      >
        <ScanLine className="h-6 w-6" />
      </motion.button>

      {/* Agent Orb */}
      <AgentOrb onClick={() => setAgentOpen(true)} active={agentOpen} />

      {/* Panels */}
      <AgentPanel open={agentOpen} onClose={() => setAgentOpen(false)} />
      <ReceiptScanner open={scannerOpen} onClose={() => setScannerOpen(false)} />
    </RecorderProvider>
  );
}
