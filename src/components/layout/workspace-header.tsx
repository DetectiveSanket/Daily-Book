"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Inbox, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useQuickCapture } from "@/components/inbox/quick-capture-provider";
import { UserMenu, type WorkspaceUserSummary } from "@/components/navigation/user-menu";
import { useGlobalSearch } from "@/components/search/global-search-provider";
import { AppLogo } from "@/components/shared/app-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { PRIMARY_NAV_ITEMS, SECONDARY_NAV_ITEMS } from "@/config/navigation";

const ALL_NAV_ITEMS = [...PRIMARY_NAV_ITEMS, ...SECONDARY_NAV_ITEMS];

export function WorkspaceHeader({ user }: { user: WorkspaceUserSummary }) {
  const pathname = usePathname();
  const { openQuickCapture, unprocessedCount } = useQuickCapture();
  const { openSearch } = useGlobalSearch();
  const current = ALL_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          href="/home"
          className="md:hidden flex shrink-0 items-center justify-center"
          aria-label="Personal Growth OS Home"
        >
          <AppLogo size={32} />
        </Link>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="hidden sm:inline">Workspace</span>
            <span className="hidden sm:inline">/</span>
            <h1 className="truncate text-sm font-semibold text-foreground sm:text-base">
              {current?.title ?? "Workspace"}
            </h1>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Global search"
          title="Global Search (Ctrl+K / Cmd+K)"
          onClick={openSearch}
          className="hidden sm:inline-flex h-9 w-52 lg:w-64 justify-between gap-2 rounded-lg border-border bg-background/70 px-3 text-xs font-normal text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Search workspace...</span>
          </span>
          <kbd className="pointer-events-none hidden md:inline-flex h-5 items-center gap-0.5 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            Ctrl K
          </kbd>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Global search"
          title="Global Search (Ctrl+K / Cmd+K)"
          className="sm:hidden h-9 w-9 rounded-lg"
          onClick={openSearch}
        >
          <Search className="h-4 w-4" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          className="relative h-9 w-9 rounded-lg"
          onClick={() =>
            toast.info("No new reminders. Reminder rules will be added in Phase 3.")
          }
        >
          <Bell className="h-4 w-4" />
        </Button>

        <ThemeToggle />

        <Link
          href="/inbox"
          aria-label="Open Inbox"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Inbox className="h-4 w-4" />
          {unprocessedCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {unprocessedCount > 99 ? "99+" : unprocessedCount}
            </span>
          )}
        </Link>

        <Button
          type="button"
          size="sm"
          onClick={() => openQuickCapture()}
          title="Quick Capture (Press C or Alt+C)"
          className="hidden sm:inline-flex h-9 gap-1.5 ml-1"
        >
          <Plus className="h-4 w-4" />
          <span>Quick Capture</span>
        </Button>

        <div className="ml-1">
          <UserMenu user={user} compact />
        </div>
      </div>
    </header>
  );
}
