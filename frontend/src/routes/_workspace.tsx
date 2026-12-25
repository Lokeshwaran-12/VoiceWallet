import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/app/AppShell";
import { RecorderProvider } from "@/components/app/recorder";

export const Route = createFileRoute("/_workspace")({
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  return (
    <RecorderProvider>
      <AppShell>
        <Outlet />
      </AppShell>
    </RecorderProvider>
  );
}
