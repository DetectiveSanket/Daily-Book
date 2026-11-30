"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { MobileNavDrawer } from "@/components/navigation/mobile-nav-drawer";
import { UserMenu, type WorkspaceUserSummary } from "@/components/navigation/user-menu";
import { AppLogo } from "@/components/shared/app-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { PRIMARY_NAV_ITEMS, SECONDARY_NAV_ITEMS } from "@/config/navigation";

const ALL_NAV_ITEMS = [...PRIMARY_NAV_ITEMS, ...SECONDARY_NAV_ITEMS];

export function WorkspaceHeader({ user }: { user: WorkspaceUserSummary }) {
  const pathname = usePathname();
  const current = ALL_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-2.5 min-w-0">
        <MobileNavDrawer />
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
          variant="ghost"
          size="icon"
          aria-label="Global search"
          className="h-9 w-9 rounded-lg"
          onClick={() =>
            toast.info("Global Search will index all modules in a later phase.")
          }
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
          className={buttonVariants({
            size: "sm",
            className: "hidden sm:inline-flex h-9 gap-1.5 ml-1",
          })}
        >
          <Plus className="h-4 w-4" />
          <span>Quick Capture</span>
        </Link>

        <div className="ml-1">
          <UserMenu user={user} compact />
        </div>
      </div>
    </header>
  );
}
