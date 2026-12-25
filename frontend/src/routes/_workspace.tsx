import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/app/AppShell";
import { RecorderProvider } from "@/components/app/recorder";
import { AgentOrb } from "@/components/app/AgentOrb";
import { AgentPanel } from "@/components/app/AgentPanel";

export const Route = createFileRoute("/_workspace")({
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const [agentOpen, setAgentOpen] = useState(false);

  return (
    <RecorderProvider>
      <AppShell>
        <Outlet />
      </AppShell>
      <AgentOrb onClick={() => setAgentOpen(true)} active={agentOpen} />
      <AgentPanel open={agentOpen} onClose={() => setAgentOpen(false)} />
    </RecorderProvider>
  );
}
