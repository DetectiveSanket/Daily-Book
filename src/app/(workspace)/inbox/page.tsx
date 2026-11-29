import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export const metadata: Metadata = {
  title: "Inbox | Personal Growth OS",
};

export default function InboxPage() {
  return (
    <ModulePlaceholder
      title="Quick Capture / Inbox"
      phase="Phase 1–3"
      description="Capture tasks, learning ideas, notes, and reminder candidates with zero friction before sorting."
      plannedCapabilities={[
        "Instant capture of unstructured thoughts",
        "Convert items to canonical Tasks or LearningItems",
        "Preserve capture timestamp and original text",
        "Processed / archived inbox triage workflow",
      ]}
    />
  );
}
