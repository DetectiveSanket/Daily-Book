import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Reports | Personal Growth OS",
};

export default function ReportsPage() {
  return (
    <ModulePlaceholder
      title="Reports"
      phase="Phase 4–5"
      description="Readable daily, weekly, and monthly reviews with print and data export support."
      plannedCapabilities={[
        "Daily, weekly, and monthly generated summaries",
        "Printable & exportable review formats",
        "Full JSON backup & restore validation",
        "Timezone-accurate date range filtering",
      ]}
    />
  );
}
