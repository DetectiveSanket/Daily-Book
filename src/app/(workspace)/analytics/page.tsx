import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Analytics | Personal Growth OS",
};

export default function AnalyticsPage() {
  return (
    <ModulePlaceholder
      title="Analytics"
      phase="Phase 4"
      description="Daily, weekly, and monthly metrics derived directly from your saved tasks, reflections, and learning records."
      plannedCapabilities={[
        "Task completion & planned-vs-actual trends",
        "Postponement & carry-forward insights",
        "Learning progress by domain & status",
        "Reflection consistency & rating history",
      ]}
    />
  );
}
