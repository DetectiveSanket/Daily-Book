import { DesktopSidebar } from "@/components/navigation/desktop-sidebar";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import type { WorkspaceUserSummary } from "@/components/navigation/user-menu";
import { WorkspaceHeader } from "./workspace-header";

export function WorkspaceShell({
  user,
  children,
}: {
  user: WorkspaceUserSummary;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <DesktopSidebar user={user} />

      <div className="flex min-h-screen flex-col md:pl-64">
        <WorkspaceHeader user={user} />
        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 md:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
