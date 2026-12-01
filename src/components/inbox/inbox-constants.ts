import {
  Bell,
  CheckSquare,
  GraduationCap,
  Lightbulb,
  Link2,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import type {
  InboxItemPriority,
  InboxItemStatus,
  InboxItemType,
} from "@/types/inbox";

export interface InboxTypeMeta {
  value: InboxItemType;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  badgeClass: string;
  accentClass: string;
}

export const INBOX_TYPE_OPTIONS: InboxTypeMeta[] = [
  {
    value: "task",
    label: "Task / To-do",
    shortLabel: "Task",
    description: "Actionable item to schedule",
    icon: CheckSquare,
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300",
    accentClass: "text-emerald-600 dark:text-emerald-400",
  },
  {
    value: "idea",
    label: "Idea / Thought",
    shortLabel: "Idea",
    description: "Creative spark or reflection",
    icon: Lightbulb,
    badgeClass:
      "bg-amber-500/12 text-amber-700 border-amber-500/25 dark:text-amber-300",
    accentClass: "text-amber-600 dark:text-amber-400",
  },
  {
    value: "learning",
    label: "Learning Topic",
    shortLabel: "Learning",
    description: "Topic or skill to explore",
    icon: GraduationCap,
    badgeClass:
      "bg-teal-500/12 text-teal-700 border-teal-500/25 dark:text-teal-300",
    accentClass: "text-teal-600 dark:text-teal-400",
  },
  {
    value: "link",
    label: "Link / Resource",
    shortLabel: "Link",
    description: "Article, video, or tool URL",
    icon: Link2,
    badgeClass:
      "bg-sky-500/12 text-sky-700 border-sky-500/25 dark:text-sky-300",
    accentClass: "text-sky-600 dark:text-sky-400",
  },
  {
    value: "note",
    label: "General Note",
    shortLabel: "Note",
    description: "Quick memo or snippet",
    icon: StickyNote,
    badgeClass:
      "bg-slate-500/12 text-slate-700 border-slate-500/25 dark:text-slate-300",
    accentClass: "text-slate-600 dark:text-slate-400",
  },
  {
    value: "reminder",
    label: "Reminder",
    shortLabel: "Reminder",
    description: "Follow-up or time-sensitive cue",
    icon: Bell,
    badgeClass:
      "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300",
    accentClass: "text-rose-600 dark:text-rose-400",
  },
];

export const INBOX_TYPE_MAP: Record<InboxItemType, InboxTypeMeta> =
  Object.fromEntries(
    INBOX_TYPE_OPTIONS.map((opt) => [opt.value, opt])
  ) as Record<InboxItemType, InboxTypeMeta>;

export const INBOX_PRIORITY_META: Record<
  InboxItemPriority,
  { label: string; badgeClass: string; dotClass: string }
> = {
  high: {
    label: "High",
    badgeClass:
      "bg-destructive/12 text-destructive border-destructive/25",
    dotClass: "bg-destructive",
  },
  medium: {
    label: "Medium",
    badgeClass:
      "bg-warning/15 text-warning border-warning/30",
    dotClass: "bg-warning",
  },
  low: {
    label: "Low",
    badgeClass:
      "bg-muted text-muted-foreground border-border",
    dotClass: "bg-muted-foreground",
  },
};

export const INBOX_STATUS_META: Record<
  InboxItemStatus,
  { label: string; badgeClass: string }
> = {
  new: {
    label: "Unprocessed",
    badgeClass:
      "bg-primary/12 text-primary border-primary/25",
  },
  processed: {
    label: "Processed",
    badgeClass:
      "bg-success/12 text-success border-success/25",
  },
  archived: {
    label: "Archived",
    badgeClass:
      "bg-muted text-muted-foreground border-border",
  },
};
