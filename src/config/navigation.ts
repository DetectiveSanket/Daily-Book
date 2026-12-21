export interface NavItemConfig {
  title: string;
  href: string;
  icon:
    | "home"
    | "check-square"
    | "notebook-pen"
    | "target"
    | "graduation-cap"
    | "inbox"
    | "flag"
    | "compass"
    | "bar-chart-3"
    | "file-text"
    | "settings";
  description?: string;
  prefetch?: boolean;
}

export const WORKSPACE_NAV_ITEMS: NavItemConfig[] = [
  {
    title: "Home",
    href: "/home",
    icon: "home",
    description: "Daily overview, calendar, and tasks",
  },
  {
    title: "Tasks",
    href: "/tasks",
    icon: "check-square",
    description: "Completed, pending, in-progress, pending response, postponed, and cancelled tasks",
  },
  {
    title: "END Note",
    href: "/end-note",
    icon: "notebook-pen",
    description: "Today's Plan, End of Day, and All End Notes",
  },
  {
    title: "Tomorrow's Focus",
    href: "/tomorrows-focus",
    icon: "target",
    description: "Top 3 priorities and plan for tomorrow",
  },
  {
    title: "Learning",
    href: "/learning",
    icon: "graduation-cap",
    description: "Domains, topics, and learning journal",
  },
  {
    title: "Inbox",
    href: "/inbox",
    icon: "inbox",
    description: "Quick capture before organizing",
  },
  {
    title: "Milestones",
    href: "/milestones",
    icon: "flag",
    description: "Longer-term personal goals",
  },
  {
    title: "Aim of the Year",
    href: "/aim-of-year",
    icon: "compass",
    description: "Annual vision, targets, and 90-day sprints",
    prefetch: false,
  },
];

export const INSIGHTS_NAV_ITEMS: NavItemConfig[] = [
  {
    title: "Analytics",
    href: "/analytics",
    icon: "bar-chart-3",
    description: "Daily, weekly, and monthly trends",
    prefetch: false,
  },
  {
    title: "Reports",
    href: "/reports",
    icon: "file-text",
    description: "Readable periodic reviews and exports",
    prefetch: false,
  },
];

export const PRIMARY_NAV_ITEMS: NavItemConfig[] = [
  ...WORKSPACE_NAV_ITEMS,
  ...INSIGHTS_NAV_ITEMS,
];

export const SECONDARY_NAV_ITEMS: NavItemConfig[] = [
  {
    title: "Settings",
    href: "/settings",
    icon: "settings",
    description: "Timezone, theme, and account preferences",
    prefetch: false,
  },
];
