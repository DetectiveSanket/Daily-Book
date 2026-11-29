import {
  BarChart3,
  Compass,
  FileText,
  Flag,
  GraduationCap,
  Home,
  Inbox,
  NotebookPen,
  Settings,
} from "lucide-react";
import type { NavItemConfig } from "@/config/navigation";

const ICON_MAP = {
  home: Home,
  "notebook-pen": NotebookPen,
  "graduation-cap": GraduationCap,
  inbox: Inbox,
  flag: Flag,
  compass: Compass,
  "bar-chart-3": BarChart3,
  "file-text": FileText,
  settings: Settings,
} as const;

export function NavIcon({
  name,
  className,
}: {
  name: NavItemConfig["icon"];
  className?: string;
}) {
  const Icon = ICON_MAP[name];
  return <Icon className={className} />;
}
