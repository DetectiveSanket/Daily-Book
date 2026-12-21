"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuickCapture } from "@/components/inbox/quick-capture-provider";
import { AppLogo } from "@/components/shared/app-logo";
import { Separator } from "@/components/ui/separator";
import {
  INSIGHTS_NAV_ITEMS,
  SECONDARY_NAV_ITEMS,
  WORKSPACE_NAV_ITEMS,
} from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { UserMenu, type WorkspaceUserSummary } from "./user-menu";

export function DesktopSidebar({ user }: { user: WorkspaceUserSummary }) {
  const pathname = usePathname();
  const { unprocessedCount } = useQuickCapture();

  const renderLink = (item: (typeof WORKSPACE_NAV_ITEMS)[number]) => {
    const isActive =
      pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        prefetch={isActive ? false : item.prefetch}
        className={cn(
          "flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
        )}
      >
        <span className="flex items-center gap-3 min-w-0">
          <NavIcon
            name={item.icon}
            className={cn(
              "h-4 w-4 shrink-0",
              isActive ? "text-sidebar-primary" : ""
            )}
          />
          <span className="truncate">{item.title}</span>
        </span>
        {item.href === "/inbox" && unprocessedCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/15 px-1.5 text-[11px] font-semibold text-primary tabular-nums">
            {unprocessedCount > 99 ? "99+" : unprocessedCount}
          </span>
        )}
      </Link>
    );
  };

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center gap-2.5 px-5 border-b border-sidebar-border">
        <Link
          href="/home"
          prefetch={pathname === "/home" ? false : undefined}
          className="flex items-center gap-2.5 font-semibold tracking-tight"
        >
          <AppLogo size={32} />
          <div className="leading-tight">
            <span className="block text-sm font-semibold">Personal Growth</span>
            <span className="block text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
              Personal Workspace
            </span>
          </div>
        </Link>
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Workspace
          </p>
          {WORKSPACE_NAV_ITEMS.map(renderLink)}
        </div>

        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Insights
          </p>
          {INSIGHTS_NAV_ITEMS.map(renderLink)}
        </div>

        <div className="space-y-1 pt-2">
          <Separator className="mb-3" />
          {SECONDARY_NAV_ITEMS.map(renderLink)}
        </div>
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <UserMenu user={user} />
      </div>
    </aside>
  );
}
