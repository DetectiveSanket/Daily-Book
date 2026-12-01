import { QuickCaptureProvider } from "@/components/inbox/quick-capture-provider";
import { DesktopSidebar } from "@/components/navigation/desktop-sidebar";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import type { WorkspaceUserSummary } from "@/components/navigation/user-menu";
import { GlobalSearchProvider } from "@/components/search/global-search-provider";
import { WorkspaceHeader } from "./workspace-header";

export function WorkspaceShell({
  user,
  initialUnprocessedCount = 0,
  children,
}: {
  user: WorkspaceUserSummary;
  initialUnprocessedCount?: number;
  children: React.ReactNode;
}) {
  return (
    <QuickCaptureProvider initialUnprocessedCount={initialUnprocessedCount}>
      <GlobalSearchProvider>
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
      </GlobalSearchProvider>
    </QuickCaptureProvider>
  );
}
